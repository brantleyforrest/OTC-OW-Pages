[Previous chapter](chapter-08.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-10.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

## 9. Cowell numerical propagation

**What is numerical integration?** Position changes at a rate equal to velocity, and velocity changes at a rate equal to acceleration. If these rates were constant, we could multiply each rate by the time interval to find its change. In orbit, the spacecraft moves and gravity changes direction and magnitude, so the rates are not constant.

Integration adds up all of the small changes over time. In calculus, the exact change in a state is the integral of its derivative over the time interval. Numerical integration estimates that integral using a finite number of derivative evaluations. Starting with a known position and velocity, the integrator estimates a new position and velocity after a short time step. It then repeats the process from the new state until it reaches the requested time. Each derivative evaluation uses the force model to find the acceleration at a predicted position, velocity and time. Equation (66) defines the derivative; Equations (67) and (68) explain how the integrator turns those derivatives into a new state.

A smaller step usually improves accuracy but increases the number of calculations. RK4 combines four derivative evaluations per step. PD78 uses a higher-order approximation and a second estimate of the same step to decide whether the step is accurate enough. The two methods integrate the same equations of motion; they differ in how they estimate the integral and choose their steps. Numerical integration introduces approximation and rounding errors, so its accuracy must be checked independently.

### 9.1 Equations of motion

Kepler propagation assumes that only the central body's point-mass gravity acts. Numerical propagation allows other accelerations to be included. Cowell's method works directly with the inertial Cartesian position and velocity rather than propagating orbital elements. The state contains six numbers: the three position components (km) followed by the three velocity components (km/s). The independent variable $`t`$ is elapsed time in seconds. The acceleration is evaluated at the position, velocity and absolute epoch of the current calculation, not just at the initial state. Let $`t_0`$ be the starting epoch, and let $`\mathbf a`$ be the total acceleration (km/s²).


<!-- @eq INT-007 -->
```math
\mathbf y=\begin{bmatrix}\mathbf r\\\mathbf v\end{bmatrix},\qquad \frac{d\mathbf y}{dt}=\mathbf F(t,\mathbf y)=\begin{bmatrix}\mathbf v\\\mathbf a(\mathbf r,\mathbf v,t_0+t)\end{bmatrix}\tag{66}
```

**Implementation Reference — INT-007, Equation (66).** `math/propagation/cowell.mjs::cowellDerivative` (lines 8–12). Combines velocity and acceleration into the derivative. The epoch argument is converted from seconds to POSIX milliseconds. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::makeDerivative` (lines 28–31).


### 9.2 Numerical integration with Runge–Kutta methods

A numerical integrator advances the state over small intervals. During each interval, it evaluates Equation (66) several times at predicted states and combines the resulting slopes. These evaluations are called *stages*. The integrator never changes the accepted state during a trial step. It either accepts the trial result or discards it and tries again.

Let $`h`$ be the signed step length (s), $`t_n`$ and $`\mathbf y_n`$ the time and state at the beginning of a step, and $`m`$ the number of stages. The constants $`c_i`$ specify fractions of the time step, and $`a_{ij}`$ specify how the earlier slopes are combined. The coefficients have no units. Each stage $`\mathbf k_i`$ has the same units as the derivative in Equation (66). The coefficient table is called a **Butcher tableau**. Stage times need not be in increasing order.


<!-- @eq INT-003 -->
```math
\mathbf k_i=\mathbf F\left(t_n+c_i h,\ \mathbf y_n+h\sum_{j=1}^{i-1}a_{ij}\mathbf k_j\right),\qquad i=1,\ldots,m\tag{67}
```

**Implementation Reference — INT-003, Equation (67).** `math/propagation/integrators.mjs::TABLEAUS` (lines 5–55); `math/propagation/integrators.mjs::rkStep` (lines 58–77). Evaluates each stage from previous slopes. JavaScript arrays are zero-indexed; the mathematics numbers stages from one. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::rkStep` (lines 32–38); `app/cowell-service.mjs::makeStepper` (lines 46–54).


The weights $`b_i`$ combine the stages into the next state. An embedded method also has weights $`\widehat b_i`$ for a second, lower-order estimate. Their difference estimates the error over the trial step. The code computes that difference directly instead of subtracting two nearly equal full states. Classical RK4 does not have embedded weights and therefore does not estimate error using this expression.


<!-- @eq INT-004 -->
```math
\begin{aligned}\mathbf y_{n+1}&=\mathbf y_n+h\sum_{i=1}^{m}b_i\mathbf k_i\\\vec{\delta}&=h\sum_{i=1}^{m}(b_i-\widehat b_i)\mathbf k_i\end{aligned}\tag{68}
```

**Implementation Reference — INT-004, Equation (68).** `math/propagation/integrators.mjs::TABLEAUS` (lines 5–55); `math/propagation/integrators.mjs::rkStep` (lines 58–77). Computes the retained solution and (for PD78 only) the embedded difference; no first-same-as-last stage reuse. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::rkStep` (lines 32–38); `app/cowell-service.mjs::makeStepper` (lines 46–54).


#### Classical fourth-order Runge–Kutta (RK4)

RK4 uses four stages. Evaluate the derivative at the beginning, twice at the midpoint using different predictions, and once at the end. In Equation (67), the nonzero stage weights are $`a_{21}=1/2`$, $`a_{32}=1/2`$, and $`a_{43}=1`$. The stage times are 0, 1/2, 1/2 and 1. In Equation (68), the output weights are 1/6, 1/3, 1/3 and 1/6. Thus the two midpoint slopes receive twice the weight of each endpoint slope. These particular weights make the method agree with the exact Taylor expansion through fourth order for a sufficiently smooth differential equation. Halving the step size in a fixed-interval calculation should eventually reduce the global error by a factor of about 16, until roundoff or model discontinuities dominate.

#### Prince–Dormand 8(7) (PD78)

PD78 evaluates 13 stages and combines them in two ways. The eighth-order estimate is kept; the seventh-order estimate is used only to estimate the local error. Unlike RK4, PD78 can automatically adjust its step length. The difference between the two results scales approximately as the eighth power of the step size for smooth motion. This is why the step controller below uses a power of one eighth rather than one ninth. The coefficients are the RK8(7)13M pair retained from the original `solvers.js`. The full table below is supplied so that the example can be reproduced without reverse-engineering the JavaScript arrays. See Prince and Dormand, *High order embedded Runge-Kutta formulae*, Journal of Computational and Applied Mathematics 7 (1981), 67–75, and the [published implementation table](https://ponio.readthedocs.io/en/latest/api/algorithm/list_alg_erk.html). The coefficient order conditions through the claimed orders have been checked independently; this is not simply a sum-of-weights check.


| Stage i | Time fraction c | Nonzero stage weights (j: coefficient) | Eighth-order weight b | Seventh-order weight b-hat |
|---:|---:|---|---:|---:|
| 1 | 0 | — | 14005451/335480064 | 13451932/455176623 |
| 2 | 1/18 | 1: 1/18 | 0 | 0 |
| 3 | 1/12 | 1: 1/48; 2: 1/16 | 0 | 0 |
| 4 | 1/8 | 1: 1/32; 3: 3/32 | 0 | 0 |
| 5 | 5/16 | 1: 5/16; 3: -75/64; 4: 75/64 | 0 | 0 |
| 6 | 3/8 | 1: 3/80; 4: 3/16; 5: 3/20 | -59238493/1068277825 | -808719846/976000145 |
| 7 | 59/400 | 1: 29443841/614563906; 4: 77736538/692538347; 5: -28693883/1125000000; 6: 23124283/1800000000 | 181606767/758867731 | 1757004468/5645159321 |
| 8 | 93/200 | 1: 16016141/946692911; 4: 61564180/158732637; 5: 22789713/633445777; 6: 545815736/2771057229; 7: -180193667/1043307555 | 561292985/797845732 | 656045339/265891186 |
| 9 | 5490023248/9719169821 | 1: 39632708/573591083; 4: -433636366/683701615; 5: -421739975/2616292301; 6: 100302831/723423059; 7: 790204164/839813087; 8: 800635310/3783071287 | -1041891430/1371343529 | -3867574721/1518517206 |
| 10 | 13/20 | 1: 246121993/1340847787; 4: -37695042795/15268766246; 5: -309121744/1061227803; 6: -12992083/490766935; 7: 6005943493/2108947869; 8: 393006217/1396673457; 9: 123872331/1001029789 | 760417239/1151165299 | 465885868/322736535 |
| 11 | 1201146811/1299019798 | 1: -1028468189/846180014; 4: 8478235783/508512852; 5: 1311729495/1432422823; 6: -10304129995/1701304382; 7: -48777925059/3047939560; 8: 15336726248/1032824649; 9: -45442868181/3398467696; 10: 3065993473/597172653 | 118820643/751138087 | 53011238/667516719 |
| 12 | 1 | 1: 185892177/718116043; 4: -3185094517/667107341; 5: -477755414/1098053517; 6: -703635378/230739211; 7: 5731566787/1027545527; 8: 5232866602/850066563; 9: -4093664535/808688257; 10: 3962137247/1805957418; 11: 65686358/487910083 | -528747749/2220607170 | 2/45 |
| 13 | 1 | 1: 403863854/491063109; 4: -5068492393/434740067; 5: -411421997/543043805; 6: 652783627/914296604; 7: 11173962825/925320556; 8: -13158990841/6184727034; 9: 3936647629/1978049680; 10: -160528059/685178525; 11: 248638103/1413531060 | 1/4 | 0 |


### 9.3 PD78 error control

Position and velocity have different units and different typical magnitudes. Comparing their raw errors to one number would not be meaningful. Instead, divide each component's estimated error by its own allowed scale. Let $`A_i`$ be an absolute tolerance in the units of component $`i`$, and let $`B`$ be the dimensionless relative tolerance. For position components the default absolute tolerance is 10⁻¹² km; for velocity components it is 10⁻¹² km/s. The default relative tolerance is 10⁻¹². These are numerical controller settings, not guaranteed global trajectory accuracies.


<!-- @eq INT-005 -->
```math
e=\max_{i=1,\ldots,6}\frac{|\delta_i|}{A_i+B\max(|y_{n,i}|,|y_{n+1,i}|)}\tag{69}
```

**Implementation Reference — INT-005, Equation (69).** `math/propagation/integrators.mjs::errorRatio` (lines 78–82); `math/propagation/cowell.mjs::createCowellStepper` (lines 25–82). Uses the infinity norm of the normalized error. Accepts a trial if e is at most one; otherwise leaves time and state unchanged. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::rkStep` (lines 32–38); `app/cowell-service.mjs::makeStepper` (lines 46–54).


The error estimate approximately obeys $`e\propto |h|^8`$. Solving for a new step that would give an error near one yields the eighth root of the reciprocal error. A factor of 0.9 gives a safety margin. The limits prevent excessively large changes, and the positive floor avoids division by zero when the estimate rounds to zero. The signed direction is restored when the next trial is made.


<!-- @eq INT-006 -->
```math
|h_{\rm next}|=|h|\min\left(5,\max\left(0.2,\ 0.9[\max(e,10^{-16})]^{-1/8}\right)\right)\tag{70}
```

**Implementation Reference — INT-006, Equation (70).** `math/propagation/integrators.mjs::stepFactor` (lines 83–87); `math/propagation/cowell.mjs::createCowellStepper` (lines 25–82). Applies the bounded eighth-root controller to both accepted and rejected trials. Remaining interval and local motion impose additional limits in Equation (86). **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::rkStep` (lines 32–38); `app/cowell-service.mjs::makeStepper` (lines 46–54).


### 9.4 Central gravity and accelerations due to perturbations

All accelerations in the numerical engine are expressed in km/s², in the same inertial coordinate system as the state. The central gravitational term is always active. Other terms are optional. Earth-specific models require an explicit Earth parameter set; they are not automatically applied when propagating around another body.

#### Central gravity

For a point mass, gravity points toward the center. Its magnitude decreases with the square of the distance. Let $`R=\|\mathbf r\|`$ be the distance from the center (km), $`\widehat{\mathbf r}=\mathbf r/R`$ be the unit radial vector, and $`\mu`$ be the body's gravitational parameter (km³/s²).


<!-- @eq FOR-001 -->
```math
\mathbf a_0=-\frac{\mu}{R^3}\mathbf r=-\frac{\mu}{R^2}\widehat{\mathbf r}\tag{71}
```

**Implementation Reference — FOR-001, Equation (71).** `math/propagation/forces.mjs::centralAcceleration` (lines 10–14). Evaluates the unit direction and inverse-square magnitude, rejecting zero radius. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::twoBody` (lines 33–33).


#### Zonal gravity: J2, J3 and J4

Earth is neither a sphere nor a perfect point mass. The zonal terms describe how its gravity varies with latitude but not longitude. The largest correction, J2, mainly represents the equatorial bulge. J3 describes north–south asymmetry; J4 describes an additional symmetric latitude dependence. These coefficients are dimensionless, unnormalized and signed. Let $`R_e`$ be the equatorial reference radius, $`\widehat{\mathbf z}`$ the fixed north-pole direction, $`s=z/R`$ the sine of geocentric latitude, and $`P_\ell`$ the Legendre polynomial of degree $`\ell`$. A prime denotes differentiation with respect to $`s`$.


<!-- @eq FOR-002 -->
```math
\begin{aligned}P_2(s)&=(3s^2-1)/2,& P'_2(s)&=3s\\P_3(s)&=(5s^3-3s)/2,& P'_3(s)&=(15s^2-3)/2\\P_4(s)&=(35s^4-30s^2+3)/8,& P'_4(s)&=(140s^3-60s)/8\end{aligned}\tag{72}
```

**Implementation Reference — FOR-002, Equation (72).** `math/propagation/forces.mjs::zonalAcceleration` (lines 16–23). Stores the polynomial and its derivative for degrees 2, 3 and 4. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::j2Accel` (lines 34–34).


Use the positive gravity potential convention: acceleration equals the gradient of the potential, so the central potential $`\mu/R`$ produces inward gravity. The zonal correction to this potential is $`U_\ell=-\mu J_\ell R_e^\ell P_\ell(s)/R^{\ell+1}`$ (km²/s²). Differentiate it with respect to position, using $`\nabla R=\widehat{\mathbf r}`$ and $`\nabla s=(\widehat{\mathbf z}-s\widehat{\mathbf r})/R`$. The result is


<!-- @eq FOR-003 -->
```math
\mathbf a_\ell=\frac{\mu}{R^2}J_\ell\left(\frac{R_e}{R}\right)^\ell\left([(\ell+1)P_\ell(s)+sP'_\ell(s)]\widehat{\mathbf r}-P'_\ell(s)\widehat{\mathbf z}\right)\tag{73}
```

**Implementation Reference — FOR-003, Equation (73).** `math/propagation/forces.mjs::zonalAcceleration` (lines 16–23). Equivalent to the component formulas in the original force model. Independent complex-step differentiation of the potential verified each degree. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::j34Accel` (lines 35–35).


The J3 and J4 accelerations are enabled together by the existing `j34` toggle. Higher-degree gravity, tides and changes in Earth's pole direction are not modeled.

#### Longitude-dependent gravity: C22 and S22

This correction describes a gravity pattern fixed to Earth as it rotates. Use the ECI-to-ECEF rotation $`Q`$ from Equation (33), but rotate acceleration as a vector, not as a rotating-frame state derivative. In Earth-fixed axes define the unit direction $`\mathbf u=Q\mathbf r/R`$ and components $`u_x,u_y,u_z`$. The potential correction is $`U=3\mu R_e^2[C_{22}(x^2-y^2)+2S_{22}xy]/R^5`$, where $`x,y`$ are Earth-fixed position components in km. The coefficients are defined in Section 3. Differentiate the quadratic numerator and the inverse fifth power of radius, then rotate the resulting acceleration back to inertial coordinates.


<!-- @eq FOR-004 -->
```math
\begin{aligned}F&=C_{22}(u_x^2-u_y^2)+2S_{22}u_xu_y\\\mathbf a_{22}&=Q^T\frac{3\mu R_e^2}{R^4}\left(\begin{bmatrix}2(C_{22}u_x+S_{22}u_y)\\2(S_{22}u_x-C_{22}u_y)\\0\end{bmatrix}-5F\mathbf u\right)\end{aligned}\tag{74}
```

**Implementation Reference — FOR-004, Equation (74).** `math/propagation/forces.mjs::sectoralAcceleration` (lines 24–30); `math/propagation/forces.mjs::createAcceleration` (lines 79–112). Uses the simplified sidereal rotation; reconstructs C22 and S22 from the profile amplitude and phase if both explicit coefficients are absent. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::j22Accel` (lines 36–36).


#### Atmospheric density and drag

The atmosphere produces a force that opposes motion relative to the air. In this model, air rotates rigidly with Earth and has no wind. Density depends only on altitude $`h_a=R-R_e`$ in km and a simple solar activity scale. The reference table contains altitude $`h_0`$ in km, density $`\rho_0`$ in kg/m³, and scale height $`H`$ in km. Select the row with the largest reference altitude not greater than the current altitude. The scale height is the altitude increase that reduces the density by a factor of the natural exponential base. The dimensionless solar activity multiplier $`f_s`$ is 0.4, 1 or 2.5 for low, mean or high activity.


<!-- @eq FOR-005 -->
```math
\rho(h_a)=f_s\rho_0\exp\left(-\frac{h_a-h_0}{H}\right)\tag{75}
```

**Implementation Reference — FOR-005, Equation (75).** `math/propagation/forces.mjs::atmosphericDensity` (lines 31–36). Uses the original density table in the generated constant profile; rejects negative altitude. The highest row is extrapolated beyond its reference altitude. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::density` (lines 32–32).


The drag coefficient $`C_D`$ is dimensionless, the area-to-mass ratio $`A/m`$ has units m²/kg, and $`\vec{\omega}_E`$ is Earth's assumed spin vector (rad/s). The inertial velocity of the co-rotating atmosphere is $`\vec{\omega}_E\times\mathbf r`$. Subtract it from the spacecraft velocity to find the relative air velocity $`\mathbf v_{rel}`$ in km/s. The drag law in SI units is minus one half density times drag coefficient times area-to-mass ratio times the relative speed and relative velocity. Converting both velocity factors to m/s introduces a factor of one million; converting the acceleration back to km/s² divides by one thousand. The net factor is 1,000.


<!-- @eq FOR-006 -->
```math
\mathbf v_{rel}=\mathbf v-\vec{\omega}_E\times\mathbf r,\qquad \mathbf a_D=-500\rho C_D\frac{A}{m}\|\mathbf v_{rel}\|\mathbf v_{rel}\tag{76}
```

**Implementation Reference — FOR-006, Equation (76).** `math/propagation/forces.mjs::dragAcceleration` (lines 37–42). Uses the profile spin constant, density model and SI spacecraft properties. The factor 500 incorporates unit conversion. Zero relative speed gives zero drag. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::dragAccel` (lines 37–37).


This is an educational mean-atmosphere model, not a weather or operational density model. It does not account for local solar time, geomagnetic activity, winds or spacecraft attitude. The density table is not exactly continuous at every row boundary. This limits the smoothness assumed by high-order integrators.

#### Third-body gravity: Sun and Moon

Both the spacecraft and the Earth are attracted by another body. In an Earth-centered coordinate system, subtract Earth's acceleration due to that body from the spacecraft's acceleration. Let $`\mathbf s`$ be the vector from Earth to the other body, $`S=\|\mathbf s\|`$, $`\mathbf d=\mathbf s-\mathbf r`$ and $`D=\|\mathbf d\|`$, all in km; $`\mu_b`$ is that body's gravitational parameter. When the spacecraft is much closer to Earth than the other body, the two accelerations are nearly equal. Direct subtraction can lose significant digits. The second form below avoids that problem. Set $`\mathbf u=\mathbf r/S`$, $`\mathbf w=\mathbf s/S`$, $`k=D/S`$, and $`q=\mathbf u\cdot\mathbf u-2\mathbf u\cdot\mathbf w`$. Since $`k^2-1=q`$, factoring $`k^3-1`$ gives the stable expression for $`\Delta`$ below.


<!-- @eq FOR-007 -->
```math
\begin{aligned}\mathbf a_b&=\mu_b\left(\frac{\mathbf s-\mathbf r}{D^3}-\frac{\mathbf s}{S^3}\right)\\\Delta&=\frac{q(1+k+k^2)}{1+k},\qquad \mathbf a_b=-\frac{\mu_b}{D^2k}(\mathbf u+\Delta\mathbf w)\end{aligned}\tag{77}
```

**Implementation Reference — FOR-007, Equation (77).** `math/propagation/forces.mjs::thirdBodyAcceleration` (lines 43–51). Uses the stable form when R/S is at most 0.1; otherwise uses the direct form. Both are algebraically equivalent. Singular distances are rejected. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::thirdBodyAccel` (lines 38–38). Related application or study implementation: `tools/inertial-frame/perturbations/perturbations-math.js::thirdBodyAccel` (lines 167–169).


#### Solar radiation pressure and Earth's shadow

Sunlight carries momentum. When it reaches a spacecraft, the spacecraft receives a small acceleration away from the Sun. The simple shadow model switches this acceleration off whenever Earth blocks the light. Let $`\mathbf s`$ be the Earth-to-Sun vector and $`\widehat{\mathbf s}`$ its unit direction. The projection $`L=\mathbf r\cdot\widehat{\mathbf s}`$ (km) is negative behind Earth. The perpendicular distance to the Sun–Earth line is $`b`$ (km). The spacecraft is in shadow if both conditions below are satisfied.


<!-- @eq FOR-008 -->
```math
L=\mathbf r\cdot\widehat{\mathbf s},\qquad b=\|\mathbf r-L\widehat{\mathbf s}\|,\qquad \text{shadow if }L<0\text{ and }b<R_e\tag{78}
```

**Implementation Reference — FOR-008, Equation (78).** `math/propagation/forces.mjs::inCylindricalShadow` (lines 52–56). Evaluates the two geometric tests. At the cylinder boundary the strict comparison treats the spacecraft as illuminated. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::inShadow` (lines 39–39).


Let $`P_\odot`$ be the reference solar pressure (N/m²) defined in Equation (22), $`C_R`$ the dimensionless radiation pressure coefficient, $`A/m`$ the area-to-mass ratio (m²/kg), and AU the astronomical unit (km). Let $`\mathbf d_s=\mathbf r-\mathbf s`$ be the vector from the Sun to the spacecraft. The pressure decreases with the inverse square of the distance from the Sun. Convert the SI acceleration from m/s² to km/s² by dividing by 1,000.


<!-- @eq FOR-009 -->
```math
\mathbf a_{SRP}=\begin{cases}\mathbf 0&\text{in shadow}\\\displaystyle\frac{P_\odot C_R (A/m)}{1000}\left(\frac{\mathrm{AU}}{\|\mathbf d_s\|}\right)^2\frac{\mathbf d_s}{\|\mathbf d_s\|}&\text{illuminated}\end{cases}\tag{79}
```

**Implementation Reference — FOR-009, Equation (79).** `math/propagation/forces.mjs::radiationAcceleration` (lines 57–62). Applies the cylindrical shadow switch and inverse-square pressure law. Assumes constant area-to-mass ratio. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::srpAccel` (lines 40–40).


The cylinder neglects the finite angular size of the Sun and does not represent partial eclipse. The force is discontinuous at the shadow boundary. A numerical step can cross a boundary between evaluations; the integrator does not locate eclipse events. Trajectories across discontinuities need separate convergence tests and event handling.

#### Approximate Sun position

The original code uses short astronomical series rather than a numerical planetary ephemeris. These are empirical approximation formulas, not new derivations from the equations of motion. They provide Earth-centered equatorial positions in km. Let $`d`$ be days from J2000 using the conventional time model of Equation (26). The angles in the following coefficient expressions are in degrees and are converted to radians before use in trigonometric functions. Here $`g`$ is the Sun's mean anomaly, $`\lambda`$ its approximate ecliptic longitude, $`\epsilon`$ the obliquity (tilt of the ecliptic relative to the equator), and $`R_s`$ the distance. The ecliptic is the approximate plane of Earth's orbit around the Sun.


<!-- @eq FOR-010 -->
```math
\begin{aligned}g&=357.528+0.9856003d\\\lambda&=280.46+0.9856474d+1.915\sin g+0.020\sin(2g)\\\epsilon&=23.439-4\times10^{-7}d\\R_s&=\mathrm{AU}[1.00014-0.01671\cos g-0.00014\cos(2g)]\\\mathbf s&=R_s[\cos\lambda,\ \cos\epsilon\sin\lambda,\ \sin\epsilon\sin\lambda]^T\end{aligned}\tag{80}
```

**Implementation Reference — FOR-010, Equation (80).** `math/propagation/forces.mjs::days` (lines 63–63); `math/propagation/forces.mjs::approximateSun` (lines 64–69). Evaluates the retained coefficient series in degrees, converts angles to radians, and rotates the ecliptic vector to equatorial coordinates. AU is in km. **Status:** Potential Concern (stated scope). Application calls: `app/time-display.mjs::sunPosition` (lines 23–23).


#### Approximate Moon position

The Moon's series also estimates ecliptic longitude and latitude. Let $`T=d/36525`$ be Julian centuries from J2000, $`\lambda`$ ecliptic longitude, $`\beta`$ ecliptic latitude, and $`\pi_p`$ horizontal parallax, all in degrees before conversion to radians. Each row of the series has amplitude $`A_j`$ (degrees), phase $`\phi_j`$ (degrees) and rate $`w_j`$ (degrees per Julian century). The labels L, B and P below refer to the longitude, latitude and parallax coefficient lists. Horizontal parallax is the angle subtended by the reference Earth radius as seen from the Moon. The distance estimate is obtained using the sine of this angle.


<!-- @eq FOR-011 -->
```math
\begin{aligned}\lambda&=218.32+481267.881T+\sum_{j\in L}A_j\sin(\phi_j+w_jT)\\\beta&=\sum_{j\in B}A_j\sin(\phi_j+w_jT)\\\pi_p&=0.9508+\sum_{j\in P}A_j\cos(\phi_j+w_jT)\\R_m&=6378.14/\sin\pi_p\\\mathbf u&=[\cos\beta\cos\lambda,\ \cos\beta\sin\lambda,\ \sin\beta]^T\\\mathbf s_m&=R_m\begin{bmatrix}1&0&0\\0&0.9175&-0.3978\\0&0.3978&0.9175\end{bmatrix}\mathbf u\end{aligned}\tag{81}
```

**Implementation Reference — FOR-011, Equation (81).** `math/propagation/forces.mjs::days` (lines 63–63); `math/propagation/forces.mjs::approximateMoon` (lines 70–77). Uses `MOON_SERIES` in `math/foundations/constants/profiles.mjs`; the rounded obliquity coefficients are inherited and do not form an exactly orthogonal matrix. **Status:** Potential Concern (stated scope). Application calls: `app/time-display.mjs::moonPosition` (lines 24–24).


The exact coefficient rows used by the current model are listed here. They are defined in `math/foundations/constants/shared.mjs`.


| Series | Amplitude (deg) | Phase (deg) | Rate (deg/century) |
|---|---:|---:|---:|
| L | 6.29 | 135 | 477198.87 |
| L | -1.27 | 259.3 | -413335.36 |
| L | 0.66 | 235.7 | 890534.22 |
| L | 0.21 | 269.9 | 954397.74 |
| L | -0.19 | 357.5 | 35999.05 |
| L | -0.11 | 186.5 | 966404.03 |
| B | 5.13 | 93.3 | 483202.02 |
| B | 0.28 | 228.2 | 960400.89 |
| B | -0.28 | 318.3 | 6003.15 |
| B | -0.17 | 217.6 | -407332.21 |
| P | 0.0518 | 135 | 477198.87 |
| P | 0.0095 | 259.3 | -413335.36 |
| P | 0.0078 | 235.7 | 890534.22 |
| P | 0.0028 | 269.9 | 954397.74 |


The Sun and Moon series use POSIX UTC as an approximation to the time argument of the astronomical series, and simple equatorial coordinates instead of a rigorously defined modern inertial reference frame. The series arithmetic has been independently verified; physical ephemeris accuracy has not been validated against a modern numerical ephemeris. Do not infer a physical position accuracy from agreement between two implementations of the same approximation.

#### Combining the accelerations

Gravity, drag and radiation accelerations add as vectors. Each switch $`I_j`$ equals one when its model is enabled and zero when disabled. The same acceleration function is evaluated at every Runge–Kutta stage using that stage's predicted state and epoch. Defaults retain central gravity only.


<!-- @eq FOR-012 -->
```math
\mathbf a=\mathbf a_0+I_{J2}\mathbf a_2+I_{J34}(\mathbf a_3+\mathbf a_4)+I_{22}\mathbf a_{22}+I_D\mathbf a_D+I_S\mathbf a_S+I_M\mathbf a_M+I_{SRP}\mathbf a_{SRP}\tag{82}
```

**Implementation Reference — FOR-012, Equation (82).** `math/propagation/forces.mjs::createAcceleration` (lines 79–112). The Sun and Moon accelerations use Equation (77) with their respective body positions and gravitational parameters. All six perturbation switches are explicit. **Status:** Confirmed Correct (stated scope). Application calls: `app/force-inputs.mjs::makeAcceleration` (lines 46–66).


### 9.5 Selecting numerical time steps

A spacecraft moves much faster near periapsis than near apoapsis in a highly eccentric orbit. The orbital period alone does not tell us how rapidly the state changes at any particular point. The new RK4 policy uses a conservative estimate of the shortest initial orbital timescale, rather than dividing a potentially very long period by a fixed number. Let $`R`$ be the current radius (km), $`V`$ the speed (km/s), and $`\tau_{loc}`$ the smaller of the circular dynamical time and the time it would take to travel one radius at the current speed. If speed is zero, the latter time is infinite.


<!-- @eq INT-008 -->
```math
\tau_{loc}=\min\left(\sqrt{\frac{R^3}{\mu}},\frac{R}{V}\right)\tag{83}
```

**Implementation Reference — INT-008, Equation (83).** `math/propagation/cowell.mjs::dynamicalTime` (lines 13–17). Computes the circular timescale as R divided by circular speed, and compares it with the travel time. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::makeStepper` (lines 46–54).


For nonradial motion, the instantaneous state defines an osculating two-body conic, meaning the orbit that would follow if perturbations were switched off at that instant. The periapsis radius $`r_p`$ follows from the semilatus rectum and eccentricity (Equations (41) and (46)). At periapsis, speed $`v_p`$ follows from the angular momentum or vis-viva relation. This gives a second characteristic time. For exactly radial motion no nonzero periapsis exists; use the local timescale instead.


<!-- @eq INT-009 -->
```math
r_p=\frac{p}{1+e},\qquad v_p=\sqrt{\frac{\mu(1+e)}{r_p}},\qquad \tau_p=\frac{r_p}{v_p}\tag{84}
```

**Implementation Reference — INT-009, Equation (84).** `math/propagation/cowell.mjs::periapsisTime` (lines 18–23). Computes p and e from a dimensionless form of the state; falls back to local motion for zero computed periapsis. This is a heuristic, not an error bound. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::makeStepper` (lines 46–54).


For RK4, choose a nominal step magnitude from the smaller of the periapsis and local time scales, multiplied by $`2\pi/N_c`$. The default $`N_c=1000`$ is the number of steps per corresponding equivalent circular timescale, not necessarily per actual orbit. The option retains the name `stepsPerOrbit` for compatibility planning. A user may also set a smaller maximum step $`h_{max}`$ (s). Divide the full interval into an integer number of equal steps so the last step ends exactly at the requested time. Let $`N`$ be the number of steps and $`\Delta t`$ the requested signed duration.


<!-- @eq INT-010 -->
```math
\begin{aligned}H&=\min\left(h_{max},\frac{2\pi\tau_p}{N_c},\frac{2\pi\tau_{loc,0}}{N_c}\right)\\N&=\left\lceil\frac{|\Delta t|}{H}\right\rceil,\qquad h=\frac{\Delta t}{N}\end{aligned}\tag{85}
```

**Implementation Reference — INT-010, Equation (85).** `math/propagation/cowell.mjs::createCowellStepper` (lines 25–82). Chooses the nominal fixed grid once. Without surface protection it is evaluated from its integer index to avoid accumulated time roundoff; surface-protected trials can be shortened. Zero duration returns before step selection. **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::makeStepper` (lines 46–54).


The initial osculating conic can change when perturbations act. Before each RK4 step, check the current local time scale. If the fixed step would exceed the current limit (allowing a small 10⁻¹⁰ relative roundoff margin), stop with a diagnostic instead of silently using an inadequate step. For a positive minimum radius, the step is instead shortened to resolve local motion. Otherwise the caller can repeat with a smaller maximum step. PD78 begins with a trial no larger than one tenth of the initial local time scale. Before each subsequent trial, cap the step by one fourth of the current local time scale, the maximum step, and the remaining interval. Its error control may reduce the step further. The sign of $`\Delta t`$ determines propagation direction.


<!-- @eq INT-011 -->
```math
\begin{aligned}\text{RK4: }& |h|\le(1+10^{-10})\frac{2\pi\tau_{loc}}{N_c}\\\text{PD78: }&|h_0|\le\tau_{loc,0}/10,\quad |h_{trial}|\le\min(h_{max},|\Delta t-t|,\tau_{loc}/4)\end{aligned}\tag{86}
```

**Implementation Reference — INT-011, Equation (86).** `math/propagation/cowell.mjs::createCowellStepper` (lines 25–82). Applies the fixed-step local guard and adaptive caps. Enforces finite arithmetic, step budget and time progress. For a positive minimum radius, trial stages and endpoints are checked, and accepted interpolants must satisfy Equations (206)–(207). **Status:** Confirmed Correct (stated scope). Application calls: `app/cowell-service.mjs::makeStepper` (lines 46–54).


The new implementation can propagate forward or backward. A backward integration with drag mathematically reverses the dissipative differential equation, but should not be interpreted as a physically realizable forward trajectory. A configurable minimum radius can reject evaluated states below a chosen limit. With a positive radius, the exterior test and conservative refinement in Equations (206)–(207) protect the numerical interpolant; they are not an exact collision-time or atmospheric reentry model. Eclipse transitions are not located by this test. Close approaches, very long intervals and nearly radial conics can exhaust the step budget. No global error guarantee follows solely from an accepted PD78 error estimate or the RK4 step heuristic.

### 9.6 Worked example — one orbit, both numerical integrators

Use exactly the initial state and time interval from Section 8.8: position (7,000, 0, 0) km, velocity (0, 8, 0) km/s, gravitational parameter 398600.4418 km³/s², and elapsed time 1,800 s. All perturbations are off. This isolates integration error from force-model differences. The initial and final epochs are arbitrary for the time-independent force, but the implementation uses the explicit epoch `2026-01-01T00:00:00Z`.

**Step 1 — Form the differential equation.** Equation (71) gives the initial acceleration:

```math
\mathbf a_0=-\frac{398600.4418\ \mathrm{km^3/s^2}}{(7000\ \mathrm{km})^2}[1,0,0]^T=[-0.00813470289388,0,0]^T\ \mathrm{km/s^2}
```

Equation (66) therefore gives the initial slope with position derivative (0, 8, 0) km/s and velocity derivative (-0.00813470289388, 0, 0) km/s². Both integrators start with this same slope.

**Step 2 — Select the RK4 step.** The speed at the initial state is 8 km/s; this point is periapsis (Section 8.8). Equation (83) gives the smaller of 927.6372337811 s and 7000 km / (8 km/s) = 875 s, so the local timescale is 875 s. Equation (84) gives the same periapsis timescale, 7000 km / (8 km/s) = 875 s. With the default 1,000 steps per equivalent circular timescale and no additional maximum, Equation (85) gives

```math
H=2\pi(875\ \mathrm{s})/1000=5.497787143782\ \mathrm{s},\quad N=\lceil1800/5.497787143782\rceil=328,\quad h=1800\ \mathrm{s}/328=5.487804878049\ \mathrm{s}
```

**Step 3 — Evaluate the first RK4 step.** In the first midpoint prediction (Equation (67)), use the initial slope and half the step. This predicts the position (7000, 21.9512195122, 0) km and velocity (-0.0223208311112, 8, 0) km/s. For clarity, the substitutions are: position y = 0 km + (5.487804878049 s / 2)(8 km/s); velocity x = 0 km/s + (5.487804878049 s / 2)(-0.00813470289388 km/s²). Use the predicted radius in Equation (71) to compute the new acceleration. Applying Equations (66), (67) and (71) to each successive predicted state gives the four slopes below. All z components remain zero in this planar example. Velocity columns are in km/s, acceleration columns in km/s². Values are rounded for display; the program uses full precision.


| Stage | vx (km/s) | vy (km/s) | ax (km/s²) | ay (km/s²) |
|---:|---:|---:|---:|---:|
| 1 | 0.000000000000 | 8.000000000000 | -0.008134702894 | 0.000000000000 |
| 2 | -0.022320831111 | 8.000000000000 | -0.008134582903 | -0.000025509145 |
| 3 | -0.022320501868 | 7.999930005395 | -0.008134725249 | -0.000025509815 |
| 4 | -0.044641784903 | 7.999860007115 | -0.008134507622 | -0.000051018264 |


Apply Equation (68) to combine the slopes with weights (1, 2, 2, 1)/6. For example, the updated y-position is

```math
0\ \mathrm{km}+\frac{5.487804878049\ \mathrm{s}}{6}(8+2\cdot8+2\cdot7.999930005395+7.999860007115)\ \mathrm{km/s}=43.9021829432\ \mathrm{km}
```

Using the same Equation (68) for all components with the tabulated slopes yields the first state (position in km, velocity in km/s): position (6999.8775081242, 43.9021829432, 0), velocity (-0.0446413050180, 7.9998600095884, 0). Repeat the same four-stage calculation 327 more times, using each newly accepted state as the next initial state. Equation (86) remains satisfied for this orbit.

**Step 4 — Select the first PD78 trial step.** Equation (86) gives $`875\ \mathrm{s}/10=87.5\ \mathrm{s}`$, smaller than the 1,800 s remaining interval. The first step is therefore 87.5 s. With the PD78 coefficients, the second stage is evaluated at $`87.5/18=4.8611111111`$ s. By Equation (67), the second-stage y-position is $`0\ \mathrm{km}+(87.5/18\ \mathrm{s})(8\ \mathrm{km/s})=38.8888888889\ \mathrm{km}`$, and its x-velocity is $`0\ \mathrm{km/s}+(87.5/18\ \mathrm{s})(-0.00813470289388\ \mathrm{km/s^2})=-0.0395436946230\ \mathrm{km/s}`$. The third stage uses both earlier slopes with weights 1/48 and 1/16. Continue using each row in the tableau. Equations (66), (67) and (71) produce the following 13 slopes. Units and rounding are as in the RK4 table.


| Stage | vx (km/s) | vy (km/s) | ax (km/s²) | ay (km/s²) |
|---:|---:|---:|---:|---:|
| 1 | 0.000000000000 | 8.000000000000 | -0.008134702894 | 0.000000000000 |
| 2 | -0.039543694623 | 8.000000000000 | -0.008134326302 | -0.000045190702 |
| 3 | -0.059313482447 | 7.999752863350 | -0.008134358140 | -0.000067788412 |
| 4 | -0.088970484844 | 7.999443923182 | -0.008133927225 | -0.000101678802 |
| 5 | -0.222389096621 | 7.996524911176 | -0.008129856618 | -0.000254131630 |
| 6 | -0.266843605516 | 7.994996354512 | -0.008127724266 | -0.000304916835 |
| 7 | -0.104983861794 | 7.999225736205 | -0.008133622899 | -0.000119978680 |
| 8 | -0.330835189635 | 7.992307307091 | -0.008123974601 | -0.000378007247 |
| 9 | -0.401802757369 | 7.988650088488 | -0.008118875763 | -0.000459041694 |
| 10 | -0.462263833994 | 7.984973468273 | -0.008113750882 | -0.000528055607 |
| 11 | -0.657014650499 | 7.969612258700 | -0.008092349671 | -0.000750167069 |
| 12 | -0.710340742048 | 7.964466409420 | -0.008085184397 | -0.000810924495 |
| 13 | -0.710340742002 | 7.964466410097 | -0.008085184392 | -0.000810924504 |


**Step 5 — Accept or reject the PD78 trial.** Combine the 13 slopes using the eighth-order weights in Equation (68), with $`h=87.5`$ s. The first trial gives position (6968.8909820961, 698.9629537757, 0) km and velocity (-0.7103407580209, 7.9644664076654, 0) km/s. With the embedded weights, Equation (68) gives the estimated difference: (1.5882885285e-10, -6.5883409839e-11, 0) km and (-1.4977710912e-13, 4.1108541809e-14, 0) km/s. These very small differences are subject to binary64 roundoff. The independent 60-digit replay obtains slightly different embedded differences, as expected from the finite precision of the production calculation.

Apply Equation (69) with absolute tolerances of 10⁻¹² in each component's units and a dimensionless relative tolerance of 10⁻¹². For the y-position component, the numerator is 6.5883409839e-11 km and the denominator is $`10^{-12}\ \mathrm{km}+10^{-12}(698.9629537757\ \mathrm{km})`$. This gives the largest normalized error, 0.0941241383. Since it is less than one, accept the step. Equation (70) proposes the next step magnitude $`87.5\ \mathrm{s}\times0.9(0.0941241383)^{-1/8}=105.812733987\ \mathrm{s}`$, subject to Equation (86). Continue until the requested time is reached. One trial later in this run has error ratio 1.1274031314 and is rejected without advancing the state. The final partial step is about 103.6145 s.

**Step 6 — Compare final states.** The following values are the full-interval results of applying Equations (66)–(86). Errors are Euclidean norms of the differences from an independently calculated 60-digit Kepler solution, using Equations (5) and (3).


| Method | Final position (km) | Final velocity (km/s) | Accepted steps | Rejected trials | Derivative evaluations |
|---|---|---|---:|---:|---:|
| RK4 | (-2128.8351144168, 7847.7429488099, 0.0000000000) | (-6.8695984587, -0.9813616473, 0.0000000000) | 328 | 0 | 1312 |
| PD78 | (-2128.8351143141, 7847.7429490264, 0.0000000000) | (-6.8695984586, -0.9813616470, 0.0000000000) | 15 | 1 | 208 |
| Independent Kepler | (-2128.8351143, 7847.7429490, 0) | (-6.8695984586, -0.9813616470, 0) | — | — | — |


| Method | Position error (km) | Velocity error (km/s) |
|---|---:|---:|


| RK4 | 2.41608362e-07 | 2.85139341e-10 |
| PD78 | 2.1014113e-09 | 1.5849874e-12 |


RK4 and PD78 both agree with the analytical answer for this test. PD78 uses many fewer derivative evaluations at these settings and has a smaller error, but this comparison is not a universal performance guarantee. With perturbations enabled, numerical integration includes forces that the two-body Kepler solution does not. In that case, differences from Kepler are not necessarily integration errors. The independent stage replay and reference comparison are reproducible using `tests/cowell-example.py`.

[Previous chapter](chapter-08.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-10.md)
