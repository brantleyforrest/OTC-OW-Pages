[Previous chapter](chapter-12.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-14.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 13. Relative-motion maneuver planning

A relative maneuver changes the chase velocity while the reference spacecraft continues along its orbit. The CW solution in Section 11 predicts motion in rectilinear RIC. Its applicability requires a circular unperturbed reference and small relative separation. A CW plan can be evaluated using independently propagated inertial trajectories; the difference between them measures physical approximation error in addition to numerical error.

### 13.1 Waypoint targeting and velocity matching

A waypoint specifies a desired relative position at a specified time. Use the position blocks of the state-transition matrix to find the departure velocity required to reach it (Equation (101)). Let $`\mathbf u^-`$ be the current relative velocity, $`\mathbf u_d`$ the solved departure velocity, $`\mathbf u_a`$ the predicted arrival velocity, and $`\mathbf u_f`$ the desired final velocity. The latter is optional. All velocities are km/s in rectilinear RIC. An arrival impulse can match velocity without changing the arrival position.

<!-- @eq RMV-001 -->
```math
\Delta\mathbf u_d=\mathbf u_d-\mathbf u^-,\qquad \mathbf s_a=\Phi(t_f)\begin{bmatrix}\vec{\rho}_0\\\mathbf u_d\end{bmatrix},\qquad \Delta\mathbf u_a=\mathbf u_f-\mathbf u_a \tag{150}
```

**Implementation Reference — RMV-001, Equation (150).** `math/relative-motion/maneuvers.mjs::planCwLeg` (lines 10–19). Requires a unique targeting solution and verifies the calculated position residual (default 0.01 mm). If no final velocity is requested, no arrival impulse is applied. The result contains both before/after relative states. **Status:** Confirmed Correct (stated mathematical and test scope).

To visit several waypoints, use the actual calculated arrival state as the initial state of the next leg. The outgoing burn changes the arrival velocity to the next departure velocity. If the last waypoint includes a desired velocity, add the final matching burn. The flight time is the sum of the coast intervals.

<!-- @eq RMV-002 -->
```math
t_j=\sum_{k\lt j}\tau_k,\qquad
\Delta V=\sum_j\lVert\Delta\mathbf u_j\rVert
\tag{151}
```

**Implementation Reference — RMV-002, Equation (151).** `math/relative-motion/maneuvers.mjs::planCwWaypoints` (lines 21–31). Each coast interval tau is positive; the plan starts at elapsed time zero. Stops at a singular or inaccurate leg; does not overwrite achieved positions. Final arrival velocity matching is optional. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.2 RMOE maneuver design and natural motion

The RMOEs in Section 11 define a relative orbit's center, size, drift and phase. To change from one relative orbit to another with a single burn, their positions must coincide at the burn time. Evaluate the desired RMOE state using Equation (113) and subtract the original velocity. Recompute the new RMOEs from the actual post-burn state using Equation (112). This method works at any phase where the two relative trajectories meet; the simple special-phase rules of Equation (119) are not required.

<!-- @eq RMV-003 -->
```math
\Delta\mathbf u=\mathbf u_{RMOE}-\mathbf u^-,\qquad \|\vec{\rho}_{RMOE}-\vec{\rho}^-\|\leq\varepsilon_r \tag{152}
```

**Implementation Reference — RMV-003, Equation (152).** `math/relative-motion/maneuvers.mjs::planRmoeImpulse` (lines 33–39). Rejects incompatible positions; returns achieved modal elements. A bounded natural motion circumnavigation has zero radial center and no secular in-track drift under ideal CW dynamics. Its entry burn can be designed by this same relation. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.3 Periodic and forced relative trajectories

A repeating waypoint path is formed by joining successive waypoints with CW coasts, including the last waypoint back to the first. First calculate the velocity arriving at the initial point from the final leg. This is the starting pre-burn velocity. At each waypoint, turn the incoming velocity into the departure velocity for the next leg. The cycle repeats if both position and velocity return to the initial pre-burn state. The closure residual below measures the velocity mismatch; each waypoint position is already checked by the leg targeting routine. Entry into the periodic trajectory is a separate maneuver and is not included in its per-cycle cost.

<!-- @eq RMV-004 -->
```math
\varepsilon_{cycle}=\|\mathbf u_{end}^- -\mathbf u_{start}^-\| \tag{153}
```

**Implementation Reference — RMV-004, Equation (153).** `math/relative-motion/maneuvers.mjs::periodicCwWaypoints` (lines 41–50). Returns calculated closure error and the total cost per lap. Periodicity is accepted only when residuals meet the caller’s mission tolerances; no continuous clearance guarantee. **Status:** Confirmed Correct (stated mathematical and test scope).

A forced circle places N waypoints on a circle of radius b (km) in the R–I plane. The first point is on the negative radial axis, and successive points advance toward positive in-track. Equal coast durations divide a prescribed lap time. The trajectory between points is a CW coast, not an exact circular arc.

<!-- @eq RMV-005 -->
```math
\vec{\rho}_j=[-b\cos(2\pi j/N),\ b\sin(2\pi j/N),\ 0]^T,\quad \tau=T_{lap}/N \tag{154}
```

**Implementation Reference — RMV-005, Equation (154).** `math/relative-motion/maneuvers.mjs::forcedCwCircle` (lines 51–56). Requires at least three waypoints and positive radius and lap duration. Uses the periodic waypoint planner. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::forcedCircle` (lines 57–66).

A teardrop hold is a special periodic path with a single waypoint. Find a departure velocity that returns to that same point after a specified coast duration, then repeat the departure velocity by burning at the waypoint. A particular time and position may not yield a unique CW solution.

<!-- @eq RMV-006 -->
```math
\vec{\rho}_f=\vec{\rho}_0,\qquad \Delta\mathbf u=\mathbf u_d-\mathbf u_a \tag{155}
```

**Implementation Reference — RMV-006, Equation (155).** `math/relative-motion/maneuvers.mjs::teardropCwHold` (lines 57–60). Calls the periodic waypoint planner with one waypoint and one coast duration. Its shape depends on the initial point and chosen duration; the name does not imply a universal shape. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::teardropHold` (lines 69–74).

### 13.4 Nonlinear replay of relative burn plans

A relative plan can be executed in the physical inertial frame without using CW to propagate either spacecraft. At each burn time, independently propagate the target to obtain its actual RIC basis. Rotate the prescribed target-RIC increment into ECI using Equation (131) and apply the impulse to the chase. Propagate the chase using its own force model between impulses. Finally, subtract the simultaneous inertial states and transform into relative position and velocity using Equation (36). The instantaneous target acceleration is included in the velocity transformation. In this case the target-RIC axes need not equal the chase's own RIC axes.

<!-- @eq RMV-007 -->
```math
\Delta\mathbf v_{C,j}=Q_T(t_j)^T\Delta\mathbf u_j,\qquad \vec{\rho}=Q_T(\mathbf r_C-\mathbf r_T),\quad \dot{\vec{\rho}}=Q_T(\mathbf v_C-\mathbf v_T)-\vec{\varpi}_T\times\vec{\rho} \tag{156}
```

**Implementation Reference — RMV-007, Equation (156).** `math/relative-motion/maneuvers.mjs::executeRelativeManeuvers` (lines 63–74). Requires matching initial time, central gravitational parameter and absolute epoch. Uses independent target and chase services and reports achieved relative state, not the planned CW endpoint. Burn times are absolute on the common elapsed-time axis. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.5 Applicability and verification

CW waypoint velocities are independently checked using a matrix exponential. The natural motion and periodic plans are checked for closure, and the nonlinear replay is checked for target-frame consistency and small-separation agreement. A periodic or rendezvous plan does not establish continuous keep-out-zone clearance. Nonlinear correction of the planned impulses is a distinct optimization problem.

[Previous chapter](chapter-12.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-14.md)
