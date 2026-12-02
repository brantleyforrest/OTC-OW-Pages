[Previous chapter](chapter-19.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-21.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 20. Engineering application composition and final audit qualifications

The canonical library is independent of the website. Application adapters select models, units, time grids and display conventions. These relationships affect the engineering visualizations even when they are not alternative force laws. The following groups retain permanent equation identifiers and document additional application-level behavior. The independent application probes and their evidence are identified in [Verification](../VERIFICATION.md). Source references identify the current implementation and its registered hashes.

### 20.1 Sampling and display trajectory policies

The website uses the local circular period at instantaneous radius r, not the minimum dynamical timescale of Equation (87). The numerical solver still advances the physical state; the cache resolution is a separate heuristic. The fixed sample count is 192 per local circular period.

<!-- @eq APP-001 -->
```math
h_{\mathrm{web}}=\frac{2\pi}{192}\sqrt{\frac{r^3}{\mu}} \tag{209}
```

**Implementation Reference — APP-001, Equation (209).** `app/trajectory.mjs::sampleStep` (lines 38–41). Exact radius-only rule inspected; circular case independently calculated. This is not an interpolation-error guarantee, particularly on high-speed open conics. **Status:** Confirmed Correct.

For OTC, Equation (209) with r = 7000 km and μ = 398600.44 km³/s² gives h = 2π sqrt((7000 km)³/(398600.44 km³/s²))/192 = 30.356858 s. For a high-speed state with speed greater than the local circular speed, Equation (87) gives a shorter uncapped interval. The website cache requests a surface stop only when drag is active (app/trajectory.mjs, `cowellOptions`, lines 34–37). It is not a general impact-event detector.

### 20.2 Singular element display and projected orbital angle

Classical angles are not individually defined for circular or equatorial orbits. In the display, s is +1 for prograde and −1 for retrograde equatorial motion. The adapter substitutes reference angles and preserves the applicable combined angle, modulo 360 degrees. It does not make the individual singular angles physically observable.

<!-- @eq APP-002 -->
```math
\begin{aligned}\ell&=s\Omega+\omega+\nu&&\text{circular equatorial}\\\varpi&=s\Omega+\omega&&\text{eccentric equatorial}\\u&=\omega+\nu&&\text{circular inclined}\end{aligned} \tag{210}
```

**Implementation Reference — APP-002, Equation (210).** `app/orbit-display.mjs::keepReferenceAngles` (lines 32–52); `app/orbit-display.mjs::elementsFromRv` (lines 18–26). Explicit branch inspection and five exact singular geometries per profile reconstructed. Near-singular display substitutions may approximate the original state; the canonical reconstruction is distinct. **Status:** Confirmed Correct.

For a circular prograde equatorial orbit, Equation (210) gives ℓ = 26° + 67° + 117° = 210°. Replacing Ω by 173° and ω by 217° gives ν = (210° − 173° − 217°) mod 360° = 180°. The same position and velocity are recovered in the exact singular limit. The adapter uses circular eccentricity and equatorial sine thresholds of 10⁻¹⁰ (lines 12–19).

For display continuity, the website can project a propagated position into the original drawn orbit basis, with Q the PQW-to-ECI rotation. The angle is measured from the drawn periapsis and wrapped to one positive revolution. For an off-plane or perturbed trajectory it is not the osculating true anomaly.

<!-- @eq APP-003 -->
```math
\mathbf r_{\rm draw}=Q^T\mathbf r,\qquad \nu_{\rm draw}=\mathrm{atan2}(r_{{\rm draw},y},r_{{\rm draw},x})\pmod{2\pi} \tag{211}
```

**Implementation Reference — APP-003, Equation (211).** `app/orbit-display.mjs::angleOnOrbit` (lines 58–62); `app/trajectory.mjs::tracker` (lines 135–155). Projection and degree conversion inspected; the tracker uses the projected angle for a drawn orbit. Undefined when projection vanishes; no general osculating-angle claim. **Status:** Confirmed Correct.



### 20.3 Ground-track sampling and signed time

The difference in mean anomaly is reduced to the signed interval [−π, π] using the JavaScript remainder followed by two strict comparisons. This gives the shortest elapsed time along a bound two-body orbit; at exactly half a period the sign depends on the unreduced difference. The previous ascending node is selected in eccentric anomaly E, then mapped to time through Kepler’s equation.

<!-- @eq APP-004 -->
```math
\begin{aligned}\Delta t_{\rm short}&=\Delta M_{[-\pi,\pi]}/n\\ E_{\rm start}&=E_0-\big[(E_0-E_{\rm asc})\bmod 2\pi\big],\qquad t_{\rm since}=[M(E_0)-M(E_{\rm start})]/n\end{aligned} \tag{212}
```

**Implementation Reference — APP-004, Equation (212).** `tools/inertial-frame/ground-track/ground-track-math.js::shortestTimeBetween` (lines 53–58); `tools/inertial-frame/ground-track/ground-track-math.js::lastAscendingNode` (lines 65–72). Source inspected; signed circular example independently reproduced. Nodes require a defined orbital plane and meaningful node longitude. **Status:** Confirmed Correct.

Equation (212), for a 7000 km circular OTC orbit from 350° to 10°, gives Δt = (20°/360°) × 5828.516651 s = 323.806481 s forward. Ground-track longitude from `longitudeOf` (lines 136–138) is obtained with atan2 even at a pole; such a value is a display convention, not a physically defined longitude.

The rendered curve is sampled uniformly in eccentric anomaly, with the current spacecraft exactly represented and both endpoints forced to the chosen window. N = 240 per revolution. The resulting samples are neither uniform in time nor uniform in true anomaly. The rotation angle at each point follows elapsed physical time.

<!-- @eq APP-005 -->
```math
\begin{aligned}\Delta E&=2\pi/240,\quad k_0=\left\lceil(E_0-E_s)/\Delta E-10^{-9}\right\rceil\\k_f&=k_0+\left\lceil(E_f-E_0)/\Delta E-10^{-9}\right\rceil,\quad E_k=E_0+(k-k_0)\Delta E\\t_k&=[M(E_k)-M(E_0)]/n,\qquad \theta_k=\theta_0+\omega_Et_k\end{aligned} \tag{213}
```

**Implementation Reference — APP-005, Equation (213).** `tools/inertial-frame/ground-track/ground-track-math.js::computeGroundTrack` (lines 90–132); `tools/inertial-frame/ground-track/ground-track-math.js::subSatellitePoint` (lines 76–83). Source inspected, endpoint policy explicit; E at k=0 and k=k_f is overridden by window boundaries. This is rendering resolution, not a propagation tolerance. **Status:** Confirmed Correct.

The default window is E_s = E_0 − 2π N_p, with N_p the requested past-orbit count, E_f = E_0 + 2π; one-period mode starts at the previous ascending node. Periapsis, apoapsis and node markers are enumerated by integer revolutions with a 10⁻⁹-rad endpoint tolerance.

### 20.4 Maneuver display geometry and timing

The next burn opportunity for an inclination change is chosen from the ascending and descending node line of the circular orbit. A polar RAAN change is performed at the north or south pole. Argument of latitude u is in degrees and reduced to [0,360). The branch rule for inclination selects the descending node even if u is exactly zero. The polar rule includes the current pole at equality.

<!-- @eq APP-006 -->
```math
\begin{aligned}u_b&=\begin{cases}180^\circ&u\le180^\circ\\360^\circ&u>180^\circ\end{cases}&&\text{inclination}\\u_b&=\begin{cases}90^\circ&u\le90^\circ\\270^\circ&90^\circ<u\le270^\circ\\450^\circ&u>270^\circ\end{cases}&&\text{polar RAAN}\\t_b&=(u_b-u)T/360^\circ\end{aligned} \tag{214}
```

**Implementation Reference — APP-006, Equation (214).** `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveInclinationChange` (lines 21–49); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solvePolarRaanChange` (lines 75–105). Circular-only timing policy inspected and example branches tested; not general plane-intersection targeting. **Status:** Confirmed Correct.

Equation (214), for the OTC circular period 5828.516651 s, gives a node wait of (360°−270°)/360° × 5828.516651 s = 1457.129163 s. A polar burn beginning at 30° waits (90°−30°)/360° × 5828.516651 s = 971.419442 s (16.190324 min).

For rendering a Hohmann arc, the argument u is measured from the departure point rather than always from periapsis. The signed eccentricity is negative on a lowering transfer. The canonical elliptic Kepler solve uses the absolute eccentricity. Fraction f of transfer time maps to mean anomaly; the lowering arc starts at apoapsis.

<!-- @eq APP-007 -->
```math
\begin{aligned}a_t&=(R_1+R_2)/2,\quad e_s=(R_2-R_1)/(R_1+R_2),\quad p_t=a_t(1-e_s^2)\\r(u)&=p_t/(1+e_s\cos u),\quad M=\begin{cases}\pi f&e_s\ge0\\\pi(1+f)&e_s<0\end{cases}\end{aligned} \tag{215}
```

**Implementation Reference — APP-007, Equation (215).** `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::transferEllipse` (lines 240–245); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::transferU` (lines 249–256). Signed geometry and endpoint radii verified. Angle converted from canonical true anomaly to departure-relative degrees; f clamped to endpoints. **Status:** Confirmed Correct.

Equation (215), R₁ = 14000 km, R₂ = 7000 km, gives a_t = (14000+7000) km/2 = 10500 km, e_s = −7000/21000 = −1/3 and p_t = 9333.333333 km. Then r(0) = 9333.333333 km/(1−1/3) = 14000 km, r(π) = 9333.333333 km/(1+1/3) = 7000 km.

The separate option performs the higher-radius plane change at the pre-tangential-burn speed v_i, then changes speed to v_f. The other Hohmann impulse is added. This is a particular ordering, not a proof of global optimality; the two-impulse combined and lower-radius alternatives remain separate choices.

<!-- @eq APP-008 -->
```math
\Delta v_{\rm separate}=2v_i\sin(|\Delta i|/2)+|v_f-v_i|+\Delta v_{\rm other} \tag{216}
```

**Implementation Reference — APP-008, Equation (216).** `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombined` (lines 130–157); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombinedOptions` (lines 167–199). Independent 7000-to-14000 km, 20-degree change example reproduced under both profiles. Angles in this equation are radians. **Status:** Confirmed Correct.

Using Equation (216) with OTC values v_i = 4.356715889 km/s, v_f = 5.335865441 km/s, Δv_other = 1.167378504 km/s, Δi = 20°, gives 2(4.356715889 km/s) sin(10°) + |5.335865441−4.356715889| km/s + 1.167378504 km/s = 3.659599605 km/s. The wrapper returns a warning for same-orbit coplanar rendezvous elsewhere; it is not a valid phasing solution merely because a numerical placeholder exists.

### 20.5 Averaged drag history and interpolation

The Perturbations Explorer uses the canonical quadrature rates with a combined drag coefficient B (m²/kg), freezes eccentricity change for e ≤ 10⁻⁵, and integrates the two elements with RK4. The nominal change in semimajor axis per step is 5 km, limited by the remaining simulation cap. The accepted eccentricity is clamped to zero. The history stores time in days and is sampled by linear interpolation between accepted states.

<!-- @eq APP-009 -->
```math
\begin{aligned}B&=C_D(A/m)F_{\rm solar},\quad \dot e_{\rm web}=\begin{cases}0&e\le10^{-5}\\\dot e_{\rm avg}&e>10^{-5}\end{cases}\\h&=\min\left(5\ {\rm km}/|\dot a|,t_{\rm cap}-t\right),\quad e_{k+1}=\max(0,e_{\rm RK4})\\\mathbf y(t)&=(1-f)\mathbf y_k+f\mathbf y_{k+1},\quad f=(t-t_k)/(t_{k+1}-t_k)\end{aligned} \tag{217}
```

**Implementation Reference — APP-009, Equation (217).** `tools/inertial-frame/perturbations/perturbations-math.js::dragRates` (lines 62–66); `tools/inertial-frame/perturbations/perturbations-math.js::decayHistory` (lines 70–90); `tools/inertial-frame/perturbations/perturbations-math.js::sampleHistory` (lines 92–103). Source policy and synthetic interpolation checked; accepted-node reentry threshold, 20000-step limit, no continuous impact event or adaptive error guarantee. Not identical to portable decay history. **Status:** Confirmed Correct.

Here y = (a,e). Using Equation (217), y₀ = (7000 km,0.1) at 0 days and y₁ = (6990 km,0.08) at 2 days, a request at 0.5 days gives f = 0.5 days/2 days = 0.25; a = 0.75(7000 km)+0.25(6990 km) = 6997.5 km, e = 0.75(0.1)+0.25(0.08) = 0.095. Requests outside the history clamp to the endpoint.

### 20.6 Relative-motion coast and crossing selection

The Burn Sandbox uses the latest burn state at or before the requested time (including a 10⁻⁹ s comparison tolerance). The next phase is calculated from the current CW modal angle and a target angle. A time less than 10⁻⁴ of a period is postponed by one period; the plane crossing selects the lesser of two such times. This intentionally differs from a machine-precision strict-future policy.

<!-- @eq APP-010 -->
```math
\begin{aligned}T&=2\pi/n,\quad \tau(\phi,\psi)=\frac{(\psi-\phi)\bmod2\pi}{n}\\\tau_+(\phi,\psi)&=\begin{cases}\tau+T&\tau<10^{-4}T\\\tau&\tau\ge10^{-4}T\end{cases}\\t_{\rm cross}&=\min[\tau_+(\phi_z,0),\tau_+(\phi_z,\pi)]\end{aligned} \tag{218}
```

**Implementation Reference — APP-010, Equation (218).** `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::timeToCoastStop` (lines 30–35); `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::chaseStateAt` (lines 22–26). Source policy checked; undefined phase returns null. Crossing at current phase excluded by UI sliver rule. CW assumptions apply. **Status:** Confirmed Correct.

Equation (218), with OTC circular T = 5828.516651 s and φ_z = 0, gives τ₊(0,0) = T and τ₊(0,π) = T/2; next crossing = 2914.258325 s. The uniform path sample in `coastPath` (lines 38–40) evaluates CW at T k/N, k = 0,…,N, not a numerical integration.

### 20.7 Mean Sun and prescribed secular evolution

The Sun-Synchronous tool uses a tropical year and a uniform right ascension rate of 2π per year. Its display advances the initial RAAN using the circular secular J2 rate (Equations 179–181), and the inverse local-time display uses Ω = α_s + 15°(L−12), with L in hours. See `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::sunRightAscension` (lines 34–34), `raanAfter` (lines 35–35), `raanForNodeTime` (lines 39–39). These are mean-angle models, not apparent-Sun or high-fidelity ephemerides. The Perturbations Explorer separately uses a Julian-year mean rate and prescribed signed GEO tilt; its `geoTilt` (lines 172–172) sets the node to 90°−180° t/P, t and P in years.

### 20.8 Active-profile equilibrium geometry

Longitude λ is east-positive in degrees; wrap₁₈₀ returns [−180°,180°). The canonical Equation (185) supplies the phase λ₀, stable/unstable pairs and restoring acceleration. The display derives both pairs from the model and uses them for the amplitude A. The label/geometry group rotates by the active phase minus its construction phase. A start within 0.01° of an unstable point is advanced by 0.05° for visibility; this is an illustrative initial condition, not a force. The period display returns infinity for A > 89.9°; the physical separatrix is at 90°.

<!-- @eq APP-011 -->
```math
\begin{aligned}\lambda_s&=\mathrm{wrap}_{180}(\lambda_0+90^\circ+180^\circ k),\quad\lambda_u=\mathrm{wrap}_{180}(\lambda_0+180^\circ k)\\ A&=\min\left(90^\circ,\min_{\lambda_s}|\mathrm{wrap}_{180}(\lambda-\lambda_s)|\right)\\ W&=2E_\lambda(\lambda,0)/K=\cos(2(\lambda-\lambda_0))\end{aligned} \tag{219}
```

**Implementation Reference — APP-011, Equation (219).** `tools/inertial-frame/perturbations/perturbations-math.js::STABLE_LON / UNSTABLE_LON` (lines 131–138); `tools/inertial-frame/perturbations/perturbations-math.js::nearestStable` (lines 146–152); `tools/inertial-frame/perturbations/perturbations-math.js::librationPeriodDays` (lines 156–160); `tools/inertial-frame/perturbations/perturbations.js::refreshEquilibria` (lines 1015–1025); `tools/inertial-frame/perturbations/perturbations.js::startLon` (lines 1059–1065); `tools/inertial-frame/perturbations/perturbations.js::stats` (lines 1149–1164). Model, equilibrium signs, period and profile switch independently tested; final scene review deferred. **Status:** Confirmed Correct. Additional audited callers: `tools/inertial-frame/perturbations/perturbations.js::buildJ22` (lines 966–1013).

For OTC the phase is −15°; the stable pair is 75° and −105°. WGS-84 phase −14.9287845784° gives 75.0712154216° and −104.9287845784°, and unstable −14.9287845784° and 165.0712154216°. The former fixed-marker error was 0.0712154216°; it is eliminated. The residual WGS-84 acceleration at the stable point is 4.87×10⁻³¹ rad/s² (roundoff). The canonical force and constants are unchanged. Libration-period comparisons use independent midpoint quadrature of the elliptic integral, with both profiles tested.

### 20.9 Verification scope and limitations

The numerical verification record includes both physical-profile regression suites, 74 strict scientific checks, independent reference generators, 90 long-arc records, 600 independent conic reconstructions and ten exact singular-reference cases. The corrected WGS-84 marker and ideal maneuver continuity have dedicated regression tests. The owner reported 15/15 automated offline pages on an earlier revision; raw browser output was not supplied. Individual browser inspection and hosted acceptance remain deferred. See [Verification](../VERIFICATION.md) and [Known limitations](../KNOWN_LIMITATIONS.md) for evidence, open findings and the scope of acceptance.

The canonical Sun and Moon series (Equations 80–81) retain their physical-accuracy/epoch limitations, independent of arithmetic verification. Relative-motion naming (Equation 127) is a heuristic. Fixed nominal GEO radius in the perturbation lesson is an approximation, not an exact profile-specific synchronous radius. The supplementary application audit below distinguishes equations, delegated calculations, display diagnostics and presentation geometry. Source inspection and registered references are not equivalent to independent runtime verification of every private branch.

[Previous chapter](chapter-19.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-21.md)
