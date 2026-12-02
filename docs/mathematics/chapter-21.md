[Previous chapter](chapter-20.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-22.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 21. Supplementary semantic reconciliation

These groups close specific missing implementation relationships identified by source review. They include numerical validation policies, unit adapters, initial conditions, diagnostics, and user-facing domain restrictions. The companion semantic ledger records direct canonical calls separately from independently checked equations. Rendering-only and education-only operations are outside the engineering-equation scope; unresolved private computations are not silently counted as covered.

### 21.1 Explicit Runge–Kutta tableau consistency

For s stages, a strictly lower triangular tableau stores i prior weights in zero-based row i. The row sums must match c, and both solution weights must sum to one. An FSAL flag (first same as last) is accepted only for an endpoint stage equal to the solution and zero final solution weight. This is consistency, not a proof of order or permission for external slope reuse.

<!-- @eq APP-012 -->
```math
\sum_{j<i}a_{ij}=c_i,\qquad \sum_i b_i=1,\qquad \sum_i\widehat b_i=1,\qquad \epsilon=10^{-13} \tag{220}
```

**Implementation Reference — APP-012, Equation (220).** `math/propagation/integrators.mjs::validateTableau` (lines 90–108). Absolute comparison tolerance; embedded weights checked when present. Existing tableau tests cover the supported methods. **Status:** Confirmed Correct.



### 21.2 Julian-date inverse in application adapters

The adapter converts a Julian day back to a UTC-like millisecond epoch, then calls the canonical time or force model. J₀ is the Unix Julian epoch and D=86400 s/day. A missing display epoch uses the page load time. The inversion is limited by Julian-date floating point precision; it introduces no additional Earth-orientation correction.

<!-- @eq APP-013 -->
```math
t_{\rm ms}=1000D(J-J_0) \tag{221}
```

**Implementation Reference — APP-013, Equation (221).** `app/time-display.mjs::fromJD` (lines 19–24); `app/force-inputs.mjs::fromJD` (lines 31–36). Direct inverse of the documented Julian date convention; wrapper roundoff remains finite. **Status:** Confirmed Correct.



### 21.3 Application RK4 step cap

In addition to the canonical step safeguards, the website caps RK4 steps using initial periapsis and local dynamical times, both seconds. N is the requested steps per orbit; the wrapper defaults to 1000 if absent. PD78 uses its prepared adaptive stepper without this additional fixed cap.

<!-- @eq APP-014 -->
```math
h_{\max}=0.9\frac{2\pi}{N}\min(\tau_p,\tau_{\rm loc}) \tag{222}
```

**Implementation Reference — APP-014, Equation (222).** `app/cowell-service.mjs::canonicalOptions` (lines 39–45); `app/cowell-service.mjs::makeStepper` (lines 46–54). Source-inspected refinement of Equation (85); no independent accuracy guarantee follows solely from the cap. **Status:** Confirmed Correct.



### 21.4 RIC frame radial-rate suppression

The application suppresses numerical radial-frame rotation below a roundoff threshold; a missing acceleration uses zero radial rate. The canonical frame expression is Equation (35). This is a floating-point policy, not a separate force.

<!-- @eq APP-015 -->
```math
\omega_{R,\rm app}=\begin{cases}\omega_R& |\mathbf a\cdot\hat C|>32\epsilon_{\rm mach}\|\mathbf a\|\ \text{and acceleration supplied}\\0&\text{otherwise}\end{cases} \tag{223}
```

**Implementation Reference — APP-015, Equation (223).** `app/relative-trajectory.mjs::basisFromRv` (lines 82–87). Source-inspected policy. Tiny real radial rates below the threshold are discarded. **Status:** Confirmed Correct.



### 21.5 Near-circular display conic basis

The display conic basis uses the eccentricity direction for e > 10⁻⁹ and the initial radius direction otherwise. The basis is right-handed and ν₀ is measured from P. A zero radius or unresolved plane yields no conic. For a small nonzero eccentricity below the threshold, the substitution is a display approximation and not an exact orientation reconstruction.

<!-- @eq APP-016 -->
```math
\hat P=\begin{cases}\mathbf e/e&e>10^{-9}\\\mathbf r/\|\mathbf r\|&e\le10^{-9}\end{cases},\quad\hat Q=\hat h\times\hat P,\quad\nu_0=\mathrm{atan2}(\mathbf r\cdot\hat Q,\mathbf r\cdot\hat P) \tag{224}
```

**Implementation Reference — APP-016, Equation (224).** `app/relative-trajectory.mjs::conicFromRv` (lines 50–56). Source-inspected singular display convention; canonical state-element conversion is not modified. **Status:** Potential Concern.



### 21.6 Frame Observatory initial scenario

Both spacecraft start with the same semimajor axis a. The target is circular; the second has e₂ equal to requested radial swing d/a, inclination offset δi and argument of periapsis 40°. Their initial mean arguments of latitude match. A stationary equatorial site is rotated with Earth, not propagated as a satellite. The inertial site velocity follows the rotating-body relation.

<!-- @eq APP-017 -->
```math
\begin{aligned}e_1&=0,\quad e_2=d/a,\quad i_2=i_1+\delta i,\quad M_2=u_0-40^\circ\\\mathbf r_{\rm site}&=R_z(\omega_Et)\mathbf r_{\rm ECEF},\quad\mathbf v_{\rm site}=\vec{\omega}_E\times\mathbf r_{\rm site}\end{aligned} \tag{225}
```

**Implementation Reference — APP-017, Equation (225).** `tools/frames-and-time/frame-observatory/frame-observatory-math.js::makeScenario` (lines 57–71); `tools/frames-and-time/frame-observatory/frame-observatory-math.js::sitePositionEci` (lines 73–73); `tools/frames-and-time/frame-observatory/frame-observatory-math.js::speedInFrame` (lines 113–127). Source composition of Equations (30), (31), (35), (36), (48), (95). Equal unperturbed periods do not imply equal perturbed periods. **Status:** Confirmed Correct.



### 21.7 Relative-motion sample epochs

The ideal fixed-element helper advances mean anomaly, not true anomaly, uniformly. Sampled relative paths evaluate simultaneous target and chase states at equally spaced requested epochs. With one sample the epoch is t₀. The stored path is not a continuous error bound.

<!-- @eq APP-018 -->
```math
M(t)=M_0+nt,\qquad t_k=t_0+\frac{k}{N-1}(t_1-t_0),\quad k=0,\ldots,N-1,\ N>1 \tag{226}
```

**Implementation Reference — APP-018, Equation (226).** `app/relative-trajectory.mjs::coeAt` (lines 31–34); `app/relative-trajectory.mjs::sampleRelativeSats` (lines 127–135). Canonical anomaly solve and simultaneous state request; sampling policy source-inspected. **Status:** Confirmed Correct. Additional audited callers: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::rebuild` (lines 189–199).



### 21.8 Secular mean-angle display and node time

For elapsed days d, D is seconds per day, ν_s is the mean Sun rate (rad/s) and Ω̇ is the circular J2 nodal rate (rad/s). These formulas are shown in degrees. The GEO tilt illustration independently prescribes the node in degrees using elapsed years y and a lesson period P in years; it does not integrate third-body torques.

<!-- @eq APP-019 -->
```math
\begin{aligned}\alpha_s&=dD\nu_s(180/\pi),\quad\Omega=\Omega_0+dD\dot\Omega(180/\pi)\\\Omega_L&=\alpha_s+15^\circ(L-12),\quad\Omega_{\rm tilt}=90^\circ-180^\circ y/P\end{aligned} \tag{227}
```

**Implementation Reference — APP-019, Equation (227).** `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::sunRightAscension / raanAfter` (lines 34–35); `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::raanForNodeTime` (lines 39–39); `tools/inertial-frame/perturbations/perturbations-math.js::geoTilt` (lines 172–172). Mean angles and inverse mean local time; no apparent-Sun accuracy claim. **Status:** Confirmed Correct.



### 21.9 CW applicability display diagnostics

The controller estimates relative proximity, curvature of the circular reference orbit, false drift caused by a modal offset difference δx_C, and relative height. Let Y be the maximum sampled absolute in-track coordinate, Rmax the maximum sampled coordinate norm, Nrev the shown revolutions, a the target semimajor axis, and X the absolute modal x_C or semimajor-axis difference. A coordinate norm in curvilinear axes is not the physical separation. The displayed exact-minus-CW gap is a coordinate difference, with sampled maximum rather than continuous maximum.

<!-- @eq APP-020 -->
```math
\begin{aligned}q&=R_{\max}/a,\quad b=Y^2/(2a),\quad d=3\pi|\delta x_C|N_{\rm rev},\quad q_h=X/a\\g(t)&=\|\vec{\rho}_{\rm exact}(t)-\vec{\rho}_{\rm CW}(t)\|\end{aligned} \tag{228}
```

**Implementation Reference — APP-020, Equation (228).** `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::updateCwChecks` (lines 503–538); `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::updateModelLabels` (lines 936–953). Thresholds are heuristics, not certified applicability or physical-distance bounds. Proximity bands are 0.002 and 0.01; drift or bend bands 0.1 and 1 km; height-ratio bands 0.0001 and 0.001. **Status:** Potential Concern. Additional audited callers: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::rebuild` (lines 189–228); `tools/relative-frame/burn-sandbox/burn-sandbox.js::updateLive` (lines 261–273).



### 21.10 Perturbation display SRP scale

The simplified solar radiation pressure display uses pressure P in N/m², reflection coefficient C_R, area-to-mass ratio A/m in m²/kg, nominal GEO speed V in km/s and mean Sun rate ω_s in rad/s. Divide acceleration in m/s² by 1000 to use km/s² in eccentricity scaling. The perigee dip is relative to the nominal circular radius.

<!-- @eq APP-021 -->
```math
a_{\rm SRP}=PC_R(A/m),\qquad e_{\rm scale}=\frac{3a_{\rm SRP}}{2000V\omega_s},\qquad\Delta r_p=r_{\rm GEO}e \tag{229}
```

**Implementation Reference — APP-021, Equation (229).** `tools/inertial-frame/perturbations/perturbations-math.js::srpAccel / srpRadius` (lines 181–183); `tools/inertial-frame/perturbations/perturbations-math.js::srpPerigeeDipKm` (lines 188–188). Source-inspected specialization of Equations (78) and (190); nominal GEO and simplified mean solar model. **Status:** Confirmed Correct.



### 21.11 Relative-motion editor domain and inclination clamp

The application editor constructs trial elements from target and differences before validation. The inclination is clamped to [0°,180°]; the candidate may have nonphysical a or e until the editor rejects it. The allowed website ellipse requires positive a, eccentricity below 0.95 and perigee at least 100 km above the profile equatorial radius. These restrictions are not general orbital validity criteria.

<!-- @eq APP-022 -->
```math
i_c=\min(180^\circ,\max(0^\circ,i_t+\Delta i)),\qquad a>0,\quad 0\le e<0.95,\quad a(1-e)\ge R_E+100\ \mathrm{km} \tag{230}
```

**Implementation Reference — APP-022, Equation (230).** `app/relative-display.mjs::coeFromDifference` (lines 43–50); `app/relative-trajectory.mjs::orbitProblem` (lines 36–41). UI-specific bound-orbit and altitude policy; other physically valid conics are supported by the canonical library. **Status:** Confirmed Correct.



### 21.12 Scalar drag magnitude and stationkeeping budget

The averaged-drag display uses an inertial scalar speed V in km/s, rather than the atmospheric relative velocity vector of Equation (76). With density ρ in kg/m³, area-to-mass ratio A/m in m²/kg, coefficient C_D and solar multiplier F, the magnitude is in m/s². In hold mode the east-west budget B_EW (m/s per year) accumulates with elapsed days Δd divided by the lesson year D_y (days); the north-south budget is a prescribed rate B_NS times elapsed years y. These are display estimates, not solved thrust control histories.

<!-- @eq APP-023 -->
```math
\begin{aligned}a_D&=\tfrac12\rho F C_D(A/m)(1000 V)^2\\\Delta v_{EW,k+1}&=\Delta v_{EW,k}+B_{EW}(\lambda_k)\Delta d/D_y,\quad\Delta v_{NS}=B_{NS}y\end{aligned} \tag{231}
```

**Implementation Reference — APP-023, Equation (231).** `tools/inertial-frame/perturbations/perturbations-math.js::dragAccel` (lines 56–58); `tools/inertial-frame/perturbations/perturbations.js::advance` (lines 1082–1094); `tools/inertial-frame/perturbations/perturbations.js::stats` (lines 1326–1335). Source-inspected scalar and rate-times-duration calculations; budget and nominal GEO remain empirical lesson assumptions. **Status:** Confirmed Correct.

### 21.13 Relative-motion scene frame convention

The inertial pane can draw an Earth-fixed view. It substitutes the target mean motion for Earth spin when the target matches its nominal GEO preset within 1 km, inclination below 0.01° and e below 10⁻⁶. Otherwise it uses the Earth rotation rate. This special case is a visual co-rotating approximation, not a general ECEF transformation. Scene coordinates are rotated then divided by Earth equatorial radius; displayed magnification is not physical displacement.

<!-- @eq APP-024 -->
```math
\theta_{\rm view}=\begin{cases}0&\text{ECI}\\nt&\text{ECEF, nominal GEO preset}\\\omega_E t&\text{ECEF, otherwise}\end{cases},\qquad\mathbf r_{\rm scene}=R_z(-\theta_{\rm view})\mathbf r/R_E \tag{232}
```

**Implementation Reference — APP-024, Equation (232).** `assets/rpo-views.js::isGeo / theta` (lines 1311–1315); `assets/rpo-views.js::put` (lines 1332–1337). Potential label/fidelity concern: the special GEO view is co-rotating, not strictly Earth-fixed when n differs from Earth spin. Source inspected; manual scene behavior not retested. **Status:** Potential Concern.

### 21.14 RIC guide arc and coordinate magnification

For rectilinear relative coordinates (x,y,z) and target radius r_t, the curvilinear drawing guide uses the in-plane angle φ and sampled circular arc at r_t, followed by the remaining displacement to the chase. The rendering uses a visual magnification target of 30% of a and limits downward displacement by a spherical clearance of 1.06 Earth radii, with a floor of unity; this is not a continuous collision test.

<!-- @eq APP-025 -->
```math
\begin{aligned}\phi&=\mathrm{atan2}(y,r_t+x),\quad \mathbf q_j=(r_t[\cos(j\phi/64)-1],r_t\sin(j\phi/64),0)\\k&=\max\left(1,\min\left(0.3a/R_{\max},\frac{a(1-e)-1.06R_E}{d}\right)\right)\end{aligned} \tag{233}
```

**Implementation Reference — APP-025, Equation (233).** `assets/rpo-views.js::guideRic` (lines 1234–1243); `assets/rpo-views.js::autoMagnification` (lines 1320–1330). Magnification uses downward extent d=−min(x) only when d>10⁻⁹ km; unity when path absent or tiny. Scene construction only, not a propagation equation or guaranteed clearance. **Status:** Confirmed Correct.

### 21.15 Orbital-element display classification thresholds

The orbital elements visualization suppresses singular geometry using display tolerances and labels direction according to the z component of its unit angular momentum. Ground track uses its own circular threshold e < 0.02, and the relative-motion explorer permits CW when target eccentricity is below 10⁻⁶. These are UI conventions, not exact conic singularity criteria or rigorous CW error bounds.

<!-- @eq APP-026 -->
```math
\begin{aligned}\mathrm{circular}_{\rm COE}&:\ e<10^{-4},\quad \mathrm{equatorial}_{\rm COE}:\ i<0.05^\circ\ \text{or}\ i>179.95^\circ\\\mathrm{direction}&=\begin{cases}\text{prograde}&\hat h_z>10^{-6}\\\text{retrograde}&\hat h_z<-10^{-6}\\\text{polar}&\text{otherwise}\end{cases}\end{aligned} \tag{234}
```

**Implementation Reference — APP-026, Equation (234).** `tools/inertial-frame/orbital-elements/orbital-elements-math.js::isEquatorial / isCircular` (lines 19–20); `tools/inertial-frame/orbital-elements/orbital-elements-math.js::orbitState` (lines 48–63); `tools/inertial-frame/ground-track/ground-track-math.js::isCircular / isEquatorial` (lines 27–28); `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::isCircular` (lines 149–149). Tool-specific approximate classification only. Canonical state-to-elements mathematical singularity handling is separate. **Status:** Optional Improvement.

[Previous chapter](chapter-20.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-22.md)
