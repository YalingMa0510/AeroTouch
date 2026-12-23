// Adapted from test_flyinghand/v2/rig/Remote.cpp for isolated W2 trials.
#include "Friction.hh"
#include <stdexcept>
// Gazebo environment only. No commanded pose, task timeline or ROS control input.
#include <gz/sim/System.hh>
#include <gz/sim/Link.hh>
#include <gz/sim/Joint.hh>
#include <gz/sim/Model.hh>
#include <gz/sim/Util.hh>
#include <gz/sim/components/Name.hh>
#include <gz/sim/components/Model.hh>
#include <gz/sim/components/VisualCmd.hh>
#include <gz/plugin/Register.hh>
#include <algorithm>
#include <fstream>
#include <iomanip>
#include <cmath>
#include <array>
namespace remote {
using namespace gz::sim;
using V=gz::math::Vector3d;
using Q=gz::math::Quaterniond;
using P=gz::math::Pose3d;
using ECM=EntityComponentManager;
constexpr double full=4*M_PI, pitch=.012/(2*M_PI);
double wrap(double a){return std::remainder(a,2*M_PI);}
double roll(const Q &q){auto y=q*V::UnitY;return atan2(y.Z(),y.Y());}
V bound(V x,double cap){return x.Length()>cap?x*(cap/x.Length()):x;}
enum Support { THREAD=1, CLIP=2, RACK=3, DROP=4 };
struct Lamp {
    std::string name;
    int support;
    double progress, rack;
    Entity id{};
    bool coupled=false,cleared=false,locked=false;
    double offset=0,last=0,rest=0;
    V pos{};
    friction::Thread brake;
    double limit=0;
    double grip_x=0,resist_x=0,rate_x=0;
};
struct Workshop: public System, public ISystemConfigure, public ISystemPreUpdate {
    Entity board{},wrist{},felt{},button{};
    Lamp old{"old",THREAD,full,.88},white{"white",RACK,0,.20};
    std::array<Entity,64> marks{};
    std::array<bool,64> erased{};
    std::ofstream trace,events,loads;
    Entity valve{};
    friction::Valve valveBrake;
    friction::Grip fingers{};
    double start=0,running=0;
    bool power=true,pressed=false,initialized=false,violation=false;
    int presses=0;
    double t=0,buttonX=0,compression=0;
    std::string job;
    void Configure(const Entity &id,const std::shared_ptr<const sdf::Element>& config,ECM &e,EventManager&) override {
        board=id; job=std::getenv("REMOTE_JOB")?std::getenv("REMOTE_JOB"):"";
        std::string path=std::getenv("REMOTE_OUT")?std::getenv("REMOTE_OUT"):"/tmp";
        if(config->Get<std::string>("task")!=job)throw std::runtime_error("fixture job mismatch");
        if(job=="valve" || job=="bulb"){
            start=config->Get<double>("breakaway_Nm");
            running=config->Get<double>("running_Nm");
            if(!(start>=running && running>0))throw std::runtime_error("invalid dry friction");
        }
        if(job=="bulb"){
            auto read=[&](const char *key){return config->Get<double>(key);};
            fingers={read("mu"),read("radius_m"),read("setback_m"),read("k_N_m"),
                     read("stroke_m"),read("wrist_Nm"),read("nominal_Nm")};
            if(!(fingers.mu>0 && fingers.radius>fingers.setback && fingers.k>0 &&
                 fingers.stroke>0 && fingers.capacity(0,0,0)>0))throw std::runtime_error("invalid clip");
        }
        if(job=="valve"){
            valve=Model(id).JointByName(e,"valve");
            Joint(valve).EnableVelocityCheck(e);
            Joint(valve).EnablePositionCheck(e);
        }
        loads.open(path+"/fixture_load.csv");
        loads<<"t,valve_rad_s,valve_resist_Nm,old_resist_Nm,white_resist_Nm,old_grip_Nm,white_grip_Nm,old_rad_s,white_rad_s,old_cap_Nm,white_cap_Nm,old_sliding,white_sliding\n"<<std::setprecision(10);
        std::ofstream cfg(path+"/fixture_runtime.csv");
        cfg<<std::setprecision(14)<<"task,breakaway_Nm,running_Nm,clip_limit_Nm,mu,radius_m,setback_m,k_N_m,stroke_m,wrist_Nm\n"
           <<job<<','<<start<<','<<running<<','<<fingers.nominal<<','<<fingers.mu<<','<<fingers.radius<<','
           <<fingers.setback<<','<<fingers.k<<','<<fingers.stroke<<','<<fingers.wrist<<'\n';
        trace.open(path+"/workshop.csv");events.open(path+"/events.csv");
        trace<<"t,power,presses,button,old,white,turn_old,turn_white,held_old,held_white,lit_old,lit_white,violation,row1,row2,pad,ox,oy,oz,wx,wy,wz,upper_mask,lower_mask\n";
        events<<"t,event\n";
        trace<<std::setprecision(10);events<<std::setprecision(10);
        old.locked=true;
        button=Model(id).LinkByName(e,"button");
        for(int i=0;i<64;i++) marks[i]=Model(id).JointByName(e,"hide_chalk_"+std::to_string(i));
    }
    void event(const std::string &key){events<<t<<","<<key<<std::endl;}
    bool lit(const Lamp& l)const{return power&&l.support==THREAD&&l.locked&&l.progress>full-.01;}
    void illumination(ECM &e,Lamp &l){
        gz::msgs::Visual msg;
        auto *mat=msg.mutable_material();
        auto *c=mat->mutable_emissive();
        c->set_r(lit(l)?.99:0);c->set_g(lit(l)?(l.name=="white"?.99:.52):0);c->set_b(lit(l)?(l.name=="white"?.99:.08):0);c->set_a(1.);
        auto v=Link(l.id).VisualByName(e,"globe");
        if(v!=kNullEntity)e.SetComponentData<components::VisualCmd>(v,msg);
    }
    Entity find(ECM &e,const std::string& name,const std::string& link){
        auto m=e.EntityByComponents(components::Model(),components::Name(name));
        return m?Model(m).LinkByName(e,link):kNullEntity;
    }
    void dynamics(ECM &e,Lamp &l,const P& hand,double dt){
        Link body(l.id);
        auto pose=worldPose(l.id,e);
        auto p=pose.Pos();l.pos=p;
        auto v=body.WorldLinearVelocity(e).value_or(V::Zero);
        auto w=body.WorldAngularVelocity(e).value_or(V::Zero);
        l.limit=l.grip_x=l.resist_x=0; l.rate_x=w.X();
        const auto R=pose.Rot();
        const auto axis=R*V::UnitX;
        const auto a=roll(R), h=roll(hand.Rot());
        const auto r=hand.Pos()-p;
        const auto stem=p+.144*axis;
        const bool isOld=&l==&old;
        const bool near=wrist && job=="bulb" && r.Length()<.0055 && (hand.Rot()*V::UnitX).X()>.998;
        if(l.support==RACK && !isOld && near && !l.cleared){
            l.support=CLIP;l.coupled=true;l.offset=a-h;event("PICK");
        }
        if(l.support==THREAD){
            if(!l.coupled&&near&&!(!isOld&&l.locked)){
                l.coupled=true;l.offset=a-h;event(isOld?"GRIP_OLD":"GRIP_WHITE");
            }
            if(l.coupled && (r.X()<-.011 || r.Length()>.016)){
                l.coupled=false;l.rest=a;event("DISENGAGE");
            }
            if(l.coupled){
                // Unwrap actual rotation of the dynamic glass. Mechanical end stops
                // constrain the pitch coordinate. No changes in response to a timer.
                double da=wrap(a-l.last);
                if(power && std::abs(da)>.0005 && !violation){violation=true;event("POWERED_TURN");}
                if(!power && l.brake.sliding && !(!isOld&&l.locked)){
                    l.progress=std::clamp(l.progress+da,0.,full);
                    if(isOld&&l.progress<full-.02)l.locked=false;
                    if(isOld&&l.progress<1.e-5){
                        l.support=CLIP;l.locked=false;event("OUT");
                    }else if(!isOld&&l.progress>=full-1.e-5){
                        l.locked=true;l.coupled=false;l.rest=a;event("SEATED");illumination(e,l);
                    }
                }
            }
        }
        if(l.support==CLIP){
            if(r.Length()>.022){l.support=DROP;l.coupled=false;event("DROP");}
            else if(!l.cleared && stem.X()<2.395){
                l.cleared=true;event(isOld?"OLD_CLEAR":"CLEAR");
            }else if(l.cleared && isOld && (p-V(2.326,l.rack,1.84)).Length()<.005){
                l.support=RACK;l.coupled=false;l.rest=a;event("PARK");
            }else if(l.cleared && !isOld && stem.X()>=2.446 && hypot(stem.Y()-.54,stem.Z()-1.84)<.007 && axis.X()>.999 &&
                     old.support==RACK && !power){
                l.support=THREAD;l.progress=0;l.locked=false;l.offset=a-h;event("ENTRY");
            }
        }
        l.last=a;
        if(l.support!=THREAD || !l.coupled || power)l.brake.sliding=false;
        if(l.support==DROP)return;
        // Finite-force equivalent passive clip, socket thread and parking cup.
        V support,torque,grip,moment;
        if(l.support!=CLIP){
            const V rest=l.support==THREAD?V(2.302+pitch*l.progress,.54,1.84):V(2.326,l.rack,1.84);
            support=300.*(rest-p)-3.1*v;
            torque=.18*axis.Cross(V::UnitX)-.006*w;
            if(!l.coupled || power)torque.X()+=.15*wrap(l.rest-a);
        }
        if(l.coupled){
            const V dir=hand.Rot()*V::UnitX;
            if(l.support==CLIP){
                grip=bound(210.*r-2.4*v,2.4);
                moment=.16*axis.Cross(dir)-.005*w;
            }
            const V local=hand.Rot().Inverse()*r;
            l.limit=fingers.capacity(local.X(),local.Y(),local.Z());
            const double trial=.16*wrap(h+l.offset-a);
            const double axial=std::clamp(trial,-l.limit,l.limit);
            // A slipping contact cannot wind up an unbounded torsion spring.
            if(trial!=axial)l.offset=wrap(a-h+axial/.16);
            moment.X()=axial;
            if(wrist){
                auto wp=worldPose(wrist,e).Pos();
                Link(wrist).AddWorldWrench(e,-grip,-moment-(p-wp).Cross(grip));
            }
        }
        l.grip_x=moment.X();
        if(job=="bulb" && l.support==THREAD && l.coupled && !power && dt>0){
            // Replace the old axial viscous damping while turning the thread.
            // Rack, clip, lateral support and electrical interlock are unchanged.
            l.resist_x=l.brake.step(moment.X(),w.X(),dt,start,running);
            torque.X()=l.resist_x;
        }
        body.AddWorldWrench(e,support+grip,torque+moment);
    }
    void PreUpdate(const UpdateInfo &info,ECM &e) override {
        if(info.paused)return;
        t=std::chrono::duration<double>(info.simTime).count();
        if(!initialized){
            for(auto l:{&old,&white}){
                l->id=find(e,l->name+"_lamp",l->name+"_glass");
                if(!l->id)return;
                Link(l->id).EnableVelocityChecks(e,true);illumination(e,*l);
            }
            initialized=true;
        }
        if(!wrist){
            wrist=find(e,"aerial_manipulator_0","F_Link");
            if(wrist)felt=find(e,"aerial_manipulator_0","felt");
        }
        P hand;
        if(wrist){
            auto f=worldPose(wrist,e);
            // F_Link local z is the tool axis, local x is its transverse zero.
            hand.Pos()=f.Pos()+f.Rot()*V(0,0,.227);
            hand.Rot()=f.Rot()*Q(.5,-.5,-.5,-.5);
            if(felt){
                auto pad=worldPose(felt,e);
                compression=.222-(f.Rot().Inverse()*(pad.Pos()-f.Pos())).Z();
                auto c=pad.Pos()+pad.Rot()*V(0,0,.008);
                if(compression>.0006 && std::abs(c.X()-2.545)<.002 && (pad.Rot()*V::UnitZ).X()>.998){
                    for(int i=0;i<64;i++)if(!erased[i]){
                        auto local=pad.Rot().Inverse()*(V(2.545,.7725-(i%32)*.015,1.155-.190*(i/32))-c);
                        if(std::abs(local.X())<.031 && std::abs(local.Y())<.022){
                            Joint(marks[i]).ResetPosition(e,{.005});
                            erased[i]=true;
                        }
                    }
                }
            }
        }
        if(button){
            buttonX=worldPose(button,e).Pos().X()-2.345;
            if(!pressed&&buttonX>.006){
                pressed=true;power=!power;++presses;
                if(power && !(white.locked && old.support==RACK)){violation=true;event("EARLY_POWER");}
                event(power?"ON":"OFF");
                illumination(e,old);illumination(e,white);
            }
            if(buttonX<.002)pressed=false;
        }
        double dt=std::chrono::duration<double>(info.dt).count();
        dynamics(e,old,hand,dt);dynamics(e,white,hand,dt);
        double rate=0,resist=0;
        if(valve){
            Joint j(valve);
            auto q=j.Position(e),v=j.Velocity(e);
            if(q && v && !q->empty() && !v->empty()){
                rate=v->at(0);
                resist=valveBrake.step(q->at(0),rate,start,running);
                j.SetForce(e,{resist});
            }
        }
        loads<<t<<','<<rate<<','<<resist<<','<<old.resist_x<<','<<white.resist_x
             <<','<<old.grip_x<<','<<white.grip_x<<','<<old.rate_x<<','<<white.rate_x<<','<<old.limit<<','<<white.limit<<','<<old.brake.sliding<<','<<white.brake.sliding<<'\n';
        if(info.iterations%25==0)loads.flush();
        uint32_t mask[2]={0,0};int count[2]={32,32};
        for(int i=0;i<64;i++)if(erased[i]){mask[i/32]|=1u<<(i%32);count[i/32]--;}
        trace<<t<<','<<power<<','<<presses<<','<<buttonX<<','<<old.support<<','<<white.support<<','<<old.progress<<','<<white.progress
            <<','<<old.coupled<<','<<white.coupled<<','<<lit(old)<<','<<lit(white)<<','<<violation<<','<<count[0]<<','<<count[1]<<','<<compression
            <<','<<old.pos.X()<<','<<old.pos.Y()<<','<<old.pos.Z()<<','<<white.pos.X()<<','<<white.pos.Y()<<','<<white.pos.Z()
            <<','<<mask[0]<<','<<mask[1]<<'\n';
        if(info.iterations%25==0)trace.flush();
    }
};
}
GZ_ADD_PLUGIN(remote::Workshop,gz::sim::System,gz::sim::ISystemConfigure,gz::sim::ISystemPreUpdate)
GZ_ADD_PLUGIN_ALIAS(remote::Workshop,"remote::Workshop")
