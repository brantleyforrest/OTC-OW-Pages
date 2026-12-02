[Previous chapter](chapter-21.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 22. Source-first semantic review: replay, frame and display relationships

The following audit supplements the canonical derivations. Confirmed application discrepancies are identified rather than described as correct engineering behavior. No new physical constant or canonical algorithm is introduced.

### 22.1 Continuity of an ideal two-body maneuver

The Orbital Maneuvers tool is an ideal impulsive two-body visualizer. Its Hohmann planning equations (137)–(139) specify transfer velocities and time. The scene initializes the transfer satellite with the planned first-burn velocity and explicitly propagates it with Kepler for the fraction k of the half-period T. Here a_t is the transfer semimajor axis in km, μ is the selected profile's gravitational parameter in km³/s², and T is in seconds. The ideal opposite apsis is the same physical position as the end of this transfer, to numerical precision. At an instantaneous impulse the position is unchanged while the velocity changes by the planned impulse. Inclination-only and polar RAAN changes use ideal circle geometry. Combined maneuvers use the ideal transfer plane and the chosen ideal plane-change location. The page capability policy rejects Cowell and force settings even when they were stored by another tool; the transfer code also calls Kepler explicitly.

<!-- @eq APP-027 -->
```math
\begin{aligned}\mathbf r_{\rm transfer}(k)&=\mathrm{Kepler}(\mathbf r_1,\mathbf v_{t1},kT)_{r},\quad T=\pi\sqrt{a_t^3/\mu}\\\mathbf r(T^-)&=\mathbf r_{2,\rm ideal}=\mathbf r(T^+),\qquad \mathbf v(T^+)=\mathbf v(T^-)+\Delta\mathbf v\end{aligned} \tag{235}
```

**Implementation Reference — APP-027, Equation (235).** `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::transferPropagated` (lines 861–873); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::satelliteTransfer` (lines 875–887); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::satellitePlane` (lines 889–896); `app/tool-capabilities.mjs::TOOL_CAPABILITIES` (lines 7–21); `app/tool-capabilities.mjs::effectiveSettings` (lines 35–43); `app/tool-capabilities.mjs::permittedPatch` (lines 47–61). SEM-01: corrected by restricting the supported physical model; the scene draws the ideal post-burn geometry rather than a new independently propagated perturbed state. The numerical replay regression checks position continuity and transfer arrival speed for both profiles and raising/lowering orbits. **Status:** Confirmed Correct (ideal model; browser rendering deferred).

Historical counterexample (not a supported operating mode): under the earlier selectable Cowell model, a 7,000 km to 14,000 km equatorial Hohmann transfer with PD78 and J₂ only at epoch 2026-01-01 UTC arrived approximately 87.1428148 km away from the ideal apsis under OTC and 87.1425473 km under WGS-84. Those diagnostics remain archived as SEM-01. They explain the Kepler-only restriction, not an error in the canonical force model.

### 22.2 Physical impulses and curvilinear coordinate derivatives

The canonical transformations (104)–(109) use target radius r_t, chase radius P, relative longitude θ and latitude φ. A physical impulse expressed in the target rectilinear RIC basis changes velocity, not position. For curvilinear rates, let e_r, e_θ, e_φ be the spherical radial, unit longitude and unit latitude directions expressed in the same target basis. At fixed position and fixed target radius and radial rate during the impulse, differentiating the radius and angular arc coordinates gives the required increment below. The recorded Burn Sandbox before/after state instead adds the physical impulse directly to the three curvilinear rates. The exact inertial replay uses a physical vector addition; the two results diverge. For r_t=7,000 km, curvilinear position (0,100,50) km and zero rates, and impulse (0,0.01,0) km/s, Equation (236) gives θ=100/7000 rad and φ=50/7000 rad. Substituting the spherical direction components gives the rate increments (0.000142848639645,0.00999923469062,−0.00000102036477924) km/s. The recorded rates are (0,0.01,0) km/s. At a −10 km in-track perch the required radial-rate change is −0.0142857094 m/s; the recorded radial-rate change is zero. The numerical probe uses the canonical inverse and forward transformations independently of the controller phase logic.

<!-- @eq APP-028 -->
```math
\begin{aligned}\Delta\dot{\vec{\rho}}_{\rm recorded}&=\Delta\mathbf v_{RIC}\\\Delta\dot{\vec{\rho}}_{\rm required}&=\begin{bmatrix}\hat{\mathbf e}_r\cdot\Delta\mathbf v_{RIC}\\r_t(\hat{\mathbf e}_\theta\cdot\Delta\mathbf v_{RIC})/(P\cos\phi)\\r_t(\hat{\mathbf e}_\phi\cdot\Delta\mathbf v_{RIC})/P\end{bmatrix}\\\theta&=\rho_I/r_t,\quad\phi=\rho_C/r_t,\quad P=r_t+\rho_R\end{aligned} \tag{236}
```

**Implementation Reference — APP-028, Equation (236).** `tools/relative-frame/burn-sandbox/burn-sandbox.js::burnNow` (lines 376–395); `tools/relative-frame/burn-sandbox/burn-sandbox.js::exactChain` (lines 96–115); `tools/relative-frame/burn-sandbox/burn-sandbox.js::updateBeforeAfter` (lines 297–324); `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21); `math/relative-motion/exact.mjs::rectFromCurvilinear` (lines 22–33). SEM-02. The required Jacobian is derived from the existing canonical transformations, not implemented as a new controller equation. Use actual pre/post inertial states and convert both to the selected axes; use actual target basis for the physical impulse. The recorded chaseBefore/chaseAfter also treat curvilinear coordinates as rectilinear. Deferred at the owner’s direction until Burn Sandbox redevelopment; no implementation change made. **Status:** Confirmed Error (deferred).

### 22.3 Historical trajectory and transitional frame drawing

The frame observatory samples N trail points over the preceding time window W seconds. For each sample the normal trail uses the selected reference frame at that sample time and converts kilometers to Earth-radius units. The surface overlay uses a normalized radius of 1.004 Earth radii except near the origin. The animated frame transition rotates the historical inertial sample about the spin axis by a fraction s of Earth rotation since the sample, and about the current RIC cross-track axis by a fraction w of the nominal target mean motion n over the same interval. Q and b represent the current scene rotation and translation. These fractional rotations are a visual interpolation, not an exact historical RIC transform for eccentric or perturbed orbits. The exact final coordinate transform uses the appropriate basis rows and origin at the requested sample time.

<!-- @eq APP-029 -->
```math
\begin{aligned}t_j&=t-W(1-j/(N-1)),\quad j=0,\ldots,N-1\\\mathbf x_j&=Q(t_j)[\mathbf r(t_j)-\mathbf o(t_j)]/R_E\\\mathbf x_{j,\rm morph}&=Q(t)R_{\hat C(t)}(wn(t-t_j))R_z(s[\theta_E(t)-\theta_E(t_j)])\mathbf r(t_j)/R_E+\mathbf b(t)\end{aligned} \tag{237}
```

**Implementation Reference — APP-029, Equation (237).** `tools/frames-and-time/frame-observatory/frame-observatory.js::computeTrail` (lines 577–595); `tools/frames-and-time/frame-observatory/frame-observatory.js::computeFrameMorph` (lines 607–629); `tools/frames-and-time/frame-observatory/frame-observatory.js::frameTransform` (lines 690–705). Source-inspected. The intermediate morph is deliberately illustrative and not a physical frame transformation. Exact frame relations (33)–(37) remain separate; actual scene rendering not retested. **Status:** Optional Improvement.

### 22.4 Relative-motion initial phase adjustment

The start-phase selector changes the chase mean anomaly to a selected value M* (degrees) and compensates its argument of periapsis ω to preserve their sum modulo 360 degrees. The new true anomaly follows the Kepler mean-to-true mapping (120)–(121). This is an initial-condition edit, not a time propagation. For an eccentric orbit preserving ω+M does not generally preserve the inertial position, since true and mean anomaly are different.

<!-- @eq APP-030 -->
```math
\omega^{\prime}=\mathrm{wrap}_{360}(\omega+M-M^*),\qquad \nu^{\prime}=\nu(M^*,e),\qquad \omega^{\prime}+M^*\equiv\omega+M\pmod{360^\circ} \tag{238}
```

**Implementation Reference — APP-030, Equation (238).** `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::bindSegmented` (lines 668–675). Source-inspected phase edit; no claim of identical Cartesian state for eccentric cases. **Status:** Confirmed Correct.

### 22.5 Inertial and carried relative trajectory drawings

Let B_j contain the sampled target radial, in-track and cross-track unit vectors as columns, r_T,j be target position in kilometers, ρ_j be the sampled rectilinear RIC position, and k the dimensionless relative magnification. The inertial drawing uses the target and basis at each historical sample. The carried drawing places every sample in the present target basis and position (subscript 0). Both then use the view rotation and length scaling of (232). Magnified trajectories and carried drawings are visualization representations, not physical inertial spacecraft trajectories.

<!-- @eq APP-031 -->
```math
\mathbf r_{j,\rm inertial}=\mathbf r_{T,j}+k B_j\vec{\rho}_j,\qquad \mathbf r_{j,\rm carried}=\mathbf r_{T,0}+k B_0\vec{\rho}_j \tag{239}
```

**Implementation Reference — APP-031, Equation (239).** `assets/rpo-views.js::inertialPoints` (lines 1438–1449); `assets/rpo-views.js::carriedPoints` (lines 1451–1460). Source-inspected composition of frame basis and translation. The carried drawing is not an independent orbit propagation. **Status:** Confirmed Correct.

### 22.6 Perturbations display thresholds

The drag phase label changes from circularizing to spiral decay at eccentricity 0.05. It is a descriptive cutoff, not a dynamical bifurcation. The J₂ node-rate display sets the secular rate to zero for an absolute cosine of inclination below 10⁻⁹; the perigee direction label is none within 0.05 degree of either critical inclination. The exact secular equations are unchanged. The critical inclination values are the lesson constants; the directional labels and zero thresholds are separate from propagation.

<!-- @eq APP-032 -->
```math
\begin{aligned}L_{\rm drag}&=\begin{cases}1&e>0.05\\2&e\le0.05\end{cases}\\\dot\Omega_{\rm display}&=\begin{cases}0&|\cos i|<10^{-9}\\(86400)(180/\pi)\dot\Omega&\text{otherwise}\end{cases}\\L_{\omega}&=\text{none}\quad\text{if }\min_j|i_{\rm deg}-i_{c,j}|\le0.05^\circ\end{aligned} \tag{240}
```

**Implementation Reference — APP-032, Equation (240).** `tools/inertial-frame/perturbations/perturbations-math.js::dragPhase` (lines 105–105); `tools/inertial-frame/perturbations/perturbations-math.js::j2Rates` (lines 113–118); `tools/inertial-frame/perturbations/perturbations-math.js::perigeeDirection` (lines 120–123). Source-inspected display labels. These empirical thresholds must not be interpreted as exact zeros of the underlying secular laws. **Status:** Optional Improvement.

### 22.7 Fixed nominal GEO reference in the equation sheet

The J₂,₂ equation sheet uses a fixed reference angular frequency n_g=0.0000729212 rad/s, defines an ideal circular reference radius from the active gravitational parameter, adds the simulated semimajor-axis offset Δa, and calculates the displayed period and speed. It is an explanatory reference sheet, not necessarily identical to the selected profile’s simulated GEO radius or spin. The displayed verbal equality uses a 0.05 km threshold. For Δa=0, the sheet has n=n_g by construction, independent of profile. The reference rate is hard-coded, not a new physical constant in the canonical library.

<!-- @eq APP-033 -->
```math
a_{\rm sheet}=(\mu/n_g^2)^{1/3}+\Delta a,\qquad n_{\rm sheet}=\sqrt{\mu/a_{\rm sheet}^3},\qquad T_{\rm sheet}=2\pi/n_{\rm sheet},\qquad v_{\rm sheet}=\sqrt{\mu/a_{\rm sheet}} \tag{241}
```

**Implementation Reference — APP-033, Equation (241).** `tools/inertial-frame/perturbations/perturbations.js::equations` (lines 1165–1180). Source-inspected. The explanatory sheet should explicitly distinguish its fixed nominal reference from the propagated active-profile model. **Status:** Potential Concern.

[Previous chapter](chapter-21.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md)
