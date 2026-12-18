[Previous chapter](chapter-06.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-08.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 7. Osculating orbital geometry

### 7.1 Cartesian invariants and conic classification

An orbital state consists of position $`\mathbf r`$ and velocity $`\mathbf v`$ at an instant. Let $`\mu>0`$ be the gravitational parameter (km³/s²), $`R=\|\mathbf r\|`$ the radius (km) and $`V=\|\mathbf v\|`$ the speed (km/s). In point-mass two-body gravity the state defines an orbit whose energy and angular momentum remain constant. Under other forces, the same calculations describe an osculating orbit: the two-body orbit that matches the instantaneous state, not the entire future trajectory. At zero radius the point-mass model is undefined.

<!-- @eq COE-001 -->
```math
\mathbf h=\mathbf r\times\mathbf v,\qquad H=\|\mathbf h\| \tag{38}
```

**Implementation Reference — COE-001, Equation (38).** `math/orbital-elements/elements.mjs::orbitalInvariants` (lines 6–10). Specific angular momentum in km²/s; independently generated conic normal and magnitude. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

<!-- @eq COE-002 -->
```math
\epsilon=\frac{V^2}{2}-\frac{\mu}{R} \tag{39}
```

**Implementation Reference — COE-002, Equation (39).** `math/orbital-elements/elements.mjs::specificEnergies` (lines 110–114). Shared mathematical operation. `math/orbital-elements/elements.mjs::orbitalInvariants` (lines 6–12). Energy in km²/s²; independent reference energy from conic parameters. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

The eccentricity vector $`\mathbf e`$ describes the shape and orientation of the orbit. Its magnitude $`e`$ has no units; if nonzero, the vector points toward periapsis. In two-body motion, acceleration is $`-\mu\mathbf r/R^3`$ and angular momentum is constant. Differentiate $`\mathbf v\times\mathbf h/\mu`$ and $`\mathbf r/R`$: their derivatives are equal, so their difference is constant. The expanded vector formula is algebraically equivalent.

<!-- @eq COE-003 -->
```math
\mathbf e=\frac{\mathbf v\times\mathbf h}{\mu}-\frac{\mathbf r}{R},\qquad e=\|\mathbf e\| \tag{40}
```

**Implementation Reference — COE-003, Equation (40).** `math/orbital-elements/elements.mjs::orbitalInvariants` (lines 6–14). Cross-product representation, independently generated eccentricity vector. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

The semilatus rectum $`p`$ is a distance in km that sets the size of a nonradial conic (the orbit curve). It equals the orbital radius when the true anomaly is 90°. Since $`H=Rv_I`$, taking the dot product of Equation (40) with the radial unit vector gives $`e\cos\nu=H^2/(\mu R)-1`$. Rearranging produces the radius equation (46).

<!-- @eq COE-004 -->
```math
p=H^2/\mu \tag{41}
```

**Implementation Reference — COE-004, Equation (41).** `math/orbital-elements/elements.mjs::orbitalInvariants` (lines 6–16). Equivalent H*(H/mu) evaluation; reference p known independently. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

For a nonradial orbit, energy tells us whether the orbit is bound. A negative value gives an ellipse (including a circle), a positive value gives a hyperbola, and zero gives a parabola. The semimajor axis $`a`$ (km) is positive for an ellipse and negative by convention for a hyperbola; it has no finite value for a parabola. Near zero, roundoff makes exact classification difficult. The code divides the energy by the scale $`s_\epsilon=\max(V^2/2,\mu/R)`$ to form the dimensionless ratio $`\eta`$. If its magnitude is at most 32 times machine epsilon $`u=2^{-52}`$, it labels the state parabolic and returns `a: null`. Otherwise it uses the sign of the energy. Raw energy and eccentricity are retained. A radial trajectory can have any energy sign, but it has no orbital plane. The code labels zero computed angular momentum radial, and a normalized cross product no greater than $`32u`$ near-radial if nonzero. In both cases it returns no classical angular reconstruction. These thresholds are numerical choices, not definitions of exact conics.

<!-- @eq COE-005 -->
```math
\eta=\frac{\epsilon}{s_\epsilon},\qquad a=-\frac{\mu}{2\epsilon}\quad(|\eta|>32u) \tag{42}
```

**Implementation Reference — COE-005, Equation (42).** `math/orbital-elements/elements.mjs::orbitalInvariants` (lines 6–24). Energy classification and numerical degeneracy policy; both profiles, near-parabolic and radial cases tested. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

### 7.2 Classical angles and singular geometry

To measure an angle from vector $`\mathbf u`$ to vector $`\mathbf w`$ in a plane, choose the unit normal $`\hat{\mathbf k}`$ to set the positive direction of rotation. Normalize both vectors. Their dot product gives the cosine; their cross product projected along the normal gives the signed sine. The function `atan2` uses both to choose the correct quadrant. Equation (43) wraps the result to one full turn.

<!-- @eq COE-006 -->
```math
\angle_{\hat{\mathbf k}}(\mathbf u,\mathbf w)=\mathrm{wrap}_{2\pi}\mathrm{atan2}\!\left((\hat{\mathbf u}\times\hat{\mathbf w})\cdot\hat{\mathbf k},\hat{\mathbf u}\cdot\hat{\mathbf w}\right) \tag{43}
```

**Implementation Reference — COE-006, Equation (43).** `math/orbital-elements/elements.mjs::angleAbout` (lines 26–30). Normalized operands; conic state reconstruction verifies quadrant choices. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

The node vector $`\mathbf n=\hat{\mathbf z}\times\mathbf h`$ points toward the ascending node. If it is zero, the orbital plane is equatorial and there is no unique node. Inclination is the angle between angular momentum and positive inertial z. `atan2` computes it using the node magnitude and the z component of angular momentum, covering both prograde and retrograde motion.

<!-- @eq COE-007 -->
```math
\mathbf n=(-h_y,h_x,0)^T,\qquad i=\mathrm{atan2}(\|\mathbf n\|,h_z) \tag{44}
```

**Implementation Reference — COE-007, Equation (44).** `math/orbital-elements/elements.mjs::elementsFromState` (lines 33–39). Inclination in [0,pi]; zero and retrograde equatorial cases checked. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

The three classical orientation angles are RAAN $`\Omega`$, argument of periapsis $`\omega`$, and true anomaly $`\nu`$. True anomaly is the angle from periapsis to the spacecraft measured along the orbit. In a circular orbit there is no unique periapsis. In an equatorial orbit there is no unique ascending node. The following equations apply only when the relevant directions exist.

<!-- @eq COE-008 -->
```math
\Omega=\angle_{\hat{\mathbf z}}(\hat{\mathbf x},\mathbf n),\quad \omega=\angle_{\hat{\mathbf h}}(\mathbf n,\mathbf e),\quad \nu=\angle_{\hat{\mathbf h}}(\mathbf e,\mathbf r) \tag{45}
```

**Implementation Reference — COE-008, Equation (45).** `math/orbital-elements/elements.mjs::elementsFromState` (lines 33–54). General branch and singular substitute branches verified through independent conic states and reconstruction. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::elementsFromRv` (lines 18–26).

The engine returns `null` for undefined classical angles. Two sets of reconstruction angles separate engineering precision (`canonical`) from approximate display conventions (`displayCanonical`). A bound orbit is treated as circular when $`e\le10^{-10}`$ by default. An orbit is treated as equatorial when $`\|\mathbf n\|/H\le10^{-10}`$. Both thresholds are adjustable from zero up to (but not including) $`10^{-2}`$. The display substitutes below set eccentricity or inclination to its ideal singular value when the selected display threshold is met. Engineering reconstruction instead preserves resolved eccentricity and inclination and their angular directions; it uses the ideal substitutes only when eccentricity or the normalized node magnitude is at most 32 times machine epsilon. Exactly singular angles remain nonunique. Radial states have no angular reconstruction.

| Geometry | Undefined angles | Display substitute |
|---|---|---|
| Circular inclined | $`\omega,\nu`$ | $`\omega=0`$, $`\nu`$ holds argument of latitude from node |
| Eccentric equatorial | $`\Omega,\omega`$ | $`\Omega=0`$, $`\omega`$ holds oriented longitude of periapsis from inertial $`x`$ |
| Circular equatorial | $`\Omega,\omega,\nu`$ | $`\Omega=\omega=0`$, $`\nu`$ holds oriented true longitude from inertial $`x`$ |
| Radial / unresolved plane | All classical angular elements | No canonical reconstruction |

For a retrograde equatorial orbit, measure angles about negative inertial z, in the direction of motion rather than geographic east. For a noncircular open orbit, the output anomaly lies in $`[0,2\pi)`$; reconstruction also accepts signed angles. A position angle alone does not give elapsed time.

### 7.3 Reconstruction from nonsingular conic geometry

The engine uses $`p`$ directly to rebuild a state, rather than calculating it from $`a(1-e^2)`$, which is undefined for a parabola. Require $`p>0`$, $`e\ge0`$ and $`1+e\cos\nu>0`$ so the radius is finite and positive. Equation (46) comes from projecting the eccentricity vector along the radial direction, as explained above. In the PQW frame the position lies in the orbital plane.

<!-- @eq COE-009 -->
```math
R=\frac{p}{1+e\cos\nu},\qquad \mathbf r_{PQW}=R(\cos\nu,\sin\nu,0)^T \tag{46}
```

**Implementation Reference — COE-009, Equation (46).** `math/orbital-elements/elements.mjs::conicRadius` (lines 79–84). Shared mathematical operation. `math/orbital-elements/elements.mjs::stateFromElements` (lines 56–68). Positive denominator required; independent polar radius and SciPy orientation. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::rvFromElements` (lines 14–17); `app/relative-trajectory.mjs::coesToRv` (lines 43–45). Additional audited callers: `tools/inertial-frame/ground-track/ground-track-math.js::positionAt` (lines 40–44); `tools/inertial-frame/orbital-elements/orbital-elements-math.js::positionAt` (lines 36–39); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::transferPoint` (lines 416–421); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::phasingPoint` (lines 425–428).

Differentiate the radius equation with respect to time. Angular momentum gives $`\dot\nu=H/R^2`$ and Equation (41) gives $`H=\sqrt{\mu p}`$. The radial speed is $`(\mu/H)e\sin\nu`$, and the transverse speed is $`H/R`$. Resolve these two components along P and Q to obtain Equation (47).

<!-- @eq COE-010 -->
```math
\mathbf v_{PQW}=\sqrt{\mu/p}(-\sin\nu,e+\cos\nu,0)^T \tag{47}
```

**Implementation Reference — COE-010, Equation (47).** `math/orbital-elements/elements.mjs::conicVelocity` (lines 96–100). Shared mathematical operation. `math/orbital-elements/elements.mjs::stateFromElements` (lines 56–68). Independently assembled radial/transverse velocities; circular to hyperbolic tested. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::rvFromElements` (lines 14–17); `app/relative-trajectory.mjs::coesToRv` (lines 43–45). Additional audited callers: `tools/inertial-frame/orbital-elements/orbital-elements-math.js::velocityAt` (lines 42–45).

Apply the PQW-to-inertial rotation from Equation (30) to both vectors. These are the position and velocity of an instantaneous osculating orbit, not coordinate derivatives in a separately rotating frame.

<!-- @eq COE-011 -->
```math
\mathbf r=A\mathbf r_{PQW},\qquad \mathbf v=A\mathbf v_{PQW} \tag{48}
```

**Implementation Reference — COE-011, Equation (48).** `math/orbital-elements/elements.mjs::stateFromElements` (lines 56–68). SciPy rotations and independent state fixtures; inverse checks. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::rvFromElements` (lines 14–17); `app/relative-trajectory.mjs::coesToRv` (lines 43–45).


### 7.4 Rotation quality gate

A physical rotation preserves lengths, perpendicular axes and right-handedness. Its transpose must be its inverse and its determinant must be +1. A reflection also preserves lengths and angles, but reverses handedness. Before using the transpose as the inverse, the engine checks every component of $`QQ^T`$ against the identity matrix and the determinant against +1, each with a dimensionless tolerance of $`10^{-12}`$.

<!-- @eq FRM-013 -->
```math
QQ^T=I_3,\qquad \det Q=+1 \tag{49}
```

**Implementation Reference — FRM-013, Equation (49).** `math/frames/frames.mjs::validateRotation` (lines 27–32). Entrywise orthogonality and determinant checks; rejects improper and nonorthogonal examples. **Status:** Confirmed Correct (stated test domain; mathematical API).

[Previous chapter](chapter-06.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-08.md)
