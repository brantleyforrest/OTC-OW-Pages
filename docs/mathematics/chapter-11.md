[Previous chapter](chapter-10.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-12.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 11. Relative motion

Relative motion describes one spacecraft, the **chase**, as seen from another spacecraft, the **target**. A chase that appears to move slowly around the target can still be traveling several kilometers per second around Earth. Subtracting the target's motion helps us study the smaller motion that matters for formation flying, rendezvous and proximity operations.

The engine provides two different models. The Clohessy–Wiltshire (CW) model predicts motion near a circular target orbit using simplified equations. The nonlinear model propagates each spacecraft independently under its selected force model and calculates the relative motion afterward. Both can describe states in the target's rotating radial, in-track and cross-track (RIC) axes. The rotation itself does not predict motion; the chosen propagator does.

### 11.1 The geometry: from ECI into RIC

Earth-centered inertial (ECI) coordinates measure both spacecraft from Earth's center, in axes that do not rotate with the target. RIC places its origin at the target and rotates with its instantaneous orbit. Equation (34) constructs the three unit vectors from the target's position and velocity. R points from Earth toward the target, C points along the target's angular momentum (perpendicular to its orbital plane), and I completes the right-handed set. I is the forward direction perpendicular to R within the orbital plane; on an eccentric orbit it is not generally the full velocity direction.

To obtain the relative position, first subtract the target's inertial position from the chase's inertial position. The result is still expressed in ECI. Next, project that difference onto R, I and C using three dot products. A rotation matrix with those unit vectors as rows performs all three projections at once. These are the operations in Equations (34) and (36). The physical distance between the spacecraft is unchanged by the rotation.

For velocity, subtract the inertial velocities and project the difference onto the same axes. That result measures the inertial velocity difference expressed in RIC, not the rate of change of the RIC position. Because RIC rotates, the axes themselves contribute to the rate. Subtract the cross product of the RIC angular velocity and the relative position, as in Equations (31) and (36). If the target is under two-body gravity, the angular velocity points along C. If a perturbation changes the orbital plane, it also has a radial component given by Equation (35).

To go back to ECI, reverse the rotation using the matrix transpose, add the target position, and restore the angular-velocity term before rotating the relative velocity. Finally add the target velocity (Equation (37)). This is an instantaneous transformation, valid when the target's orbital plane is defined. It is not an assumption of circular motion.

### 11.2 What the CW equations represent and when they work

CW, also called the Hill–Clohessy–Wiltshire equations, is a first-order approximation to the relative motion of two spacecraft. It describes how their radial separation, in-track separation and cross-track separation change with time. It does not calculate a new absolute Kepler orbit for the chase. It predicts the chase's position and velocity relative to the moving target.

The derivation requires the following physical assumptions:

- The target follows an unperturbed circular orbit around a point-mass central body. Its radius is constant and its RIC axes rotate at constant angular speed.
- The chase is close enough to the target that terms involving the square and higher powers of separation divided by target radius can be neglected. The predicted motion must remain small throughout the time interval, not just at the start.
- Both spacecraft experience the same central-body gravity model. Between impulsive burns, no thrust or additional accelerations act in this implementation. The effect of a burn is a separate instantaneous velocity change.
- The coordinates are rectilinear RIC components. Curvilinear arc coordinates agree to first order for small separations but are not the exact variables of the CW differential equations.

A nearly circular target may be a useful approximation, but eccentricity, separation, elapsed time and perturbations all affect its accuracy. There is no universal distance threshold at which CW becomes exact or suddenly fails. CW does not describe parabolic, hyperbolic or radial target orbits. Use independent nonlinear propagation for those regimes whenever the target has a defined orbital plane and both propagations are valid.

Let the circular target radius be $`a`$ in km and the central body's gravitational parameter be $`\mu`$ in km³/s². The circular speed is $`\sqrt{\mu/a}`$ in km/s. Dividing speed by radius gives the constant angular rate, called the mean motion $`n`$ in rad/s. It is positive when the RIC axes are defined with C along the target's angular momentum, even for an inertially retrograde orbit. The target orbital period is $`2\pi/n`$ seconds.


<!-- @eq CW-001 -->
```math
n=\sqrt{\frac{\mu}{a^3}}\tag{95}
```

**Implementation Reference — CW-001, Equation (95).** `math/relative-motion/cw.mjs::circularMeanMotion` (lines 9–13). Computes the equivalent square root of the circular speed squared divided by radius squared; requires positive radius and gravitational parameter. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-display.mjs::meanMotion` (lines 21–21).


### 11.3 Deriving the CW differential equations

Let $`\vec{\rho}=(x,y,z)^T`$ be the chase position relative to the target, expressed in RIC (km). The components $`x,y,z`$ correspond to R, I and C. A dot over a component means its time derivative in those rotating coordinates. The velocity components are therefore $`\dot x,\dot y,\dot z`$ (km/s), and the second derivatives are accelerations (km/s²).

**Step 1 — Compare the two gravitational accelerations.** The acceleration at any inertial position is the central gravity formula from Section 9.4. The target has acceleration toward Earth. The chase is at a slightly different position, so both the magnitude and the direction of its gravity differ. We want the difference between the two accelerations, expressed along the target axes.

In RIC, the position of the chase *from Earth*, not from the target, has components $`(a+x,y,z)^T`$. Its distance from Earth is the length of this vector. The target's position from Earth has components $`(a,0,0)^T`$. When $`|x|,|y|,|z|`$ are much smaller than $`a`$, a first-order Taylor expansion gives the chase's inverse-cube radius:

```math
\frac{1}{[(a+x)^2+y^2+z^2]^{3/2}}\ \approx\ \frac{1}{a^3}\left(1-\frac{3x}{a}\right).
```

This expansion keeps only terms linear in relative position. Multiply it by the chase position and by negative $`\mu`$, and subtract the target acceleration. Discard products of small relative coordinates such as $`xy`$ and $`x^2`$. Since $`\mu/a^3=n^2`$ by Equation (95), the remaining differential gravity is

```math
Q(\mathbf a_{\mathrm{chase}}-\mathbf a_{\mathrm{target}})\ \approx\ n^2\begin{bmatrix}2x\\-y\\-z\end{bmatrix}.
```

Here $`Q`$ is the ECI-to-RIC rotation matrix. The positive radial term means an outward chase feels weaker inward gravity than the target. The other two terms arise from the difference in the direction of gravity.

**Step 2 — Account for the moving axes.** The inertial relative acceleration is not just the second derivative of the RIC coordinates. Differentiating the rotating-state relation (31) again, using the product rule, gives the additional terms below. The angular velocity of the circular frame is $`\vec{\varpi}=(0,0,n)^T`$ in rad/s and is constant in these axes.

```math
Q(\mathbf a_{\mathrm{chase}}-\mathbf a_{\mathrm{target}})=\ddot{\vec{\rho}}+2\vec{\varpi}\times\dot{\vec{\rho}}+\vec{\varpi}\times(\vec{\varpi}\times\vec{\rho}).
```

The term with relative velocity is the Coriolis term; it comes from differentiating both the rotating basis and the velocity. The double cross product is due to the rotation of the axes themselves. A changing frame angular velocity would add another term involving its time derivative, but that derivative is zero for this ideal circular reference. Evaluating the cross products gives $`(-2n\dot y,2n\dot x,0)^T`$ and $`(-n^2x,-n^2y,0)^T`$, respectively.

**Step 3 — Combine the acceleration differences.** Set the two expressions for the inertial acceleration difference equal and isolate the three second derivatives. The radial and in-track equations become coupled: changing radial velocity affects in-track acceleration, and changing in-track velocity affects radial acceleration. The cross-track equation is independent of the other two. The result is the CW equations:


<!-- @eq CW-002 -->
```math
\begin{aligned}\ddot x-2n\dot y-3n^2x&=0\\\ddot y+2n\dot x&=0\\\ddot z+n^2z&=0\end{aligned}\tag{96}
```

**Implementation Reference — CW-002, Equation (96).** `math/relative-motion/cw.mjs::cwDerivative` (lines 15–19). Returns the six state derivatives; the first three are velocity, the last three are the isolated accelerations. The matrix-exponential reference uses these differential equations independently of the closed-form solution. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::cwPropagate` (lines 35–35); `study/test-2-practice/test-2-practice-math.js::cwPropagate` (lines 52–54).


These equations do not say that the chase is pushed outward by a new physical force. The terms describe differences in gravity and the effect of measuring motion from rotating axes. The cross-track equation has the form of simple harmonic motion, so its solution is a sine and cosine at angular frequency $`n`$.

**Step 4 — Solve for position and velocity.** Write the initial values as $`x_0,y_0,z_0,\dot x_0,\dot y_0,\dot z_0`$. Integrating the second equation once gives $`\dot y+2nx=k`$, where the constant $`k=\dot y_0+2nx_0`$ is fixed by the initial state. Substitute $`\dot y=k-2nx`$ into the first equation. It becomes $`\ddot x+n^2x=2nk`$, an oscillation about the constant radial center $`x_c=2k/n`$.

Let $`q=nt`$ be the angle (rad) through which the circular reference has moved in elapsed time $`t`$ (s). The radial solution is $`x=x_c+(x_0-x_c)\cos q+(\dot x_0/n)\sin q`$. Integrate $`\dot y=k-2nx`$ from the initial in-track position to obtain the in-track solution. Its constant part produces a steady drift, while the oscillating part produces a sinusoidal variation. Independently, the cross-track solution is $`z=z_0\cos q+(\dot z_0/n)\sin q`$. Differentiate the three positions to obtain the three velocity components. Equations (98)–(100) collect these six solutions into one matrix operation.

For numerical accuracy, let $`s=\sin q`$, $`c=\cos q`$ and $`d=1-c`$. Directly subtracting cosine from one can lose accuracy when the angle is very small. The identity below avoids that subtraction. The difference between sine and its input can also be very small. The engine evaluates a short Taylor series when $`|q|<0.01`$ rad; otherwise it uses the ordinary difference.


<!-- @eq CW-003 -->
```math
\begin{aligned}d&=2\sin^2(q/2)\\\sin q-q&\approx -q^3/6+q^5/120-q^7/5040\quad (|q|<0.01)\end{aligned}\tag{97}
```

**Implementation Reference — CW-003, Equation (97).** `math/relative-motion/cw.mjs::cwStm` (lines 21–32). Stable half-angle identity and short Taylor series for sine minus its argument. Matrix comparisons use dimensionless scaling to avoid treating a large time-unit factor as an error. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::stm` (lines 36–36).


### 11.4 What a state-transition matrix is

A state is all the information required to start a propagation. For CW it is a column of six numbers: three positions and three velocities. A **state-transition matrix (STM)** is a table of coefficients that converts the state at one time into the state at another time. It is called a transition matrix because it describes the change in state over the chosen interval.

For example, the first row tells us how each of the six starting components contributes to the final radial position. Multiplying that row by the initial state and adding the six products gives that final position. The second row gives the final in-track position, and so on. Each column can also be understood as the response to one initial component with the other five set to zero. In this linear problem, the responses add together exactly; that property is called superposition.

The matrix is six rows by six columns. To make it easier to read, divide it into four three-by-three blocks. The subscripts $`rr,rv,vr,vv`$ indicate which output and input are being related: for example, $`\Phi_{rv}`$ maps initial velocity to final position. The first subscript is the output. These four blocks follow from the solution in Section 11.3 by collecting the coefficients of the initial position and velocity components separately. The position-to-position and velocity-to-velocity blocks have no units. The velocity-to-position block has units of seconds and the position-to-velocity block has units of inverse seconds. Use the same units for all state components as defined above.


<!-- @eq CW-004 -->
```math
\begin{aligned}\Phi_{rr}&=\begin{bmatrix}4-3c&0&0\\6(s-q)&1&0\\0&0&c\end{bmatrix}\\\Phi_{rv}&=\begin{bmatrix}s/n&2(1-c)/n&0\\-2(1-c)/n&(4s-3q)/n&0\\0&0&s/n\end{bmatrix}\end{aligned}\tag{98}
```

**Implementation Reference — CW-004, Equation (98).** `math/relative-motion/cw.mjs::cwStm` (lines 21–32). Position blocks of the closed-form linear solution. Uses the stable expressions of Equation (97). **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::stm` (lines 36–36); `study/test-2-practice/test-2-practice-math.js::stm` (lines 52–54).


<!-- @eq CW-005 -->
```math
\begin{aligned}\Phi_{vr}&=\begin{bmatrix}3ns&0&0\\-6n(1-c)&0&0\\0&0&-ns\end{bmatrix}\\\Phi_{vv}&=\begin{bmatrix}c&2s&0\\-2s&4c-3&0\\0&0&c\end{bmatrix}\end{aligned}\tag{99}
```

**Implementation Reference — CW-005, Equation (99).** `math/relative-motion/cw.mjs::cwStm` (lines 21–32). Velocity blocks from differentiation of the position blocks. The reference uses SciPy matrix exponentiation, not these trigonometric formulas. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::stm` (lines 36–36); `study/test-2-practice/test-2-practice-math.js::stm` (lines 52–54).


Let $`\vec{\rho}_0`$ and $`\dot{\vec{\rho}}_0`$ be the initial relative position and velocity. Form the complete STM $`\Phi(t)`$ using the four blocks and multiply by the initial six-component state:


<!-- @eq CW-006 -->
```math
\begin{bmatrix}\vec{\rho}(t)\\\dot{\vec{\rho}}(t)\end{bmatrix}=\underbrace{\begin{bmatrix}\Phi_{rr}&\Phi_{rv}\\\Phi_{vr}&\Phi_{vv}\end{bmatrix}}_{\Phi(t)}\begin{bmatrix}\vec{\rho}_0\\\dot{\vec{\rho}}_0\end{bmatrix}\tag{100}
```

**Implementation Reference — CW-006, Equation (100).** `math/relative-motion/cw.mjs::cwPropagate` (lines 33–37). Multiplies the blocks by the appropriate initial vector and adds each pair of products. The practice and visualization paths use the same canonical closed form through the display boundary. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::cwPropagate` (lines 35–35); `study/test-2-practice/test-2-practice-math.js::cwPropagate` (lines 52–54).


At zero elapsed time, the STM is the identity matrix: it leaves every state component unchanged. A negative time propagates the CW state backward. Within this linear, time-independent model, applying the matrix for one time interval and then another gives the same result as using their sum. These are useful verification properties.

An STM is **not a rotation matrix**. The three-by-three rotation matrix converts components of a vector between two coordinate systems at the same instant. The six-by-six CW STM predicts a new state at another time within the rotating RIC coordinates. The two operations solve different problems. For general nonlinear motion an STM can describe the sensitivity of a trajectory to small changes in initial state; the CW matrix is special because it gives the complete solution of the linear equations.

### 11.5 Rendezvous targeting and impulsive burns

A rendezvous problem may specify the initial relative position and a desired final relative position after a known coast time. Instead of predicting the final position from a chosen velocity, we can solve Equation (100) for the initial velocity required to reach the desired position. Let $`\mathbf r_d`$ be the desired final relative position (km). Define the residual position vector $`\mathbf b`$ as the desired position minus the contribution from the starting position alone.


<!-- @eq CW-007 -->
```math
\mathbf b=\mathbf r_d-\Phi_{rr}\vec{\rho}_0,\qquad \Phi_{rv}\dot{\vec{\rho}}_{\mathrm{required}}=\mathbf b\tag{101}
```

**Implementation Reference — CW-007, Equation (101).** `math/relative-motion/cw.mjs::cwTransferVelocity` (lines 41–55). Uses the position blocks of the STM and forms the remaining displacement. The routine solves the in-plane and cross-track problems separately. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::transferVelocity` (lines 37–37); `study/test-2-practice/test-2-practice-math.js::transferVelocity` (lines 52–54).


Let $`A=n\Phi_{rv}`$ be the dimensionless velocity-to-position block. Its in-plane two-by-two submatrix has entries $`A_{11},A_{12},A_{21},A_{22}`$, and its cross-track entry is $`A_{33}=\sin q`$. The determinant $`D`$ of the in-plane block determines whether the two in-plane equations have a unique solution. The cross-track equation can be solved separately. The code scales the entries by their largest absolute value before calculating the determinant to reduce numerical problems.


<!-- @eq CW-008 -->
```math
\begin{aligned}D&=A_{11}A_{22}-A_{12}A_{21}\\\dot x_{\mathrm{required}}&=n(A_{22}b_x-A_{12}b_y)/D\\\dot y_{\mathrm{required}}&=n(A_{11}b_y-A_{21}b_x)/D\\\dot z_{\mathrm{required}}&=nb_z/A_{33}\end{aligned}\tag{102}
```

**Implementation Reference — CW-008, Equation (102).** `math/relative-motion/cw.mjs::cwTransferVelocity` (lines 41–55). Solves the scaled two-by-two system and scalar cross-track equation. Returns a diagnostic instead of dividing by a singular or numerically small factor. **Status:** Confirmed Correct (portable implementation; stated scope). The selected dimensionless determinant and cross-track thresholds (default 1e-10) are rejection heuristics, not a complete condition-number analysis. No pseudoinverse or optimization is implemented. Related application or course callers: `app/cw-display.mjs::transferVelocity` (lines 37–37); `study/test-2-practice/test-2-practice-math.js::transferVelocity` (lines 52–54).


If the in-plane block cannot be safely inverted, no unique in-plane velocity is returned. When the cross-track factor is zero or too small, the endpoint may be unreachable, or multiple cross-track velocities may satisfy the same endpoint position. At half a target period, for instance, the cross-track final position is the negative of its initial position regardless of the initial cross-track velocity. The portable routine distinguishes these cases; when the cross-track position is compatible within the position tolerance (default $`10^{-9}`$ km), it selects zero cross-track velocity and marks the result nonunique. At a nearly singular time, this is a conservative numerical policy, not a proof of exact mathematical rank. These calculations target position only, not final velocity. A further burn may be required to match velocity at arrival.

An impulsive burn is modeled as an instantaneous change of velocity while position remains continuous. Let $`\Delta\mathbf v`$ be the applied velocity increment in the current rectilinear RIC axes (km/s). The required initial burn is the required coast velocity minus the current relative velocity. No finite burn duration or mass change is modeled here.


<!-- @eq CW-009 -->
```math
\vec{\rho}^{+}=\vec{\rho}^{-},\qquad \dot{\vec{\rho}}^{+}=\dot{\vec{\rho}}^{-}+\Delta\mathbf v\tag{103}
```

**Implementation Reference — CW-009, Equation (103).** `math/relative-motion/cw.mjs::applyRelativeBurn` (lines 56–60). Adds the velocity increment to the final three state components only; + and − indicate immediately after and before the burn. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::applyBurn` (lines 38–38); `study/test-2-practice/test-2-practice-math.js::applyBurn` (lines 52–54).


### 11.6 Rectilinear and curvilinear relative coordinates

Both coordinate types describe the same physical separation, but they use different measurements. **Rectilinear** RIC uses three straight-line offsets along the R, I and C axes through the target. The radial component is a projection on R, not necessarily the difference in orbital radius. The in-track component is a straight-line projection, not distance along the orbit.

**Curvilinear** RIC instead measures radial separation by the difference in distance from Earth, in-track separation by an angular arc along the target's orbital plane, and cross-track separation by an angular arc away from that plane. Both arcs use the target radius. They are coordinates, not actual path lengths traveled by the chase. Imagine two spacecraft on the same circular orbit but separated in angle. Their orbital radii are equal, so their curvilinear radial separation is zero. Their rectilinear radial component is negative because the straight-line chord from the target points partly inward. For small angular separations, a short arc is nearly straight, so the two types of coordinates give nearly the same result. At large separation, the difference can be substantial.

Let $`r_T`$ be the target radius (km), with radial rate $`\dot r_T=\mathbf r_T\cdot\mathbf v_T/r_T`$ (km/s). Here bold $`\mathbf r_T,\mathbf v_T`$ are the inertial target state. Let $`\vec{\rho}=(x,y,z)^T`$ be the rectilinear relative position. The chase position from Earth, expressed in target RIC axes, is $`\mathbf p`$. Its rotating-coordinate derivative is $`\dot{\mathbf p}`$. It includes the target's changing radius because the origin of $`\mathbf p`$ is Earth, not the target.


<!-- @eq REL-001 -->
```math
\mathbf p=\begin{bmatrix}r_T+x\\y\\z\end{bmatrix},\qquad \dot{\mathbf p}=\begin{bmatrix}\dot r_T+\dot x\\\dot y\\\dot z\end{bmatrix},\qquad P=\|\mathbf p\|,\quad H=\sqrt{p_x^2+p_y^2}\tag{104}
```

**Implementation Reference — REL-001, Equation (104).** `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21). Forms the Earth-centered chase position and its rate, total radius P and projected radius H in the R–I plane. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::curvilinearFromRect` (lines 96–98).


The curvilinear in-track angle $`\theta`$ is the angle from R toward I of the projection onto the target orbital plane. The cross-track angle $`\phi`$ is the angle above that plane, positive toward C. Both are in radians. The function `atan2` uses both input signs to determine the correct quadrant. Let $`\dot P`$ be the chase's radial rate (km/s). Differentiate the length of the chase position to obtain it.


<!-- @eq REL-002 -->
```math
\theta=\tan^{-1}_{2}(p_y,p_x),\qquad \phi=\tan^{-1}_{2}(p_z,H),\qquad \dot P=\frac{\mathbf p\cdot\dot{\mathbf p}}{P}\tag{105}
```

**Implementation Reference — REL-002, Equation (105).** `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21). Uses Math.atan2 for both angles (the two-argument inverse tangent), and a normalized position dot product for the radial rate. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::curvilinearFromRect` (lines 96–98).


Differentiate the two angles using the derivative of the two-argument inverse tangent: for inputs $`u,v`$, its derivative is $`(v\dot u-u\dot v)/(v^2+u^2)`$. The result describes the rate of change of the angles measured in RIC (rad/s).


<!-- @eq REL-003 -->
```math
\begin{aligned}\dot H&=(p_x\dot p_x+p_y\dot p_y)/H\\\dot\theta&=(p_x\dot p_y-p_y\dot p_x)/H^2\\\dot\phi&=(H\dot p_z-p_z\dot H)/P^2\end{aligned}\tag{106}
```

**Implementation Reference — REL-003, Equation (106).** `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21). Uses algebraically equivalent normalized expressions to reduce unnecessary large products. Rejects origin or unresolved longitude at a pole. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::curvilinearFromRect` (lines 96–98).


Write the curvilinear position as $`(x_c^{\mathrm{arc}},y_c^{\mathrm{arc}},z_c^{\mathrm{arc}})`$ (km). These subscripts refer to arc coordinates, not the CW modal center introduced later. Multiply both angles by the target radius. For the rates, apply the product rule because the target radius itself can change.


<!-- @eq REL-004 -->
```math
\begin{aligned}(x_c^{\mathrm{arc}},y_c^{\mathrm{arc}},z_c^{\mathrm{arc}})&=(P-r_T,r_T\theta,r_T\phi)\\(\dot x_c^{\mathrm{arc}},\dot y_c^{\mathrm{arc}},\dot z_c^{\mathrm{arc}})&=(\dot P-\dot r_T,\dot r_T\theta+r_T\dot\theta,\dot r_T\phi+r_T\dot\phi)\end{aligned}\tag{107}
```

**Implementation Reference — REL-004, Equation (107).** `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21). Returns radius difference, two arc coordinates and their time derivatives. These rates are not physical velocity components along a new orthonormal basis. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::curvilinearFromRect` (lines 96–98).


**Reverse conversion.** To convert curvilinear coordinates back to rectilinear, recover the chase radius, the angles and their rates from the six curvilinear values. Use the same target radius and radial rate as the forward transformation.


<!-- @eq REL-005 -->
```math
\begin{aligned}P&=r_T+x_c^{\mathrm{arc}},\quad \theta=y_c^{\mathrm{arc}}/r_T,\quad \phi=z_c^{\mathrm{arc}}/r_T\\\dot P&=\dot r_T+\dot x_c^{\mathrm{arc}}\\\dot\theta&=(\dot y_c^{\mathrm{arc}}-\dot r_T\theta)/r_T,\quad \dot\phi=(\dot z_c^{\mathrm{arc}}-\dot r_T\phi)/r_T\end{aligned}\tag{108}
```

**Implementation Reference — REL-005, Equation (108).** `math/relative-motion/exact.mjs::rectFromCurvilinear` (lines 22–33). Inverts the product rule. Requires positive chase radius, principal longitude and a latitude away from the poles. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::rectFromCurvilinear` (lines 99–99).


The unit direction from Earth to the chase is $`\mathbf e`$. Its partial derivatives with respect to the two angles are $`\mathbf e_\theta`$ and $`\mathbf e_\phi`$. Multiply the direction by the radius to recover the Earth-centered vector, and use the product rule for its rate. Subtract the target position and radial rate to recover the rectilinear state.


<!-- @eq REL-006 -->
```math
\begin{aligned}\mathbf e&=(\cos\phi\cos\theta,\cos\phi\sin\theta,\sin\phi)^T\\\mathbf e_\theta&=(-\cos\phi\sin\theta,\cos\phi\cos\theta,0)^T\\\mathbf e_\phi&=(-\sin\phi\cos\theta,-\sin\phi\sin\theta,\cos\phi)^T\\\vec{\rho}&=P\mathbf e-(r_T,0,0)^T\\\dot{\vec{\rho}}&=\dot P\mathbf e+P(\mathbf e_\theta\dot\theta+\mathbf e_\phi\dot\phi)-(\dot r_T,0,0)^T\end{aligned}\tag{109}
```

**Implementation Reference — REL-006, Equation (109).** `math/relative-motion/exact.mjs::rectFromCurvilinear` (lines 22–33). Reconstructs both position and derivative of position in straight RIC coordinates. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::rectFromCurvilinear` (lines 99–99).


Curvilinear longitude is undefined when the chase lies exactly above or below the orbital plane's pole, and neither angle is defined at the central origin. The code also rejects a numerically unresolved longitude near a pole (projected radius divided by total radius no greater than 32 machine epsilons). Longitude is returned on the principal interval from negative pi to positive pi; crossing the opposite radial direction can cause the displayed longitude to jump by a full revolution. Rates are local derivatives away from that branch discontinuity. Continuous unwrapped longitude is not implemented. Always compute physical spacecraft range from the rectilinear position or from the inertial difference, not from the length of the curvilinear coordinate vector.

### 11.7 Nonlinear relative motion using the propagation service

The nonlinear method does not use CW to predict the chase state. Instead, propagate the target and chase separately to the same requested time using Section 10. Either spacecraft may use Kepler for two-body motion or Cowell with its own force and spacecraft settings. Then compute the target RIC frame from its returned position, velocity and physical acceleration. Subtract the inertial states and transform the difference using Equation (36). If curvilinear coordinates are requested, apply Equations (104)–(107). The target's instantaneous acceleration is needed for the correct rotating-frame velocity when its orbital plane changes.

Let $`t_T,t_C`$ be the actual times of the returned states and $`E_T,E_C`$ their absolute epochs in milliseconds. Both must equal the same requested physical time. Both states must be successful, and the caller must ensure their inertial reference frame is the same. The physical range $`d`$ is the length of the separation vector (km).


<!-- @eq REL-007 -->
```math
\begin{aligned}t_T=t_C&=t_{\mathrm{requested}},\quad E_T=E_C\\(\vec{\rho},\dot{\vec{\rho}})&=\left(Q(\mathbf r_C-\mathbf r_T),\ Q(\mathbf v_C-\mathbf v_T)-\vec{\varpi}\times\vec{\rho}\right)\\d&=\|\mathbf r_C-\mathbf r_T\|=\|\vec{\rho}\|\end{aligned}\tag{110}
```

**Implementation Reference — REL-007, Equation (110).** `math/relative-motion/exact.mjs::relativeAt` (lines 39–47). Checks successful simultaneous states; delegates the transformation to relativeRic in frames.mjs (Equation (36)). Computes range before any curvilinear conversion. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::relativeFromRv` (lines 101–106); `app/relative-trajectory.mjs::relativeStateSats` (lines 110–124); `study/test-2-practice/test-2-practice-math.js::relativeState` (lines 145–151).


The inverse is useful when the user enters a relative initial state rather than a chase orbit. If the entered state is curvilinear, first convert it to rectilinear. The target position and velocity are in ECI. Use the inverse of the rotating-frame transformation (Equation (37)) to construct the chase's inertial state at the same epoch.


<!-- @eq REL-008 -->
```math
\mathbf r_C=\mathbf r_T+Q^T\vec{\rho},\qquad \mathbf v_C=\mathbf v_T+Q^T(\dot{\vec{\rho}}+\vec{\varpi}\times\vec{\rho})\tag{111}
```

**Implementation Reference — REL-008, Equation (111).** `math/relative-motion/exact.mjs::chaseInitialFromRelative` (lines 49–56). Calls chaseFromRic from frames.mjs; performs inverse curvilinear conversion first when needed. Retains actual initial time. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-trajectory.mjs::chaseSatFromRic` (lines 137–147); `app/relative-trajectory.mjs::chaseRvFromRic` (lines 157–160); `study/test-2-practice/test-2-practice-math.js::chaseRvFromRic` (lines 117–122).


The relative-motion service exposes a state request and a trajectory request. A trajectory is a sequence of relative states evaluated at the times supplied by the caller. It retains the rectilinear state for inertial reconstruction even if curvilinear coordinates are displayed. If a propagation stops or the epochs do not agree, the engine returns an unavailable relative state, not a mixture of states from different times. A radial target has no RIC plane; the transformation rejects it. The default is direct propagation. A caller can request sampled states for speed, but then the force-model acceleration at an interpolated state is not necessarily the derivative of the interpolated velocity. For derivative-sensitive work, use direct propagation or verify sampling error independently.

The name *nonlinear* means that the relative dynamics have not been linearized using CW assumptions. It does not mean an exact physical orbit: the result is only as accurate as the selected force model and numerical method.

### 11.8 Relative motion orbital elements (RMOEs)

The course calls the six parameters below relative motion orbital elements (RMOEs). They describe the shape, center and phase of a CW relative trajectory. They are not a new set of general orbital elements valid for arbitrary nonlinear orbits. They are also not averaged perturbation-theory mean orbital elements.

Let $`x_c`$ be the radial center (km), $`y_{c0}`$ the initial in-track center (km), $`C`$ the radial oscillation amplitude (km), and $`z_{\max}`$ the cross-track amplitude (km). The in-plane ellipse has an in-track oscillation amplitude of twice C. Let $`M_0`$ be the in-plane starting phase and $`D_0`$ the cross-track starting phase, both in radians. A phase describes where the spacecraft is within an oscillation. The course labels the latter phase dM0. The mathematical API uses radians; the classic interface uses degrees. The phase is undefined when its amplitude is zero and is returned as `null`.

From the solution in Section 11.3, $`x_c=2k/n`$. At the initial time the oscillatory part of the radial displacement is $`x_0-x_c=-C\cos M_0`$, and its velocity is $`\dot x_0=nC\sin M_0`$. Solve these two expressions for amplitude and phase using a vector length and `atan2`. Integrating the in-track velocity gives the initial center $`y_{c0}`$. The cross-track oscillator is solved in the same manner using initial position and velocity.


<!-- @eq RMO-001 -->
```math
\begin{aligned}x_c&=4x_0+2\dot y_0/n,\quad y_{c0}=y_0-2\dot x_0/n\\C&=\sqrt{(x_c-x_0)^2+(\dot x_0/n)^2},\quad M_0=\mathrm{atan2}(\dot x_0/n,x_c-x_0)\\z_{\max}&=\sqrt{z_0^2+(\dot z_0/n)^2},\quad D_0=\mathrm{atan2}(z_0,\dot z_0/n)\end{aligned}\tag{112}
```

**Implementation Reference — RMO-001, Equation (112).** `math/relative-motion/rmoe.mjs::rmoeFromState` (lines 8–13). Extracts amplitudes and phases from the initial state; wraps nonzero-amplitude phases into [0, 2pi). **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::rmoeFromState` (lines 16–19); `study/test-2-practice/test-2-practice-math.js::rmoeFromState` (lines 52–54). Additional audited callers: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::updatePv` (lines 824–881).


Advance the phases by the reference angle $`nt`$. The in-track center drifts at a constant rate $`\dot y_c=-3nx_c/2`$ (km/s). The six modal equations below give the same CW trajectory as the STM. This form is convenient for visualizing and adjusting its shape.


<!-- @eq RMO-002 -->
```math
\begin{aligned}M&=M_0+nt,\quad D=D_0+nt,\quad \dot y_c=-3nx_c/2\\x&=x_c-C\cos M,\quad y=y_{c0}+\dot y_ct+2C\sin M,\quad z=z_{\max}\sin D\\\dot x&=nC\sin M,\quad \dot y=\dot y_c+2nC\cos M,\quad \dot z=nz_{\max}\cos D\end{aligned}\tag{113}
```

**Implementation Reference — RMO-002, Equation (113).** `math/relative-motion/rmoe.mjs::stateFromRmoe` (lines 14–19). Evaluates the modal solution; zero-amplitude undefined phases are replaced by zero only for evaluation. Tested against an independent matrix exponential. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::stateFromRmoe` (lines 20–20); `study/test-2-practice/test-2-practice-math.js::stateFromRmoe` (lines 52–54).


To describe the same relative trajectory starting at a later epoch, advance the center and both phases to that time. The radial center and amplitudes do not change during CW coasting.


<!-- @eq RMO-003 -->
```math
y_c(t)=y_{c0}-\frac32nx_ct,\qquad M(t)=M_0+nt,\qquad D(t)=D_0+nt\tag{114}
```

**Implementation Reference — RMO-003, Equation (114).** `math/relative-motion/rmoe.mjs::rmoeAt` (lines 20–24). Wraps the defined phases and leaves the amplitudes and radial center unchanged. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::rmoeAt` (lines 22–25); `study/test-2-practice/test-2-practice-math.js::rmoeAt` (lines 52–54).


A positive radial center produces negative in-track drift: an orbit slightly farther from Earth has a lower mean motion and falls behind. Over one reference period, multiply the rate by $`2\pi/n`$. Dividing the in-track distance by the target radius gives an approximate angular drift (rad per revolution).


<!-- @eq RMO-004 -->
```math
\dot y_c=-\frac32nx_c,\qquad \Delta y_{\mathrm{rev}}=-3\pi x_c,\qquad \Delta\lambda_{\mathrm{rev}}=-\frac{3\pi x_c}{a}\tag{115}
```

**Implementation Reference — RMO-004, Equation (115).** `math/relative-motion/rmoe.mjs::driftRate` (lines 25–29). Returns km/s, km per reference revolution and rad per reference revolution. The angular drift is a first-order conversion, not a general curvilinear trajectory. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::driftRate` (lines 26–26); `study/test-2-practice/test-2-practice-math.js::driftRate` (lines 52–54).


To draw a relative path from $`t_0`$ to $`t_1`$, request a sequence of N equally spaced times and evaluate Equation (113) at each time. With one sample the engine returns the initial time. The trajectory can run forward or backward.


<!-- @eq RMO-005 -->
```math
t_k=t_0+\frac{k}{N-1}(t_1-t_0),\qquad k=0,\ldots,N-1\quad(N>1)\tag{116}
```

**Implementation Reference — RMO-005, Equation (116).** `math/relative-motion/rmoe.mjs::sampleCwTrajectory` (lines 31–35). Returns six-component samples at evenly spaced times. N is a positive integer, capped to bound allocation. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::sampleTrajectory` (lines 44–44).


The visualization can also draw a closed geometric loop showing the oscillating shape independently of its drift. Freeze the in-track center and advance both phases by a common angle $`\alpha_k`$ from zero to one full revolution. This loop is not a propagated trajectory when the radial center is nonzero; the real in-track center would move during that interval.


<!-- @eq RMO-006 -->
```math
\alpha_k=2\pi k/N,\qquad (x_k,y_k,z_k)=(x_c-C\cos(M_0+\alpha_k),y_{c0}+2C\sin(M_0+\alpha_k),z_{\max}\sin(D_0+\alpha_k))\tag{117}
```

**Implementation Reference — RMO-006, Equation (117).** `math/relative-motion/rmoe.mjs::nmcLoop` (lines 36–40). Returns N+1 positions, including the closing point. Holds the drifting center fixed deliberately. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::nmcLoop` (lines 21–21); `study/test-2-practice/test-2-practice-math.js::nmcLoop` (lines 52–54).


Because each phase advances at rate n, the time until a desired phase is the positive angular difference divided by n. Wrap the difference into one revolution to obtain the next occurrence. If the phases already agree the result is zero, not a full revolution.


<!-- @eq RMO-007 -->
```math
\Delta t=\frac{\mathrm{wrap}(\alpha_{\mathrm{desired}}-\alpha_{\mathrm{current}})}{n}\tag{118}
```

**Implementation Reference — RMO-007, Equation (118).** `math/relative-motion/rmoe.mjs::timeToPhase` (lines 41–45). Uses positive wrapping on [0, 2pi), followed by division by mean motion. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::timeToAngle` (lines 31–31); `study/test-2-practice/test-2-practice-math.js::timeToAngle` (lines 52–54).


The course also provides quick burn rules. They follow by examining Equation (112) before and after an instantaneous velocity change. A radial impulse changes the in-track center by $`-2\Delta\dot x/n`$; an in-track impulse changes the radial center by $`2\Delta\dot y/n`$. At the phase where the radial oscillation passes through its center, the amplitude change is proportional to the change in radial speed. At a cross-track plane crossing, the cross-track amplitude change is proportional to the cross-track speed change. The drift rule chooses a change in radial center so the resulting change in in-track drift over K revolutions reaches the desired displacement. Let $`\Delta y_c,\Delta C,\Delta x_c,\Delta z_{\max}`$ denote desired changes in km; K is a positive revolution count. Let $`\sigma_x,\sigma_z`$ be signs of the corresponding initial oscillator velocity (−1 if negative, +1 otherwise). The five rules give velocity increments in km/s.


<!-- @eq RMO-008 -->
```math
\begin{aligned}\Delta\dot x_{\mathrm{recenter}}&=-n\Delta y_c/2,\quad \Delta\dot x_{\mathrm{resize}}=\sigma_x n\Delta C\\\Delta\dot y_{\mathrm{raise}}&=n\Delta x_c/2,\quad \Delta\dot y_{\mathrm{drift}}=-n\Delta y_c/(6\pi K)\\\Delta\dot z_{\mathrm{resize}}&=\sigma_z n\Delta z_{\max}\end{aligned}\tag{119}
```

**Implementation Reference — RMO-008, Equation (119).** `math/relative-motion/rmoe.mjs::rmoeBurnRules` (lines 46–50). Returns the existing course rules in explicit units. At other phases, or if an impulse reverses an oscillation velocity, the simple amplitude rules may not produce the intended new amplitude. A burn may change other parameters too. Use the targeting equation or recompute the full state for general burns. **Status:** Confirmed Correct (portable implementation; stated scope). Algebra and selected phase cases tested; these are restricted course rules, not an optimal maneuver planner. Related application or course callers: `app/cw-display.mjs::rule` (lines 41–41).


### 11.9 Approximate mapping between classical orbital elements and RMOEs

The course also estimates relative motion from the difference between the target and chase classical orbital elements (COEs). This is a separate approximation from converting an actual relative Cartesian state to RMOEs using Equation (112). It assumes a circular target and a nearby, slightly eccentric elliptical chase. All angles in the portable mapping are in radians. The mapping uses semimajor axis a (km), eccentricity e (no units), inclination i, right ascension of the ascending node (RAAN) $`\Omega`$, argument of periapsis $`\omega`$, and true anomaly $`\nu`$. The subscripts T and C identify target and chase. Classical angles that are undefined for a circular or equatorial orbit must be supplied in a consistent canonical representation; their meaningful combinations, not individual undefined angles, determine geometry.

First convert the chase's true anomaly to eccentric anomaly E and then to mean anomaly M, as in Section 8. The mean anomaly increases uniformly for unperturbed elliptical motion. The two-argument inverse tangent avoids the quadrant ambiguity of using the ordinary inverse tangent.


<!-- @eq RMO-009 -->
```math
E=\mathrm{atan2}(\sqrt{1-e^2}\sin\nu,e+\cos\nu),\qquad M=E-e\sin E\tag{120}
```

**Implementation Reference — RMO-009, Equation (120).** `math/propagation/kepler.mjs::ellipticMeanFromEccentric` (lines 172–176). Shared mathematical operation. `math/propagation/kepler.mjs::ellipticEccentricFromTrue` (lines 153–157); `math/propagation/kepler.mjs::ellipticMeanFromTrue` (lines 159–163). Calculates the chase mean anomaly; angles may initially be signed. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or study implementation: `app/relative-trajectory.mjs::meanFromTrue` (lines 21–25); `study/test-1-practice/test-1-practice-math.js::trueFromMean` (lines 38–42); `study/test-1-practice/test-1-practice-math.js::meanFromTrue` (lines 44–48); `tools/inertial-frame/ground-track/ground-track-math.js::eccentricAnomaly / meanAnomaly` (lines 49–50); `tools/inertial-frame/mechanical-energy/mechanical-energy-math.js::meanFromTrue` (lines 30–30).


The inverse solves the elliptical Kepler equation for E with a bracket from negative pi to positive pi after wrapping mean anomaly, then reconstructs the true anomaly. The monotone equation is solved with the safeguarded Newton iteration of Equation (55), using bisection when the trial leaves its bracket. Near zero, the residual is evaluated as the equivalent difference E minus sin E plus (1 minus e) times sin E, less M; Equation (52) avoids cancellation. The scalar solver restores complete revolutions, while the relative-motion mapping wraps its result. This is not an independent orbital propagation.


<!-- @eq RMO-010 -->
```math
E-e\sin E=M,\qquad \nu=\mathrm{atan2}(\sqrt{1-e^2}\sin E,\cos E-e)\tag{121}
```

**Implementation Reference — RMO-010, Equation (121).** `math/propagation/kepler.mjs::solveEllipticAnomaly` (lines 142–150); `math/propagation/kepler.mjs::ellipticTrueFromEccentric` (lines 165–169). Uses a safeguarded Newton solution of the monotone Kepler equation, with a stable residual near zero and equivalent half-angle true-anomaly reconstruction. Whole mean-anomaly revolutions are restored; the relative-motion caller wraps the result. Near-parabolic states are outside the intended nearby low-eccentricity mapping. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or study implementation: `app/relative-trajectory.mjs::trueFromMean` (lines 26–28); `study/test-1-practice/test-1-practice-math.js::trueFromMean` (lines 38–42); `app/orbit-units.mjs::solve / trueFromEccentric` (lines 6–6); `tools/inertial-frame/mechanical-energy/mechanical-energy-math.js::trueFromMean` (lines 29–29).


For the circular target let $`u=\omega_T+\nu_T`$ be its argument of latitude, measured along the orbit from its ascending node. Let $`\Delta i=i_C-i_T`$ and $`\Delta\Omega`$ be the signed, wrapped RAAN difference. The in-track angular difference includes the chase mean anomaly, the difference in orbital phase, and the projection of the RAAN change onto the target orbital plane. Multiply this small angle by target radius a to obtain the in-track center. The radial center is the difference in semimajor axes. The radial amplitude is the chase semimajor axis times its eccentricity; the in-plane phase is its initial mean anomaly.


<!-- @eq RMO-011 -->
```math
\begin{aligned}x_c&=a_C-a_T,\quad C=a_Ce_C,\quad M_0=M_C\\y_{c0}&=a_T\,\mathrm{wrap}_{\pm\pi}(\omega_C+M_C-u+\Delta\Omega\cos i_T)\end{aligned}\tag{122}
```

**Implementation Reference — RMO-011, Equation (122).** `math/relative-motion/rmoe.mjs::rmoeFromCoes` (lines 65–74). Uses wrapped phase difference. The expressions are first-order orbit-difference approximations. The phase is null when C is zero. **Status:** Confirmed Correct (portable implementation; stated scope). Verified shrinking-offset comparisons against independent COE geometry for selected inclinations. Large differences or near-equatorial coordinate ambiguities require direct state conversion. Related application or course callers: `app/relative-display.mjs::rmoeFromCoes` (lines 28–31); `study/test-2-practice/test-2-practice-math.js::rmoeFromCoes` (lines 125–129).


For the cross-track components, a small inclination difference tilts the plane and a small RAAN difference rotates it. Project those two changes onto the instantaneous target axes. Write $`z_0`$ for the initial cross-track position and $`w_0=\dot z_0/n`$ for the initial cross-track rate divided by mean motion (both km). If the target is nearly equatorial, its node direction becomes poorly defined. Instead of dividing by a small sine of inclination, use the chase plane normal $`\hat{\mathbf h}_C`$ and the target RIC unit vectors. Let $`h_R=\hat{\mathbf h}_C\cdot\hat{\mathbf R}`$, $`h_I=\hat{\mathbf h}_C\cdot\hat{\mathbf I}`$, $`s_h=\sqrt{h_R^2+h_I^2}`$, and $`c_h=\hat{\mathbf h}_C\cdot\hat{\mathbf C}`$. The angle between the planes is $`\beta=\mathrm{atan2}(s_h,c_h)`$. The near-equatorial branch scales the projected tilt by $`f=\beta/s_h`$ (or 1 when the planes coincide). This retains the desired small-angle interpretation without depending on the poorly defined node.


<!-- @eq RMO-012 -->
```math
\begin{aligned}z_0&=a_T(\Delta i\sin u-\Delta\Omega\sin i_T\cos u),\quad w_0=a_T(\Delta i\cos u+\Delta\Omega\sin i_T\sin u)\\(z_0,w_0)&=(-a_Tfh_R,-a_Tfh_I)\quad\text{if }|\sin i_T|<0.02\\z_{\max}&=\sqrt{z_0^2+w_0^2},\quad D_0=\mathrm{atan2}(z_0,w_0)\end{aligned}\tag{123}
```

**Implementation Reference — RMO-012, Equation (123).** `math/relative-motion/rmoe.mjs::rmoeFromCoes` (lines 65–74). Uses an angle-between-planes branch near either equatorial orientation. Rejects non-nearby opposing planes in that branch. The 0.02 switch is the course convention, not a physical discontinuity. **Status:** Confirmed Correct (portable implementation; stated scope). Small-difference cases tested at prograde equatorial, inclined and retrograde equatorial references. Finite differences near the branch boundary and arbitrary node representations require further review. Related application or course callers: `app/relative-display.mjs::rmoeFromCoes` (lines 28–31); `study/test-2-practice/test-2-practice-math.js::rmoeFromCoes` (lines 125–129).


To reverse the mapping, recover $`a_C=a_T+x_c`$ and $`e_C=C/a_C`$. For the cross-track motion, use $`z_0=z_{\max}\sin D_0`$ and $`w_0=z_{\max}\cos D_0`$. In the ordinary inclined branch, solve the two linear equations of (123) for inclination and RAAN. In the near-equatorial branch, tilt the target normal by $`\beta=z_{\max}/a_T`$ in the direction determined by D0. Extract the inclination and RAAN of the resulting normal using the same node geometry as Section 7. The implementation rejects inclinations outside the valid range instead of silently clipping them.


<!-- @eq RMO-013 -->
```math
\begin{aligned}i_C&=i_T+(z_0\sin u+w_0\cos u)/a_T\\\Omega_C&=\Omega_T+(w_0\sin u-z_0\cos u)/(a_T\sin i_T)\\\hat{\mathbf h}_C&=\cos\beta\,\hat{\mathbf C}-\sin\beta(\sin D_0\,\hat{\mathbf R}+\cos D_0\,\hat{\mathbf I})\quad\text{if }|\sin i_T|<0.02\end{aligned}\tag{124}
```

**Implementation Reference — RMO-013, Equation (124).** `math/relative-motion/rmoe.mjs::coesFromRmoe` (lines 75–85). Uses the inverse inclined mapping or constructs the tilted plane normal; the near-equatorial branch rejects tilt of 90 degrees or more. Uses a canonical RAAN when the node is unresolved. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-display.mjs::coesFromRmoe` (lines 32–35); `study/test-2-practice/test-2-practice-math.js::coesFromRmoe` (lines 137–142).


The in-plane relation gives the argument of periapsis. Recover the true anomaly using Equation (121). The resulting COEs reproduce the intended modal parameters within the course mapping, not necessarily the exact physical relative state. For an exact initial state use Equation (111) and the general Cartesian-to-COE converter.


<!-- @eq RMO-014 -->
```math
a_C=a_T+x_c,\qquad e_C=C/a_C,\qquad \omega_C=u+y_{c0}/a_T-\Delta\Omega\cos i_T-M_C,\qquad \nu_C=\nu(M_C,e_C)\tag{125}
```

**Implementation Reference — RMO-014, Equation (125).** `math/relative-motion/rmoe.mjs::coesFromRmoe` (lines 75–85). Wraps RAAN and argument of periapsis and computes true anomaly with the checked Kepler root. A null phase is used as zero for reconstruction. Requires an elliptic chase. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-display.mjs::coesFromRmoe` (lines 32–35); `study/test-2-practice/test-2-practice-math.js::coesFromRmoe` (lines 137–142).


### 11.10 Interpreting relative trajectory shapes

With no in-track drift, the in-plane motion is an ellipse centered at the target or at an offset; the in-track oscillation is twice the radial oscillation. The course calls it natural motion circumnavigation (NMC). Nonzero radial center produces a moving in-track center. Cross-track motion is an independent oscillation that may combine with the in-plane motion. Evaluating Equation (113) at phases 0, pi/2, pi and 3pi/2 gives the bottom, front, top and back of the in-plane loop, and the plane crossings and extreme positions of the cross-track oscillator. The boundary table returned by the function is expressed relative to the *current* center: it omits accumulated drift from the displayed in-track positions but includes drift in velocity.


<!-- @eq RMO-015 -->
```math
\begin{aligned}x&=x_c-C\cos M,\quad y=y_{c0}+2C\sin M,\quad \dot x=nC\sin M,\quad \dot y=\dot y_c+2nC\cos M\\z&=z_{\max}\sin D,\quad \dot z=nz_{\max}\cos D,\qquad M,D\in\{0,\pi/2,\pi,3\pi/2\}\end{aligned}\tag{126}
```

**Implementation Reference — RMO-015, Equation (126).** `math/relative-motion/rmoe.mjs::boundaryTable` (lines 86–91). Samples the special phases of the modal solution for instructional boundary tables. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/cw-display.mjs::boundaryTable` (lines 27–30); `study/test-2-practice/test-2-practice-math.js::boundaryTable` (lines 52–54).


For naming purposes, the course considers three quantities: radial center, radial oscillation amplitude, and cross-track amplitude. If a quantity is smaller than a display tolerance, the label treats it as absent. This does not set the actual calculated quantity to zero. The tolerance $`\epsilon_{\mathrm{label}}`$ is in km.


<!-- @eq RMO-016 -->
```math
\epsilon_{\mathrm{label}}=\max(0.01\ \mathrm{km},\ 0.002\max(|x_c|,C,z_{\max},1\ \mathrm{km}))\tag{127}
```

**Implementation Reference — RMO-016, Equation (127).** `math/relative-motion/rmoe.mjs::classifyRelativeMotion` (lines 51–57). Classifies based on each quantity exceeding the tolerance; all three absent gives a perch, with a separate at-target flag if the in-track center is also small. **Status:** Optional Improvement (portable implementation; stated scope). Course naming heuristic, not a physical classification threshold. Selected classification labels tested. Related application or course callers: `app/cw-display.mjs::classifyMotion` (lines 43–43); `study/test-2-practice/test-2-practice-math.js::classifyMotion` (lines 52–54).


| Radial center present | In-plane oscillation present | Cross-track oscillation present | Course name |
|---|---|---|---|
| No | No | No | Perch (or at target) |
| Yes | No | No | Drift |
| No | Yes | No | NMC |
| Yes | Yes | No | Drifting NMC |
| No | No | Yes | Cross-track motion |
| Yes | No | Yes | Snake |
| No | Yes | Yes | Cross-track NMC |
| Yes | Yes | Yes | Corkscrew |


### 11.11 Simple differences between orbital elements

The course tools also display the difference between the target and chase COEs. These differences are not the CW modal elements. Subtract corresponding semimajor axes, eccentricities and inclinations directly. For the other angles, use the signed wrapped difference to avoid treating an angle near zero and an angle near a full revolution as far apart. This helper uses elliptical COEs and expects the caller to supply a consistent representation for singular angles.


<!-- @eq RMO-017 -->
```math
\begin{aligned}(\Delta a,\Delta e,\Delta i)&=(a_C-a_T,e_C-e_T,i_C-i_T)\\(\Delta\Omega,\Delta\omega,\Delta\nu)&=\mathrm{wrap}_{\pm\pi}(\Omega_C-\Omega_T,\omega_C-\omega_T,\nu_C-\nu_T)\end{aligned}\tag{128}
```

**Implementation Reference — RMO-017, Equation (128).** `math/relative-motion/rmoe.mjs::coeDifference` (lines 93–97). Wraps each angular difference independently into (-pi, pi]. **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-display.mjs::coeDifference` (lines 37–42); `study/test-2-practice/test-2-practice-math.js::coeDifference` (lines 163–170).


Add the differences to the target elements to obtain the chase elements. Wrap the periodic angles into one full revolution. The inclination is not a periodic angle in this classical representation; the mathematical helper rejects invalid inclination rather than clamping it, and requires physically valid elliptical inputs. The editor separately clamps candidate inclination to its permitted interval and checks candidate orbital validity before use.


<!-- @eq RMO-018 -->
```math
\begin{aligned}(a_C,e_C,i_C)&=(a_T+\Delta a,e_T+\Delta e,i_T+\Delta i)\\(\Omega_C,\omega_C,\nu_C)&=\mathrm{wrap}_{2\pi}(\Omega_T+\Delta\Omega,\omega_T+\Delta\omega,\nu_T+\Delta\nu)\end{aligned}\tag{129}
```

**Implementation Reference — RMO-018, Equation (129).** `math/relative-motion/rmoe.mjs::coeFromDifference` (lines 98–102). Adds the differences, wraps periodic angles, checks ellipse and inclination domain.  **Status:** Confirmed Correct (portable implementation; stated scope). Related application or course callers: `app/relative-display.mjs::coeFromDifference` (lines 43–50); `study/test-2-practice/test-2-practice-math.js::coeFromDifference` (lines 172–181).


### 11.12 Putting the models and the rotation together

In the Relative Motion Explorer, the CW path starts from either a relative state or its RMOEs. When two orbits are given instead, the tool measures the chase state on straight axes at the point of the target's orbit level with the center of the motion, so the bend of the orbit adds no false ellipse or drift. Two circular orbits have no ellipse, so their C is zero. The tool can calculate the current RIC state directly with the CW equations. To draw the chase around Earth in the inertial view, it also needs the target's inertial state at that time. For the ideal circular target, propagate that state with Kepler, construct its RIC frame, and apply Equation (111) to reconstruct the predicted chase ECI state. The portable CW service performs these operations explicitly. Let $`t_0`$ be the epoch of the initial relative state; $`\mathbf s_0`$ is that six-component state. Let $`\mathbf s(t)=(\vec{\rho}(t),\dot{\vec{\rho}}(t))^T`$. The chain is:


<!-- @eq CW-010 -->
```math
\mathbf s(t)=\Phi(t-t_0)\mathbf s_0,\qquad \mathbf r_C(t)=\mathbf r_T(t)+Q(t)^T\vec{\rho}(t),\qquad \mathbf v_C(t)=\mathbf v_T(t)+Q(t)^T[\dot{\vec{\rho}}(t)+\vec{\varpi}(t)\times\vec{\rho}(t)]\tag{130}
```

**Implementation Reference — CW-010, Equation (130).** `math/relative-motion/exact.mjs::createCwMotionService` (lines 66–80). Uses a checked circular reference (default eccentricity tolerance 1e-10), unperturbed Kepler propagation, CW STM and chaseFromRic. The reconstructed chase is a CW prediction, not a second independently propagated orbit. **Status:** Confirmed Correct (portable implementation; stated scope). Selected planar circular-reference reconstruction tests pass; no physical chase collision guarantee for CW.  Tool call site: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::drawAll` (lines 380–401).


The nonlinear path instead starts with two inertial states and propagates both. It calculates their separation in ECI, then rotates the relative state into RIC, including the velocity transport term. Curvilinear conversion, when selected, is performed after that transformation. The CW result can be used as a teaching comparison but does not drive the nonlinear propagation.


### 11.13 Verification and limitations

The closed-form CW coefficients and propagated states were checked against the matrix exponential of the differential equations, independently evaluated by SciPy. The tests cover short time intervals, zero time, multiple revolutions, forward and backward time, targeting and phase conversion. Nonlinear relative states and rates were compared with two independently integrated trajectories and five-point numerical differentiation of their coordinates, including J2. The tested direct nonlinear relative states meet the 1 mm position and 1 micrometer per second rate budgets. Curvilinear round trips, changing target radius, angle singularities, unavailable states and epoch mismatch are tested. The COE mapping is checked against shrinking differences in independently constructed elliptical orbits. Reducing initial CW offsets by ten in the tested case reduces the nonlinear position discrepancy by approximately one hundred, consistent with the neglected second-order terms. That difference is a model approximation error, not a failure of the CW formula. No universal accuracy guarantee follows from these finite tests.

[Previous chapter](chapter-10.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-12.md)
