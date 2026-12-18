[Previous chapter](chapter-11.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-13.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 12. Orbital maneuvers, transfers and inertial rendezvous

A maneuver changes the spacecraft's velocity. After the maneuver, the spacecraft follows a different orbit under the selected force model. This chapter uses impulsive maneuvers: the burn takes no time, and the position is unchanged while the velocity changes. The approximation is useful when burn duration is short compared with the time over which the orbit changes substantially. It does not describe the motion during a finite thrust arc.

### 12.1 Arbitrary three-dimensional velocity changes

Let $`\mathbf r^-`$ and $`\mathbf v^-`$ be the position (km) and velocity (km/s) immediately before a burn. Superscript + denotes the instant after the burn. Specify the change in velocity $`\Delta\mathbf v`$ in ECI, or specify the three components along the pre-burn RIC axes. The RIC frame may be attached to the maneuvering spacecraft or to a separate spacecraft at the same time. Use the rotation matrix Q of Equation (34), whose rows are the reference's radial, in-track and cross-track unit vectors. The transpose changes the components from RIC to ECI. Unlike a rotating position derivative, an instantaneous change in velocity at a fixed position needs no angular-velocity transport term: that term cancels when the before and after velocities are subtracted. The RIC axes are held fixed during this instantaneous operation.

<!-- @eq MAN-001 -->
```math
\mathbf r^+=\mathbf r^-,\qquad \mathbf v^+=\mathbf v^-+\Delta\mathbf v_{ECI},\qquad \Delta\mathbf v_{ECI}=Q^T\Delta\mathbf v_{RIC} \tag{131}
```

**Implementation Reference — MAN-001, Equation (131).** `math/maneuvers/maneuvers.mjs::applyImpulse` (lines 12–22). Uses the pre-burn basis, adds the velocity increment and recomputes the complete orbital elements using Equations (38)–(48). ECI impulses also work when the initial orbit has no defined RIC plane. **Status:** Confirmed Correct (stated mathematical and test scope).

A positive radial component pushes away from the central body. A positive in-track component pushes perpendicular to the radius in the direction of orbital motion. A positive cross-track component pushes along the angular momentum direction. In an eccentric orbit, the in-track axis is not generally parallel to velocity; a strictly prograde burn uses the unit velocity vector instead. The user may combine all three components without being limited to these named directions.

To understand why a burn changes the orbit, subtract the original specific energy from the new one. The potential energy is unchanged because the position is unchanged. Expanding the squared new speed produces a term linear in the velocity increment and a term quadratic in it. Angular momentum follows directly by expanding the cross product.

<!-- @eq MAN-002 -->
```math
\Delta\epsilon=\mathbf v^-\cdot\Delta\mathbf v+\tfrac12\Delta\mathbf v\cdot\Delta\mathbf v,\qquad \Delta\mathbf h=\mathbf r^-\times\Delta\mathbf v \tag{132}
```

**Implementation Reference — MAN-002, Equation (132).** `math/maneuvers/maneuvers.mjs::applyImpulse` (lines 12–22). Reports energy change in km²/s² and angular momentum change in km²/s. The post-burn elements are recomputed, not obtained by adding approximate element increments. **Status:** Confirmed Correct (stated mathematical and test scope).

The new energy determines whether the osculating orbit is bound, parabolic or hyperbolic. If the burn removes all transverse velocity, the result is a radial orbit with no defined orbital plane. Even a large burn can be handled by the Cartesian update; the appropriate conic propagation method must then be selected. A mathematically valid orbit can still intersect a planetary surface, so propagation must separately enforce physical constraints.

### 12.2 Gauss variational equations

The Gauss equations describe how each orbital element responds to a small acceleration in a specified direction. They are useful for planning a maneuver: for example, determining whether a radial or in-track impulse is more effective at changing eccentricity at a particular point in the orbit. Unlike Equation (131), they are a local, first-order description when applied to a finite impulsive burn.

Let R, T and N denote the radial, in-track (transverse) and normal components of the applied acceleration (km/s²). These components are measured in the maneuvering spacecraft's own instantaneous orbital frame. Let r be its radius (km), h the magnitude of its specific angular momentum (km²/s), p the semilatus rectum (km), a the semimajor axis (km), e the eccentricity, i the inclination, $`\Omega`$ the right ascension of the ascending node, $`\omega`$ the argument of periapsis, and $`\nu`$ the true anomaly (all angles in radians). The argument of latitude is $`u=\omega+\nu`$.

To derive the first three relationships, differentiate $`p=h^2/\mu`$, $`a=-\mu/(2\epsilon)`$ and $`e^2=1+2\epsilon h^2/\mu^2`$. The perturbing acceleration changes angular momentum at the rate $`\dot{\mathbf h}=\mathbf r\times\mathbf a_p`$, so $`\dot h=rT`$. Energy changes at the rate $`\dot\epsilon=\mathbf v\cdot\mathbf a_p`$. From the perifocal velocity in Equation (47), the radial speed is $`\mu e\sin\nu/h`$ and the transverse speed is $`h/r`$. Substitute these into the energy derivative. The derivative of eccentricity then follows by substituting both invariant derivatives and using $`p/r=1+e\cos\nu`$.

<!-- @eq MAN-003 -->
```math
\begin{aligned}\dot p&=\frac{2pr}{h}T,\\\dot a&=\frac{2a^2}{h}\left(e\sin\nu\,R+\frac{p}{r}T\right),\\\dot e&=\frac{p\sin\nu\,R+[(p+r)\cos\nu+re]T}{h}.\end{aligned} \tag{133}
```

**Implementation Reference — MAN-003, Equation (133).** `math/maneuvers/maneuvers.mjs::gaussVariation` (lines 25–36). Returns the contribution from the applied acceleration to the rates. When inputs are small velocity increments instead, the same map returns first-order element changes. **Status:** Confirmed Correct (stated mathematical and test scope).

A normal acceleration tilts the angular momentum vector. Its derivative has a component $`-rN\hat{\mathbf I}`$ perpendicular to the plane normal. Project this direction onto the two directions associated with changing inclination and node longitude. Their scale factors are 1 and $`\sin i`$, respectively. This gives the first two angular rates below.

For the in-plane periapsis rotation, differentiate the eccentricity vector of Equation (40) using the perturbing acceleration. The derivative due to the applied acceleration is $`(\mathbf a_p\times\mathbf h+\mathbf v\times(\mathbf r\times\mathbf a_p))/\mu`$. Project onto the direction in the orbital plane perpendicular to the eccentricity vector and divide by its magnitude e. The resulting rotation rate is g below. Since the node also rotates, subtract its projection along the orbital normal, $`\dot\Omega\cos i`$, to obtain the argument-of-periapsis rate. At a fixed position, rotating the eccentricity direction changes true anomaly by the opposite angle. The full continuous true-anomaly rate also contains the ordinary two-body rate $`h/r^2`$, which is not a maneuver-induced change.

<!-- @eq MAN-004 -->
```math
\begin{aligned}\dot i&=\frac{r\cos u}{h}N,\qquad \dot\Omega=\frac{r\sin u}{h\sin i}N,\\g&=\frac{-p\cos\nu\,R+(p+r)\sin\nu\,T}{he},\\\dot\omega&=g-\cos i\,\dot\Omega,\qquad \dot\nu_{p}=-g.\end{aligned} \tag{134}
```

**Implementation Reference — MAN-004, Equation (134).** `math/maneuvers/maneuvers.mjs::gaussVariation` (lines 25–36). Classical elements require a resolved nonradial, noncircular, nonequatorial, nonparabolic state. The implementation rejects eccentricity or absolute sine of inclination below 1e-8, and unresolved semimajor axis. Near these limits the map may still be poorly conditioned. **Status:** Confirmed Correct (stated mathematical and test scope).

When applying these formulas to an ideal small impulse, replace the acceleration components R, T, N with the corresponding velocity increments in km/s. The rates become estimates of changes in the elements. The estimate neglects the variation of the coefficients during the change. It is not an exact finite-burn update. Use Equation (131) to obtain the actual resulting orbit, especially near circular, equatorial or parabolic states.

### 12.3 Target orbit and plane changes

A single impulse cannot move the spacecraft to another position. If the desired orbit is known, reconstruct its position and velocity at the desired true anomaly using Equations (46)–(48). The desired position must coincide with the current position within the specified numerical tolerance. The velocity difference is the required impulse.

<!-- @eq MAN-005 -->
```math
\Delta\mathbf v=\mathbf v_{desired}-\mathbf v^-,\qquad \|\mathbf r_{desired}-\mathbf r^-\|\leq\varepsilon_r \tag{135}
```

**Implementation Reference — MAN-005, Equation (135).** `math/maneuvers/maneuvers.mjs::targetOrbitImpulse` (lines 38–43). Checks position compatibility (default 1 mm) before applying the velocity difference. A nonzero position tolerance allows an approximate geometric match; the actual post-burn position remains unchanged. **Status:** Confirmed Correct (stated mathematical and test scope).

For a pure plane change, choose the desired unit angular momentum direction $`\hat{\mathbf h}_d`$. The radius direction $`\hat{\mathbf R}`$ must lie in both planes; the burn therefore occurs on the intersection line of the planes. The original radial speed $`v_R`$ remains unchanged, and the new transverse direction is perpendicular to both the desired normal and the radius. Let $`v_I`$ be the original positive transverse speed.

<!-- @eq MAN-006 -->
```math
\mathbf v^+=v_R\hat{\mathbf R}+v_I\frac{\hat{\mathbf h}_d\times\hat{\mathbf R}}{\|\hat{\mathbf h}_d\times\hat{\mathbf R}\|},\qquad \Delta\mathbf v=\mathbf v^+-\mathbf v^- \tag{136}
```

**Implementation Reference — MAN-006, Equation (136).** `math/maneuvers/maneuvers.mjs::planeChangeImpulse` (lines 45–52). Rejects a desired plane that does not contain the current position within a dimensionless dot-product tolerance of 1e-12. Preserves radial and transverse speed; the normalized cross product defines the actual plane to numerical tolerance. **Status:** Confirmed Correct (stated mathematical and test scope).

Inclination changes and changes in node longitude are special cases of plane changes. The angle between two unit plane normals can be calculated with their dot product and cross product. A change in node longitude alone is not generally the same as the angle between the two planes. If the two velocity vectors have magnitudes $`v_1,v_2`$ and angle $`\beta`$ between them, the law of cosines gives the impulse magnitude. Rearranging the squared magnitude with $`1-\cos\beta=2\sin^2(\beta/2)`$ avoids cancellation for small angles. For equal speeds it reduces to the familiar $`2v_1\sin(\beta/2)`$.

<!-- @eq MAN-007 -->
```math
\|\Delta\mathbf v\|=\sqrt{(v_2-v_1)^2+4v_1v_2\sin^2(\beta/2)} \tag{137}
```

**Implementation Reference — MAN-007, Equation (137).** `math/maneuvers/maneuvers.mjs::combinedBurnMagnitude` (lines 53–57). Speeds in km/s; angle in [0, pi] rad. This is the angle between velocities, not necessarily the plane angle for eccentric motion with nonzero radial velocity. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombined` (lines 130–157). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveInclinationChange` (lines 139–190); `study/test-1-practice/test-1-practice-math.js::solvePolarRaanChange` (lines 193–245); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::planeChangeDv / combinedBurnDv` (lines 160–163).

### 12.4 Hohmann transfers

A Hohmann transfer joins two circular orbits with an ellipse tangent to both. Its departure and arrival points are opposite each other. The two radii $`r_1,r_2`$ are the transfer ellipse's apsides, so their average is the transfer semimajor axis $`a_t`$. From the two-body energy equation, speed at radius r is $`\sqrt{\mu(2/r-1/a_t)}`$. The flight time is half of the ellipse's orbital period. The departure and arrival circular speeds are $`v_1,v_2`$; the transfer speeds are $`v_{t1},v_{t2}`$.

<!-- @eq MAN-008 -->
```math
\begin{aligned}a_t&=(r_1+r_2)/2,\qquad t_f=\pi\sqrt{a_t^3/\mu},\\v_j&=\sqrt{\mu/r_j},\qquad v_{tj}=\sqrt{\mu(2/r_j-1/a_t)},\quad j=1,2.\end{aligned} \tag{138}
```

**Implementation Reference — MAN-008, Equation (138).** `math/maneuvers/maneuvers.mjs::hohmannTransfer` (lines 58–65). Evaluates equivalent scaled transfer-speed formulas; all radii are km, speeds km/s and time s. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveHohmann` (lines 15–18). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveHohmann` (lines 130–136); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250).

<!-- @eq MAN-009 -->
```math
\Delta v_1=v_{t1}-v_1,\quad \Delta v_2=v_2-v_{t2},\quad \Delta V=|\Delta v_1|+|\Delta v_2| \tag{139}
```

**Implementation Reference — MAN-009, Equation (139).** `math/maneuvers/maneuvers.mjs::hohmannTransfer` (lines 58–65). Positive is transverse/prograde for circular or tangential apsis motion; negative is retrograde. The total cost is the sum of magnitudes. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveHohmann` (lines 15–18). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveHohmann` (lines 130–136); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250).

Raising an orbit takes two positive tangential impulses; lowering an orbit takes two negative ones. Hohmann transfers assume an unperturbed point-mass gravity field, instantaneous burns and circular endpoints. The formula is not a general solution for arbitrary transfer positions or flight times. At an apsis, a tangential burn can also circularize a noncircular orbit: set the velocity to the local circular speed in the intended orbital plane, using Equation (135) for the general velocity-difference operation.

### 12.5 Inertial rendezvous timing

A transfer changes orbits. A rendezvous also requires the two spacecraft to arrive at the same location at the same time with matching velocity. Let the phase $`\phi`$ be the chase's angular position minus the target's angular position, measured in the direction of motion. Positive means the chase is ahead. For circular orbits, the mean motions are $`n_c`$ and $`n_t`$ in rad/s. During the transfer, the chase moves pi radians and the target moves $`n_t t_f`$. The initial phase at departure must therefore satisfy the first equation below. Before departure, the phase changes at the difference in the two mean motions. Solve that linear relationship for the earliest nonnegative waiting time. The wrap function is the positive remainder defined in Equation (12).

<!-- @eq MAN-010 -->
```math
\begin{aligned}\phi_d&=\mathrm{wrap}(n_t t_f-\pi,2\pi),\quad q=n_c-n_t,\\t_w&=\frac{\mathrm{wrap}(\mathrm{sign}(q)(\phi_d-\phi),2\pi)}{|q|},\quad t_a=t_w+t_f.\end{aligned} \tag{140}
```

**Implementation Reference — MAN-010, Equation (140).** `math/maneuvers/maneuvers.mjs::circularRendezvousTiming` (lines 195–202). `math/maneuvers/maneuvers.mjs::rendezvousPhaseTiming` (lines 177–189). Shared mathematical operation. `math/maneuvers/maneuvers.mjs::coplanarRendezvous` (lines 67–73). Equal or numerically indistinguishable angular rates return a same-rate diagnostic; no finite wait is inferred. Applies to same-direction coplanar circular orbits. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoplanar` (lines 503–608). Additional audited callers: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::departureAngle / targetAngleAtDeparture` (lines 411–412).

When both spacecraft are on the same circular orbit, their phase does not change naturally. A phasing maneuver temporarily changes the chase orbital period. The chase completes k revolutions on a tangent ellipse and returns to the departure point. The target must move through $`2\pi k+\phi`$ during this time, so the phasing period follows by dividing by k and the target's angular rate. Choose the signed phase in the interval (-pi, pi]. Other choices of complete target revolutions can produce other phasing solutions.

<!-- @eq MAN-011 -->
```math
P_p=\frac{2\pi+\phi/k}{n_t},\qquad t_f=kP_p,\qquad a_p=\sqrt[3]{\mu(P_p/2\pi)^2},\qquad r_p=\min(r,2a_p-r) \tag{141}
```

**Implementation Reference — MAN-011, Equation (141).** `math/maneuvers/maneuvers.mjs::coorbitalPhasing` (lines 75–84). k is a positive integer. Rejects a phasing orbit whose periapsis is at or below the specified minimum radius. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoOrbital` (lines 255–373). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoOrbital` (lines 613–729).

<!-- @eq MAN-012 -->
```math
v_p=\sqrt{\mu(2/r-1/a_p)},\quad \Delta v_1=v_p-\sqrt{\mu/r},\quad \Delta v_2=-\Delta v_1,\quad \Delta V=2|\Delta v_1| \tag{142}
```

**Implementation Reference — MAN-012, Equation (142).** `math/maneuvers/maneuvers.mjs::coorbitalPhasing` (lines 75–84). A positive phase increases the period so the target can catch up; a negative phase decreases it. The second burn restores the initial circular speed. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoOrbital` (lines 255–373). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoOrbital` (lines 613–729).

### 12.6 Executing a sequence of impulses

A maneuver plan is a list of burn times and velocity increments. To execute the plan, propagate from the last actual state to the next burn time, apply the impulse, then repeat. Let $`\mathcal P`$ represent the selected Kepler or Cowell state propagation. Let $`\mathbf s_j^-`$ and $`\mathbf s_j^+`$ be the state at the jth burn before and after its velocity update. The accumulated cost is the sum of the magnitude of each applied impulse, not the magnitude of the sum of impulse vectors. The time axis must be common to the whole sequence.

<!-- @eq MAN-013 -->
```math
\mathbf s_j^-=\mathcal P(\mathbf s_{j-1}^+,t_j-t_{j-1}),\qquad \mathbf s_j^+=\begin{bmatrix}\mathbf r_j^-\\\mathbf v_j^-+\Delta\mathbf v_j\end{bmatrix},\qquad \Delta V=\sum_j\|\Delta\mathbf v_j\| \tag{143}
```

**Implementation Reference — MAN-013, Equation (143).** `math/maneuvers/maneuvers.mjs::executeManeuvers` (lines 86–111). Runs each coast with the common propagation service. Refuses out-of-order burn times, stops on unavailable states or insufficient propellant, and retains achieved states and burn records. Coincident burn times execute in list order. **Status:** Confirmed Correct (stated mathematical and test scope).

A rendezvous is verified by comparing independently propagated states at the same actual time. Let $`\varepsilon_r`$ and $`\varepsilon_v`$ be the allowed position and velocity errors in km and km/s. A successful result must meet both tolerances. A plan designed for a point-mass field may miss the target when propagated with perturbations. In that case the residuals indicate the need for a revised plan, rather than changing the calculated state to the desired state.

<!-- @eq MAN-014 -->
```math
\delta r=\|\mathbf r_C-\mathbf r_T\|,\quad \delta v=\|\mathbf v_C-\mathbf v_T\|,\qquad \delta r\leq\varepsilon_r\ \text{and}\ \delta v\leq\varepsilon_v \tag{144}
```

**Implementation Reference — MAN-014, Equation (144).** `math/maneuvers/maneuvers.mjs::rendezvousResidual` (lines 112–118). Requires two successful states with matching elapsed time and absolute epoch. Default position and velocity tolerances are 1 mm and 1 micrometer/s, respectively. **Status:** Confirmed Correct (stated mathematical and test scope).

When a propulsion model is used, the spacecraft mass changes at an impulse. If the physical cross-sectional area A is fixed, the area-to-mass ratio used in the drag and radiation-pressure equations changes too. Let $`m_0`$ and $`m`$ be the initial and current mass (kg). The propulsion equations appear in Section 14.

<!-- @eq MAN-015 -->
```math
\left(\frac A m\right)_{current}=\left(\frac A m\right)_0\frac{m_0}{m} \tag{145}
```

**Implementation Reference — MAN-015, Equation (145).** `math/maneuvers/maneuvers.mjs::executeManeuvers` (lines 86–111). Requires an explicit initial area-to-mass ratio in m²/kg when propulsion and drag or solar radiation pressure are enabled. Recomputes it for each coast; area is assumed constant. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.7 Three-dimensional transfer plans

For a combined Hohmann and plane change, let $`\hat{\mathbf R}_1`$ point toward the departure position, $`\hat{\mathbf h}_1`$ be the initial orbital normal, and $`\hat{\mathbf h}_2`$ the desired normal. Both planes must contain the transfer's line of apsides. The transfer plane normal is either the old normal (plane change at arrival) or new normal (plane change at departure). Define $`\hat{\mathbf I}_t`$ and $`\hat{\mathbf I}_2`$ from each plane normal crossed with $`\hat{\mathbf R}_1`$. At the opposite apsis these transverse directions reverse sign. This gives the two inertial burn vectors.

<!-- @eq MAN-016 -->
```math
\Delta\mathbf v_1=v_{t1}\hat{\mathbf I}_t-\mathbf v^-,\qquad \Delta\mathbf v_2=v_{t2}\hat{\mathbf I}_t-v_2\hat{\mathbf I}_2 \tag{146}
```

**Implementation Reference — MAN-016, Equation (146).** `math/maneuvers/maneuvers.mjs::planHohmann` (lines 121–132). Uses actual circular initial state and desired plane; checks the line of apsides and minimum radius. Returns timed inertial burn vectors and desired endpoint. Supports plane changes at departure or arrival, not an optimized split-plane transfer. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombinedOptions` (lines 168–201).

For a rendezvous between two different circular radii in the same plane, express the target's unit position along the chase's initial radial and transverse axes. The inverse tangent gives the target angle relative to chase; reverse its sign to follow the phase convention above. Calculate the wait using Equation (140), then rotate the chase's circular state through the waiting angle to obtain the departure state.

<!-- @eq MAN-017 -->
```math
\phi=\mathrm{atan2}(-\hat{\mathbf r}_T\cdot\hat{\mathbf I}_C,\hat{\mathbf r}_T\cdot\hat{\mathbf R}_C),\qquad \theta_w=n_c t_w \tag{147}
```

**Implementation Reference — MAN-017, Equation (147).** `math/maneuvers/maneuvers.mjs::planCircularRendezvous` (lines 134–146). Checks matching initial times, circularity, and same-direction coplanarity. Creates the departure state from the waiting angle and invokes the Hohmann plan. **Status:** Confirmed Correct (stated mathematical and test scope).

A co-orbital phasing plan uses the same phase definition, but the first burn occurs at the initial location. After k complete phasing revolutions, the chase returns to that point with its phasing speed. The opposite impulse restores its original velocity.

<!-- @eq MAN-018 -->
```math
\Delta\mathbf v_1=\Delta v_1\hat{\mathbf I}_C,\qquad \Delta\mathbf v_2=-\Delta\mathbf v_1 \tag{148}
```

**Implementation Reference — MAN-018, Equation (148).** `math/maneuvers/maneuvers.mjs::planCoorbitalPhasing` (lines 148–159). Checks matching initial time, plane, circularity and radius within tolerance. Outputs both inertial burn vectors and end time. Exact phasing assumes identical circular radii. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.8 Designing an impulse with Gauss equations

The Gauss equations are linear in the three maneuver components. Select three independent desired changes in classical orbital elements, then evaluate the equations for unit radial, unit transverse and unit normal velocity increments. Those three evaluations form the columns of a sensitivity matrix G. The desired element increments form vector b. Solving the resulting three-by-three linear system gives a candidate velocity increment. Not every combination of three elements is independently controllable at a given point. For example, the normal impulse alone controls both inclination and node longitude, so those two conditions may not be independently satisfiable.

<!-- @eq MAN-019 -->
```math
G\Delta\mathbf v_{RIC}=\mathbf b \tag{149}
```

**Implementation Reference — MAN-019, Equation (149).** `math/maneuvers/maneuvers.mjs::planGaussImpulse` (lines 162–172). Uses scaled partial pivoting (Equations (19)–(21)), rejects singular or small pivots and an impulse above the caller-supplied maximum magnitude. Returns first-order predicted changes and the actual post-burn elements from Equation (131); a planned result is not a guarantee of achieving the desired changes exactly. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.9 Applicability and verification

Independent checks use Cartesian invariants, numerical derivatives of orbital elements, and direct two-body numerical integration. Impulsive position continuity and arbitrary RIC-to-ECI equivalence are tested, including bound and open conics and radial outcomes. Transfer and rendezvous plans require the stated circular or apsidal geometry. The Gauss equations are local approximations for finite impulses, and continuous thrust, general Lambert targeting, optimized plane-change splitting and nonlinear differential correction are not represented by these equations.

[Previous chapter](chapter-11.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-13.md)
