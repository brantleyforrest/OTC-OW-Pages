[Previous chapter](chapter-16.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-18.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 17. Shared engineering relationships

The following reusable relationships complement the state, ground-track and propulsion equations above. They are defined independently of any course syllabus or grading convention. Equation identifiers are permanent. Engineering display numbers are consecutive; educational-only relationships are documented and numbered separately.

### 17.1 Orbital period and swept area

Under inverse-square central gravity, conservation of specific angular momentum gives the constant area rate h/2, in km²/s. For a bound ellipse, the period P (s) determines the semimajor axis a (km), and vice versa, for gravitational parameter μ (km³/s²). The area-rate expression is a derived physical identity; the named functions implement the period relationship.

<!-- @eq EDU-001 -->
```math
\frac{dA}{dt}=\frac12\|\mathbf r\times\mathbf v\|=h/2,\qquad P^2=4\pi^2a^3/\mu \tag{198}
```

**Implementation Reference — EDU-001, Equation (198).** `math/orbital-elements/elements.mjs::semimajorAxisFromPeriod` (lines 143–147); `math/orbital-elements/elements.mjs::ellipsePeriod` (lines 122–126). Positive bound-orbit a and P. **Status:** Confirmed Correct (stated scope).

### 17.2 Apsis speeds and inverse vis-viva

At periapsis and apoapsis, vis-viva and the radius relationships give the speeds below (km/s). The eccentricity e is dimensionless, and the radii and a are in km. The reciprocal semimajor axis is also obtained from instantaneous radius r and speed v. At zero energy the reciprocal is zero; the orbit has no finite semimajor axis. A finite apoapsis requires an ellipse.

<!-- @eq EDU-005 -->
```math
v_p=\sqrt{\mu(1+e)/r_p},\quad v_a=\sqrt{\mu(1-e)/r_a},\quad 1/a=2/r-v^2/\mu \tag{199}
```

**Implementation Reference — EDU-005, Equation (199).** `math/orbital-elements/elements.mjs::apsisSpeed` (lines 129–134); `math/orbital-elements/elements.mjs::reciprocalSemimajorAxis` (lines 136–140). General conic handling is described in the elements chapter. **Status:** Confirmed Correct (stated scope).

### 17.3 Recovering eccentricity from elapsed time

For a bound ellipse, at true anomaly π/2 the eccentric anomaly is arccos(e). Kepler's equation then gives the elapsed time t₉₀ from periapsis, in seconds, in terms of the period P. This time decreases monotonically with eccentricity over the supported interval, permitting a bracketed scalar inversion. This relationship does not depend on a ground-track Earth rotation approximation.

<!-- @eq EDU-006 -->
```math
t_{90}=\frac{P}{2\pi}(\arccos e-e\sqrt{1-e^2}) \tag{200}
```

**Implementation Reference — EDU-006, Equation (200).** `math/ground-track/ground-track.mjs::eccentricityFromQuarterAnomalyTime` (lines 54–63). Validated bracket, endpoints and bisection; default interval 0 ≤ e ≤ 0.95. **Status:** Confirmed Correct (stated scope).

### 17.4 Inverse rocket equation

For the ideal rocket model of Section 14, the required mass ratio R_m, specific impulse, initial mass and final mass follow by rearranging Equation (157). Here ΔV is in km/s, g₀ is in m/s², I_sp in seconds, and masses in kg. The factor of 1000 converts ΔV to m/s. The inverse specific-impulse expression requires positive delta-v and a mass ratio greater than unity.

<!-- @eq EDU-008 -->
```math
R_m=\exp\left(\frac{1000\Delta V}{I_{sp}g_0}\right),\quad I_{sp}=\frac{1000\Delta V}{g_0\ln R_m},\quad m_i=m_fR_m,\quad m_f=m_i/R_m \tag{201}
```

**Implementation Reference — EDU-008, Equation (201).** `math/propulsion/propulsion.mjs::rocketMassRatio` (lines 26–31); `math/propulsion/propulsion.mjs::rocketFinalMass` (lines 33–40); `math/propulsion/propulsion.mjs::rocketInitialMass` (lines 42–46); `math/propulsion/propulsion.mjs::rocketSpecificImpulse` (lines 48–53). Positive masses and explicit reference gravity; stable evaluation near equal masses. **Status:** Confirmed Correct (stated scope).

[Previous chapter](chapter-16.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-18.md)
