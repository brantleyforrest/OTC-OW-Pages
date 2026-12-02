[Previous chapter](chapter-07.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-09.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 8. Analytical Kepler propagation

### 8.1 What an orbital propagator does

An orbital propagator calculates a spacecraft's position and velocity at a requested time, given its initial position, velocity and a model of the forces acting on it. Kepler propagation assumes a point-mass central body and no other acceleration. Newton's law of gravitation gives acceleration toward the central body, with magnitude proportional to the inverse square of the distance. The mass of the spacecraft cancels out when force is divided by mass. In this model the orbit is a fixed conic, and energy and angular momentum are conserved (Equations 38–42). Section 9 develops direct numerical integration of the acceleration equation.

The elliptical method calculates how far the spacecraft moves around an ellipse. The universal-variable method uses a single time equation for elliptical, parabolic and hyperbolic trajectories, as well as radial motion before collision with the central point. Neither method includes drag, a nonspherical gravity field or other forces. Neither prevents passage through the surface of a finite-sized body; surface termination is a separate propagation service.

### 8.2 Scale the initial state

The input is an inertial position $`\mathbf r_0`$ (km), velocity $`\mathbf v_0`$ (km/s), elapsed time $`\Delta t`$ (s), and gravitational parameter $`\mu`$ (km³/s²). Positive elapsed time propagates forward; negative time propagates backward. Let $`R_0=\|\mathbf r_0\|`$. To keep the numbers in the solver near ordinary numerical scales, use the initial radius as the unit of length. Define the reference speed $`V_{*}`$ (km/s), reference time $`T_{*}`$ (s), dimensionless velocity $`\mathbf u`$, dimensionless energy parameter $`A`$, scaled radial speed $`\eta`$ and scaled elapsed time $`\tau`$. The parameter $`A=R_0/a`$ for a nonparabolic conic, from Equation (42). It is positive for bound motion, zero for a parabola and negative for unbound motion. The quantity $`\eta`$ is the initial radial speed divided by $`V_{*}`$. Here $`\eta`$ is local to the Kepler derivation, distinct from the energy ratio in Equation (42).

<!-- @eq KEP-003 -->
```math
\begin{aligned}
V_{*}&=\sqrt{\mu/R_0},\quad T_{*}=R_0/V_{*},\quad \mathbf u=\mathbf v_0/V_{*}\\
A&=2-\mathbf u\cdot\mathbf u,\quad \eta=(\mathbf r_0/R_0)\cdot\mathbf u,\quad \tau=\Delta t/T_{*}
\end{aligned}\tag{50}
```

**Implementation Reference — KEP-003, Equation (50).** `math/propagation/kepler.mjs::setup` (lines 5–13). Explicit mu, units and energy scaling; independent state and invalid-input checks. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::universal` (lines 13–13); `app/two-body-display.mjs::kepler` (lines 14–14).

For a bound nonradial orbit, after a complete period the position and velocity are unchanged. Let $`n_{*}=A\sqrt A`$ be the dimensionless mean motion, $`n=n_{*}/T_{*}`$ be mean motion in rad/s, and $`P_{*}=2\pi/n_{*}`$ the orbital period divided by $`T_{*}`$. The solver discards whole revolutions using the signed remainder. Call the resulting scaled interval $`t_{*}`$. For unbound or radial motion, do not discard turns. A zero reduced interval returns a copy of the initial state. Very large time values can lose precision before the remainder is taken.

<!-- @eq KEP-004 -->
```math
P_{*}=\frac{2\pi}{A\sqrt A},\qquad t_{*}=\tau\bmod_{\mathrm{trunc}}P_{*}\quad(A>0)\tag{51}
```

**Implementation Reference — KEP-004, Equation (51).** `math/propagation/kepler.mjs::reducedTime` (lines 14–19). Signed time remainder; tests for 1,000 forward and backward revolutions. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14).

### 8.3 Supporting numerical functions

For small angles, direct subtraction of $`\sin x`$ from $`x`$ loses precision because the two numbers are nearly equal. Expand sine in its Taylor series and subtract its first term. The function evaluates the following 12-term series for $`|x|\le0.5`$; outside this interval it uses direct subtraction. In the series, $`k`$ is a nonnegative integer and the exclamation mark means factorial.

<!-- @eq KEP-005 -->
```math
x-\sin x=\sum_{k=0}^{\infty}\frac{(-1)^k x^{2k+3}}{(2k+3)!}\tag{52}
```

**Implementation Reference — KEP-005, Equation (52).** `math/propagation/kepler.mjs::xMinusSin` (lines 21–27). Taylor series through 12 terms; used for small-angle time equations. State reference comparisons and tiny-time case. **Status:** Confirmed Correct (stated test domain; mathematical API).

Universal variables use two dimensionless functions, $`C(z)`$ and $`S(z)`$, called Stumpff functions. They allow the same equation to describe all three conic types. Their power series follow from the sine and cosine series. They remain finite when $`z=0`$, giving $`C(0)=1/2`$ and $`S(0)=1/6`$. The code includes the terms from $`k=0`$ through $`16`$ for $`|z|\le0.5`$. It calculates each term from the previous one instead of repeatedly calculating factorials. Unlike the original code, it does not simply replace near-zero values with constants.

<!-- @eq KEP-006 -->
```math
C(z)=\sum_{k=0}^{\infty}\frac{(-z)^k}{(2k+2)!},\qquad S(z)=\sum_{k=0}^{\infty}\frac{(-z)^k}{(2k+3)!}\tag{53}
```

**Implementation Reference — KEP-006, Equation (53).** `math/propagation/kepler.mjs::stumpff` (lines 29–35). Seventeen series terms; compared with 60-digit mpmath series. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::c2` (lines 10–10); `app/two-body-display.mjs::c3` (lines 11–11).

For larger arguments use trigonometric functions for positive $`z`$, and hyperbolic functions for negative $`z`$. Here sinh and cosh are defined as half the difference and half the sum of the positive and negative exponential functions, respectively. Put $`y=\sqrt{|z|}`$. The code evaluates the half-angle identity for $`1-\cos y`$ or $`\cosh y-1`$ to improve numerical accuracy.

<!-- @eq KEP-007 -->
```math
\begin{aligned}
C(z)&=\begin{cases}
2\sin^2(y/2)/y^2&z>0\\
2\sinh^2(y/2)/y^2&z<0
\end{cases}\\[4pt]
S(z)&=\begin{cases}
(y-\sin y)/y^3&z>0\\
(\sinh y-y)/y^3&z<0
\end{cases}
\end{aligned}\tag{54}
```

**Implementation Reference — KEP-007, Equation (54).** `math/propagation/kepler.mjs::stumpff` (lines 29–40). Equivalent half-angle closed forms; 60-digit reference over both signs and switch boundary. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::c2` (lines 10–10); `app/two-body-display.mjs::c3` (lines 11–11).

Both Kepler methods require solving an equation of the form $`F(x)=0`$. The variable $`x`$ represents an anomaly change, or a scaled universal anomaly; its meaning will be defined for each method. Newton's method uses the tangent line to estimate the next root. Its correction is $`F(x)/F'(x)`$, where the prime denotes differentiation with respect to the solver variable. The solver keeps a bracket $`[l,h]`$ around the root. If a Newton step would leave that interval, or its derivative is not positive, it uses the midpoint instead. After each evaluation it tightens the bracket according to the sign of the residual. Let $`u_m=2^{-52}`$ be machine epsilon and $`b_F`$ be the absolute target in the time equation. The default limit is 128 evaluations. Except for a computed zero, both the residual and correction must satisfy the following checks. A failure throws an error instead of returning an unconverged spacecraft state.

<!-- @eq KEP-008 -->
```math
\begin{aligned}
x_{\mathrm{next}}&=x-F(x)/F'(x)\\
|F(x)|&\le16u_m b_F,\quad |F(x)/F'(x)|\le16u_m\max(|x|,x_{\min})
\end{aligned}\tag{55}
```

**Implementation Reference — KEP-008, Equation (55).** `math/propagation/kepler.mjs::solveRoot` (lines 42–60). Bracketed Newton or midpoint, residual and correction checks, explicit failure; iteration-limit test. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14); `app/two-body-display.mjs::universal` (lines 13–13).

Here $`x_{\min}`$ is JavaScript's smallest positive representable number. The acceptance test uses the calculated residual and Newton correction, not an independently proven state-error bound. A computed zero is not proof of an exact mathematical root. The midpoint fallback uses Equation (14).

### 8.4 Radial motion and collision

A radial trajectory has zero angular momentum. The spacecraft travels along a line through the central point, so no unique orbital plane is defined. A point-mass solution cannot continue through zero radius. To check that the requested interval stays before collision, derive the radial travel time from energy conservation. In scaled coordinates, let $`q`$ be radius divided by $`R_0`$. The magnitude of the radial speed in units of $`V_{*}`$ is $`\sqrt{2/q-A}`$. Integrating its reciprocal from zero to one gives the time from the central point to the initial radius on an outgoing branch, in units of $`T_{*}`$. Call this time $`L`$. For positive $`A`$, use a substitution $`q=(1-\cos E)/A`$; for negative $`A`$, use $`q=(\cosh H-1)/(-A)`$. The resulting expressions are below. The near-zero series is obtained by expanding $`(1-Aq/2)^{-1/2}`$ and integrating each power of $`q`$; the code uses 17 terms for $`|A|<0.01`$.

<!-- @eq KEP-009 -->
```math
\begin{aligned}
L&=\int_0^1\frac{\sqrt q}{\sqrt{2-Aq}}\,dq\\
&=\begin{cases}
(E-\sin E)/A^{3/2},\quad E=2\arcsin\sqrt{A/2}&A>0\\
\sqrt{2}/3&A=0\\
(\sinh H-H)/(-A)^{3/2},\quad H=2\mathrm{asinh}\sqrt{-A/2}&A<0
\end{cases}\\
L&=\frac{1}{\sqrt2}\sum_{k=0}^{\infty}\frac{\binom{2k}{k}(A/8)^k}{k+3/2}
\end{aligned}\tag{56}
```

**Implementation Reference — KEP-009, Equation (56).** `math/propagation/kepler.mjs::radialAge` (lines 62–70). Analytical flight-time expression and near-zero expansion; independent radial trajectories and quadrature-based collision tests. **Status:** Confirmed Correct (stated test domain; mathematical API).

When the motion is toward the central point in the requested time direction ($`\eta\tau<0`$), the remaining time is $`L`$. When motion is away from it, a bound radial trajectory eventually returns to the point after reaching its maximum radius; the remaining time is $`P_{*}-L`$. An unbound outgoing radial trajectory never returns. At a radial turning point, $`L=P_{*}/2`$. The code rejects intervals at or within a small relative roundoff margin of the collision time.

<!-- @eq KEP-010 -->
```math
L_{\mathrm{limit}}=\begin{cases}
L&\eta\tau<0\\
P_{*}-L&\eta\tau\ge0,\ A>0\\
\infty&\text{otherwise}
\end{cases},\qquad |\tau|<L_{\mathrm{limit}}(1-32u_m)\tag{57}
```

**Implementation Reference — KEP-010, Equation (57).** `math/propagation/kepler.mjs::guardRadial` (lines 71–76). Reject point collision before solving; independent quadrature and radial states. **Status:** Confirmed Correct (stated test domain; mathematical API).

### 8.5 Elliptical Kepler equation

For an ellipse, eccentric anomaly $`E`$ (rad) is an angle defined on an auxiliary circle of radius $`a`$ centered on the ellipse. Mean anomaly $`M`$ (rad) increases uniformly with time at rate $`n=\sqrt{\mu/a^3}`$. Conservation of angular momentum (equal areas in equal times) yields Kepler's equation, $`M=E-e\sin E`$. Subtract the equation at the initial time from that at the final time. Write $`x=E-E_0`$, the change in eccentric anomaly. Use the cosine and sine angle-addition identities. From the geometry of the ellipse, $`R_0=a(1-e\cos E_0)`$ and $`\mathbf r_0\cdot\mathbf v_0=\sqrt{\mu a}\,e\sin E_0`$. The code therefore obtains $`c_0=e\cos E_0`$ and $`s_0=e\sin E_0`$ directly from the initial state; no classical orbital angles are needed, even for a circular orbit. The change in mean anomaly is $`\Delta M=n_{*}t_{*}`$.

<!-- @eq KEP-011 -->
```math
c_0=1-A,\qquad s_0=\eta\sqrt A,\qquad \Delta M=A\sqrt A\,t_{*}\tag{58}
```

**Implementation Reference — KEP-011, Equation (58).** `math/propagation/kepler.mjs::propagateElliptical` (lines 78–86). Difference-form anomaly components from scaled inputs; independent elliptical trajectories. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14).

Subtract the target change in mean anomaly to form the root equation. Its derivative equals the orbital radius divided by $`a`$ and is positive for a nonradial ellipse. The code starts at $`x=\Delta M`$ with a bracket from $`\Delta M-2`$ to $`\Delta M+2`$. Because $`e<1`$, the difference between changes in mean and eccentric anomaly has magnitude less than two radians; the root lies inside this bracket. The code uses Equation (52) and $`1-\cos x=2\sin^2(x/2)`$ to avoid subtracting almost equal numbers. The new method delegates near-parabolic ellipses ($`0<A<10^{-4}`$) to universal variables to avoid poorly scaled elliptical coefficients.

<!-- @eq KEP-012 -->
```math
\begin{aligned}
F(x)&=x-c_0\sin x+s_0(1-\cos x)-\Delta M=0\\
F'(x)&=1-c_0\cos x+s_0\sin x
\end{aligned}\tag{59}
```

**Implementation Reference — KEP-012, Equation (59).** `math/propagation/kepler.mjs::propagateElliptical` (lines 78–89). Stable residual and analytic derivative; independent DOP853 state checks, including signed time. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14).

### 8.6 Reconstruct the state using Lagrange coefficients

In central gravity the motion remains in the original plane. The final position can be written as a linear combination of the initial position and velocity. The scalar coefficients $`f`$ and $`g`$ are called Lagrange coefficients. Their derivatives give the final velocity. The coefficient $`f`$ is dimensionless; $`g`$ is in seconds; $`\dot f`$ is in inverse seconds; $`\dot g`$ is dimensionless. To obtain the elliptical expressions, write the perifocal position as $`a(\cos E-e,\sqrt{1-e^2}\sin E,0)`$ and differentiate it using $`\dot E=n/(1-e\cos E)`$. Expand the final cosine and sine in terms of $`E_0`$ and $`x`$, then collect the initial position and velocity terms. The result is $`f=1-a(1-\cos x)/R_0`$ and $`g=\Delta t-(x-\sin x)/n`$ for the reduced interval. Differentiate these expressions and use $`\dot x=\sqrt{\mu/a}/R_f`$, where $`R_f`$ is the final radius. With $`\rho=R_f/R_0`$, the scaled forms are:

<!-- @eq KEP-013 -->
```math
\begin{aligned}
f&=1-\frac{1-\cos x}{A},\qquad g=T_{*}\left(t_{*}-\frac{x-\sin x}{A\sqrt A}\right)\\
\dot f&=-\frac{\sin x}{T_{*}\sqrt A\,\rho},\qquad \dot g=1-\frac{1-\cos x}{A\rho}
\end{aligned}\tag{60}
```

**Implementation Reference — KEP-013, Equation (60).** `math/propagation/kepler.mjs::propagateElliptical` (lines 78–96). Position and velocity coefficients in scaled form; reference states and Lagrange identity. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14).

Evaluate $`f`$ and $`g`$ first, calculate position and its radius, then evaluate their derivatives and calculate velocity. Conservation of angular momentum implies $`f\dot g-\dot f g=1`$ for nonradial motion, since taking the cross product of the two expressions below multiplies the initial angular momentum by that scalar. This provides an independent consistency check, not a sufficient proof of correct propagation.

<!-- @eq KEP-014 -->
```math
\mathbf r_f=f\mathbf r_0+g\mathbf v_0,\qquad \mathbf v_f=\dot f\mathbf r_0+\dot g\mathbf v_0\tag{61}
```

**Implementation Reference — KEP-014, Equation (61).** `math/propagation/kepler.mjs::propagateElliptical` (lines 78–100); `math/propagation/kepler.mjs::propagateUniversal` (lines 102–132). Linear combination of the initial state; independent DOP853 states and nonradial invariant checks. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14); `app/two-body-display.mjs::universal` (lines 13–13).

### 8.7 Universal-variable Kepler equation

Unlike eccentric anomaly, the universal anomaly $`\chi`$ (units of square root km) can be defined for any conic. Introduce it by $`d\chi/dt=\sqrt\mu/R`$, where $`R`$ is instantaneous radius. Use the dimensionless variable $`x=\chi/\sqrt{R_0}`$ and $`z=Ax^2`$. The change of variable gives $`dt_{*}/dx=R/R_0`$. To see why Stumpff functions arise, differentiate $`R/R_0`$ with respect to $`x`$ using the radial equation and energy conservation. The resulting linear equation is $`d^2(R/R_0)/dx^2+A(R/R_0)=1`$, with initial value 1 and first derivative $`\eta`$. Its power-series solution is $`R/R_0=1+\eta x(1-zS)+(1-A)x^2C`$. Integrating with respect to $`x`$, using $`d(x^2C)/dx=x(1-zS)`$ and $`d(x^3S)/dx=x^2C`$, gives the time equation. It is valid for positive, zero and negative $`A`$. The following residual uses the signed anomaly; the code solves for its magnitude and multiplies the residual by the sign of the requested time. The derivative with respect to that magnitude is the same positive radius ratio up to collision.

<!-- @eq KEP-015 -->
```math
\begin{aligned}
F(x)&=x+\eta x^2 C(z)+(1-A)x^3 S(z)-t_{*}=0\\
F'(x)&=1+\eta x(1-zS(z))+(1-A)x^2 C(z)
\end{aligned}\tag{62}
```

**Implementation Reference — KEP-015, Equation (62).** `math/propagation/kepler.mjs::propagateUniversal` (lines 102–111). Dimensionless signed root; independent conic and radial reference states. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::universal` (lines 13–13).

The solver brackets the nonnegative anomaly magnitude, starting at zero and an upper bound equal to the smaller of one and $`|t_{*}|`$. It doubles the upper bound until the time equation has opposite signs at the two ends. For radial motion it caps the upper bound at the first collision anomaly (Equation 64). Newton's method then solves inside the bracket. Finite arithmetic, extreme hyperbolic arguments and nearly singular trajectories may limit the representable domain; the solver throws if it cannot bracket or converge.

The universal Lagrange coefficients follow by expressing the position in the initial position and velocity directions and solving the central-force equations in $`\chi`$. For an ellipse substitute $`x_{\mathrm{ell}}=\sqrt A x`$ in the Stumpff closed forms; this immediately reduces the expressions below to Equation (60). The series also remain finite at $`A=0`$. Differentiation with $`dx/dt=1/(T_{*}\rho)`$ gives the corresponding velocity coefficients. Use Equation (61) to reconstruct the state.

<!-- @eq KEP-016 -->
```math
\begin{aligned}
f&=1-x^2 C(z),\qquad g=T_{*}(t_{*}-x^3 S(z))\\
\dot f&=\frac{x(zS(z)-1)}{T_{*}\rho},\qquad \dot g=1-\frac{x^2 C(z)}{\rho}
\end{aligned}\tag{63}
```

**Implementation Reference — KEP-016, Equation (63).** `math/propagation/kepler.mjs::propagateUniversal` (lines 102–132). Scaled Stumpff coefficients and derivatives; DOP853 comparisons and Lagrange identity. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::universal` (lines 13–13).

For radial motion the root must not be bracketed past the first collision. In the bound case the change in eccentric anomaly to collision is $`E`$ toward the point or $`2\pi-E`$ away from it, using $`E`$ from Equation (56). In the unbound case moving toward the point, the change in hyperbolic anomaly is $`H`$ from that equation. The parabolic limit is $`\sqrt 2`$. Let $`b_{\mathrm{cap}}`$ be the upper limit on the magnitude of the universal anomaly. The bound radial case at rest has $`E=\pi`$, so either choice gives the same limit. This cap only applies to radial states.

<!-- @eq KEP-017 -->
```math
b_{\mathrm{cap}}=\begin{cases}
E/\sqrt A&A>0,\ \eta\tau<0\\
(2\pi-E)/\sqrt A&A>0,\ \eta\tau\ge0\\
H/\sqrt{-A}&A<0,\ \eta\tau<0\\
\sqrt2&A=0,\ \eta\tau<0\\
\infty&\text{otherwise}
\end{cases}\tag{64}
```

**Implementation Reference — KEP-017, Equation (64).** `math/propagation/kepler.mjs::propagateUniversal` (lines 102–121). Upper limit at first point collision; independent flight-time tests. **Status:** Confirmed Correct (stated test domain; mathematical API).

The public dispatcher selects the elliptical difference equation for ordinary bound nonradial trajectories, and universal variables for other cases. The threshold $`10^{-4}`$ is a numerical implementation choice, not a boundary between orbit types. A caller can explicitly request the universal method for an ellipse. An explicit elliptical request for unbound or radial motion throws an error.

<!-- @eq KEP-018 -->
```math
\text{method}=\begin{cases}
\text{elliptical}&A\ge10^{-4}\text{ and nonradial}\\
\text{universal}&\text{otherwise}
\end{cases}\tag{65}
```

**Implementation Reference — KEP-018, Equation (65).** `math/propagation/kepler.mjs::propagateKepler` (lines 134–138). Explicit bound/nonradial selection; near-parabolic delegation and open/radial tests. **Status:** Confirmed Correct (stated test domain; mathematical API). Related application or course callers: `app/two-body-display.mjs::kepler` (lines 14–14).

### 8.8 Worked example — one orbit, both Kepler formulations

**Problem.** Propagate the same initial state used in the example report for 1,800 s (30 minutes), using the WGS84-labeled gravitational parameter and only point-mass Earth gravity. The initial vectors are given in inertial Cartesian coordinates. This state and duration will also be used for the Cowell RK4 and PD78 example.

```math
\mathbf r_0=(7000,0,0)^T\ \mathrm{km},\qquad \mathbf v_0=(0,8,0)^T\ \mathrm{km/s}
```

Use $`\mu=398600.4418`$ km³/s². The displayed results are rounded for readability; keep full precision during calculation.

**Step 1 — Identify the orbit and scale the inputs.** From Equation (3), the radius is $`\sqrt{7000^2+0^2+0^2}=7000`$ km and the speed is $`\sqrt{0^2+8^2+0^2}=8`$ km/s. Applying Equation (38), angular momentum is $`(0,0,7000\times8)^T=(0,0,56000)^T`$ km²/s. From Equation (39), energy is $`8^2/2-398600.4418/7000=-24.9429202571`$ km²/s², so the orbit is bound. Equation (42) gives $`a=-398600.4418/(2(-24.9429202571))=7990.2520974`$ km. Equation (40) gives $`\mathbf e=(8\times56000/398600.4418-1,0,0)^T=(0.1239325224,0,0)^T`$; its magnitude is 0.1239325224. Eccentricity is dimensionless. The position points toward periapsis and the velocity is perpendicular to it. The orbit is elliptical.

Use Equation (50):

| Quantity | Substitution (units) | Result |
|---|---|---|
| Reference speed | Square root of 398600.4418 km³/s² divided by 7000 km | 7.5460532901 km/s |
| Reference time | 7000 km / 7.5460532901 km/s | 927.6372337811 s |
| Scaled velocity | (0, 8, 0) km/s / 7.5460532901 km/s | (0, 1.0601568, 0), dimensionless |
| A | $`2-(8/7.5460532901)^2`$ | 0.8760674776 |
| Scaled radial speed | $`(1,0,0)\cdot\mathbf u`$ | 0 |
| Scaled elapsed time | 1800 s / 927.6372337811 s | 1.9404137032 |

Equation (51) gives a dimensional period of $`927.6372337811\times2\pi/(0.8760674776\sqrt{0.8760674776})=7108.0701164`$ s. No complete revolution is removed, so $`t_{*}=1.9404137032`$.

**Step 2 — Solve the elliptical equation.** Equation (58) gives $`c_0=1-0.8760674776=0.1239325224`$, $`s_0=0\sqrt{0.8760674776}=0`$, and $`\Delta M=0.8760674776\sqrt{0.8760674776}\times1.9404137032=1.5911117037`$ rad. Substitute in Equation (59):

```math
F(x)=x-0.1239325224\sin x-1.5911117037
```

Use the derivative $`1-0.1239325224\cos x`$ in Equation (55). The first Newton estimate starts at 1.5911117037 rad. The table shows successive evaluations from the actual solver using unrounded inputs; all quantities are in radians (the correction has angle units).

| Evaluation | Current x | F(x) | Correction F/F' | Next x |
|---:|---:|---:|---:|---:|
| 1 | 1.591111703707 | -0.123906948948 | -0.123595788797 | 1.714707492504 |
| 2 | 1.714707492504 | 0.000944400511 | 0.000927908082 | 1.713779584422 |
| 3 | 1.713779584422 | 5.28046e-8 | 5.18883e-8 | 1.713779532534 |
| 4 | 1.713779532534 | 2.22045e-16 | 2.18191e-16 | Accepted |

The two numerical checks of Equation (55) are satisfied at evaluation 4 (thresholds about 5.65e-15 and 6.09e-15 rad). The eccentric anomaly has increased by 1.713779532534 rad.

**Step 3 — Reconstruct the elliptical state.** Using Equation (60), substitute the root and scale factors:

```math
\begin{aligned}
f&=1-(1-\cos 1.713779532534)/0.8760674776=-0.3041193020\\
g&=927.6372337811\left(1.9404137032-\frac{1.713779532534-\sin 1.713779532534}{0.8760674776\sqrt{0.8760674776}}\right)\ \mathrm{s}\\
&=980.9678686285\ \mathrm{s}
\end{aligned}
```

Equation (61) gives position $`(-0.3041193020)(7000,0,0)^T+980.9678686285(0,8,0)^T=(-2128.8351143,7847.7429490,0)^T`$ km. The second term multiplies seconds by km/s. From Equation (3), $`R_f=\sqrt{(-2128.8351143)^2+7847.7429490^2}=8131.3595627`$ km, giving $`\rho=8131.3595627/7000=1.1616227947`$. With Equation (60):

```math
\begin{aligned}
\dot f&=-\frac{\sin 1.713779532534}{927.6372337811\sqrt{0.8760674776}(1.1616227947)}=-0.0009813712084\ \mathrm{s}^{-1}\\
\dot g&=1-\frac{1-\cos1.713779532534}{0.8760674776(1.1616227947)}=-0.1226702059
\end{aligned}
```

Equation (61) gives velocity $`(-0.0009813712084)(7000,0,0)^T+(-0.1226702059)(0,8,0)^T=(-6.8695984586,-0.9813616470,0)^T`$ km/s. The first term multiplies inverse seconds by km. The negative x and y velocity components indicate motion toward decreasing x and y at this instant.

**Step 4 — Solve the same problem using universal variables.** Retain the scaled values from Step 1. Substitute $`A=0.8760674776`$, $`\eta=0`$, and $`t_{*}=1.9404137032`$ into Equation (62):

```math
F(x)=x+0.1239325224\,x^3 S(0.8760674776 x^2)-1.9404137032
```

Start with the bracket [0, 1]. Its upper end does not reach the target time, so double it to 2. Start Newton's method at 1.9404137032. Evaluate $`C`$ and $`S`$ at each trial using Equations (53)–(54), and use the derivative from Equation (62) for the correction in Equation (55). These quantities are dimensionless because the universal anomaly is scaled.

| Evaluation | Current x | F(x) | Correction F/F' | Next x |
|---:|---:|---:|---:|---:|
| 1 | 1.940413703171 | 0.127888146666 | 0.108763888519 | 1.831649814652 |
| 2 | 1.831649814652 | 0.000765503298 | 0.000658945740 | 1.830990868912 |
| 3 | 1.830990868912 | 2.84515e-8 | 2.44929e-8 | 1.830990844419 |
| 4 | 1.830990844419 | -2.22045e-16 | -1.91150e-16 | Accepted |

The residual and correction are below the Equation (55) thresholds (about 6.89e-15 and 6.50e-15). At the accepted root, Equation (62) gives $`z=0.8760674776(1.830990844419)^2=2.9370402861`$. Equation (54) gives $`C=2\sin^2(\sqrt{2.9370402861}/2)/2.9370402861=0.3889958584`$ and $`S=(\sqrt{2.9370402861}-\sin\sqrt{2.9370402861})/(2.9370402861)^{3/2}=0.1438348914`$. All are dimensionless.

**Step 5 — Reconstruct the universal state.** Equation (63) yields the same Lagrange coefficients (within rounding):

```math
\begin{aligned}
f&=1-(1.830990844419)^2(0.3889958584)=-0.3041193020\\
g&=927.6372337811[1.9404137032-(1.830990844419)^3(0.1438348914)]\ \mathrm{s}\\
&=980.9678686285\ \mathrm{s}\\
\dot f&=\frac{1.830990844419[2.9370402861(0.1438348914)-1]}{927.6372337811(1.1616227947)}=-0.0009813712084\ \mathrm{s}^{-1}\\
\dot g&=1-\frac{(1.830990844419)^2(0.3889958584)}{1.1616227947}=-0.1226702059
\end{aligned}
```

The radius ratio is found by first using the first two coefficients in Equation (61) and then Equation (3), as in Step 3. Applying Equation (61) with the displayed coefficients gives the same position and velocity substitutions as Step 3. The final comparison, using full-precision calculations, is:

| Method | Position (km) | Velocity (km/s) |
|---|---|---|
| Elliptical | (-2128.8351143, 7847.7429490, 0) | (-6.8695984586, -0.9813616470, 0) |
| Universal | (-2128.8351143, 7847.7429490, 0) | (-6.8695984586, -0.9813616470, 0) |

The two methods predict the same physical state. The universal formulation does not require the orbit to be elliptical. The results were checked against independent DOP853 numerical integration and a high-precision solution of the elliptical time equation. In the Cowell chapter, the numerical integrators will propagate this same state for the same 1,800 seconds so that their differences can be compared directly.

[Previous chapter](chapter-07.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-09.md)
