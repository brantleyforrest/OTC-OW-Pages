[Previous chapter](chapter-09.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-11.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 10. Propagation services: requesting and storing spacecraft states

The propagators in Sections 8 and 9 calculate how a spacecraft moves over a time interval. The propagation service is the interface that allows other software to request those states without having to manage integration or storage itself. The propagation service copies the initial position, velocity, time and physical/numerical settings. The epoch and physical model are explicit inputs. In automatic mode it selects Cowell when any perturbation is enabled and Kepler otherwise. A caller can explicitly select `kepler`, `elliptical`, `universal` or `cowell`; specifying a perturbation with a Kepler method is rejected. Cowell uses RK4 or PD78. The Kepler dispatcher uses Equation (65); an elliptical request can fall back to universal variables near the parabolic limit. Direct queries use the initial state unless the spherical guard requires shorter analytical arcs. Sampled queries store their own nodes; this does not change the physical model, although the numerical errors can differ.

### 10.1 Choosing where to calculate samples

A visualization often requests thousands of spacecraft positions. Recalculating the entire orbit for every request can be expensive. For Cowell propagation, the service can store position, velocity and acceleration at selected times. These stored states are called *nodes*. The service calculates new nodes only when it needs to extend the stored trajectory.

The sampling interval is chosen using the local time scale from Equation (83). Smaller radii and higher speeds generally require more closely spaced samples. In the following equation, $`h_s`$ is the sample interval in seconds, $`h_{\max}`$ is an optional upper limit in seconds (infinity by default), and $`N_s`$ is the nominal number of samples per circular orbit (192 by default, at least 16). The radius $`r`$ is in km, the speed $`v`$ is in km/s, and $`\mu`$ is in km³/s². At zero speed the second time scale is treated as effectively infinite. On a circular orbit, the uncapped interval is one period divided by the sampling density. The actual number of samples in an elliptical orbit differs.

<!-- @eq SVC-001 -->
```math
h_s=\min\left(h_{\max},\frac{2\pi}{N_s}\min\left(\sqrt{\frac{r^3}{\mu}},\frac{r}{v}\right)\right) \tag{87}
```

**Implementation Reference — SVC-001, Equation (87).** `math/propagation/propagate.mjs::trajectorySampleStep` (lines 17–23). Resolution heuristic verified for circular and high-speed cases; no global error bound. **Status:** Confirmed Correct (stated scope; portable implementation). The application cache uses a different radius-only interval, documented in Equation (209); it is not equivalent to Equation (87).

### 10.2 Finding the surrounding samples

Store forward and backward nodes separately. In either list, the distance in time from the initial state grows as new nodes are added. The sign $`d`$ is +1 for forward propagation and -1 for backward propagation. Each node has a time $`t_i`$ in seconds from the base epoch. For a requested time $`t`$ between two nodes, find the indices that satisfy the following condition. Binary search repeatedly halves the range of possible indices. A request exactly at a stored node returns that node; the service never extrapolates beyond the stored interval.

<!-- @eq SVC-002 -->
```math
d t_i\le d t\le d t_{i+1},\qquad d\in\{-1,+1\} \tag{88}
```

**Implementation Reference — SVC-002, Equation (88).** `math/propagation/propagate.mjs::sampleBracket` (lines 26–34). Verified exact nodes, positive/negative bracketing and rejection of extrapolation. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::cowell` (lines 82–109).

### 10.3 Using the correct time for the force model

The base epoch is supplied explicitly as a POSIX UTC timestamp in milliseconds (or converted from a supported date format by the time module). The state time $`t`$ is in seconds from that epoch and may be negative. Convert it to the absolute epoch in milliseconds before evaluating time-dependent accelerations. The base epoch is $`T_{\mathrm{base}}`$, and $`T_{\mathrm{ms}}(t)`$ is the actual epoch of the state. The factor 1000 converts seconds to milliseconds. Equation (89) follows the time convention in Section 5; it does not introduce leap-second or precision Earth-orientation corrections.

<!-- @eq SVC-003 -->
```math
T_{\mathrm{ms}}(t)=T_{\mathrm{base}}+1000t \tag{89}
```

**Implementation Reference — SVC-003, Equation (89).** `math/propagation/propagate.mjs::createPropagationService` (lines 44–64). Explicit base epoch verified with time-dependent sectoral gravity. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::gridFor` (lines 42–58).

### 10.4 Checking whether a Kepler orbit can approach a protected radius

A point-mass gravitational model does not know the physical size of a planet. The caller can specify a positive minimum radius $`R_{\min}`$ in km, representing a spherical exclusion surface. This is not an ellipsoid or an atmospheric reentry model. The default is zero, which imposes no positive physical surface. The initial position must lie outside the selected radius.

For a nonradial two-body trajectory, the smallest possible radius is the periapsis radius $`r_p`$ in km. Substitute true anomaly zero into Equation (46) to obtain the following expression, where $`p`$ is the semilatus rectum in km and $`e`$ is eccentricity. If the orbit remains above the specified sphere, direct analytical propagation is sufficient. The implementation uses a relative margin of $`10^{-10}`$ in this screening decision and does not use the screening shortcut for unresolved orbital planes. Otherwise it limits the length of each analytical propagation interval to approach the surface conservatively.

<!-- @eq SVC-004 -->
```math
r_p=\frac{p}{1+e} \tag{90}
```

**Implementation Reference — SVC-004, Equation (90).** `math/propagation/propagate.mjs::createPropagationService` (lines 65–75). Verified safe and intersecting conic cases; floating-point margin is heuristic, not a formal certificate. **Status:** Confirmed Correct (stated scope; portable implementation).

Outside a sphere, a two-body spacecraft has a finite upper speed bound. From energy conservation (Equation (39)), speed squared equals the initial speed squared plus twice the gravitational parameter times the difference between the inverse current and initial radii. If the current radius is at least $`R_{\min}`$, discard the negative contribution from the initial radius and replace the inverse current radius with the inverse minimum radius. This gives a conservative upper speed $`V_b`$ in km/s; $`v_0`$ is the initial speed in km/s. This bound applies in either direction of time for the point-mass two-body model. It is not a bound on general perturbed motion.

<!-- @eq SVC-005 -->
```math
V_b=\sqrt{v_0^2+\frac{2\mu}{R_{\min}}} \tag{91}
```

**Implementation Reference — SVC-005, Equation (91).** `math/propagation/propagate.mjs::createPropagationService` (lines 65–75). Derived from two-body energy; valid outside a positive sphere in point-mass motion. **Status:** Confirmed Correct (stated scope; portable implementation).

### 10.5 Advancing from a known state

Each propagation call begins with a known position and velocity at time $`t_{\mathrm{node}}`$ in seconds. Subtract that time from the requested time $`t_{\mathrm{request}}`$ to obtain the signed propagation interval. A negative interval moves the solution backward. A zero interval returns the same state. The service calls the selected propagator using the absolute epoch of the starting node from Equation (89), not the epoch of the final request.

<!-- @eq SVC-006 -->
```math
\Delta t=t_{\mathrm{request}}-t_{\mathrm{node}} \tag{92}
```

**Implementation Reference — SVC-006, Equation (92).** `math/propagation/propagate.mjs::advance` (lines 82–93). Verified with forward/backward cases, nonzero anchor time and failure metadata. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::stateAt` (lines 121–127).

### 10.6 Limiting the analytical step near a physical surface

Outside the sphere, the difference between the current radius and minimum radius is the radial clearance. To reach the sphere the spacecraft must travel at least that far. Its path length cannot exceed the speed bound times the elapsed time while it remains outside the sphere. Choosing at most half the clearance divided by the speed bound therefore gives a conservative step in exact arithmetic. The actual guarded interval $`h_g`$ in seconds is also limited by the sampling interval from Equation (87).

<!-- @eq SVC-007 -->
```math
h_g=\min\left(h_s,\frac{r-R_{\min}}{2V_b}\right) \tag{93}
```

**Implementation Reference — SVC-007, Equation (93).** `math/propagation/propagate.mjs::cached` (lines 98–124). Independent DOP853 radius events for six controlled cases; approximate last exterior state, not exact event time. **Status:** Confirmed Correct (stated scope; portable implementation).

Stop when the clearance falls to the configured tolerance (default $`10^{-6}`$ km, or 1 mm), or a resource/numerical limit prevents further progress. A surface-proximity stop is not an exact collision time: a tangential or outward-moving state very close to the surface can also stop. In the tested inbound examples the returned state is just outside the surface, but finite-precision arithmetic does not provide a formal no-crossing certificate. A guarded Kepler query does not use interpolation. For Cowell propagation with a positive minimum radius, the stepper and interpolation service apply the sufficient exterior test in Equations (206)–(207), subdividing uncertain trials or using direct propagation. The test protects the interpolant, not the exact differential-equation solution; it can stop conservatively and does not locate eclipse events. `minRadius=0` retains the point-mass singularity checks; radial Kepler collision is handled by Equation (57).

### 10.7 Obtaining the requested state and acceleration

For sampled Cowell motion, use the quintic polynomial in Equations (16)–(18) between the surrounding nodes. Call the interpolated position $`\mathbf r_H`$ in km and velocity $`\mathbf v_H`$ in km/s. Its second derivative $`\mathbf a_H`$ in km/s² is the acceleration of the interpolation curve, not necessarily the acceleration given by the physical force model. The service evaluates the total enabled acceleration from Equation (82) at the returned state and its actual epoch. The returned `a` field contains this physical acceleration; `polynomialAcceleration` separately contains the interpolated second derivative when interpolation was used. This distinction matters when building a rotating relative-motion frame using Equation (35).

<!-- @eq SVC-008 -->
```math
\mathbf a_{\mathrm{force}}=\mathbf a_{\mathrm{total}}(\mathbf r_H,\mathbf v_H,T_{\mathrm{ms}}(t)),\qquad \mathbf a_H=\frac{d^2\mathbf r_H}{dt^2} \tag{94}
```

**Implementation Reference — SVC-008, Equation (94).** `math/propagation/propagate.mjs::node` (lines 59–60); `math/propagation/propagate.mjs::cached` (lines 98–135). Verified against independent acceleration fixtures and derivative consistency; polynomial and physical accelerations are separately exposed. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::hermite` (lines 78–81).

A cache belongs to one copied initial state and one configuration. Changing the initial state or force settings requires a new service. Arrays returned to the caller are copies; mutating them does not modify stored nodes. A sample budget limits storage to 20,000 nodes in each direction by default, including the initial node. The caller can set a different budget, change the sample spacing, clear the cache or request direct propagation. The service maintains the supplied order of trajectory times, including repeated or negative requests. Interpolation error is not automatically bounded by the integrator tolerance; check representative arcs and use tighter spacing or direct propagation when necessary. Each sampled segment also restarts the numerical integration; in particular, RK4 has a fixed nominal step *within* a segment, not necessarily the same step over all segments. Backward integration with dissipative forces is a mathematical reversal of the modeled differential equation, not a guarantee of reliable historical reconstruction.

**Failure handling.** If a propagation attempt reports a numerical `RangeError`, the service returns `status: stopped`, a reason, and the last available state with its actual time `t` and epoch `epochMs`; the requested time is separately stored in `requestedT`. For Cowell this can be the last accepted internal step, not just the last cached node. An invalid input or other exception is not silently treated as a successful trajectory. An attempted speculative node beyond the query may fail even when the requested time is reachable; in that case the service tries direct propagation to the actual query. The forward and backward lists are separate and failed extensions do not poison either list. A caller must inspect `status` before using the state, especially before forming simultaneous relative states. `method` records the selected propagation method, `formulation` identifies the actual analytical formulation when available, and `solver` identifies the numerical integrator.

[Previous chapter](chapter-09.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-11.md)
