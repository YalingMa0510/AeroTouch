// World-state recorder and binary gripper actuator. No controller publications.
#include <gz/plugin/Register.hh>
#include <gz/sim/Link.hh>
#include <gz/sim/Model.hh>
#include <gz/sim/Joint.hh>
#include <gz/sim/System.hh>
#include <gz/sim/Util.hh>
#include <gz/sim/components/ContactSensorData.hh>
#include <gz/sim/components/DetachableJoint.hh>
#include <gz/sim/components/Name.hh>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <stdexcept>
#include <string>

namespace paper {
using namespace gz::sim;
using V=gz::math::Vector3d;
using ECM=EntityComponentManager;
struct Tool : public System, public ISystemConfigure, public ISystemPreUpdate, public ISystemPostUpdate {
  bool peg{}, released{};
  Entity wrist{}, tip{}, contact{}, grip{}, jaws[2]{};
  std::string dir;
  std::ofstream trace;
  void Configure(const Entity &id, const std::shared_ptr<const sdf::Element> &cfg, ECM &e, EventManager &) override {
    const char *path=std::getenv("REMOTE_OUT");
    if(!path)throw std::runtime_error("Specify REMOTE_OUT for paper.csv");
    dir=path;
    trace.open(dir+"/paper.csv");
    if(!trace)throw std::runtime_error("Cannot write paper.csv");
    trace<<std::setprecision(12)<<"t,x,y,z,ax,ay,az,flange_x,flange_y,flange_z,compression,opening0,opening1,released,contacts,other,fx,fy,fz\n";
    Model model(id);
    peg=(cfg->Get<std::string>("task")=="peg");
    wrist=model.LinkByName(e,"F_Link");
    tip=model.LinkByName(e,peg?"loose_peg":"marker");
    contact=Link(tip).CollisionByName(e,peg?"pole_collision":"nib_collision");
    if(!wrist||!tip||!contact)throw std::runtime_error("Missing wrist, tip or collision");
    if(!e.Component<components::ContactSensorData>(contact))
      e.CreateComponent(contact,components::ContactSensorData());
    if(peg){
      grip=e.CreateEntity();
      e.CreateComponent(grip,components::DetachableJoint({wrist,tip,"fixed"}));
      for(int i=0;i<2;i++){
        jaws[i]=model.JointByName(e,"opening"+std::to_string(i));
        if(!jaws[i])throw std::runtime_error("Missing jaw");
        Joint(jaws[i]).EnablePositionCheck(e);
      }
    }
  }
  void PreUpdate(const UpdateInfo &info, ECM &e) override {
    if(info.paused||!peg)return;
    if(!released && std::ifstream(dir+"/release").good()){
      e.RequestRemoveEntity(grip);
      released=true;
    }
    if(released)for(auto id:jaws)Joint(id).SetForce(e,{1.6});
  }
  void PostUpdate(const UpdateInfo &info, const ECM &e) override {
    if(info.paused)return;
    double t=std::chrono::duration<double>(info.simTime).count();
    auto hand=worldPose(wrist,e),body=worldPose(tip,e);
    auto axis=body.Rot()*V::UnitZ;
    auto p=body.Pos()+axis*(peg?.110:.007);
    auto f=hand.Pos()+hand.Rot()*V(0,0,.105);
    double compression=peg?0:.253-(hand.Rot().Inverse()*(body.Pos()-hand.Pos())).Z();
    auto opening=[&](int i){
      if(!peg)return 0.;
      auto v=Joint(jaws[i]).Position(e);
      return v && !v->empty()?v->at(0):0.;
    };
    V force;int count=0,other=0;
    if(auto data=e.Component<components::ContactSensorData>(contact)){
      for(const auto &c:data->Data().contact()){
        bool first=c.collision1().id()==contact;
        auto second=first?c.collision2().id():c.collision1().id();
        auto name=e.Component<components::Name>(second);
        if(!name || (peg?name->Data().rfind("bore_",0)!=0:name->Data()!="whiteboard_collision")){other++;continue;}
        count++;
        for(const auto &w:c.wrench()){
          auto &a=first?w.body_1_wrench().force():w.body_2_wrench().force();
          force+=V(a.x(),a.y(),a.z());
        }
      }
    }
    trace<<t<<','<<p.X()<<','<<p.Y()<<','<<p.Z()<<','<<axis.X()<<','<<axis.Y()<<','<<axis.Z()
         <<','<<f.X()<<','<<f.Y()<<','<<f.Z()<<','<<compression<<','<<opening(0)<<','<<opening(1)
         <<','<<released<<','<<count<<','<<other<<','<<force.X()<<','<<force.Y()<<','<<force.Z()<<'\n';
    if(info.iterations%25==0)trace.flush();
  }
};
}
GZ_ADD_PLUGIN(paper::Tool,gz::sim::System,gz::sim::ISystemConfigure,gz::sim::ISystemPreUpdate,gz::sim::ISystemPostUpdate)
GZ_ADD_PLUGIN_ALIAS(paper::Tool,"paper::Tool")
