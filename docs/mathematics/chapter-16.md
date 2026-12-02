[Previous chapter](chapter-15.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-17.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 16. Supplementary orbital mathematics

The preceding chapters calculate spacecraft states. This chapter uses those states to describe what an observer on Earth sees, how orbital elements change slowly, and how Earth, the Sun and the Moon move relative to one another. Some models deliberately average out rapid orbital motion. Others are simplified descriptions of a particular teaching concept. They must not be substituted for the full instantaneous equations of motion without checking their assumptions.

### 16.1 Ground tracks

A ground track is the path of the point directly below the spacecraft on a spherical Earth. The spacecraft can follow the same inertial orbit on every revolution while its ground track moves west because Earth rotates east. Let Q be the ECI-to-ECEF rotation defined in Section 6. The unit vector u points from Earth's center toward the spacecraft in Earth-fixed axes. Geocentric latitude φ measures angle above the equator; longitude λ measures angle east of the prime meridian. Both are in radians. This is a radial projection, not a geodetic latitude on an ellipsoid. At either pole, longitude has no unique value.

<!-- @eq GND-001 -->
```math
\mathbf u=Q\frac{\mathbf r}{\|\mathbf r\|},\quad \phi=\mathrm{atan2}(u_z,\sqrt{u_x^2+u_y^2}),\quad \lambda=\mathrm{atan2}(u_y,u_x) \tag{170}
```

**Implementation Reference — GND-001, Equation (170).** `math/ground-track/ground-track.mjs::groundTrackPoint` (lines 11–18). Uses the Earth frame at the specified epoch, or an explicitly supplied rotation angle. Returns null longitude at a pole. Related application or study implementation: `tools/inertial-frame/ground-track/ground-track-math.js::subSatellitePoint` (lines 76–83).

A constant-rate Earth model is useful when teaching the effect of rotation separately from astronomical time. Let θ be the eastward Earth rotation angle, ω the constant rate (rad/s), and t elapsed seconds. The angle is wrapped into a full turn. This model may be selected instead of the epoch-dependent sidereal rotation.

<!-- @eq GND-002 -->
```math
\theta(t)=\theta_0+\omega t\pmod{2\pi} \tag{171}
```

**Implementation Reference — GND-002, Equation (171).** `math/time/time.mjs::advanceUniformAngle` (lines 39–42). Shared mathematical operation. `math/ground-track/ground-track.mjs::uniformEarthAngle` (lines 20–23). The input θ₀ is the angle at t = 0. Related application or study implementation: `tools/inertial-frame/ground-track/ground-track-math.js::earthTurn` (lines 61–61). Additional audited callers: `tools/inertial-frame/perturbations/perturbations.js::raanNow / argpNow` (lines 739–740).

An ascending node is the crossing from south to north; a descending node is the opposite crossing. In an inclined ellipse the argument of latitude u equals argument of periapsis ω plus true anomaly ν. Thus u is zero at the ascending node and π at the descending node. Convert each node anomaly to eccentric anomaly E and then mean anomaly M. Mean anomaly advances uniformly at rate n. The modulo operation gives the elapsed angle since the most recent ascending node. The quantities a, e, p and P are semimajor axis, eccentricity, semilatus rectum and period. An equatorial orbit has no distinct ascending node.

<!-- @eq GND-003 -->
```math
\begin{aligned}\nu_A&=-\omega,\quad \nu_D=\pi-\omega,\quad E(\nu)=\mathrm{atan2}(\sqrt{1-e^2}\sin\nu,e+\cos\nu)\\M&=E-e\sin E,\quad P=2\pi/n,\quad t_{since,A}=\frac{(M-M_A)\bmod 2\pi}{n}\\r_A&=p/(1+e\cos\omega),\quad r_D=p/(1-e\cos\omega)\end{aligned} \tag{172}
```

**Implementation Reference — GND-003, Equation (172).** `math/ground-track/ground-track.mjs::groundTrackNodes` (lines 25–35). Returns strictly future node times and the previous ascending-node elapsed time; no node for equatorial geometry. Related application or study implementation: `tools/inertial-frame/ground-track/ground-track-math.js::lastAscendingNode` (lines 65–72); `tools/inertial-frame/ground-track/ground-track-math.js::nodeRadii` (lines 47–47).

After a complete unperturbed revolution, the inertial position is the same. Earth has rotated by ω times the period, so the unwrapped change in longitude is negative. The same ground track repeats after an integer number of orbital periods if the total Earth rotation is an integer number of turns. Precession, drag and nonuniform rotation can change this result.

<!-- @eq GND-004 -->
```math
\Delta\lambda=-\omega P,\quad N\omega P=2\pi k\quad\text{(repeat condition)} \tag{173}
```

**Implementation Reference — GND-004, Equation (173).** `math/ground-track/ground-track.mjs::groundTrackLongitudeShift` (lines 37–41). The function returns the signed shift; the repeat condition is its mathematical consequence, not a repeat-orbit search algorithm. **Status:** Confirmed Correct (stated scope).

`math/ground-track/ground-track.mjs::sampleGroundTrack` obtains position and velocity at the specified elapsed times from the propagation service, then applies Equation (170). A stopped trajectory retains its actual final state time. It does not generate valid points after a propagation failure. Longitude is wrapped, so a plotted polyline should split at the map seam rather than draw across the map. A uniform-rotation ground-track test can also be evaluated independently of the sidereal time model.

### 16.2 Solar, sidereal and synodic periods

A mean solar day is the time between two successive passages of the mean Sun across the same local meridian. A sidereal day measures a full rotation relative to inertial axes. Earth moves around the Sun in the same sense as its spin. During a solar day Earth must therefore rotate one full turn plus the angle through which it travels around the Sun. In the uniform mean-Sun model, let D be the solar day and Y the year, both in seconds.

<!-- @eq CEL-001 -->
```math
\omega_{orbit}=2\pi/Y,\quad \omega_{spin}=2\pi/D+\omega_{orbit},\quad D_{sid}=2\pi/\omega_{spin},\quad \Delta\theta=D\omega_{orbit} \tag{174}
```

**Implementation Reference — CEL-001, Equation (174).** `math/celestial/celestial.mjs::solarSiderealPeriods` (lines 10–15). Ideal mean-Sun relationship; not a precision Earth rotation time standard. Related source: `tools/frames-and-time/solar-sidereal-day/solar-sidereal-day-math.js::SIDEREAL_DAY / SPIN_RATE / EXTRA_ROTATION_PER_DAY` (lines 14–15). **Status:** Confirmed Correct (stated scope).

The synodic period is the interval between repeated alignments of two bodies undergoing uniform angular motion in the same direction. Their relative angular rate is the difference between their rates. The Moon therefore takes longer to return to the same phase relative to the Sun than to complete a revolution relative to inertial axes. Use the same units for both periods; equal rates yield no finite repeat time.

<!-- @eq CEL-002 -->
```math
P_{syn}=\frac{1}{|1/P_1-1/P_2|} \tag{175}
```

**Implementation Reference — CEL-002, Equation (175).** `math/celestial/celestial.mjs::synodicPeriod` (lines 17–21). Returns null for equal periods. For unequal positive periods the implementation evaluates the algebraically equivalent ratio of the smaller period to the relative difference of the periods (normalized by the larger period), avoiding cancellation of reciprocal rates. Actual lunar phase intervals vary with orbital geometry. **Status:** Confirmed Correct (stated scope).

### 16.3 Time-dependent Sun–Earth–Moon geometry

The solar and lunar position series in the force-model chapter give Earth-centered vectors s and m, respectively, in km. They describe changing distances, directions and orbital inclinations using low-order astronomical approximations. They are evaluated at explicit UTC epoch milliseconds. All vectors must use the same educational equatorial axes. The direction from the Moon toward the Sun is s minus m, and the direction toward Earth is minus m. Let ψ be Sun–Moon elongation as seen from Earth and α the angle between the Sun and Earth as seen from the Moon. The illuminated fraction f of the visible lunar disc follows from projecting the illuminated hemisphere onto the visible disc. A full Moon has α near zero, while a new Moon has α near π. The angles are computed with atan2 of the cross-product magnitude and dot product of unit directions, which avoids the loss of resolution of acos near zero. To distinguish waxing from waning geometrically, rotate into ecliptic axes by negative obliquity ε, then compare projected longitudes. If either projection vanishes the longitude offset is undefined.

<!-- @eq CEL-003 -->
```math
\begin{aligned}\psi&=\angle(\mathbf s,\mathbf m),\quad\alpha=\angle(\mathbf s-\mathbf m,-\mathbf m),\quad f=\cos^2(\alpha/2)\\\mathbf s_e&=R_x(-\epsilon)\mathbf s,\quad\mathbf m_e=R_x(-\epsilon)\mathbf m,\quad\Delta\lambda_e=(\lambda_{m,e}-\lambda_{s,e})\bmod 2\pi\end{aligned} \tag{176}
```

**Implementation Reference — CEL-003, Equation (176).** `math/celestial/celestial.mjs::lunarPhaseGeometry` (lines 25–32); `math/celestial/celestial.mjs::separationAngle` (lines 23–23). Ideal illumination, no eclipse, light-time, apparent observer or limb corrections. Lunar phase and eclipse geometry are different concepts. **Status:** Confirmed Correct (stated scope).

To describe the motion relative to another origin, subtract that origin from every position vector. In a Sun-centered view Earth is at −s and the Moon is at m−s. In an Earth–Moon barycentric view, the origin is the common center of mass of Earth and Moon. Because gravitational parameter μ is proportional to mass, the barycenter b relative to Earth uses the same mass weighting. This is a translation, not a change in orientation. The vectors s, m and b are in km.

<!-- @eq CEL-004 -->
```math
\mathbf r_{E/S}=-\mathbf s,\quad\mathbf r_{M/S}=\mathbf m-\mathbf s,\quad\mathbf b=\frac{\mu_M}{\mu_E+\mu_M}\mathbf m,\quad\mathbf r_{j/B}=\mathbf r_{j/E}-\mathbf b \tag{177}
```

**Implementation Reference — CEL-004, Equation (177).** `math/celestial/celestial.mjs::sunEarthMoonGeometry` (lines 36–52). All three origins share the same axes. Uses explicit Earth and Moon gravitational parameters. The barycenter is computed from prescribed ephemerides, not by solving their mutual dynamics. **Status:** Confirmed Correct (stated scope).

An observer fixed to Earth sees a different motion because Earth rotates. Use Q at the same epoch as the position series. A time history of these vectors can show the Moon circling Earth, the Earth–Moon system moving around the Sun, and the apparent daily motion of the Sun and Moon in Earth-fixed coordinates.

<!-- @eq CEL-005 -->
```math
\mathbf s_F=Q(t)\mathbf s,\qquad\mathbf m_F=Q(t)\mathbf m \tag{178}
```

**Implementation Reference — CEL-005, Equation (178).** `math/celestial/celestial.mjs::sunEarthMoonGeometry` (lines 36–52). `sampleSunEarthMoon` evaluates the same geometry at a sequence of epochs. Custom position providers require declared model and common axes. No velocity or precision ephemeris claim is made. The reference checks verify the position series evaluation and coordinate geometry, not observational fidelity. **Status:** Confirmed Correct (stated scope).

### 16.4 Orbit-averaged J2 and Sun-synchronous orbits

The J2 acceleration in the force-model chapter arises from Earth's oblateness. Its instantaneous acceleration varies along the orbit. Over many revolutions, two important effects are rotation of the orbital plane (change in RAAN Ω) and rotation of periapsis within the plane (change in argument of periapsis ω). An orbit average describes the slow change, without the short-period oscillations. For a bound ellipse outside the reference surface, the first-order average gives the following rates. To derive them, average the J2 disturbing potential per unit mass over one Kepler period, using the areal law to weight each true anomaly by the time spent there. The result is $`\overline U=\mu J_2 R^2(1-3\cos^2 i)/(4a^3(1-e^2)^{3/2})`$. In the averaged Hamiltonian, the angular momenta conjugate to ω and Ω are $`h=\sqrt{\mu p}`$ and $`h_z=h\cos i`$. Differentiating the averaged potential with respect to h at fixed h_z and to h_z at fixed h, respectively (holding a fixed), yields the rates below. They assume a small perturbation and a fixed Kepler ellipse for averaging. Here R is the reference radius in km, i is inclination, and n is mean motion in rad/s.

<!-- @eq SEC-001 -->
```math
p=a(1-e^2),\quad n=\sqrt{\mu/a^3},\quad \dot\Omega=-\frac32J_2n(R/p)^2\cos i,\quad \dot\omega=\frac34J_2n(R/p)^2(5\cos^2 i-1) \tag{179}
```

**Implementation Reference — SEC-001, Equation (179).** `math/secular/secular.mjs::secularJ2Rates` (lines 11–18). Rates in rad/s. The individual angles are not defined in circular/equatorial singular cases; the function flags these. Independent Gauss-rate quadrature verifies the average. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::j2Rates` (lines 113–118); `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::nodalRate / j2Factor` (lines 25–26).

A Sun-synchronous orbit precesses at the mean annual angular rate of the Sun, so the orbital plane maintains approximately the same orientation relative to the mean Sun. Solving the nodal-rate equation for inclination gives the required value. For positive J2 and positive annual solar rate, the cosine is negative and the orbit is retrograde. If its magnitude exceeds one the desired orbit is infeasible within this model.

<!-- @eq SEC-002 -->
```math
\cos i=-\frac{2\dot\Omega_{Sun}}{3J_2n(R/p)^2},\qquad\dot\Omega_{Sun}=2\pi/Y \tag{180}
```

**Implementation Reference — SEC-002, Equation (180).** `math/secular/secular.mjs::sunSynchronousInclination` (lines 20–27). Explicit infeasibility, nonuniqueness and degenerate plane checks. Mean rate matching does not remove short-period variations. Related application or study implementation: `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::sunSyncCos` (lines 30–30); `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::sunSyncInclination` (lines 31–31); `tools/inertial-frame/perturbations/perturbations-math.js::sunSyncInclination` (lines 124–127).

Local mean solar time at an ascending node follows from its longitude relative to the mean Sun. Let α be the right ascension of the mean Sun in the same axes as Ω. Their wrapped difference is converted to hours. The descending node is half a turn away, hence twelve hours apart. This is not apparent solar time and does not include the equation of time.

<!-- @eq SEC-003 -->
```math
L_A=(12+(12/\pi)\,\mathrm{wrap}_{\pi}(\Omega-\alpha))\bmod24,\quad L_D=(L_A+12)\bmod24 \tag{181}
```

**Implementation Reference — SEC-003, Equation (181).** `math/secular/secular.mjs::nodeMeanLocalTime` (lines 29–33). Returns hours in the range [0,24). Related application or study implementation: `tools/inertial-frame/sun-synchronous/sun-synchronous-math.js::nodeLocalTime` (lines 38–38).

### 16.5 Orbit-averaged atmospheric decay

Drag removes orbital energy. A low periapsis can produce most of the drag during a small portion of each revolution. The starting ellipse can be specified using periapsis and apoapsis altitudes above the spherical reference surface. Their radii are measured from Earth’s center.

<!-- @eq SEC-004 -->
```math
r_p=R+h_p,\quad r_a=R+h_a,\quad a=(r_p+r_a)/2,\quad e=(r_a-r_p)/(r_a+r_p) \tag{182}
```

**Implementation Reference — SEC-004, Equation (182).** `math/secular/secular.mjs::ellipseFromApsisAltitudes` (lines 35–39). Nonnegative, ordered altitudes are required. Related source: `tools/inertial-frame/perturbations/perturbations-math.js::elementsFromAltitudes` (lines 34–36). **Status:** Confirmed Correct (stated scope).

For the averaged drag lesson assume a nonrotating atmosphere and a Kepler ellipse during one revolution. Let B be drag coefficient times area-to-mass ratio (m²/kg), ρ atmospheric density (kg/m³), E eccentric anomaly, q=1−e cos E, and P the Kepler period in seconds. The drag acceleration is opposite velocity with magnitude $`500B\rho v^2`$ in km/s² when v is in km/s. The energy derivative is velocity dotted with drag acceleration; differentiating energy $`-\mu/(2a)`$ gives the instantaneous rate of a. The angular momentum derivative is $`-500B\rho v\mathbf h`$. Differentiating $`e^2=1+2\mathcal E h^2/\mu^2`$ gives the rate of eccentricity for nonzero e, where energy is per unit mass. Substitute $`v^2=(\mu/a)(1+e\cos E)/q`$ and $`dt=q\,dE/n`$, then average over P. The code uses equally spaced midpoint samples in E. Let w=2π/N with N the number of samples, $`c_k=\cos((k+1/2)w)`$, $`q_k=1-ec_k`$ and $`\rho_k=\rho(aq_k-R)`$.

<!-- @eq SEC-005 -->
```math
\begin{aligned}\langle\dot a\rangle&=-\frac{1000Ba^2 w}{P}\sum_{k=0}^{N-1}\rho_k\frac{(1+ec_k)^{3/2}}{\sqrt{q_k}}\\\langle\dot e\rangle&=-\frac{1000Ba(1-e^2)w}{P}\sum_{k=0}^{N-1}\rho_k c_k\sqrt{\frac{1+ec_k}{q_k}}\end{aligned} \tag{183}
```

**Implementation Reference — SEC-005, Equation (183).** `math/secular/secular.mjs::averagedDragRates` (lines 42–49). a rate in km/s, e rate in 1/s. The symmetric circular case sets average e rate to zero; the legacy lesson also sets it to zero for e ≤ 0.00001. The factor 1000 converts the SI drag coefficient to the km-based rate. Density remains the simplified tabulated atmosphere. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::dragRates` (lines 62–66).

To estimate decay over time, integrate the two averaged rates using RK4. Choose a step from the remaining duration, an upper time-step limit and a limit on the estimated change in a. The last condition controls the nominal semimajor-axis change, not a guaranteed local error. Recompute rates at the RK4 stages. A minimum altitude check stops the calculation before continuing through the reference surface.

<!-- @eq SEC-006 -->
```math
\Delta t=\min(t_f-t,\Delta t_{max},\Delta a_{max}/|\langle\dot a\rangle|) \tag{184}
```

**Implementation Reference — SEC-006, Equation (184).** `math/secular/secular.mjs::averagedDecayHistory` (lines 52–68). Zero a rate removes that constraint. The related legacy history uses a different nominal limit of 5 km and returns times in days. Stage checks are conservative, not exact continuous reentry event detection. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::decayHistory` (lines 70–90).

### 16.6 Geosynchronous and other perturbation lessons

A geostationary spacecraft would remain above one longitude in an ideal equatorial circular orbit. Earth's longitude-dependent gravity creates preferred longitudes. The simplified near-geostationary model keeps the radius near the circular synchronous radius r_g, and represents the longitude dynamics using the amplitude J22 and phase λ₀ of the second-order tesseral gravity term. The tangential acceleration follows from differentiating the tesseral potential with respect to longitude and dividing by radius. A small tangential acceleration changes semimajor axis by approximately 2a_t/n; the corresponding mean-motion change is −3n Δa/(2r_g). Combining them gives the longitude acceleration below. Stable longitudes have a restoring acceleration for small displacements, while unstable longitudes have acceleration away from equilibrium. Multiplying the longitude equation by longitude rate and integrating gives a conserved model energy E_λ. It has units of rad²/s², not spacecraft mechanical energy. Angles and rates are radians and radians/s.

<!-- @eq SEC-007 -->
```math
\begin{aligned}K&=18\mu R^2J_{22}/r_g^5,\quad\ddot\lambda=K\sin 2(\lambda-\lambda_0),\quad a_t=-Kr_g\sin 2(\lambda-\lambda_0)/3\\E_\lambda&=\dot\lambda^2/2+(K/2)\cos 2(\lambda-\lambda_0),\quad \Delta a=-2r_g\dot\lambda/(3n)\end{aligned} \tag{185}
```

**Implementation Reference — SEC-007, Equation (185).** `math/secular/secular.mjs::geoLongitudeModel` (lines 70–77). Stable longitudes λ₀ ± π/2; unstable λ₀ and λ₀+π. The canonical equilibria are derived from the active phase, not hard-coded longitudes. The Perturbations Explorer now derives its markers from this active model; see Equation (219). The related legacy driftPotential returns only the cosine factor, rather than E_λ. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::K22` (lines 135–135); `tools/inertial-frame/perturbations/perturbations-math.js::longitudeAccel` (lines 137–137); `tools/inertial-frame/perturbations/perturbations-math.js::tangentialAccel` (lines 136–136); `tools/inertial-frame/perturbations/perturbations-math.js::driftPotential` (lines 138–138); `tools/inertial-frame/perturbations/perturbations-math.js::semiMajorOffsetKm` (lines 162–162).

For this scalar teaching equation, a velocity Verlet step advances longitude using the initial acceleration, then averages the endpoint accelerations to update its rate. This second-order method is specific to this conservative scalar model; the spacecraft Cowell integrators remain RK4 and PD78.

<!-- @eq SEC-008 -->
```math
\lambda_1=\lambda_0+\dot\lambda_0\Delta t+\ddot\lambda_0\Delta t^2/2,\qquad\dot\lambda_1=\dot\lambda_0+(\ddot\lambda_0+\ddot\lambda_1)\Delta t/2 \tag{186}
```

**Implementation Reference — SEC-008, Equation (186).** `math/secular/secular.mjs::advanceGeoLongitude` (lines 79–86). Here subscripts 0 and 1 denote start and end of the step; the symbol λ₀ here is the starting longitude, not the gravity phase. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::stepLongitude` (lines 141–144).

The nonlinear longitude oscillation has a longer period at larger amplitudes. Its period can be written using the complete elliptic integral of the first kind K_e(m), where m is a dimensionless parameter between zero and one. The arithmetic–geometric mean algorithm starts with a₀=1 and b₀ equal to the square root of 1−m. Repeatedly average the two numbers arithmetically and geometrically until they agree; the integral equals π divided by twice their common limit.

<!-- @eq SEC-009 -->
```math
K_e(m)=\int_0^{\pi/2}\frac{du}{\sqrt{1-m\sin^2u}}=\frac{\pi}{2\,\mathrm{AGM}(1,\sqrt{1-m})},\quad a_{j+1}=(a_j+b_j)/2,\quad b_{j+1}=\sqrt{a_jb_j} \tag{187}
```

**Implementation Reference — SEC-009, Equation (187).** `math/secular/secular.mjs::completeEllipticK` (lines 88–91). At m=1 the integral diverges. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::ellipticK` (lines 153–155).

Let A be the longitude amplitude measured from a stable point. Write λ−λ_stable as displacement δ; the restoring equation is $`\ddot\delta=-K\sin2\delta`$. Conservation of E_λ gives $`\dot\delta^2=2K(\sin^2 A-\sin^2\delta)`$. Substituting sin δ = sin A sin u in the quarter-period integral gives the period below. At 90 degrees the boundary between oscillation and circulation is reached and the period diverges.

<!-- @eq SEC-010 -->
```math
P_{lib}=4K_e(\sin^2 A)/\sqrt{2K} \tag{188}
```

**Implementation Reference — SEC-010, Equation (188).** `math/secular/secular.mjs::geoLibrationPeriod` (lines 92–95). Seconds. Valid within the libration region. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::librationPeriodDays` (lines 157–160).

An inclined circular geosynchronous orbit produces a north–south oscillation and an east–west oscillation in the ground track. Let u be argument of latitude and i inclination. Project the orbital direction onto the equatorial plane, and subtract the uniform Earth rotation angle u, assuming the orbital and Earth rates match. This gives the familiar figure-eight track for moderate inclination.

<!-- @eq SEC-011 -->
```math
\phi=\mathrm{atan2}(\sin i\sin u,\sqrt{\cos^2u+\cos^2i\sin^2u}),\quad\Delta\lambda=\mathrm{wrap}_\pi(\mathrm{atan2}(\cos i\sin u,\cos u)-u) \tag{189}
```

**Implementation Reference — SEC-011, Equation (189).** `math/secular/secular.mjs::inclinedGeoPoint` (lines 97–100). Longitude undefined at the poles. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::figureEight` (lines 174–176).

Solar radiation pressure (SRP) can slowly change the eccentricity vector. The simplified circular GEO lesson assumes constant pressure acceleration magnitude a_s, constant orbital speed v, full sunlight, and a uniformly moving Sun at angular rate n_s. Orbit averaging the in-plane eccentricity-vector response to a constant inertial acceleration gives a perpendicular rate of magnitude 3a_s/(2v). With the lesson axes chosen so that the initial rate points along +y, integrate $`\dot e_x=-3a_s\sin(n_s t)/(2v)`$ and $`\dot e_y=3a_s\cos(n_s t)/(2v)`$ from zero initial eccentricity. The eccentricity magnitude is the norm of the two components.

<!-- @eq SEC-012 -->
```math
A_e=3a_s/(2vn_s),\quad e_x=A_e(\cos(n_st)-1),\quad e_y=A_e\sin(n_st) \tag{190}
```

**Implementation Reference — SEC-012, Equation (190).** `math/secular/secular.mjs::solarPressureEccentricity` (lines 102–107). Dimensionless eccentricity components. Not a general SRP trajectory; eclipses and the changing osculating orbit are neglected. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::srpEccVector` (lines 184–187).

For a distant body of gravitational parameter μ₃ and distance d, the radial differential gravity between two points separated by r along the body direction is the derivative of μ₃/d² times r. This gives the leading tidal scale when r is much smaller than d. The actual vector acceleration depends on orientation and is computed by the third-body force equations.

<!-- @eq SEC-013 -->
```math
a_{tidal}=2\mu_3r/d^3 \tag{191}
```

**Implementation Reference — SEC-013, Equation (191).** `math/secular/secular.mjs::tidalAccelerationScale` (lines 109–112). Characteristic radial magnitude in km/s², not a full force vector. The full legacy vector formula is not this scalar approximation. Related source: `tools/inertial-frame/perturbations/perturbations-math.js::accelerationsAt` (lines 191–194). **Status:** Confirmed Correct (stated scope).

The GEO inclination lesson also uses a prescribed sinusoidal tilt. Its maximum inclination I and time scale T determine the signed tilt, its derivative, and a prescribed node angle. These are parameters of an illustrative curve, not results of integrating solar and lunar gravity. The signed value is not always a physical classical inclination.

<!-- @eq SEC-014 -->
```math
q=\pi t/T,\quad i_{signed}=I\sin q,\quad \dot i_{signed}=I\pi\cos q/T,\quad \Omega=\mathrm{wrap}_\pi(\pi/2-q) \tag{192}
```

**Implementation Reference — SEC-014, Equation (192).** `math/secular/secular.mjs::geoTiltLesson` (lines 114–117). Empirical teaching curve only. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::geoTilt` (lines 172–172); `tools/inertial-frame/perturbations/perturbations-math.js::geoTiltRate` (lines 173–173).

Matching the angular rate of a circular orbit with a specified Earth rotation rate ω gives the geosynchronous radius r_g in km. To remain geostationary, the orbit must additionally be equatorial and prograde.

<!-- @eq SEC-015 -->
```math
r_g=(\mu/\omega^2)^{1/3} \tag{193}
```

**Implementation Reference — SEC-015, Equation (193).** `math/secular/secular.mjs::geosynchronousRadius` (lines 119–122). Derives directly from circular force balance and n=ω. Related source: `tools/frames-and-time/frame-observatory/frame-observatory-math.js::GEO_RADIUS` (lines 23–23). **Status:** Confirmed Correct (stated scope).

For an inclined ellipse, apoapsis is at true anomaly π. The geocentric latitude there follows from u=ω+π and the vertical component of the orbital unit direction. In a circular orbit there is no unique apoapsis.

<!-- @eq SEC-016 -->
```math
\phi_a=\arcsin(-\sin i\sin\omega) \tag{194}
```

**Implementation Reference — SEC-016, Equation (194).** `math/secular/secular.mjs::apoapsisLatitude` (lines 124–127). Requires a defined periapsis direction. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::apogeeLatitude` (lines 128–128).

The perturbation-magnitude lesson compares characteristic accelerations at altitude h. Let r=R+h, g=μ/r², B=C_D A/m, solar pressure P_s in N/m², and C_R the reflection coefficient. These are approximate scales for a circular orbit, not simultaneous components of a particular state. The tesseral and zonal expressions represent selected characteristic magnitudes; the drag scale assumes a nonrotating atmosphere. A third-body sum is a sum of magnitudes, not a vector sum.

<!-- @eq SEC-017 -->
```math
\begin{aligned}a_{J2}&=1.5|J_2|g(R/r)^2,\quad a_{J22}=6|J_{22}|g(R/r)^2\\a_{drag}&=500\rho B\mu/r,\quad a_{SRP}=P_sC_RA/(1000m),\quad a_{3}=a_{tidal,Sun}+a_{tidal,Moon}\end{aligned} \tag{195}
```

**Implementation Reference — SEC-017, Equation (195).** `math/secular/secular.mjs::perturbationMagnitudeEstimates` (lines 129–136). All outputs km/s². Legacy lesson displays m/s². Drag beyond the tabulated altitude range is reported unavailable. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::accelerationsAt` (lines 191–194).

The drag heating visualization uses a logarithmic index of density and speed squared, not a physical heat-flux equation. The index is the logarithm of numerical density measured in kg/m³ and speed measured in km/s, or equivalently of their ratios to those unit reference values. No heat transfer coefficient or thermal response is included.

<!-- @eq SEC-018 -->
```math
H_{index}=\log_{10}(\rho/(1\,\mathrm{kg/m^3}))+2\log_{10}(v/(1\,\mathrm{km/s})) \tag{196}
```

**Implementation Reference — SEC-018, Equation (196).** `math/secular/secular.mjs::dragHeatProxy` (lines 138–141). Dimensionless teaching index; null for zero density. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::dragHeat` (lines 106–110).

The stationkeeping lesson assigns an empirical maximum annual east–west budget V_EW and fixed annual north–south budgets V_M and V_S for lunar and solar effects. A longitude-dependent sinusoid scales the east–west budget. The north–south budget is their simple sum. These are in m/s per year; they are not maneuver requirements obtained from a controlled dynamical simulation.

<!-- @eq SEC-019 -->
```math
\Delta V_{EW}=V_{EW}|\sin 2(\lambda-\lambda_0)|,\qquad\Delta V_{NS}=V_M+V_S \tag{197}
```

**Implementation Reference — SEC-019, Equation (197).** `math/secular/secular.mjs::geoStationkeepingLesson` (lines 143–147). Empirical lesson only. Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::eastWestDvPerYear` (lines 163–163).

[Previous chapter](chapter-15.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-17.md)
