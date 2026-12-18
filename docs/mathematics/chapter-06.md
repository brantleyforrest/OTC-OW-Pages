[Previous chapter](chapter-05.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-07.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 6. Reference frames and state transformations

### 6.1 Rotations and perifocal geometry

An inertial coordinate system does not rotate with Earth in this model. Its origin is the central body, its z axis points along reference north, its x axis points along a declared reference direction, and y completes the right-handed axes. The three elementary matrices rotate a column vector through angle $`\alpha`$ (rad) about the positive x, y or z axis. Positive rotation follows the right-hand rule.

<!-- @eq FRM-004 -->
```math
\begin{aligned}
R_x(\alpha)&=\begin{bmatrix}
1&0&0\\
0&\cos\alpha&-\sin\alpha\\
0&\sin\alpha&\cos\alpha
\end{bmatrix}\\[6pt]
R_y(\alpha)&=\begin{bmatrix}
\cos\alpha&0&\sin\alpha\\
0&1&0\\
-\sin\alpha&0&\cos\alpha
\end{bmatrix}\\[6pt]
R_z(\alpha)&=\begin{bmatrix}
\cos\alpha&-\sin\alpha&0\\
\sin\alpha&\cos\alpha&0\\
0&0&1
\end{bmatrix}
\end{aligned}\tag{29}
```

**Implementation Reference — FRM-004, Equation (29).** `math/frames/frames.mjs::rotationX` (lines 4–8); `math/frames/frames.mjs::rotationY` (lines 9–13); `math/frames/frames.mjs::rotationZ` (lines 14–18). Right-handed axis tests; SciPy rotation comparisons in composed cases. **Status:** Confirmed Correct (stated test domain; mathematical API).

The perifocal frame (PQW) is aligned with the orbit. Its origin is the central body. P points toward periapsis (the closest point of the orbit), W points perpendicular to the orbital plane along angular momentum, and Q completes the right-handed frame in the direction of motion at periapsis. Inclination $`i`$ describes the tilt of the orbit. Right ascension of the ascending node (RAAN), $`\Omega`$, is the angle from inertial x to the point where the spacecraft crosses the reference plane going north. Argument of periapsis $`\omega`$ is the angle from that node to periapsis, measured in the orbital plane along the direction of motion. All are in radians. Rotate by $`\omega`$ about z, then by $`i`$ about x, then by $`\Omega`$ about z. The matrix $`A`$ converts PQW components to inertial components; remember that the rightmost matrix acts first.

<!-- @eq FRM-005 -->
```math
A=R_z(\Omega)R_x(i)R_z(\omega) \tag{30}
```

**Implementation Reference — FRM-005, Equation (30).** `math/frames/frames.mjs::pqwToEciMatrix` (lines 20–23). SciPy intrinsic ZXZ rotation oracle; direct state reconstruction independently checked. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/orbit-display.mjs::rvFromElements` (lines 14–17).

### 6.2 Rotation of a state, not just a vector

Let $`Q`$ be a matrix whose rows are the rotating coordinate axes expressed in inertial coordinates. It converts inertial components into rotating components; it is not the perifocal Q axis. Let $`\vec{\varpi}`$ be the angular velocity of the rotating frame (rad/s), expressed in that frame. For a common origin, the rotating position is $`\mathbf p=Q\mathbf r`$. Differentiate this relation: $`\dot{\mathbf p}=Q\mathbf v+\dot Q\mathbf r`$. Because the axes themselves turn, the second term equals the negative cross product of frame angular velocity with rotating position. This term is necessary to calculate the actual rate of change of the rotating coordinates.

<!-- @eq FRM-006 -->
```math
\mathbf p=Q\mathbf r,\qquad \dot{\mathbf p}=Q\mathbf v-\vec{\varpi}\times\mathbf p \tag{31}
```

**Implementation Reference — FRM-006, Equation (31).** `math/frames/frames.mjs::rotatingState` (lines 33–38). Transport term is subtracted; Earth and RIC independent checks. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::relativeFromRv` (lines 101–106).

The inverse uses the transpose of the rotation matrix. Add the frame-motion term back to the rotating velocity before transforming it to inertial components. If the frames have different origins, first subtract the origin state or add it back as appropriate (Equations 36–37).

<!-- @eq FRM-007 -->
```math
\mathbf r=Q^T\mathbf p,\qquad \mathbf v=Q^T(\dot{\mathbf p}+\vec{\varpi}\times\mathbf p) \tag{32}
```

**Implementation Reference — FRM-007, Equation (32).** `math/frames/frames.mjs::inertialState` (lines 39–44). Inverse sign verified with independent state references and round trips. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::chaseRvFromRic` (lines 157–160).

### 6.3 Educational Earth-centered Earth-fixed frame

Earth-centered Earth-fixed (ECEF) coordinates rotate with Earth: x points along the modeled Greenwich meridian at the equator, z points north, and y completes the right-handed system. Earth-centered inertial (ECI) coordinates share the origin but not the rotating axes. With the simplified sidereal angle $`\theta`$, rotate the components by the negative angle to obtain ECEF coordinates. Use the corresponding angular rate from Equation (28) in the velocity transformation.

<!-- @eq FRM-008 -->
```math
Q_{F\leftarrow I}=R_z(-\theta),\qquad \vec{\varpi}_F=(0,0,\dot\theta)^T \tag{33}
```

**Implementation Reference — FRM-008, Equation (33).** `math/frames/frames.mjs::earthFrame` (lines 46–50); `math/frames/frames.mjs::eciToEcef` (lines 51–53); `math/frames/frames.mjs::ecefToEci` (lines 54–56). Wrappers delegate to Equations (31) and (32); independent SciPy rotation and Decimal time-model checks. **Status:** Confirmed Correct (stated test domain; mathematical API). Additional audited callers: `tools/frames-and-time/frame-observatory/frame-observatory-math.js::coordinates` (lines 81–90); `tools/frames-and-time/frame-observatory/frame-observatory-math.js::displayTransform` (lines 99–108).

### 6.4 Radial, in-track and cross-track (RIC)

The radial/in-track/cross-track (RIC) frame follows a target spacecraft. Its origin is the target, and its axes change as the target moves. Let $`\mathbf r_T`$, $`\mathbf v_T`$, and $`\mathbf a_T`$ be its inertial position (km), velocity (km/s) and actual acceleration (km/s²). Radial R points away from the central body. Cross-track C is perpendicular to the orbital plane, along $`\mathbf h_T=\mathbf r_T\times\mathbf v_T`$. In-track I completes the right-handed frame and points in the direction of the transverse motion. Let $`R_T=\|\mathbf r_T\|`$ and $`H_T=\|\mathbf h_T\|`$. The frame requires a nonzero radius and a defined orbital plane, but the orbit need not be circular or bound.

<!-- @eq FRM-009 -->
```math
\hat{\mathbf R}=\frac{\mathbf r_T}{R_T},\quad \hat{\mathbf C}=\frac{\mathbf h_T}{H_T},\quad \hat{\mathbf I}=\hat{\mathbf C}\times\hat{\mathbf R},\quad Q_{RIC}=\begin{bmatrix}\hat{\mathbf R}^T\\
\hat{\mathbf I}^T\\
\hat{\mathbf C}^T\end{bmatrix} \tag{34}
```

**Implementation Reference — FRM-009, Equation (34).** `math/frames/frames.mjs::ricBasis` (lines 58–66). Normalized cross product and reorthogonalization are equivalent in exact arithmetic; rejects unresolved plane. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::basisFromRv` (lines 82–87). Additional audited callers: `assets/rpo-views.js::framePath` (lines 1120–1139).

As the target moves, the RIC frame rotates. It can also tilt when an acceleration acts out of the orbital plane. Differentiate the radial unit vector to obtain $`\dot{\hat{\mathbf R}}=(H_T/R_T^2)\hat{\mathbf I}`$. Angular momentum changes at the rate $`\dot{\mathbf h}_T=\mathbf r_T\times\mathbf a_T`$. The cross-track acceleration is $`a_C=\hat{\mathbf C}\cdot\mathbf a_T`$. Differentiating the direction of angular momentum gives $`\dot{\hat{\mathbf C}}=-(R_Ta_C/H_T)\hat{\mathbf I}`$. A rotating unit vector changes at the rate given by the cross product of angular velocity and that vector. Comparing these derivatives gives the two components in Equation (35). The in-track speed is $`v_I=H_T/R_T`$, in km/s.

<!-- @eq FRM-010 -->
```math
\vec{\varpi}_{RIC}=\begin{bmatrix}R_T a_C/H_T\\
0\\
H_T/R_T^2\end{bmatrix}=\begin{bmatrix}a_C/v_I\\
0\\
v_I/R_T\end{bmatrix} \tag{35}
```

**Implementation Reference — FRM-010, Equation (35).** `math/frames/frames.mjs::ricFrame` (lines 68–73). Actual target acceleration required; independently differentiated DOP853 two-body and J2 trajectories. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::basisFromRv` (lines 82–87).

In two-body motion, the acceleration lies in the orbital plane, so $`a_C=0`$. With an out-of-plane perturbation, the radial-axis rotation is generally nonzero. Let the chase position and velocity be $`\mathbf r_C`$ (km) and $`\mathbf v_C`$ (km/s) at the same time as the target. Subtract the target state, then apply Equation (31). The result is the straight Cartesian relative position $`\vec{\rho}`$ in km and its rate $`\dot{\vec{\rho}}`$ in km/s.

<!-- @eq FRM-011 -->
```math
\vec{\rho}=Q_{RIC}(\mathbf r_C-\mathbf r_T),\qquad \dot{\vec{\rho}}=Q_{RIC}(\mathbf v_C-\mathbf v_T)-\vec{\varpi}_{RIC}\times\vec{\rho} \tag{36}
```

**Implementation Reference — FRM-011, Equation (36).** `math/frames/frames.mjs::relativeRic` (lines 74–78). Delegates to Equation (31); independently generated target/chase states and specified relative rates. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::relativeFromRv` (lines 101–106).

<!-- @eq FRM-012 -->
```math
\mathbf r_C=\mathbf r_T+Q_{RIC}^T\vec{\rho},\qquad \mathbf v_C=\mathbf v_T+Q_{RIC}^T(\dot{\vec{\rho}}+\vec{\varpi}_{RIC}\times\vec{\rho}) \tag{37}
```

**Implementation Reference — FRM-012, Equation (37).** `math/frames/frames.mjs::chaseFromRic` (lines 79–84). Delegates to Equation (32); independent state comparisons, not only round trips. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/relative-trajectory.mjs::chaseRvFromRic` (lines 157–160).

[Previous chapter](chapter-05.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-07.md)
