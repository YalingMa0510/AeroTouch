#pragma once
#include <algorithm>
#include <cmath>

namespace friction {
// The valve is driven through solver contact constraints. Finite torsional
// deformation carries static load. Sliding friction alternates with sticking
// on arrest or reversal, with no dependence on target or trajectory.
struct Valve {
    double rest = 0, direction = 0;
    double step(double angle, double rate, double start, double running) {
        if (direction && rate*direction <= 0) {
            rest = angle;
            direction = 0;
        }
        if (!direction) {
            const double demand = 350.*(angle-rest);
            if (std::abs(demand) <= start)
                return -std::clamp(demand + 2.4*rate, -start, start);
            direction = std::copysign(1., demand);
            // Last static sample reaches the specified breakaway torque.
            return -direction*start;
        }
        return -direction*running;
    }
};

// Four opposed compliant pads. Use only the balanced force of each pair.
struct Grip {
    double mu, radius, setback, k, stroke, wrist, nominal;
    double capacity(double dx,double dy,double dz) const {
        const double R0=std::sqrt(radius*radius-setback*setback);
        const double R=std::sqrt(std::max(0.,radius*radius-(dx-setback)*(dx-setback)));
        const double preload=nominal/(4*mu*R0*k);
        const double compression=preload+R-R0;
        auto pair=[&](double x){return 2*k*std::clamp(compression-std::abs(x),0.,stroke);};
        return std::min(wrist,mu*R*(pair(dy)+pair(dz)));
    }
};

// The thread advances only after an actual breakaway load. A rotating body
// at initial capture is braked, never taken as proof of breakaway.
struct Thread {
    bool sliding=false;
    double step(double drive,double rate,double dt,double start,double running) {
        constexpr double inertia=.000135;
        const double stop=drive+inertia*rate/dt;
        if(sliding && (std::abs(stop)<=running || rate*stop<=0))sliding=false;
        if(!sliding && std::abs(drive)>start)sliding=true;
        const double bound=sliding ? running : start;
        return -std::clamp(stop,-bound,bound);
    }
};
}
