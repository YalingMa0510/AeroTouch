// E5 in the standalone workshop. Same stationary OU process as WindDragSystem.
#include <gz/plugin/Register.hh>
#include <gz/sim/Link.hh>
#include <gz/sim/Model.hh>
#include <gz/sim/System.hh>
#include <gz/sim/components/Link.hh>
#include <gz/sim/components/Model.hh>
#include <gz/sim/components/Name.hh>
#include <gz/sim/components/Pose.hh>
#include <gz/sim/components/Wind.hh>
#include <gz/sim/components/WindMode.hh>
#include <gz/sim/components/LinearVelocity.hh>
#include <algorithm>
#include <cmath>
#include <cstdlib>
#include <fstream>
#include <random>
#include <vector>

namespace w2 {
using namespace gz::sim;
using gz::math::Vector3d;
using gz::math::Pose3d;
namespace c = gz::sim::components;

class Crosswind : public System, public ISystemConfigure, public ISystemPreUpdate,
                  public ISystemReset {
    static constexpr double speed = 6., sigma = .10 * speed, length = 12.;
    std::mt19937 rng;
    std::normal_distribution<double> normal;
    Vector3d gust;
    double ramp = 0, travel = 0, outlet = 0;
    Entity wind{};
    struct Marker { Entity id; Pose3d origin; bool rotor; };
    std::vector<Marker> markers;
    std::ofstream log;

    void Restart() {
        rng.seed(854757);
        normal.reset();
        ramp = travel = 0;
        markers.clear();
        wind = kNullEntity;
    }

    void Configure(const Entity &, const std::shared_ptr<const sdf::Element> &config,
                   EntityComponentManager &, EventManager &) override {
        outlet = config->Get<double>("outlet_y");
        Restart();
        if (const auto dir = std::getenv("REMOTE_OUT")) {
            log.open(std::string(dir) + "/wind.csv");
            log << "t,ramp,vx,vy,vz\n";
        }
    }

    void Reset(const UpdateInfo &, EntityComponentManager &) override {
        Restart();
    }

    void PreUpdate(const UpdateInfo &info, EntityComponentManager &ecm) override {
        if (info.paused || info.dt.count() <= 0) return;
        if (!wind) {
            wind = ecm.EntityByComponents(c::Wind());
            if (!wind) return;
            ecm.Each<c::Model, c::Name, c::Pose>(
                [&](Entity id, const auto *, const auto *name, const auto *pose) {
                    const auto &s = name->Data();
                    if (s == "e5_rotor" || s.rfind("e5_flow_", 0) == 0)
                        markers.push_back({id, pose->Data(), s == "e5_rotor"});
                    return true;
                });
        }
        const double dt = std::chrono::duration<double>(info.dt).count();
        const double a = ramp == 0 ? 0 : std::exp(-dt * speed / length);
        const Vector3d sample(normal(rng), normal(rng), normal(rng));
        gust = a * gust + sigma * std::sqrt(1 - a*a) * sample;
        ramp = std::min(1., ramp + dt / 5.);
        const auto velocity = ramp * (Vector3d(0, -speed, 0) + gust);
        ecm.SetComponentData<c::WorldLinearVelocity>(wind, velocity);

        // Only links explicitly opting into wind. Simple reference drag, Cd*A = 0.05 m².
        ecm.Each<c::Link, c::WindMode>([&](Entity id, const auto *, const auto *mode) {
            if (!mode->Data()) return true;
            Link link(id);
            auto v = link.WorldLinearVelocity(ecm);
            if (!v) link.EnableVelocityChecks(ecm, true);
            else {
                const auto relative = velocity - *v;
                link.AddWorldForce(ecm, (0.5 * 1.225 * 0.05 * relative.Length()) * relative);
            }
            return true;
        });

        // Slow the tracers for legibility. Never use their display speed for forces.
        travel += -velocity.Y() * dt;
        for (const auto &marker : markers) {
            auto p = marker.origin;
            if (marker.rotor) {
                p.Rot().SetFromEuler(0, travel * 1.9, 0);
            } else {
                // Markers are laid out over a 3 m span starting at the outlet.
                const double phase = outlet - p.Pos().Y();
                p.Pos().Y() = outlet - std::fmod(travel * .20 + phase, 3.);
                p.Pos().Z() += .055 * velocity.Z();
                p.Rot().SetFromEuler(-std::atan2(velocity.Z(), -velocity.Y()), 0,
                              std::atan2(velocity.X(), -velocity.Y()));
            }
            Model(marker.id).SetWorldPoseCmd(ecm, p);
        }
        if (info.iterations % 10 == 0 && log) {
            log << std::chrono::duration<double>(info.simTime).count() << ',' << ramp << ','
                << velocity.X() << ',' << velocity.Y() << ',' << velocity.Z() << '\n';
            if (info.iterations % 250 == 0) log.flush();
        }
    }
};
}
GZ_ADD_PLUGIN(w2::Crosswind, gz::sim::System, gz::sim::ISystemConfigure,
              gz::sim::ISystemPreUpdate, gz::sim::ISystemReset)
GZ_ADD_PLUGIN_ALIAS(w2::Crosswind, "w2::Crosswind")
