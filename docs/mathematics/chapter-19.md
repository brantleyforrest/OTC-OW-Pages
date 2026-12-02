[Previous chapter](chapter-18.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-20.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 19. Spherical surface protection and stable circular rendezvous timing

### 19.1 Exterior test for a numerical trajectory segment

A step can pass outside a minimum spherical radius at both endpoints while its interior intersects the sphere. A positive exclusion radius R (km) therefore requires an interior check. Let h be signed segment duration in seconds and let the initial and final position, velocity and acceleration be the endpoint states used by the quintic Hermite interpolant. Project onto the fixed unit vector q along the initial position. Define p0 and p5 as projected endpoint positions, v0 and v1 as projected velocities multiplied by h, and a0 and a1 as projected accelerations multiplied by h squared. All six scaled quantities are in km. Matching endpoint values and the first two derivatives gives six scalar Bezier control points b0 through b5; their convex hull contains every projected point of the polynomial for normalized time between zero and one. If every control point exceeds R plus a roundoff margin, then the projection, and hence the interpolated position magnitude, exceeds R throughout the segment.

<!-- @eq EVT-001 -->
```math
\begin{aligned}q&=\vec r_0/\|\vec r_0\|,\quad p_i=q\cdot\vec r_i,\quad v_i=hq\cdot\vec v_i,\quad a_i=h^2q\cdot\vec a_i\quad(i=0,1;\ p_5=p_1)\\(b_0,\ldots,b_5)&=(p_0,\ p_0+v_0/5,\ p_0+2v_0/5+a_0/20,\ p_5-2v_1/5+a_1/20,\ p_5-v_1/5,\ p_5)\\\min_j b_j&>R+64\epsilon_{mach}\max(R,\max_j|b_j|)\end{aligned}\tag{206}
```

**Implementation Reference — EVT-001, Equation (206).** `math/foundations/numerics.mjs::exteriorHermiteSegment` (lines 92–102). Sufficient convex-hull condition for the numerical interpolant, not an exact-ODE enclosure. **Status:** Confirmed Correct (stated scope).

The sufficient condition may fail even when the interpolant is exterior. It is not an enclosure of the true differential-equation solution; it does not guarantee the absence of a physical collision in a poorly resolved numerical trajectory.

### 19.2 Conservative step refinement

A Cowell trial failing a radius check at a stage or endpoint, or failing the exterior test, is discarded. Repeat with half the trial magnitude, keeping the sign of the original step. Stop at the last accepted state when the clearance reaches the positive configured tolerance or the trial duration reaches the time resolution floor. The default clearance tolerance is one millimeter. The time floor combines a one-nanosecond absolute floor and a floating-point relative floor; t is elapsed time in seconds. Neither quantity is a certified error bound on the true impact time.

<!-- @eq EVT-002 -->
```math
|h_{new}|=|h|/2,\qquad \text{stop if }\|\vec r\|-R\le\epsilon_r\ \text{or } |h|\le\max(10^{-9}\ \mathrm{s},16\epsilon_{mach}|t|)\tag{207}
```

**Implementation Reference — EVT-002, Equation (207).** `math/propagation/cowell.mjs::createCowellStepper` (lines 25–82). Step refinement can stop before an actual crossing; exact impact epoch and eclipse events not certified. **Status:** Confirmed Correct (stated scope).

For sampled propagation the same exterior test is applied to the proposed interpolated segment; if uncertain, use direct propagation. Signed backward integration is handled by signed endpoint derivatives. The condition is conservative for the numerical path only. A tangential near approach can trigger a proximity stop; neither an exact crossing epoch nor eclipse boundary location is inferred. RK4 may depart from its nominal fixed grid when surface protection is enabled.

### 19.3 Nearly equal circular orbital radii

In Equation (140), directly subtracting two nearly identical mean motions can lose significant digits. For chase radius Rc and target radius Rt in km, the mean motions nc and nt are in rad/s. Factoring nc out of their difference and using the logarithm of one plus a small argument and the exponential minus one preserves small relative radial differences. The desired phase is chase minus target at departure. For a Hohmann half-ellipse, the target travels nt times the transfer time; subtract pi. Substituting the mean motions and transfer semimajor axis (Rc+Rt)/2 into the target travel gives the stable expression below. The phase is subsequently reduced modulo a full revolution, as in Equation (140).

<!-- @eq MAN-021 -->
```math
\begin{aligned}n_c-n_t&=-n_c\,\mathrm{expm1}\left[-\tfrac32\,\mathrm{log1p}\left(\frac{R_t-R_c}{R_c}\right)\right]\\\phi_{d,raw}&=\pi\,\mathrm{expm1}\left[\tfrac32\,\mathrm{log1p}\left(\frac{R_c-R_t}{2R_t}\right)\right]\end{aligned}\tag{208}
```

**Implementation Reference — MAN-021, Equation (208).** `math/maneuvers/maneuvers.mjs::circularRendezvousTiming` (lines 195–202). Circular coplanar phase matching only; very long waiting times can lose absolute epoch/phase precision. **Status:** Confirmed Correct (stated scope).

The equal-radius limit has zero relative angular rate; a nonzero phase cannot be removed by waiting in identical circular orbits. For nearly equal but distinct radii a finite synodic wait may be extremely long. Finite arithmetic and epoch representation then limit the precision of the absolute maneuver time. The timing calculation assumes same-direction circular coplanar two-body motion and does not independently establish achieved arrival under perturbations.

[Previous chapter](chapter-18.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-20.md)
