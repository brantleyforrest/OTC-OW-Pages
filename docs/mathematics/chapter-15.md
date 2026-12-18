[Previous chapter](chapter-14.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-16.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 15. Natural motion circumnavigation and relative maneuver targeting

A natural motion circumnavigation (NMC) is a bounded relative trajectory that a chase spacecraft follows without continuous thrust in the ideal CW model. The target is the origin of the RIC frame. Radial position is x, positive away from the central body; in-track position is y, positive along the target's direction of transverse motion; cross-track position is z, positive along the target's orbital angular momentum. A true circumnavigation around the target also depends on the in-track center and the shape of the path; a bounded path need not enclose the target. Use the CW model only for nearby spacecraft around an unperturbed circular reference orbit. A nonlinear trajectory can depart from this ideal closed path even when the initial CW drift is zero.

### 15.1 Initial conditions and NMC characteristics

The instantaneous relative state is specified by six numbers: position components $`x_0,y_0,z_0`$ (km) and velocity components $`\dot x_0,\dot y_0,\dot z_0`$ (km/s). Velocities are rates of change of the coordinates in the rotating RIC frame, not simply the components of inertial velocity difference. The target's mean motion is $`n_{tgt}=\sqrt{\mu/a_{tgt}^3}`$ (rad/s), from Equation (95). In this chapter n denotes that rate; $`a_{tgt}`$ is the circular target radius (km), and $`\mu`$ is the central body's gravitational parameter (km³/s²).

The same state can be described by six relative motion orbital elements (RMOEs). Equation (112) converts the instantaneous state to these six quantities. Equation (113) reconstructs the state and advances it in time. The subscripts c and C used in the manuscript denote the same center convention; $`D_0`$ in Section 11 is the cross-track phase also written $`\Delta M_0`$. The cross-track phase is an independent phase at the reference epoch, not a difference to be added to the in-plane phase.

| Symbol | Meaning | Units |
|---|---|---|
| $`x_C`$ | Radial center; controls the long-term in-track drift | km |
| $`y_{C_0}`$ | In-track center at the reference epoch | km |
| $`C`$ | Radial oscillation amplitude; in-track amplitude is twice C | km |
| $`z_{\max}`$ | Cross-track oscillation amplitude | km |
| $`M_0`$ | In-plane phase at the reference epoch | rad |
| $`\Delta M_0`$ | Cross-track phase at the reference epoch | rad |

The radial center must be zero for a bounded CW trajectory, since Equation (115) gives an in-track drift of $`-3\pi x_C`$ km per revolution. If either oscillation amplitude is zero, its phase is undefined. The code returns null for that phase. For a bounded NMC, Equation (126) gives the following instantaneous in-plane boundary conditions at the four principal phases. The in-track center is constant in this case. These are phase states, not four successive burns.

| Phase | Position name | x (km) | y (km) | $`\dot x`$ (km/s) | $`\dot y`$ (km/s) |
|---|---|---|---|---|---|
| 0° | Bottom | $`-C`$ | $`y_{C_0}`$ | 0 | $`2nC`$ |
| 90° | Front | 0 | $`y_{C_0}+2C`$ | $`nC`$ | 0 |
| 180° | Top | $`C`$ | $`y_{C_0}`$ | 0 | $`-2nC`$ |
| 270° | Back | 0 | $`y_{C_0}-2C`$ | $`-nC`$ | 0 |

For cross-track motion, a phase of 0° gives z = 0 and positive cross-track velocity; 90° gives maximum positive z and zero cross-track velocity; 180° gives z = 0 and negative cross-track velocity; 270° gives maximum negative z and zero cross-track velocity. The in-plane and cross-track phases both advance at n but do not have to start at the same angle. In-track displacement due to drift must be included when comparing phase positions for a nonzero radial center.

### 15.2 Approximate characteristics from chase orbital elements

A nearby elliptical chase orbit around a circular target can be described using its semimajor axis, eccentricity and orbital-plane tilt. The difference in semimajor axes sets the approximate radial center. The product of chase semimajor axis and eccentricity gives its radial oscillation amplitude. The angle between the two orbital planes, measured between their unit angular momentum vectors, gives a small-angle estimate of the cross-track oscillation amplitude. Let $`a_{chase}`$ be the chase semimajor axis (km), $`e_{chase}`$ its eccentricity (dimensionless), and $`\theta`$ the angle between the planes (rad). The two-argument inverse tangent uses the sine and cosine of the plane angle, so it remains well behaved for nearly aligned planes.

<!-- @eq NMC-001 -->
```math
\begin{aligned}\theta&=\mathrm{atan2}(\|\hat{\mathbf h}_{tgt}\times\hat{\mathbf h}_{chase}\|,\hat{\mathbf h}_{tgt}\cdot\hat{\mathbf h}_{chase})\\x_C&\approx a_{chase}-a_{tgt},\quad C\approx a_{chase}e_{chase},\quad z_{\max}\approx a_{chase}\theta\end{aligned} \tag{160}
```

**Implementation Reference — NMC-001, Equation (160).** `math/relative-motion/rmoe.mjs::orbitalPlaneAngle` (lines 128–133). `math/relative-motion/rmoe.mjs::chaseOrbitCharacteristics` (lines 107–113). Returns the course chase-radius approximation, using the actual angle between orbital normals. Verified against independent three-dimensional rotations, including equatorial and retrograde equatorial references. **Status:** Confirmed Correct (stated mathematical and test scope).

These estimates describe the course geometry. The element-difference map in Equations (122)–(125) instead scales its cross-track components with the target radius. The two conventions agree to first order when the relative orbit is small. Neither should be treated as an exact nonlinear cross-track amplitude. For example, the exact height above the target orbital plane for a circular tilted chase orbit of radius $`a_{chase}`$ reaches $`a_{chase}\sin\theta`$, not $`a_{chase}\theta`$; the latter replaces sine by its small-angle approximation. For an actual propagated state, calculate the instantaneous RIC coordinates and use Equation (112) if a CW description is appropriate.

### 15.3 Scheduling an impulse by time or phase

A spacecraft may coast to a burn time chosen by the operator. Alternatively, choose the desired in-plane phase or cross-track phase. The phase increases by n radians per second. Subtract the current phase from the desired phase and wrap the difference into the interval from zero up to one full revolution. Let $`\alpha_d`$ be the desired phase, $`\alpha_0`$ the current phase (rad), and $`d`$ their positive wrapped difference (rad). If the phases already agree, the next occurrence is now unless the operator requests a strictly future passage, in which case the spacecraft coasts for one complete period. A zero-amplitude motion has no phase and cannot be scheduled by that phase.

<!-- @eq NMC-002 -->
```math
d=\mathrm{wrap}_{[0,2\pi)}(\alpha_d-\alpha_0),\qquad t_b=\begin{cases}2\pi/n&d=0\text{ and strictly future}\\d/n&\text{otherwise}\end{cases} \tag{161}
```

**Implementation Reference — NMC-002, Equation (161).** `math/relative-motion/rmoe.mjs::nextNmcPhase` (lines 115–124). Treats differences within a small floating-point angular tolerance of zero as the same phase. Returns the elapsed time and state at that phase; phase is undefined at zero amplitude. **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.4 Signed axis burns and before/after trajectories

An impulse may be directed along any one of the three target RIC axes, or in a combination of all three. Its sign indicates the direction along the chosen axis. Let $`b`$ be the signed delta-v in km/s. The three axis commands below are alternatives, not successive burns.

<!-- @eq NMC-003 -->
```math
\Delta\mathbf u_R=(b,0,0)^T,\quad\Delta\mathbf u_I=(0,b,0)^T,\quad\Delta\mathbf u_C=(0,0,b)^T \tag{162}
```

**Implementation Reference — NMC-003, Equation (162).** `math/relative-motion/maneuvers.mjs::axisDeltaV` (lines 80–84). Creates a single-axis velocity increment. `applyAxisBurn` (lines 85–88 in the same file) applies Equation (103) and reconstructs both sets of RMOEs. **Status:** Confirmed Correct (stated mathematical and test scope).

To compare the relative path with and without an impulse, first propagate the initial state to burn time $`t_b`$ using the CW state-transition matrix. The position is unchanged at the impulse. Let $`\tau`$ be elapsed time since the burn, $`\mathbf s_b^-`$ and $`\mathbf s_b^+`$ the pre- and post-burn states, and $`\mathbf 0`$ a three-component zero vector. The two paths start from the same point but generally have different velocities. Sample each path at the same future times to compare them. A nonzero radial center causes the sampled path to drift; the drift-frozen geometric ellipse of Equation (117) must not be mistaken for the actual sampled path.

<!-- @eq NMC-004 -->
```math
\begin{aligned}\mathbf s_b^-&=\Phi(t_b)\mathbf s_0,\quad\mathbf s_b^+=\mathbf s_b^-+\begin{bmatrix}\mathbf 0\\\Delta\mathbf u\end{bmatrix}\\\mathbf s_{unburned}(\tau)&=\Phi(\tau)\mathbf s_b^-,\quad\mathbf s_{burned}(\tau)=\Phi(\tau)\mathbf s_b^+\end{aligned} \tag{163}
```

**Implementation Reference — NMC-004, Equation (163).** `math/relative-motion/maneuvers.mjs::planBurnAtTime` (lines 90–100). Returns both instantaneous RMOE sets and two six-component trajectories sampled on a shared time axis, using the equivalent modal solution (113) after the burn. `planBurnAtPhase` (lines 101–105 in the same file) first computes the burn time from Equation (161). **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.5 Inverse targeting: calculating the required delta-v

Instead of prescribing a burn, the operator may prescribe a desired radial center, in-track center, oscillation amplitude or phase. A single impulse cannot move the spacecraft to a different position. The desired relative orbit must pass through the current relative position at the burn time. This restriction determines which simultaneous changes can be made.

Write x, y and z for the instantaneous position components (km), and u, v and w for their rates (km/s). Define the new radial oscillator components A and B (km) so that A equals the new radial center minus x and B equals the new radial velocity divided by n. The equations for C and the in-plane phase then give the following relationships. If a radial center and C are specified, the required B may have either sign. Choose the sign closest to the original radial velocity to minimize the radial velocity increment for that fixed center. If an in-track center is prescribed, it fixes B directly; the specified C must agree. If a phase is prescribed, it fixes the oscillator direction. The phase cannot be defined when C is zero.

<!-- @eq NMC-005 -->
```math
\begin{aligned}A&=x_C^+-x,\quad B=u^+/n=(y-y_{C_0}^+)/2,\quad C^+=\sqrt{A^2+B^2}\\B&=\pm\sqrt{(C^+)^2-A^2},\quad (A,B)=C^+(\cos M_0^+,\sin M_0^+)\end{aligned} \tag{164}
```

**Implementation Reference — NMC-005, Equation (164).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 111–132). Uses the requested phase if supplied; otherwise holds the radial center at its original value unless specified. For amplitude-only changes, chooses the nearest admissible radial velocity. Rejects incompatible constraints rather than moving the position. **Status:** Confirmed Correct (stated mathematical and test scope).

The same idea applies to cross-track motion. The position z is fixed at the instant of the burn. Let W be the desired cross-track velocity divided by n (km). If only the amplitude is specified, choose the sign of W that is closest to the original cross-track velocity. If the desired phase is given, the specified amplitude and phase must reproduce the current cross-track position.

<!-- @eq NMC-006 -->
```math
W=w^+/n,\quad z_{\max}^+=\sqrt{z^2+W^2},\quad W=\pm\sqrt{(z_{\max}^+)^2-z^2},\quad (z,W)=z_{\max}^+(\sin\Delta M_0^+,\cos\Delta M_0^+) \tag{165}
```

**Implementation Reference — NMC-006, Equation (165).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 133–139). The square root requires the specified amplitude to be at least the magnitude of the present cross-track position, within the position tolerance. A prescribed phase constrains both components. **Status:** Confirmed Correct (stated mathematical and test scope).

Recover the new relative velocity from A, B, W and the desired radial center. Subtract the original relative velocity to obtain the three-dimensional impulse. The cost is its Euclidean magnitude. Recalculate the achieved RMOEs from the resulting state; the constraints must agree within the specified tolerance. The phase residual is measured as the chord distance between oscillator phase vectors (in km), rather than as an unscaled angle. A zero-amplitude phase may be requested as undefined. The tolerance is a numerical acceptance budget, not a statement of physical accuracy.

<!-- @eq NMC-007 -->
```math
\Delta\mathbf u=\begin{bmatrix}nB-u\\n(x_C^+-4x)/2-v\\nW-w\end{bmatrix},\qquad \Delta V=\|\Delta\mathbf u\| \tag{166}
```

**Implementation Reference — NMC-007, Equation (166).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 140–150). Checks an optional delta-v limit and verifies the achieved modal constraints. The method chooses one admissible solution under the stated center and sign conventions; it is not a global fuel optimizer. `planNmcChangeAtTime` and `planNmcChangeAtPhase` (lines 195–204 in the same file) combine the inverse calculation with the timed trajectory preview. **Status:** Confirmed Correct (stated mathematical and test scope).

The quick maneuver rules in Equation (119) follow directly from these equations. They are useful for selecting a burn direction and estimating its size. The rules below use km and km/s, and K is a positive number of target revolutions.

| Desired change | Delta-v rule | Condition |
|---|---|---|
| Shift the in-track center | $`\Delta V_x=-n\Delta y_C/2`$ | Radial impulse; may also change C and phase |
| Change the in-plane amplitude | $`\Delta V_x=\sigma_x n\Delta C`$ | Front or back, with the radial center held fixed and no reversal of oscillator velocity |
| Raise or lower the radial center | $`\Delta V_y=n\Delta x_C/2`$ | In-track impulse; also changes drift and may change C and phase |
| Change accumulated in-track drift | $`\Delta V_y=-n\Delta y/(6\pi K)`$ | Delta-y is the desired change in the drift component over K revolutions, not the full instantaneous in-track position |
| Change cross-track amplitude | $`\Delta V_z=\sigma_z n\Delta z_{\max}`$ | Cross-track plane crossing, without reversing the chosen oscillator direction |

Here $`\sigma_x`$ and $`\sigma_z`$ are signs of the relevant oscillator velocities. If the amplitude is initially zero, either direction is possible and determines the new phase. The full targeting equations should be used when the desired changes are coupled or the burn is not at a principal phase. A burn that creates a nonzero radial center produces a drifting relative trajectory rather than a bounded NMC. A desired relative orbit that does not intersect the current position requires a coast to an intersection or a sequence of burns.

### 15.6 R-bar and V-bar hops

The R-bar is the target's radial axis and the V-bar is its in-track axis in the circular-reference model. A hop transfers the chase between positions on one of these axes. The path between the two positions generally leaves the axis. Specify the start state, signed destination distance from the target (km), and coast time (s). Use the position blocks of the CW state-transition matrix to calculate the departure velocity, then apply an impulse to reach that velocity. The arrival impulse is optional; if supplied it sets the desired arrival velocity. Zero arrival velocity does not produce a stationary radial perch away from the target: CW radial acceleration is nonzero there.

At a half orbital period, the sine of the coast angle is zero. The cross-track position at the end of a planar coast is then independent of the initial cross-track velocity. The full three-dimensional targeting system has no unique cross-track solution, but a planar solution can be selected by requiring zero departure cross-track velocity. The in-plane block must still be invertible. Let $`\vec{\rho}_d`$ be the desired final position, and $`\mathbf u_d`$ the departure velocity. The endpoint residual is measured in km. When the coast angle equals pi, the V-bar transfer between two positions on that axis has zero departure in-track velocity and radial velocity equal to minus n times the change in in-track position divided by four. An R-bar transfer from x to minus x has zero departure radial velocity and departure in-track velocity equal to minus twice n times x. These are consequences of the half-period STM, not additional assumptions about course burn conventions.

<!-- @eq NMC-008 -->
```math
\begin{aligned}\Phi_{rv,RI}\mathbf u_{d,RI}&=\vec{\rho}_{d,RI}-(\Phi_{rr}\vec{\rho}_0)_{RI},\quad u_{d,C}=0\quad\text{(planar coast)}\\\Delta\mathbf u_d&=\mathbf u_d-\mathbf u_0,\quad \varepsilon_r=\|\vec{\rho}(t_f)-\vec{\rho}_d\|\end{aligned} \tag{167}
```

**Implementation Reference — NMC-008, Equation (167).** `math/relative-motion/maneuvers.mjs::planBarHop` (lines 155–168). `planRBarHop` and `planVBarHop` (lines 169–170) select the destination axis. For nonsingular durations the usual three-dimensional solver is used; at a nonunique cross-track solution the planar branch selects zero departure cross-track velocity only when the starting cross-track position is zero. Rejects off-axis starts, singular in-plane systems and excessive endpoint residuals. A rejected singular system is not necessarily physically infeasible; a different duration or additional constraints may be required. **Status:** Confirmed Correct (stated mathematical and test scope).

The R-bar and V-bar planners return the departure and arrival states, the impulses, their times and total delta-v. A nonlinear replay of the planned burns can reveal errors caused by the assumptions of CW. The hop endpoint test does not establish safe passage around the target or continuous keep-out-zone clearance.

### 15.7 Nonlinear inertial orbit after a relative impulse

To determine the actual osculating orbit predicted by the selected force model, propagate the target and chase independently to the same burn epoch. A target-RIC impulse is a velocity difference vector; rotate it into ECI using the transpose of the target's RIC rotation matrix Q. No rotating-frame transport term is added to the impulse itself because the position and the frame are unchanged during the instantaneous burn. The transport term is still necessary when transforming the complete pre- and post-burn relative states (Equation (31)). Calculate the new orbital elements from the updated chase position and velocity. This works for any admissible three-dimensional impulse, not just a burn within the orbital plane. With perturbations present the osculating elements may continue changing during the subsequent coast.

<!-- @eq NMC-009 -->
```math
\mathbf r_{chase}^+=\mathbf r_{chase}^-,\qquad \mathbf v_{chase}^+=\mathbf v_{chase}^-+Q^T\Delta\mathbf u_{RIC} \tag{168}
```

**Implementation Reference — NMC-009, Equation (168).** `math/relative-motion/maneuvers.mjs::previewRelativeImpulse` (lines 174–192). Uses the actual target basis and simultaneous inertial states. Returns the exact Cartesian jump, pre- and post-burn orbital elements and relative states. Optional paired trajectories independently propagate the two chase states using the same force options and return individual state availability. Spacecraft mass and force parameters are held fixed for this preview; use the maneuver-execution and propulsion services when mass changes must be included. **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.8 Specifying changes rather than final values

An operator may specify a signed increase or decrease in a characteristic instead of its final value. Let q denote any one of the six modal parameters, and $`\Delta q`$ its desired change in the same units as q. The desired value is the current value plus that change, evaluated at the burn epoch. A phase change cannot be defined relative to an undefined phase; specify a new amplitude and absolute phase instead. Apply the inverse constraints in Equations (164)–(166) to determine the impulse.

<!-- @eq NMC-010 -->
```math
q_{desired}=q^-+\Delta q \tag{169}
```

**Implementation Reference — NMC-010, Equation (169).** `math/relative-motion/maneuvers.mjs::planNmcDelta` (lines 206–215). Converts signed changes to absolute modal constraints and uses the same inverse targeting routine. The operator may first coast to a specified time or phase; all values must refer to that burn epoch. **Status:** Confirmed Correct (stated mathematical and test scope).

The CW trajectory and hop calculations have been compared with the independent matrix exponential of the CW differential equations and a separate planar linear-system solution. The nonlinear impulse is checked against the Cartesian velocity jump, a separate replay of the burn sequence, and independently integrated central-gravity-plus-J2 trajectories using DOP853. The independent relative velocities use the derivative of the RIC basis rather than its angular-velocity formula. These checks establish numerical agreement for the tested conditions; the CW approximation itself is limited to its circular-reference, small-relative-motion domain. For a spacecraft maneuver with a physical target, the actual propagated state and the required arrival tolerances determine whether the maneuver objective has been achieved.

[Previous chapter](chapter-14.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-16.md)
