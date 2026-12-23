// Passive pad slider. No force target, time schedule or vehicle pose inputs.
#include <gz/sim/System.hh>
#include <gz/sim/Joint.hh>
#include <gz/sim/Model.hh>
#include <gz/plugin/Register.hh>
#include <cstdlib>
#include <fstream>
#include <iomanip>
#include <stdexcept>

namespace w2 {
using namespace gz::sim;

struct Pad: public System, public ISystemConfigure, public ISystemPreUpdate {
    Entity joint{};
    double stiffness=0, damping=0;
    std::ofstream trace;

    void Configure(const Entity &id,const std::shared_ptr<const sdf::Element>& config,
                   EntityComponentManager &e,EventManager&) override {
        joint=Model(id).JointByName(e,"pad_spring");
        stiffness=config->Get<double>("stiffness_N_m");
        damping=config->Get<double>("damping_Ns_m");
        if(!joint || !(stiffness>0 && damping>0))throw std::runtime_error("invalid passive pad");
        Joint(joint).EnablePositionCheck(e);
        Joint(joint).EnableVelocityCheck(e);
        std::string out=std::getenv("REMOTE_OUT")?std::getenv("REMOTE_OUT"):"/tmp";
        std::ofstream runtime(out+"/pad_runtime.csv");
        runtime<<"stiffness_N_m,damping_Ns_m\n"<<std::setprecision(15)<<stiffness<<','<<damping<<'\n';
        trace.open(out+"/pad_load.csv");
        trace<<"t,deflection_m,velocity_m_s,spring_and_damper_N\n"<<std::setprecision(10);
    }

    void PreUpdate(const UpdateInfo &info,EntityComponentManager &e) override {
        if(info.paused)return;
        Joint pad(joint);
        auto q=pad.Position(e),v=pad.Velocity(e);
        if(!q || !v || q->empty() || v->empty())return;
        const double reaction=-stiffness*q->front()-damping*v->front();
        pad.SetForce(e,{reaction});
        trace<<std::chrono::duration<double>(info.simTime).count()<<','<<q->front()
             <<','<<v->front()<<','<<reaction<<'\n';
        if(info.iterations%25==0)trace.flush();
    }
};
}
GZ_ADD_PLUGIN(w2::Pad,gz::sim::System,gz::sim::ISystemConfigure,gz::sim::ISystemPreUpdate)
GZ_ADD_PLUGIN_ALIAS(w2::Pad,"w2::Pad")
