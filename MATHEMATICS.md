# Mathematics of Orbital Motion and Propagation

**Engineering mathematical reference — revision 1.4 (continuous numbering and ideal maneuver scope)**

[Read by chapter on GitHub](docs/mathematics/README.md)

This report documents the engineering mathematical model and explains how to calculate spacecraft motion, from basic vectors to orbital propagation. It assumes algebra, trigonometry and introductory calculus, but no prior astrodynamics. Equations are numbered so that readers can locate the same calculation in the source code. The examples use one common orbit: first the two Kepler formulations, then RK4 and PD78.

**Implementation reference:** Equation numbers identify the mathematical definitions in the source files. File digests and exact source ranges are recorded in `docs/traceability.json`. The manuscript covers engineering equations and shared engineering algorithms. Course-specific problem generation, grading and custom educational equations are outside its scope. Their separate reference is [Educational mathematics](docs/EDUCATIONAL_MATHEMATICS.md). Permanent equation identifiers are preserved across both references. Engineering display numbers are consecutive from (1) to (241); educational-only equations are numbered (E1) to (E6) in their separate reference. The historical label crosswalk is preserved with the [archived development records](https://github.com/GNehls/Orbital-Tools-Development/tree/ef7d3a223844460188271109166cb11790ae9d92). Application references identify unit conversions and composition. Chapter 20 distinguishes application-specific policies from canonical algorithms. Numerical verification and its tested revisions are recorded in [Verification](docs/VERIFICATION.md). Confirmed application defects and open limitations remain visible; this is not a mission-grade certification.

## 1. Mathematical foundations

### 1.1 Coordinate and numerical conventions

A spacecraft's position and velocity are vectors: each has three components along the x, y and z axes. We write a vector as a column, such as $`\mathbf a=(a_1,a_2,a_3)^T`$. The superscript T means transpose, so the listed components form a column. Bold letters or arrows above symbols identify vectors. The axes are perpendicular, have unit length, and follow the right-hand rule. The coordinate system must specify an origin, axes and time (epoch).

The engine uses kilometers (km), seconds (s), kilometers per second (km/s), kilometers per second squared (km/s²), and radians (rad). Degrees are identified explicitly. A matrix is stored as rows in JavaScript and multiplies a column vector. Each input vector is an ordinary array of three finite numbers. The engine returns new arrays without changing the inputs, except validation functions that return their original input. Units must be supplied consistently by the caller.

JavaScript numbers use 64-bit floating-point arithmetic. Not all real numbers can be represented exactly. Operations reject nonfinite results; small rounding errors, cancellation (loss of precision when subtracting nearly equal numbers), and underflow can still occur.

### 1.2 Vector algebra

Vector operations help calculate distances, speeds and directions. Let $`\mathbf a`$ and $`\mathbf b`$ be vectors in the same coordinate system, and let $`k`$ be a scalar (a single number). Add or subtract only quantities with matching units.

The dot product multiplies corresponding components and adds the results. When one vector has unit length, it gives the component of the other vector along that direction. The dot product of velocity with itself gives speed squared.

<!-- @eq VEC-001 -->
```math
\mathbf a\cdot\mathbf b=\sum_{i=1}^{3}a_i b_i \tag{1}
```

**Implementation Reference — VEC-001, Equation (1).** `math/foundations/vectors.mjs::dot` (lines 21–25). Explicit three-term scalar product; NumPy dot reference. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::dot` (lines 5–5).

The cross product gives a vector perpendicular to both input vectors. Point the fingers of your right hand along the first vector and curl toward the second; your thumb points along the cross product. Its magnitude equals the area of the parallelogram formed by the inputs. We use it to find the direction of an orbital plane.

<!-- @eq VEC-002 -->
```math
\mathbf a\times\mathbf b=\begin{bmatrix}a_2b_3-a_3b_2\\
a_3b_1-a_1b_3\\
a_1b_2-a_2b_1\end{bmatrix} \tag{2}
```

**Implementation Reference — VEC-002, Equation (2).** `math/foundations/vectors.mjs::cross` (lines 27–31). Explicit components; NumPy cross-product comparison and orthogonality check. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::cross` (lines 5–5).

The magnitude is the length of a vector. It has the same units as the vector. The zero vector is the only vector with zero length. The JavaScript function `Math.hypot` calculates the length without directly squaring very large or very small numbers.

<!-- @eq VEC-003 -->
```math
\|\mathbf a\|_2=\sqrt{a_1^2+a_2^2+a_3^2} \tag{3}
```

**Implementation Reference — VEC-003, Equation (3).** `math/foundations/vectors.mjs::norm` (lines 33–37). Library operation compared to NumPy norm; overflow rejection tested. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::norm` (lines 5–5).

A unit vector has length one and describes only direction. Divide by the vector length. In code, first divide by the largest absolute component $`m`$; this avoids problems when all components are extremely large or small. The zero vector has no direction, so the engine rejects it.

<!-- @eq VEC-004 -->
```math
\widehat{\mathbf a}=\frac{\mathbf a}{\|\mathbf a\|_2}=\frac{\mathbf a/m}{\|\mathbf a/m\|_2},\qquad m=\max_i|a_i|>0 \tag{4}
```

**Implementation Reference — VEC-004, Equation (4).** `math/foundations/vectors.mjs::unit` (lines 39–46). Scaled normalization, checked against NumPy and extreme finite inputs. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::unit` (lines 5–5).

Subtract two positions to find the displacement between them. Add vectors to combine quantities such as velocity changes.

<!-- @eq VEC-005 -->
```math
(\mathbf a\pm\mathbf b)_i=a_i\pm b_i,\qquad i=1,2,3 \tag{5}
```

**Implementation Reference — VEC-005, Equation (5).** `math/foundations/vectors.mjs::add` (lines 48–52); `math/foundations/vectors.mjs::subtract` (lines 53–57). Componentwise arithmetic; NumPy comparisons. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::add / sub` (lines 5–5).

Multiplying by a scalar changes a vector length by $`|k|`$. A negative scalar also reverses its direction.

<!-- @eq VEC-006 -->
```math
(k\mathbf a)_i=ka_i,\qquad i=1,2,3 \tag{6}
```

**Implementation Reference — VEC-006, Equation (6).** `math/foundations/vectors.mjs::scale` (lines 59–63). Componentwise scaling; NumPy comparison. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::scale` (lines 5–5).

### 1.3 Matrix algebra

A matrix is a rectangular array of numbers. Let $`A`$ and $`B`$ be three-by-three matrices and $`\mathbf x`$ a column vector. The notation $`A_{ij}`$ means the entry in row $`i`$, column $`j`$. Rotation matrices are dimensionless. Not all matrices represent rotations.

Matrix-vector multiplication produces one output component from each matrix row by taking a dot product with the input vector.

<!-- @eq MAT-001 -->
```math
(A\mathbf x)_i=\sum_{j=1}^{3}A_{ij}x_j \tag{7}
```

**Implementation Reference — MAT-001, Equation (7).** `math/foundations/vectors.mjs::matVec` (lines 70–74). Dot product applied to each row; NumPy matrix-vector reference. **Status:** Confirmed Correct (stated scope). 

The transpose exchanges the rows and columns. For a rotation matrix, the transpose also reverses the rotation. This is not true for a general matrix.

<!-- @eq MAT-002 -->
```math
(A^T)_{ij}=A_{ji} \tag{8}
```

**Implementation Reference — MAT-002, Equation (8).** `math/foundations/vectors.mjs::transpose` (lines 76–80). Component exchange checked against NumPy and double-transpose identity. **Status:** Confirmed Correct (stated scope). 

Multiplication combines transformations. In $`AB\mathbf x`$, apply $`B`$ first and $`A`$ second. Reversing the order can change the result.

<!-- @eq MAT-003 -->
```math
(AB)_{ij}=\sum_{k=1}^{3}A_{ik}B_{kj} \tag{9}
```

**Implementation Reference — MAT-003, Equation (9).** `math/foundations/vectors.mjs::matMul` (lines 82–86). Row-column dot products; NumPy comparison. **Status:** Confirmed Correct (stated scope). 

The determinant is a scalar that describes how a matrix changes volume and orientation. Here $`\mathbf a_i`$ is row $`i`$ of $`A`$. The cross product followed by a dot product gives the determinant. A proper rotation has determinant +1; a reflection reverses handedness. We also need to check that the axes remain perpendicular and have unit length (Equation 49).

<!-- @eq MAT-004 -->
```math
\det A=\mathbf a_1\cdot(\mathbf a_2\times\mathbf a_3) \tag{10}
```

**Implementation Reference — MAT-004, Equation (10).** `math/foundations/vectors.mjs::determinant` (lines 88–92). Scalar triple product checked against NumPy determinant. **Status:** Confirmed Correct (stated scope). 

### 1.4 Angle conventions

Angles may be measured in degrees or radians. An angle and that angle plus a complete revolution describe the same direction. Angle wrapping chooses a value in a fixed interval. It does not preserve the number of revolutions.

The conversion factors express the same geometric angle in distinct units. A full revolution is 360 deg or $`2\pi`$ rad.

<!-- @eq ANG-001 -->
```math
\theta_{\mathrm{rad}}=\frac{\pi}{180}\theta_{\mathrm{deg}},\qquad \theta_{\mathrm{deg}}=\frac{180}{\pi}\theta_{\mathrm{rad}},\qquad P_{\mathrm{rad}}=2\pi \tag{11}
```

**Implementation Reference — ANG-001, Equation (11).** `math/foundations/vectors.mjs::D2R / R2D / TWO_PI / radians / degrees` (lines 93–99). Explicit constants and finite conversion. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::D2R / R2D / TWO_PI` (lines 3–3).

Let $`x`$ be an angle and $`P`$ a full revolution in the same units. Equation (12) wraps the angle into the interval from zero up to, but not including, $`P`$. The floor symbol rounds its argument down to an integer. The implementation uses the JavaScript remainder and adds $`P`$ only when needed, preserving tiny positive angles. If rounding produces the upper endpoint, it returns zero. Very large angles can already have lost precision before wrapping.

<!-- @eq ANG-002 -->
```math
w_+(x;P)=x-P\left\lfloor x/P\right\rfloor\in[0,P) \tag{12}
```

**Implementation Reference — ANG-002, Equation (12).** `math/foundations/vectors.mjs::wrapPositive` (lines 101–107); `math/foundations/vectors.mjs::wrap360` (lines 118–118). Conditional remainder, boundary and tiny-angle tests. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::wrap360` (lines 3–3).

Signed wrapping instead chooses an angle greater than $`-P/2`$ and no greater than $`P/2`$. Here $`r`$ is the remainder of $`x`$ divided by $`P`$, with the quotient truncated toward zero. The negative half-turn is represented by the positive half-turn. The code preserves small negative angles and returns ordinary zero rather than negative zero. The tested periods are a full turn in degrees or radians.

<!-- @eq ANG-003 -->
```math
w_s(x;P)=\begin{cases}r-P&r>P/2\\
r+P&r\leq-P/2\\
r&\text{otherwise}\end{cases},\quad r=x\bmod_{\mathrm{trunc}}P \tag{13}
```

**Implementation Reference — ANG-003, Equation (13).** `math/foundations/vectors.mjs::wrapSigned` (lines 109–117); `math/foundations/vectors.mjs::wrap180 / wrapPi` (lines 119–120). Signed remainder with half-period boundaries; exact boundary checks. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/orbit-units.mjs::wrap180 / wrapPi` (lines 3–3).

## 2. Supporting numerical methods

### 2.1 Bracketed scalar root solving

A root is a value of $`x`$ for which $`f(x)=0`$. If a continuous function has opposite signs at two points $`a`$ and $`b`$, there must be a root between them. This interval is called a bracket. There may be more than one root. A zero at an endpoint is accepted immediately.

Bisection splits the bracket in half and keeps the half whose endpoint values have opposite signs. Repeat until the root is sufficiently well located. The code uses the second form of the midpoint if the difference of the endpoints is too large to represent.

<!-- @eq NUM-001 -->
```math
m=a+\frac{b-a}{2}=\frac{a+b}{2} \tag{14}
```

**Implementation Reference — NUM-001, Equation (14).** `math/foundations/numerics.mjs::solveBracketed` (lines 8–23); `math/foundations/numerics.mjs::solveBracketed` (lines 28–31). Bisection with safeguarded midpoint; comparison to SciPy Brent roots. **Status:** Confirmed Correct (stated scope). 

The solver checks both the bracket width and the residual, which is the absolute value of the function at the estimated root. The tolerances $`\tau_x`$ and $`\tau_f`$ have the units of $`x`$ and $`f`$ respectively. Both default to $`10^{-12}`$, and the limit is 128 iterations. These are numerical defaults, not physical error guarantees. If the midpoint stops changing or the iteration limit is reached, the function returns `converged: false`. The caller must check this flag. A computed zero is accepted but can reflect floating-point rounding.

<!-- @eq NUM-002 -->
```math
f(m)=0\quad\text{or}\quad\bigl(b-a\leq\tau_x\;\land\;|f(m)|\leq\tau_f\bigr) \tag{15}
```

**Implementation Reference — NUM-002, Equation (15).** `math/foundations/numerics.mjs::solveBracketed` (lines 8–31). Dual acceptance and explicit termination; endpoint, invalid, stagnation and cap tests. **Status:** Confirmed Correct (stated scope). 

### 2.2 Quintic Hermite interpolation

A visualization often needs a state between two stored trajectory samples. Quintic Hermite interpolation fits a polynomial of degree five (or less) to position, velocity and acceleration at both endpoints. Let $`t_0,t_1`$ be the endpoint times in seconds and let $`\mathbf r_j,\mathbf v_j,\mathbf a_j`$ be position (km), velocity (km/s) and acceleration (km/s²) at endpoint $`j=0,1`$. These six conditions determine the polynomial for each component. It estimates a state inside the interval; it is not a new force-model integration. Forward and backward intervals are supported, but extrapolation is not.

Let $`h`$ be the signed interval duration in seconds. The dimensionless fraction $`s`$ is zero at the first endpoint and one at the second. The endpoints must have different times.

<!-- @eq NUM-003 -->
```math
h=t_1-t_0,\qquad s=(t-t_0)/h,\quad s\in[0,1] \tag{16}
```

**Implementation Reference — NUM-003, Equation (16).** `math/foundations/numerics.mjs::quinticHermite` (lines 37–45). Normalized time, interval checks and endpoint copies. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/trajectory.mjs::hermite` (lines 78–81).

The coefficient vectors $`\mathbf c_0`$ through $`\mathbf c_5`$ all have units km. The first three match position, velocity and acceleration at the first endpoint. At the second endpoint the remaining differences are $`\mathbf d_0,\mathbf d_1,\mathbf d_2`$. Matching the value and first two derivatives gives three linear equations: $`\mathbf c_3+\mathbf c_4+\mathbf c_5=\mathbf d_0`$, $`3\mathbf c_3+4\mathbf c_4+5\mathbf c_5=\mathbf d_1`$ and $`6\mathbf c_3+12\mathbf c_4+20\mathbf c_5=\mathbf d_2`$. Solving gives the coefficients below.

<!-- @eq NUM-004 -->
```math
\begin{aligned}
\mathbf c_0&=\mathbf r_0,\quad \mathbf c_1=h\mathbf v_0,\quad \mathbf c_2=h^2\mathbf a_0/2,\\
\mathbf d_0&=\mathbf r_1-\mathbf c_0-\mathbf c_1-\mathbf c_2,\\
\mathbf d_1&=h\mathbf v_1-\mathbf c_1-2\mathbf c_2,\qquad \mathbf d_2=h^2\mathbf a_1-2\mathbf c_2,\\
\mathbf c_3&=10\mathbf d_0-4\mathbf d_1+\mathbf d_2/2,\\
\mathbf c_4&=-15\mathbf d_0+7\mathbf d_1-\mathbf d_2,\\
\mathbf c_5&=6\mathbf d_0-3\mathbf d_1+\mathbf d_2/2.
\end{aligned} \tag{17}
```

**Implementation Reference — NUM-004, Equation (17).** `math/foundations/numerics.mjs::quinticHermite` (lines 46–50). Monomial coefficients, independently compared to SciPy Bernstein polynomial. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/trajectory.mjs::hermite` (lines 78–81).

Position is the polynomial in $`s`$. Since $`ds/dt=1/h`$, differentiate once for velocity and twice for acceleration. The code evaluates nested polynomials to reduce repeated arithmetic. It returns exact copies of the endpoint values at the endpoint times. Accuracy depends on how far apart the samples are, their accuracy, and how smoothly the trajectory changes.

<!-- @eq NUM-005 -->
```math
\mathbf r=\sum_{k=0}^{5}\mathbf c_k s^k,\quad \mathbf v=\frac{1}{h}\sum_{k=1}^{5}k\mathbf c_k s^{k-1},\quad \mathbf a=\frac{1}{h^2}\sum_{k=2}^{5}k(k-1)\mathbf c_k s^{k-2} \tag{18}
```

**Implementation Reference — NUM-005, Equation (18).** `math/foundations/numerics.mjs::quinticHermite` (lines 42–56). Position and analytic derivatives compared to SciPy BPoly, including reversed intervals. **Status:** Confirmed Correct (stated scope). Related application or course callers: `app/trajectory.mjs::hermite` (lines 78–81).

### 2.3 Linear systems and scaled partial pivoting

Linear systems arise when calculating a velocity change that produces a desired future position. In $`A\mathbf x=\mathbf b`$, the matrix $`A`$ contains the coefficients, $`\mathbf x`$ contains the unknowns, and $`\mathbf b`$ contains the known right-hand sides. There are $`N`$ equations and $`N`$ unknowns. The solver copies them into a working matrix $`M`$ and vector $`\mathbf y`$. Gaussian elimination removes unknowns one at a time from the lower rows, followed by solving from the last row upward. This avoids calculating a matrix inverse.

To avoid dividing by a very small coefficient, choose a suitable pivot (the coefficient used to eliminate a column). For row $`i`$, $`s_i`$ is its largest absolute coefficient. Choose the row $`p`$ with the largest ratio of pivot magnitude to row scale, and swap it with row $`k`$. A zero row or pivot ratio no greater than `pivotTol` (default $`10^{-12}`$) is rejected. This is a numerical safeguard, not a complete estimate of sensitivity to input errors. Scale variables with different units before solving.

<!-- @eq NUM-006 -->
```math
s_i=\max_j|A_{ij}|,\qquad p=\arg\max_{i\ge k}\frac{|M_{ik}|}{s_i} \tag{19}
```

**Implementation Reference — NUM-006, Equation (19).** `math/foundations/numerics.mjs::solveLinear` (lines 62–74). Scaled pivoting, tested with row swap and badly scaled diagonal case. **Status:** Confirmed Correct (stated scope). 

For each lower row $`i>k`$, subtract a multiple of the pivot row from its entries and right-hand side. The multiplier $`m_{ik}`$ makes the entry in column $`k`$ zero. This preserves the solution and leaves a matrix with zeros below the diagonal.

<!-- @eq NUM-007 -->
```math
\ell_{ik}=M_{ik}/M_{kk},\quad M_{ij}\leftarrow M_{ij}-\ell_{ik}M_{kj},\quad y_i\leftarrow y_i-\ell_{ik}y_k \tag{20}
```

**Implementation Reference — NUM-007, Equation (20).** `math/foundations/numerics.mjs::solveLinear` (lines 75–81). Explicit elimination; independent NumPy solve and scaled residual tests. **Status:** Confirmed Correct (stated scope). 

After elimination, solve the last row first. Substitute its value into the row above and repeat. A system whose solution is extremely sensitive to small input changes may still be inaccurate even when the calculated residual is small. The solver does not estimate that sensitivity or refine the solution afterward.

<!-- @eq NUM-008 -->
```math
x_i=\frac{y_i-\sum_{j=i+1}^{N}M_{ij}x_j}{M_{ii}},\qquad i=N,N-1,\ldots,1 \tag{21}
```

**Implementation Reference — NUM-008, Equation (21).** `math/foundations/numerics.mjs::solveLinear` (lines 82–86). Back substitution; independent NumPy solve and scaled residual tests. **Status:** Confirmed Correct (stated scope). 

## 3. Physical constants and model selection (initial inventory)

The engine provides two named sets of Earth constants: the OTC Constants and the WGS84-labeled values. The new `profiles.mjs` file copies the original values without changing them. `getProfile(id)` selects a set. The engine requires an explicit positive gravitational parameter, rather than assuming Earth. The stored objects cannot be modified. The table lists initial constants; the force-model sections will explain the remaining parameters and their provenance. Matching original values is not the same as independently validating their physical sources.

| Parameter | Units | OTC Constants | WGS84-labeled profile |
|---|---|---:|---:|
| $`\mu`$ central-body gravitational parameter | km³/s² | 398600.44 | 398600.4418 |
| $`R_e`$ equatorial reference radius | km | 6378.137 | 6378.137 |
| $`J_2`$ dimensionless zonal coefficient | 1 | 1.08263e-3 | 1.08262668e-3 |
| $`\omega_E`$ Earth rotation rate | rad/s | 7.2921e-5 | 7.292115e-5 |
| $`g_0`$ reference acceleration | m/s² | 9.81 | 9.80665 |
| $`J_{22}`$ tesseral amplitude | 1 | 1.8e-6 | derived below |
| $`\lambda_{22}`$ tesseral phase longitude | deg east | -15 | derived below |

**Implementation Reference — CON-001 (configuration, not a numbered equation).** `math/foundations/constants/profiles/otc.mjs` and `math/foundations/constants/profiles/wgs84.mjs`; `math/foundations/constants/profiles.mjs::getProfile / validateMu` lines 8–10; `tests/verify-constant-profiles.js` verifies the original constant values. **Status:** confirmed correct reproduction of legacy values; primary-source provenance and model appropriateness remain unverified. The WGS84-labeled set includes EGM96 coefficients and is not a full WGS84 geodetic/gravity realization.

Sunlight transfers momentum to a spacecraft. The reference irradiance $`S_0`$ is the solar energy received per unit area per second at one astronomical unit (AU, the conventional Earth–Sun distance). The light speed $`c`$ is in m/s. The radiation pressure $`P_\odot`$ is in N/m² for light striking and being absorbed by a surface directly facing the Sun. Reflection and distance are included later in the solar radiation pressure model.

Divide the energy flow per unit area by the speed of light to obtain momentum flow per unit area, or pressure.

<!-- @eq CON-002 -->
```math
P_\odot=S_0/c \tag{22}
```

**Implementation Reference — CON-002, Equation (22).** `math/foundations/constants/shared.mjs::RADIATION` (lines 375–375). Legacy derived quantity independently recomputed; generated portable snapshot preserves the value. **Status:** Confirmed Correct (stated scope). The generated constants contain evaluated numbers.

Earth is not perfectly spherical. Two gravity coefficients, $`C_{22}`$ and $`S_{22}`$, describe a longitude-dependent part of its gravity field. They are dimensionless and use the unnormalized convention. Let $`\lambda`$ be longitude measured east from the zero meridian, $`J_{22}`$ the strength of the pattern, and $`\lambda_{22}`$ its orientation. The cosine difference identity gives $`C_{22}\cos(2\lambda)+S_{22}\sin(2\lambda)=J_{22}\cos(2\lambda-2\lambda_{22})`$. Thus $`C_{22}=J_{22}\cos(2\lambda_{22})`$ and $`S_{22}=J_{22}\sin(2\lambda_{22})`$. The following equations recover the strength and orientation. The full gravity force and its sign will be verified separately.

<!-- @eq CON-003 -->
```math
J_{22}=\sqrt{C_{22}^{2}+S_{22}^{2}} \tag{23}
```

**Implementation Reference — CON-003, Equation (23).** `math/foundations/constants/profiles/wgs84.mjs::J22` (lines 12–12). Magnitude from `Math.hypot`; inverse reconstruction tested. **Status:** Confirmed Correct (stated scope). The constants snapshot stores the evaluated number.

The function `atan2(y, x)` finds an angle using both input signs, so it identifies the correct quadrant. Divide the angle by two because the longitude pattern repeats every 180°. Orientations separated by 180° describe the same pattern. If both coefficients are zero, the pattern has no strength and its orientation is undefined. The code converts the resulting angle to degrees with Equation (11).

<!-- @eq CON-004 -->
```math
\lambda_{22}=\frac{1}{2}\mathrm{atan2}(S_{22},C_{22}) \tag{24}
```

**Implementation Reference — CON-004, Equation (24).** `math/foundations/constants/profiles/wgs84.mjs::LON22` (lines 13–13). Quadrant-preserving phase; inverse reconstruction tested. **Status:** Confirmed Correct (stated scope). The constants snapshot stores the evaluated number.

## 4. Scope and audit status of the foundation section

The vector and numerical functions have been checked against independent reference calculations. The audit status “Confirmed Correct” applies to the specified mathematical relationship and test cases, not every possible input.  See the independent verification evidence for the test conditions.

## 5. Time and Earth rotation

### 5.1 Epoch convention and Julian date

An epoch is the time at which a state is defined. The engine accepts a timestamp in milliseconds since 1970-01-01 00:00:00 UTC, a valid JavaScript `Date`, or an ISO timestamp with an explicit time-zone offset. The input $`t_{ms}`$ is the timestamp in milliseconds. UTC (Coordinated Universal Time) is civil time; UT1 is time based on Earth rotation. The optional offset $`\Delta_{UT1}=UT1-UTC`$ is in seconds and defaults to zero. The engine does not retrieve Earth orientation data or model leap seconds. Each POSIX day has 86,400 seconds. Julian date (JD) counts days from a conventional historical origin; the Unix epoch is JD 2440587.5. The result approximates UT1 when a valid offset is supplied; it is not Terrestrial Time (TT). Invalid or missing epochs are rejected.

<!-- @eq TIM-001 -->
```math
JD=2440587.5+\frac{t_{ms}/1000+\Delta_{UT1}}{86400} \tag{25}
```

**Implementation Reference — TIM-001, Equation (25).** `math/time/time.mjs::julianDate` (lines 17–20). Seconds and day conversion; independent Python datetime and Decimal reference. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/time-display.mjs::julianDate` (lines 20–20).

The Earth rotation calculation uses days $`d`$ since the J2000 reference epoch (JD 2451545.0) and Julian centuries $`T`$ since that epoch. One Julian century is 36,525 days. The code keeps whole and fractional days separate to avoid losing precision when subtracting large dates. J2000 here names the reference time, not a precision astronomical frame.

<!-- @eq TIM-002 -->
```math
d=JD-2451545.0,\qquad T=d/36525 \tag{26}
```

**Implementation Reference — TIM-002, Equation (26).** `math/time/time.mjs::earthRotation` (lines 23–28). Equivalent split-day implementation; the intermediate JD is not formed. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/time-display.mjs::gmst` (lines 21–22).

### 5.2 Greenwich mean sidereal time (GMST)

Greenwich mean sidereal time (GMST) is an angle that describes Earth rotation relative to the mean equinox (the reference direction in the equatorial plane). This educational model uses the supplied sidereal polynomial. The coefficients are $`k_0=280.46061837`$ degrees, $`k_1=360.98564736629`$ degrees/day, $`k_2=0.000387933`$ degrees/century² and $`k_3=-1/38710000`$ degrees/century³. Earth turns slightly more than one revolution relative to the stars per solar day. Equation (27) converts the result to radians and wraps it to one full turn. The model omits precession, nutation, polar motion and time-varying UT1 corrections; it is not a precision transformation between astronomical and terrestrial reference systems.

<!-- @eq TIM-003 -->
```math
\theta=\mathrm{wrap}_{2\pi}\!\left[\frac{\pi}{180}(k_0+k_1d+k_2T^2+k_3T^3)\right] \tag{27}
```

**Implementation Reference — TIM-003, Equation (27).** `math/time/time.mjs::earthRotation` (lines 23–32). Reduces the integer turns before evaluation; the decimal precision of the supplied linear coefficient is retained. Decimal independent evaluation over 1960–2050. **Status:** Confirmed Correct (stated test domain; mathematical API). Application calls: `app/time-display.mjs::gmst` (lines 21–22).

Velocity in a rotating coordinate system depends on the rotation rate. Differentiate the same sidereal angle polynomial with respect to seconds, keeping the supplied UT1 offset constant. The wrap at a full revolution is only a change in angle representation; it is not a physical jump in the rotation.

<!-- @eq TIM-004 -->
```math
\dot\theta=\frac{\pi}{180\,(86400)}\left[k_1+\frac{2k_2T+3k_3T^2}{36525}\right] \tag{28}
```

**Implementation Reference — TIM-004, Equation (28).** `math/time/time.mjs::earthRotation` (lines 23–36). Analytic derivative; independent Decimal derivative and finite-difference angle check. **Status:** Confirmed Correct (stated test domain; mathematical API).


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

## 10. Propagation services: requesting and storing spacecraft states

The propagators in Sections 8 and 9 calculate how a spacecraft moves over a time interval. The propagation service is the interface that allows other software to request those states without having to manage integration or storage itself. The propagation service copies the initial position, velocity, time and physical/numerical settings. The epoch and physical model are explicit inputs. In automatic mode it selects Cowell when any perturbation is enabled and Kepler otherwise. A caller can explicitly select `kepler`, `elliptical`, `universal` or `cowell`; specifying a perturbation with a Kepler method is rejected. Cowell uses RK4 or PD78. The Kepler dispatcher uses Equation (65); an elliptical request can fall back to universal variables near the parabolic limit. Direct queries use the initial state unless the spherical guard requires shorter analytical arcs. Sampled queries store their own nodes; this does not change the physical model, although the numerical errors can differ.

### 10.1 Choosing where to calculate samples

A visualization often requests thousands of spacecraft positions. Recalculating the entire orbit for every request can be expensive. For Cowell propagation, the service can store position, velocity and acceleration at selected times. These stored states are called *nodes*. The service calculates new nodes only when it needs to extend the stored trajectory.

The sampling interval is chosen using the local time scale from Equation (83). Smaller radii and higher speeds generally require more closely spaced samples. In the following equation, $`h_s`$ is the sample interval in seconds, $`h_{\max}`$ is an optional upper limit in seconds (infinity by default), and $`N_s`$ is the nominal number of samples per circular orbit (192 by default, at least 16). The radius $`r`$ is in km, the speed $`v`$ is in km/s, and $`\mu`$ is in km³/s². At zero speed the second time scale is treated as effectively infinite. On a circular orbit, the uncapped interval is one period divided by the sampling density. The actual number of samples in an elliptical orbit differs.

<!-- @eq SVC-001 -->
```math
h_s=\min\left(h_{\max},\frac{2\pi}{N_s}\min\left(\sqrt{\frac{r^3}{\mu}},\frac{r}{v}\right)\right) \tag{87}
```

**Implementation Reference — SVC-001, Equation (87).** `math/propagation/propagate.mjs::trajectorySampleStep` (lines 17–23). Resolution heuristic verified for circular and high-speed cases; no global error bound. **Status:** Confirmed Correct (stated scope; portable implementation). The application cache uses a different radius-only interval, documented in Equation (209); it is not equivalent to Equation (87).

### 10.2 Finding the surrounding samples

Store forward and backward nodes separately. In either list, the distance in time from the initial state grows as new nodes are added. The sign $`d`$ is +1 for forward propagation and -1 for backward propagation. Each node has a time $`t_i`$ in seconds from the base epoch. For a requested time $`t`$ between two nodes, find the indices that satisfy the following condition. Binary search repeatedly halves the range of possible indices. A request exactly at a stored node returns that node; the service never extrapolates beyond the stored interval.

<!-- @eq SVC-002 -->
```math
d t_i\le d t\le d t_{i+1},\qquad d\in\{-1,+1\} \tag{88}
```

**Implementation Reference — SVC-002, Equation (88).** `math/propagation/propagate.mjs::sampleBracket` (lines 26–34). Verified exact nodes, positive/negative bracketing and rejection of extrapolation. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::cowell` (lines 82–109).

### 10.3 Using the correct time for the force model

The base epoch is supplied explicitly as a POSIX UTC timestamp in milliseconds (or converted from a supported date format by the time module). The state time $`t`$ is in seconds from that epoch and may be negative. Convert it to the absolute epoch in milliseconds before evaluating time-dependent accelerations. The base epoch is $`T_{\mathrm{base}}`$, and $`T_{\mathrm{ms}}(t)`$ is the actual epoch of the state. The factor 1000 converts seconds to milliseconds. Equation (89) follows the time convention in Section 5; it does not introduce leap-second or precision Earth-orientation corrections.

<!-- @eq SVC-003 -->
```math
T_{\mathrm{ms}}(t)=T_{\mathrm{base}}+1000t \tag{89}
```

**Implementation Reference — SVC-003, Equation (89).** `math/propagation/propagate.mjs::createPropagationService` (lines 44–64). Explicit base epoch verified with time-dependent sectoral gravity. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::gridFor` (lines 42–58).

### 10.4 Checking whether a Kepler orbit can approach a protected radius

A point-mass gravitational model does not know the physical size of a planet. The caller can specify a positive minimum radius $`R_{\min}`$ in km, representing a spherical exclusion surface. This is not an ellipsoid or an atmospheric reentry model. The default is zero, which imposes no positive physical surface. The initial position must lie outside the selected radius.

For a nonradial two-body trajectory, the smallest possible radius is the periapsis radius $`r_p`$ in km. Substitute true anomaly zero into Equation (46) to obtain the following expression, where $`p`$ is the semilatus rectum in km and $`e`$ is eccentricity. If the orbit remains above the specified sphere, direct analytical propagation is sufficient. The implementation uses a relative margin of $`10^{-10}`$ in this screening decision and does not use the screening shortcut for unresolved orbital planes. Otherwise it limits the length of each analytical propagation interval to approach the surface conservatively.

<!-- @eq SVC-004 -->
```math
r_p=\frac{p}{1+e} \tag{90}
```

**Implementation Reference — SVC-004, Equation (90).** `math/propagation/propagate.mjs::createPropagationService` (lines 65–75). Verified safe and intersecting conic cases; floating-point margin is heuristic, not a formal certificate. **Status:** Confirmed Correct (stated scope; portable implementation).

Outside a sphere, a two-body spacecraft has a finite upper speed bound. From energy conservation (Equation (39)), speed squared equals the initial speed squared plus twice the gravitational parameter times the difference between the inverse current and initial radii. If the current radius is at least $`R_{\min}`$, discard the negative contribution from the initial radius and replace the inverse current radius with the inverse minimum radius. This gives a conservative upper speed $`V_b`$ in km/s; $`v_0`$ is the initial speed in km/s. This bound applies in either direction of time for the point-mass two-body model. It is not a bound on general perturbed motion.

<!-- @eq SVC-005 -->
```math
V_b=\sqrt{v_0^2+\frac{2\mu}{R_{\min}}} \tag{91}
```

**Implementation Reference — SVC-005, Equation (91).** `math/propagation/propagate.mjs::createPropagationService` (lines 65–75). Derived from two-body energy; valid outside a positive sphere in point-mass motion. **Status:** Confirmed Correct (stated scope; portable implementation).

### 10.5 Advancing from a known state

Each propagation call begins with a known position and velocity at time $`t_{\mathrm{node}}`$ in seconds. Subtract that time from the requested time $`t_{\mathrm{request}}`$ to obtain the signed propagation interval. A negative interval moves the solution backward. A zero interval returns the same state. The service calls the selected propagator using the absolute epoch of the starting node from Equation (89), not the epoch of the final request.

<!-- @eq SVC-006 -->
```math
\Delta t=t_{\mathrm{request}}-t_{\mathrm{node}} \tag{92}
```

**Implementation Reference — SVC-006, Equation (92).** `math/propagation/propagate.mjs::advance` (lines 82–93). Verified with forward/backward cases, nonzero anchor time and failure metadata. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::stateAt` (lines 121–127).

### 10.6 Limiting the analytical step near a physical surface

Outside the sphere, the difference between the current radius and minimum radius is the radial clearance. To reach the sphere the spacecraft must travel at least that far. Its path length cannot exceed the speed bound times the elapsed time while it remains outside the sphere. Choosing at most half the clearance divided by the speed bound therefore gives a conservative step in exact arithmetic. The actual guarded interval $`h_g`$ in seconds is also limited by the sampling interval from Equation (87).

<!-- @eq SVC-007 -->
```math
h_g=\min\left(h_s,\frac{r-R_{\min}}{2V_b}\right) \tag{93}
```

**Implementation Reference — SVC-007, Equation (93).** `math/propagation/propagate.mjs::cached` (lines 98–124). Independent DOP853 radius events for six controlled cases; approximate last exterior state, not exact event time. **Status:** Confirmed Correct (stated scope; portable implementation).

Stop when the clearance falls to the configured tolerance (default $`10^{-6}`$ km, or 1 mm), or a resource/numerical limit prevents further progress. A surface-proximity stop is not an exact collision time: a tangential or outward-moving state very close to the surface can also stop. In the tested inbound examples the returned state is just outside the surface, but finite-precision arithmetic does not provide a formal no-crossing certificate. A guarded Kepler query does not use interpolation. For Cowell propagation with a positive minimum radius, the stepper and interpolation service apply the sufficient exterior test in Equations (206)–(207), subdividing uncertain trials or using direct propagation. The test protects the interpolant, not the exact differential-equation solution; it can stop conservatively and does not locate eclipse events. `minRadius=0` retains the point-mass singularity checks; radial Kepler collision is handled by Equation (57).

### 10.7 Obtaining the requested state and acceleration

For sampled Cowell motion, use the quintic polynomial in Equations (16)–(18) between the surrounding nodes. Call the interpolated position $`\mathbf r_H`$ in km and velocity $`\mathbf v_H`$ in km/s. Its second derivative $`\mathbf a_H`$ in km/s² is the acceleration of the interpolation curve, not necessarily the acceleration given by the physical force model. The service evaluates the total enabled acceleration from Equation (82) at the returned state and its actual epoch. The returned `a` field contains this physical acceleration; `polynomialAcceleration` separately contains the interpolated second derivative when interpolation was used. This distinction matters when building a rotating relative-motion frame using Equation (35).

<!-- @eq SVC-008 -->
```math
\mathbf a_{\mathrm{force}}=\mathbf a_{\mathrm{total}}(\mathbf r_H,\mathbf v_H,T_{\mathrm{ms}}(t)),\qquad \mathbf a_H=\frac{d^2\mathbf r_H}{dt^2} \tag{94}
```

**Implementation Reference — SVC-008, Equation (94).** `math/propagation/propagate.mjs::node` (lines 59–60); `math/propagation/propagate.mjs::cached` (lines 98–135). Verified against independent acceleration fixtures and derivative consistency; polynomial and physical accelerations are separately exposed. **Status:** Confirmed Correct (stated scope; portable implementation). Related application or course callers: `app/trajectory.mjs::hermite` (lines 78–81).

A cache belongs to one copied initial state and one configuration. Changing the initial state or force settings requires a new service. Arrays returned to the caller are copies; mutating them does not modify stored nodes. A sample budget limits storage to 20,000 nodes in each direction by default, including the initial node. The caller can set a different budget, change the sample spacing, clear the cache or request direct propagation. The service maintains the supplied order of trajectory times, including repeated or negative requests. Interpolation error is not automatically bounded by the integrator tolerance; check representative arcs and use tighter spacing or direct propagation when necessary. Each sampled segment also restarts the numerical integration; in particular, RK4 has a fixed nominal step *within* a segment, not necessarily the same step over all segments. Backward integration with dissipative forces is a mathematical reversal of the modeled differential equation, not a guarantee of reliable historical reconstruction.

**Failure handling.** If a propagation attempt reports a numerical `RangeError`, the service returns `status: stopped`, a reason, and the last available state with its actual time `t` and epoch `epochMs`; the requested time is separately stored in `requestedT`. For Cowell this can be the last accepted internal step, not just the last cached node. An invalid input or other exception is not silently treated as a successful trajectory. An attempted speculative node beyond the query may fail even when the requested time is reachable; in that case the service tries direct propagation to the actual query. The forward and backward lists are separate and failed extensions do not poison either list. A caller must inspect `status` before using the state, especially before forming simultaneous relative states. `method` records the selected propagation method, `formulation` identifies the actual analytical formulation when available, and `solver` identifies the numerical integrator.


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

## 12. Orbital maneuvers, transfers and inertial rendezvous

A maneuver changes the spacecraft's velocity. After the maneuver, the spacecraft follows a different orbit under the selected force model. This chapter uses impulsive maneuvers: the burn takes no time, and the position is unchanged while the velocity changes. The approximation is useful when burn duration is short compared with the time over which the orbit changes substantially. It does not describe the motion during a finite thrust arc.

### 12.1 Arbitrary three-dimensional velocity changes

Let $`\mathbf r^-`$ and $`\mathbf v^-`$ be the position (km) and velocity (km/s) immediately before a burn. Superscript + denotes the instant after the burn. Specify the change in velocity $`\Delta\mathbf v`$ in ECI, or specify the three components along the pre-burn RIC axes. The RIC frame may be attached to the maneuvering spacecraft or to a separate spacecraft at the same time. Use the rotation matrix Q of Equation (34), whose rows are the reference's radial, in-track and cross-track unit vectors. The transpose changes the components from RIC to ECI. Unlike a rotating position derivative, an instantaneous change in velocity at a fixed position needs no angular-velocity transport term: that term cancels when the before and after velocities are subtracted. The RIC axes are held fixed during this instantaneous operation.

<!-- @eq MAN-001 -->
```math
\mathbf r^+=\mathbf r^-,\qquad \mathbf v^+=\mathbf v^-+\Delta\mathbf v_{ECI},\qquad \Delta\mathbf v_{ECI}=Q^T\Delta\mathbf v_{RIC} \tag{131}
```

**Implementation Reference — MAN-001, Equation (131).** `math/maneuvers/maneuvers.mjs::applyImpulse` (lines 12–22). Uses the pre-burn basis, adds the velocity increment and recomputes the complete orbital elements using Equations (38)–(48). ECI impulses also work when the initial orbit has no defined RIC plane. **Status:** Confirmed Correct (stated mathematical and test scope).

A positive radial component pushes away from the central body. A positive in-track component pushes perpendicular to the radius in the direction of orbital motion. A positive cross-track component pushes along the angular momentum direction. In an eccentric orbit, the in-track axis is not generally parallel to velocity; a strictly prograde burn uses the unit velocity vector instead. The user may combine all three components without being limited to these named directions.

To understand why a burn changes the orbit, subtract the original specific energy from the new one. The potential energy is unchanged because the position is unchanged. Expanding the squared new speed produces a term linear in the velocity increment and a term quadratic in it. Angular momentum follows directly by expanding the cross product.

<!-- @eq MAN-002 -->
```math
\Delta\epsilon=\mathbf v^-\cdot\Delta\mathbf v+\tfrac12\Delta\mathbf v\cdot\Delta\mathbf v,\qquad \Delta\mathbf h=\mathbf r^-\times\Delta\mathbf v \tag{132}
```

**Implementation Reference — MAN-002, Equation (132).** `math/maneuvers/maneuvers.mjs::applyImpulse` (lines 12–22). Reports energy change in km²/s² and angular momentum change in km²/s. The post-burn elements are recomputed, not obtained by adding approximate element increments. **Status:** Confirmed Correct (stated mathematical and test scope).

The new energy determines whether the osculating orbit is bound, parabolic or hyperbolic. If the burn removes all transverse velocity, the result is a radial orbit with no defined orbital plane. Even a large burn can be handled by the Cartesian update; the appropriate conic propagation method must then be selected. A mathematically valid orbit can still intersect a planetary surface, so propagation must separately enforce physical constraints.

### 12.2 Gauss variational equations

The Gauss equations describe how each orbital element responds to a small acceleration in a specified direction. They are useful for planning a maneuver: for example, determining whether a radial or in-track impulse is more effective at changing eccentricity at a particular point in the orbit. Unlike Equation (131), they are a local, first-order description when applied to a finite impulsive burn.

Let R, T and N denote the radial, in-track (transverse) and normal components of the applied acceleration (km/s²). These components are measured in the maneuvering spacecraft's own instantaneous orbital frame. Let r be its radius (km), h the magnitude of its specific angular momentum (km²/s), p the semilatus rectum (km), a the semimajor axis (km), e the eccentricity, i the inclination, $`\Omega`$ the right ascension of the ascending node, $`\omega`$ the argument of periapsis, and $`\nu`$ the true anomaly (all angles in radians). The argument of latitude is $`u=\omega+\nu`$.

To derive the first three relationships, differentiate $`p=h^2/\mu`$, $`a=-\mu/(2\epsilon)`$ and $`e^2=1+2\epsilon h^2/\mu^2`$. The perturbing acceleration changes angular momentum at the rate $`\dot{\mathbf h}=\mathbf r\times\mathbf a_p`$, so $`\dot h=rT`$. Energy changes at the rate $`\dot\epsilon=\mathbf v\cdot\mathbf a_p`$. From the perifocal velocity in Equation (47), the radial speed is $`\mu e\sin\nu/h`$ and the transverse speed is $`h/r`$. Substitute these into the energy derivative. The derivative of eccentricity then follows by substituting both invariant derivatives and using $`p/r=1+e\cos\nu`$.

<!-- @eq MAN-003 -->
```math
\begin{aligned}\dot p&=\frac{2pr}{h}T,\\\dot a&=\frac{2a^2}{h}\left(e\sin\nu\,R+\frac{p}{r}T\right),\\\dot e&=\frac{p\sin\nu\,R+[(p+r)\cos\nu+re]T}{h}.\end{aligned} \tag{133}
```

**Implementation Reference — MAN-003, Equation (133).** `math/maneuvers/maneuvers.mjs::gaussVariation` (lines 25–36). Returns the contribution from the applied acceleration to the rates. When inputs are small velocity increments instead, the same map returns first-order element changes. **Status:** Confirmed Correct (stated mathematical and test scope).

A normal acceleration tilts the angular momentum vector. Its derivative has a component $`-rN\hat{\mathbf I}`$ perpendicular to the plane normal. Project this direction onto the two directions associated with changing inclination and node longitude. Their scale factors are 1 and $`\sin i`$, respectively. This gives the first two angular rates below.

For the in-plane periapsis rotation, differentiate the eccentricity vector of Equation (40) using the perturbing acceleration. The derivative due to the applied acceleration is $`(\mathbf a_p\times\mathbf h+\mathbf v\times(\mathbf r\times\mathbf a_p))/\mu`$. Project onto the direction in the orbital plane perpendicular to the eccentricity vector and divide by its magnitude e. The resulting rotation rate is g below. Since the node also rotates, subtract its projection along the orbital normal, $`\dot\Omega\cos i`$, to obtain the argument-of-periapsis rate. At a fixed position, rotating the eccentricity direction changes true anomaly by the opposite angle. The full continuous true-anomaly rate also contains the ordinary two-body rate $`h/r^2`$, which is not a maneuver-induced change.

<!-- @eq MAN-004 -->
```math
\begin{aligned}\dot i&=\frac{r\cos u}{h}N,\qquad \dot\Omega=\frac{r\sin u}{h\sin i}N,\\g&=\frac{-p\cos\nu\,R+(p+r)\sin\nu\,T}{he},\\\dot\omega&=g-\cos i\,\dot\Omega,\qquad \dot\nu_{p}=-g.\end{aligned} \tag{134}
```

**Implementation Reference — MAN-004, Equation (134).** `math/maneuvers/maneuvers.mjs::gaussVariation` (lines 25–36). Classical elements require a resolved nonradial, noncircular, nonequatorial, nonparabolic state. The implementation rejects eccentricity or absolute sine of inclination below 1e-8, and unresolved semimajor axis. Near these limits the map may still be poorly conditioned. **Status:** Confirmed Correct (stated mathematical and test scope).

When applying these formulas to an ideal small impulse, replace the acceleration components R, T, N with the corresponding velocity increments in km/s. The rates become estimates of changes in the elements. The estimate neglects the variation of the coefficients during the change. It is not an exact finite-burn update. Use Equation (131) to obtain the actual resulting orbit, especially near circular, equatorial or parabolic states.

### 12.3 Target orbit and plane changes

A single impulse cannot move the spacecraft to another position. If the desired orbit is known, reconstruct its position and velocity at the desired true anomaly using Equations (46)–(48). The desired position must coincide with the current position within the specified numerical tolerance. The velocity difference is the required impulse.

<!-- @eq MAN-005 -->
```math
\Delta\mathbf v=\mathbf v_{desired}-\mathbf v^-,\qquad \|\mathbf r_{desired}-\mathbf r^-\|\leq\varepsilon_r \tag{135}
```

**Implementation Reference — MAN-005, Equation (135).** `math/maneuvers/maneuvers.mjs::targetOrbitImpulse` (lines 38–43). Checks position compatibility (default 1 mm) before applying the velocity difference. A nonzero position tolerance allows an approximate geometric match; the actual post-burn position remains unchanged. **Status:** Confirmed Correct (stated mathematical and test scope).

For a pure plane change, choose the desired unit angular momentum direction $`\hat{\mathbf h}_d`$. The radius direction $`\hat{\mathbf R}`$ must lie in both planes; the burn therefore occurs on the intersection line of the planes. The original radial speed $`v_R`$ remains unchanged, and the new transverse direction is perpendicular to both the desired normal and the radius. Let $`v_I`$ be the original positive transverse speed.

<!-- @eq MAN-006 -->
```math
\mathbf v^+=v_R\hat{\mathbf R}+v_I\frac{\hat{\mathbf h}_d\times\hat{\mathbf R}}{\|\hat{\mathbf h}_d\times\hat{\mathbf R}\|},\qquad \Delta\mathbf v=\mathbf v^+-\mathbf v^- \tag{136}
```

**Implementation Reference — MAN-006, Equation (136).** `math/maneuvers/maneuvers.mjs::planeChangeImpulse` (lines 45–52). Rejects a desired plane that does not contain the current position within a dimensionless dot-product tolerance of 1e-12. Preserves radial and transverse speed; the normalized cross product defines the actual plane to numerical tolerance. **Status:** Confirmed Correct (stated mathematical and test scope).

Inclination changes and changes in node longitude are special cases of plane changes. The angle between two unit plane normals can be calculated with their dot product and cross product. A change in node longitude alone is not generally the same as the angle between the two planes. If the two velocity vectors have magnitudes $`v_1,v_2`$ and angle $`\beta`$ between them, the law of cosines gives the impulse magnitude. Rearranging the squared magnitude with $`1-\cos\beta=2\sin^2(\beta/2)`$ avoids cancellation for small angles. For equal speeds it reduces to the familiar $`2v_1\sin(\beta/2)`$.

<!-- @eq MAN-007 -->
```math
\|\Delta\mathbf v\|=\sqrt{(v_2-v_1)^2+4v_1v_2\sin^2(\beta/2)} \tag{137}
```

**Implementation Reference — MAN-007, Equation (137).** `math/maneuvers/maneuvers.mjs::combinedBurnMagnitude` (lines 53–57). Speeds in km/s; angle in [0, pi] rad. This is the angle between velocities, not necessarily the plane angle for eccentric motion with nonzero radial velocity. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombined` (lines 130–157). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveInclinationChange` (lines 139–190); `study/test-1-practice/test-1-practice-math.js::solvePolarRaanChange` (lines 193–245); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::planeChangeDv / combinedBurnDv` (lines 160–163).

### 12.4 Hohmann transfers

A Hohmann transfer joins two circular orbits with an ellipse tangent to both. Its departure and arrival points are opposite each other. The two radii $`r_1,r_2`$ are the transfer ellipse's apsides, so their average is the transfer semimajor axis $`a_t`$. From the two-body energy equation, speed at radius r is $`\sqrt{\mu(2/r-1/a_t)}`$. The flight time is half of the ellipse's orbital period. The departure and arrival circular speeds are $`v_1,v_2`$; the transfer speeds are $`v_{t1},v_{t2}`$.

<!-- @eq MAN-008 -->
```math
\begin{aligned}a_t&=(r_1+r_2)/2,\qquad t_f=\pi\sqrt{a_t^3/\mu},\\v_j&=\sqrt{\mu/r_j},\qquad v_{tj}=\sqrt{\mu(2/r_j-1/a_t)},\quad j=1,2.\end{aligned} \tag{138}
```

**Implementation Reference — MAN-008, Equation (138).** `math/maneuvers/maneuvers.mjs::hohmannTransfer` (lines 58–65). Evaluates equivalent scaled transfer-speed formulas; all radii are km, speeds km/s and time s. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveHohmann` (lines 15–18). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveHohmann` (lines 130–136); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250).

<!-- @eq MAN-009 -->
```math
\Delta v_1=v_{t1}-v_1,\quad \Delta v_2=v_2-v_{t2},\quad \Delta V=|\Delta v_1|+|\Delta v_2| \tag{139}
```

**Implementation Reference — MAN-009, Equation (139).** `math/maneuvers/maneuvers.mjs::hohmannTransfer` (lines 58–65). Positive is transverse/prograde for circular or tangential apsis motion; negative is retrograde. The total cost is the sum of magnitudes. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveHohmann` (lines 15–18). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveHohmann` (lines 130–136); `study/test-1-practice/test-1-practice-math.js::solveCombined` (lines 248–276); `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250).

Raising an orbit takes two positive tangential impulses; lowering an orbit takes two negative ones. Hohmann transfers assume an unperturbed point-mass gravity field, instantaneous burns and circular endpoints. The formula is not a general solution for arbitrary transfer positions or flight times. At an apsis, a tangential burn can also circularize a noncircular orbit: set the velocity to the local circular speed in the intended orbital plane, using Equation (135) for the general velocity-difference operation.

### 12.5 Inertial rendezvous timing

A transfer changes orbits. A rendezvous also requires the two spacecraft to arrive at the same location at the same time with matching velocity. Let the phase $`\phi`$ be the chase's angular position minus the target's angular position, measured in the direction of motion. Positive means the chase is ahead. For circular orbits, the mean motions are $`n_c`$ and $`n_t`$ in rad/s. During the transfer, the chase moves pi radians and the target moves $`n_t t_f`$. The initial phase at departure must therefore satisfy the first equation below. Before departure, the phase changes at the difference in the two mean motions. Solve that linear relationship for the earliest nonnegative waiting time. The wrap function is the positive remainder defined in Equation (12).

<!-- @eq MAN-010 -->
```math
\begin{aligned}\phi_d&=\mathrm{wrap}(n_t t_f-\pi,2\pi),\quad q=n_c-n_t,\\t_w&=\frac{\mathrm{wrap}(\mathrm{sign}(q)(\phi_d-\phi),2\pi)}{|q|},\quad t_a=t_w+t_f.\end{aligned} \tag{140}
```

**Implementation Reference — MAN-010, Equation (140).** `math/maneuvers/maneuvers.mjs::circularRendezvousTiming` (lines 195–202). `math/maneuvers/maneuvers.mjs::rendezvousPhaseTiming` (lines 177–189). Shared mathematical operation. `math/maneuvers/maneuvers.mjs::coplanarRendezvous` (lines 67–73). Equal or numerically indistinguishable angular rates return a same-rate diagnostic; no finite wait is inferred. Applies to same-direction coplanar circular orbits. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoplanar` (lines 149–250). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoplanar` (lines 503–608). Additional audited callers: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::departureAngle / targetAngleAtDeparture` (lines 411–412).

When both spacecraft are on the same circular orbit, their phase does not change naturally. A phasing maneuver temporarily changes the chase orbital period. The chase completes k revolutions on a tangent ellipse and returns to the departure point. The target must move through $`2\pi k+\phi`$ during this time, so the phasing period follows by dividing by k and the target's angular rate. Choose the signed phase in the interval (-pi, pi]. Other choices of complete target revolutions can produce other phasing solutions.

<!-- @eq MAN-011 -->
```math
P_p=\frac{2\pi+\phi/k}{n_t},\qquad t_f=kP_p,\qquad a_p=\sqrt[3]{\mu(P_p/2\pi)^2},\qquad r_p=\min(r,2a_p-r) \tag{141}
```

**Implementation Reference — MAN-011, Equation (141).** `math/maneuvers/maneuvers.mjs::coorbitalPhasing` (lines 75–84). k is a positive integer. Rejects a phasing orbit whose periapsis is at or below the specified minimum radius. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoOrbital` (lines 255–373). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoOrbital` (lines 613–729).

<!-- @eq MAN-012 -->
```math
v_p=\sqrt{\mu(2/r-1/a_p)},\quad \Delta v_1=v_p-\sqrt{\mu/r},\quad \Delta v_2=-\Delta v_1,\quad \Delta V=2|\Delta v_1| \tag{142}
```

**Implementation Reference — MAN-012, Equation (142).** `math/maneuvers/maneuvers.mjs::coorbitalPhasing` (lines 75–84). A positive phase increases the period so the target can catch up; a negative phase decreases it. The second burn restores the initial circular speed. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/inertial-rendezvous/inertial-rendezvous-math.js::solveCoOrbital` (lines 255–373). Related application or study implementation: `study/test-1-practice/test-1-practice-math.js::solveCoOrbital` (lines 613–729).

### 12.6 Executing a sequence of impulses

A maneuver plan is a list of burn times and velocity increments. To execute the plan, propagate from the last actual state to the next burn time, apply the impulse, then repeat. Let $`\mathcal P`$ represent the selected Kepler or Cowell state propagation. Let $`\mathbf s_j^-`$ and $`\mathbf s_j^+`$ be the state at the jth burn before and after its velocity update. The accumulated cost is the sum of the magnitude of each applied impulse, not the magnitude of the sum of impulse vectors. The time axis must be common to the whole sequence.

<!-- @eq MAN-013 -->
```math
\mathbf s_j^-=\mathcal P(\mathbf s_{j-1}^+,t_j-t_{j-1}),\qquad \mathbf s_j^+=\begin{bmatrix}\mathbf r_j^-\\\mathbf v_j^-+\Delta\mathbf v_j\end{bmatrix},\qquad \Delta V=\sum_j\|\Delta\mathbf v_j\| \tag{143}
```

**Implementation Reference — MAN-013, Equation (143).** `math/maneuvers/maneuvers.mjs::executeManeuvers` (lines 86–111). Runs each coast with the common propagation service. Refuses out-of-order burn times, stops on unavailable states or insufficient propellant, and retains achieved states and burn records. Coincident burn times execute in list order. **Status:** Confirmed Correct (stated mathematical and test scope).

A rendezvous is verified by comparing independently propagated states at the same actual time. Let $`\varepsilon_r`$ and $`\varepsilon_v`$ be the allowed position and velocity errors in km and km/s. A successful result must meet both tolerances. A plan designed for a point-mass field may miss the target when propagated with perturbations. In that case the residuals indicate the need for a revised plan, rather than changing the calculated state to the desired state.

<!-- @eq MAN-014 -->
```math
\delta r=\|\mathbf r_C-\mathbf r_T\|,\quad \delta v=\|\mathbf v_C-\mathbf v_T\|,\qquad \delta r\leq\varepsilon_r\ \text{and}\ \delta v\leq\varepsilon_v \tag{144}
```

**Implementation Reference — MAN-014, Equation (144).** `math/maneuvers/maneuvers.mjs::rendezvousResidual` (lines 112–118). Requires two successful states with matching elapsed time and absolute epoch. Default position and velocity tolerances are 1 mm and 1 micrometer/s, respectively. **Status:** Confirmed Correct (stated mathematical and test scope).

When a propulsion model is used, the spacecraft mass changes at an impulse. If the physical cross-sectional area A is fixed, the area-to-mass ratio used in the drag and radiation-pressure equations changes too. Let $`m_0`$ and $`m`$ be the initial and current mass (kg). The propulsion equations appear in Section 14.

<!-- @eq MAN-015 -->
```math
\left(\frac A m\right)_{current}=\left(\frac A m\right)_0\frac{m_0}{m} \tag{145}
```

**Implementation Reference — MAN-015, Equation (145).** `math/maneuvers/maneuvers.mjs::executeManeuvers` (lines 86–111). Requires an explicit initial area-to-mass ratio in m²/kg when propulsion and drag or solar radiation pressure are enabled. Recomputes it for each coast; area is assumed constant. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.7 Three-dimensional transfer plans

For a combined Hohmann and plane change, let $`\hat{\mathbf R}_1`$ point toward the departure position, $`\hat{\mathbf h}_1`$ be the initial orbital normal, and $`\hat{\mathbf h}_2`$ the desired normal. Both planes must contain the transfer's line of apsides. The transfer plane normal is either the old normal (plane change at arrival) or new normal (plane change at departure). Define $`\hat{\mathbf I}_t`$ and $`\hat{\mathbf I}_2`$ from each plane normal crossed with $`\hat{\mathbf R}_1`$. At the opposite apsis these transverse directions reverse sign. This gives the two inertial burn vectors.

<!-- @eq MAN-016 -->
```math
\Delta\mathbf v_1=v_{t1}\hat{\mathbf I}_t-\mathbf v^-,\qquad \Delta\mathbf v_2=v_{t2}\hat{\mathbf I}_t-v_2\hat{\mathbf I}_2 \tag{146}
```

**Implementation Reference — MAN-016, Equation (146).** `math/maneuvers/maneuvers.mjs::planHohmann` (lines 121–132). Uses actual circular initial state and desired plane; checks the line of apsides and minimum radius. Returns timed inertial burn vectors and desired endpoint. Supports plane changes at departure or arrival, not an optimized split-plane transfer. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-math.js::solveCombinedOptions` (lines 168–201).

For a rendezvous between two different circular radii in the same plane, express the target's unit position along the chase's initial radial and transverse axes. The inverse tangent gives the target angle relative to chase; reverse its sign to follow the phase convention above. Calculate the wait using Equation (140), then rotate the chase's circular state through the waiting angle to obtain the departure state.

<!-- @eq MAN-017 -->
```math
\phi=\mathrm{atan2}(-\hat{\mathbf r}_T\cdot\hat{\mathbf I}_C,\hat{\mathbf r}_T\cdot\hat{\mathbf R}_C),\qquad \theta_w=n_c t_w \tag{147}
```

**Implementation Reference — MAN-017, Equation (147).** `math/maneuvers/maneuvers.mjs::planCircularRendezvous` (lines 134–146). Checks matching initial times, circularity, and same-direction coplanarity. Creates the departure state from the waiting angle and invokes the Hohmann plan. **Status:** Confirmed Correct (stated mathematical and test scope).

A co-orbital phasing plan uses the same phase definition, but the first burn occurs at the initial location. After k complete phasing revolutions, the chase returns to that point with its phasing speed. The opposite impulse restores its original velocity.

<!-- @eq MAN-018 -->
```math
\Delta\mathbf v_1=\Delta v_1\hat{\mathbf I}_C,\qquad \Delta\mathbf v_2=-\Delta\mathbf v_1 \tag{148}
```

**Implementation Reference — MAN-018, Equation (148).** `math/maneuvers/maneuvers.mjs::planCoorbitalPhasing` (lines 148–159). Checks matching initial time, plane, circularity and radius within tolerance. Outputs both inertial burn vectors and end time. Exact phasing assumes identical circular radii. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.8 Designing an impulse with Gauss equations

The Gauss equations are linear in the three maneuver components. Select three independent desired changes in classical orbital elements, then evaluate the equations for unit radial, unit transverse and unit normal velocity increments. Those three evaluations form the columns of a sensitivity matrix G. The desired element increments form vector b. Solving the resulting three-by-three linear system gives a candidate velocity increment. Not every combination of three elements is independently controllable at a given point. For example, the normal impulse alone controls both inclination and node longitude, so those two conditions may not be independently satisfiable.

<!-- @eq MAN-019 -->
```math
G\Delta\mathbf v_{RIC}=\mathbf b \tag{149}
```

**Implementation Reference — MAN-019, Equation (149).** `math/maneuvers/maneuvers.mjs::planGaussImpulse` (lines 162–172). Uses scaled partial pivoting (Equations (19)–(21)), rejects singular or small pivots and an impulse above the caller-supplied maximum magnitude. Returns first-order predicted changes and the actual post-burn elements from Equation (131); a planned result is not a guarantee of achieving the desired changes exactly. **Status:** Confirmed Correct (stated mathematical and test scope).

### 12.9 Applicability and verification

Independent checks use Cartesian invariants, numerical derivatives of orbital elements, and direct two-body numerical integration. Impulsive position continuity and arbitrary RIC-to-ECI equivalence are tested, including bound and open conics and radial outcomes. Transfer and rendezvous plans require the stated circular or apsidal geometry. The Gauss equations are local approximations for finite impulses, and continuous thrust, general Lambert targeting, optimized plane-change splitting and nonlinear differential correction are not represented by these equations.

## 13. Relative-motion maneuver planning

A relative maneuver changes the chase velocity while the reference spacecraft continues along its orbit. The CW solution in Section 11 predicts motion in rectilinear RIC. Its applicability requires a circular unperturbed reference and small relative separation. A CW plan can be evaluated using independently propagated inertial trajectories; the difference between them measures physical approximation error in addition to numerical error.

### 13.1 Waypoint targeting and velocity matching

A waypoint specifies a desired relative position at a specified time. Use the position blocks of the state-transition matrix to find the departure velocity required to reach it (Equation (101)). Let $`\mathbf u^-`$ be the current relative velocity, $`\mathbf u_d`$ the solved departure velocity, $`\mathbf u_a`$ the predicted arrival velocity, and $`\mathbf u_f`$ the desired final velocity. The latter is optional. All velocities are km/s in rectilinear RIC. An arrival impulse can match velocity without changing the arrival position.

<!-- @eq RMV-001 -->
```math
\Delta\mathbf u_d=\mathbf u_d-\mathbf u^-,\qquad \mathbf s_a=\Phi(t_f)\begin{bmatrix}\vec{\rho}_0\\\mathbf u_d\end{bmatrix},\qquad \Delta\mathbf u_a=\mathbf u_f-\mathbf u_a \tag{150}
```

**Implementation Reference — RMV-001, Equation (150).** `math/relative-motion/maneuvers.mjs::planCwLeg` (lines 10–19). Requires a unique targeting solution and verifies the calculated position residual (default 0.01 mm). If no final velocity is requested, no arrival impulse is applied. The result contains both before/after relative states. **Status:** Confirmed Correct (stated mathematical and test scope).

To visit several waypoints, use the actual calculated arrival state as the initial state of the next leg. The outgoing burn changes the arrival velocity to the next departure velocity. If the last waypoint includes a desired velocity, add the final matching burn. The flight time is the sum of the coast intervals.

<!-- @eq RMV-002 -->
```math
t_j=\sum_{k\lt j}\tau_k,\qquad
\Delta V=\sum_j\lVert\Delta\mathbf u_j\rVert
\tag{151}
```

**Implementation Reference — RMV-002, Equation (151).** `math/relative-motion/maneuvers.mjs::planCwWaypoints` (lines 21–31). Each coast interval tau is positive; the plan starts at elapsed time zero. Stops at a singular or inaccurate leg; does not overwrite achieved positions. Final arrival velocity matching is optional. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.2 RMOE maneuver design and natural motion

The RMOEs in Section 11 define a relative orbit's center, size, drift and phase. To change from one relative orbit to another with a single burn, their positions must coincide at the burn time. Evaluate the desired RMOE state using Equation (113) and subtract the original velocity. Recompute the new RMOEs from the actual post-burn state using Equation (112). This method works at any phase where the two relative trajectories meet; the simple special-phase rules of Equation (119) are not required.

<!-- @eq RMV-003 -->
```math
\Delta\mathbf u=\mathbf u_{RMOE}-\mathbf u^-,\qquad \|\vec{\rho}_{RMOE}-\vec{\rho}^-\|\leq\varepsilon_r \tag{152}
```

**Implementation Reference — RMV-003, Equation (152).** `math/relative-motion/maneuvers.mjs::planRmoeImpulse` (lines 33–39). Rejects incompatible positions; returns achieved modal elements. A bounded natural motion circumnavigation has zero radial center and no secular in-track drift under ideal CW dynamics. Its entry burn can be designed by this same relation. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.3 Periodic and forced relative trajectories

A repeating waypoint path is formed by joining successive waypoints with CW coasts, including the last waypoint back to the first. First calculate the velocity arriving at the initial point from the final leg. This is the starting pre-burn velocity. At each waypoint, turn the incoming velocity into the departure velocity for the next leg. The cycle repeats if both position and velocity return to the initial pre-burn state. The closure residual below measures the velocity mismatch; each waypoint position is already checked by the leg targeting routine. Entry into the periodic trajectory is a separate maneuver and is not included in its per-cycle cost.

<!-- @eq RMV-004 -->
```math
\varepsilon_{cycle}=\|\mathbf u_{end}^- -\mathbf u_{start}^-\| \tag{153}
```

**Implementation Reference — RMV-004, Equation (153).** `math/relative-motion/maneuvers.mjs::periodicCwWaypoints` (lines 41–50). Returns calculated closure error and the total cost per lap. Periodicity is accepted only when residuals meet the caller’s mission tolerances; no continuous clearance guarantee. **Status:** Confirmed Correct (stated mathematical and test scope).

A forced circle places N waypoints on a circle of radius b (km) in the R–I plane. The first point is on the negative radial axis, and successive points advance toward positive in-track. Equal coast durations divide a prescribed lap time. The trajectory between points is a CW coast, not an exact circular arc.

<!-- @eq RMV-005 -->
```math
\vec{\rho}_j=[-b\cos(2\pi j/N),\ b\sin(2\pi j/N),\ 0]^T,\quad \tau=T_{lap}/N \tag{154}
```

**Implementation Reference — RMV-005, Equation (154).** `math/relative-motion/maneuvers.mjs::forcedCwCircle` (lines 51–56). Requires at least three waypoints and positive radius and lap duration. Uses the periodic waypoint planner. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::forcedCircle` (lines 57–66).

A teardrop hold is a special periodic path with a single waypoint. Find a departure velocity that returns to that same point after a specified coast duration, then repeat the departure velocity by burning at the waypoint. A particular time and position may not yield a unique CW solution.

<!-- @eq RMV-006 -->
```math
\vec{\rho}_f=\vec{\rho}_0,\qquad \Delta\mathbf u=\mathbf u_d-\mathbf u_a \tag{155}
```

**Implementation Reference — RMV-006, Equation (155).** `math/relative-motion/maneuvers.mjs::teardropCwHold` (lines 57–60). Calls the periodic waypoint planner with one waypoint and one coast duration. Its shape depends on the initial point and chosen duration; the name does not imply a universal shape. **Status:** Confirmed Correct (stated mathematical and test scope). Related tool implementation: `tools/relative-frame/burn-sandbox/burn-sandbox-math.js::teardropHold` (lines 69–74).

### 13.4 Nonlinear replay of relative burn plans

A relative plan can be executed in the physical inertial frame without using CW to propagate either spacecraft. At each burn time, independently propagate the target to obtain its actual RIC basis. Rotate the prescribed target-RIC increment into ECI using Equation (131) and apply the impulse to the chase. Propagate the chase using its own force model between impulses. Finally, subtract the simultaneous inertial states and transform into relative position and velocity using Equation (36). The instantaneous target acceleration is included in the velocity transformation. In this case the target-RIC axes need not equal the chase's own RIC axes.

<!-- @eq RMV-007 -->
```math
\Delta\mathbf v_{C,j}=Q_T(t_j)^T\Delta\mathbf u_j,\qquad \vec{\rho}=Q_T(\mathbf r_C-\mathbf r_T),\quad \dot{\vec{\rho}}=Q_T(\mathbf v_C-\mathbf v_T)-\vec{\varpi}_T\times\vec{\rho} \tag{156}
```

**Implementation Reference — RMV-007, Equation (156).** `math/relative-motion/maneuvers.mjs::executeRelativeManeuvers` (lines 63–74). Requires matching initial time, central gravitational parameter and absolute epoch. Uses independent target and chase services and reports achieved relative state, not the planned CW endpoint. Burn times are absolute on the common elapsed-time axis. **Status:** Confirmed Correct (stated mathematical and test scope).

### 13.5 Applicability and verification

CW waypoint velocities are independently checked using a matrix exponential. The natural motion and periodic plans are checked for closure, and the nonlinear replay is checked for target-frame consistency and small-separation agreement. A periodic or rendezvous plan does not establish continuous keep-out-zone clearance. Nonlinear correction of the planned impulses is a distinct optimization problem.

## 14. Spacecraft propulsion and maneuver feasibility

The previous sections calculate the required change in velocity. Propulsion determines whether the spacecraft can supply it. For an ideal rocket in free space, conservation of momentum gives $`m\,dv=-v_e\,dm`$, where m is the instantaneous mass (kg), and $`v_e`$ is the effective exhaust speed (m/s). For constant exhaust speed, integration from initial mass to final mass gives the rocket equation. Specific impulse $`I_{sp}`$ is measured in seconds and reference gravity $`g_0`$ in m/s²; their product is the effective exhaust speed. Divide by 1000 to express the resulting velocity increment in km/s. The equation describes ideal thrust capability, excluding gravity and steering losses during finite burns.

<!-- @eq PRP-001 -->
```math
\Delta V=\frac{I_{sp}g_0}{1000}\ln\left(\frac{m_0}{m_f}\right) \tag{157}
```

**Implementation Reference — PRP-001, Equation (157).** `math/propulsion/propulsion.mjs::rocketDeltaV` (lines 4–9). Requires positive mass, specific impulse and reference gravity, with final mass no greater than initial mass. Uses a stable logarithm near equal masses. **Status:** Confirmed Correct (stated mathematical and test scope). Related course formula: `study/test-1-practice/test-1-propulsion-problems.js::availableDv` (lines 342–358), with delta-v in m/s.

To estimate the propellant required for a commanded impulse, rearrange the rocket equation for final mass. The propellant used is the difference between initial and final mass. A spacecraft cannot consume its dry mass $`m_d`$ (kg). The available ideal delta-v is the rocket equation evaluated at dry mass.

<!-- @eq PRP-002 -->
```math
m_f=m_0e^{-1000\Delta V/(I_{sp}g_0)},\quad m_{used}=m_0-m_f,\quad \Delta V\leq\frac{I_{sp}g_0}{1000}\ln(m_0/m_d) \tag{158}
```

**Implementation Reference — PRP-002, Equation (158).** `math/propulsion/propulsion.mjs::impulsePropellant` (lines 10–17). Returns estimated final mass, propellant used and feasibility. An infeasible result is not executed by the sequence service. Evaluates small mass changes with expm1 to reduce cancellation. **Status:** Confirmed Correct (stated mathematical and test scope). Related course formula: `study/test-1-practice/test-1-propulsion-problems.js::propellantBudget` (lines 388–407), with delta-v in m/s.

If thrust F (newtons) and specific impulse are constant, the magnitude of the mass-flow rate is thrust divided by effective exhaust speed. The estimated burn time equals propellant consumed divided by this rate. Acceleration increases as the spacecraft becomes lighter. The initial and final thrust accelerations below are in km/s².

<!-- @eq PRP-003 -->
```math
\dot m_{used}=\frac{F}{I_{sp}g_0},\quad t_b=\frac{m_0-m_f}{\dot m_{used}},\quad a_0=\frac{F}{1000m_0},\quad a_f=\frac{F}{1000m_f} \tag{159}
```

**Implementation Reference — PRP-003, Equation (159).** `math/propulsion/propulsion.mjs::constantThrustEstimate` (lines 18–23). Estimates mass flow (kg/s), duration (s) and endpoint acceleration magnitudes. This is not integration of a finite thrust trajectory. **Status:** Confirmed Correct (stated mathematical and test scope).

Propellant accounting treats each impulse as instantaneous with constant specific impulse. The area-to-mass update in Equation (145) accounts for the changed mass during subsequent coasts if required by the force model. The rocket equation and estimated duration do not account for minimum impulse bit, attitude slew, engine throttling, thrust limits during a specified time window, or losses in a real trajectory.

## 15. Natural motion circumnavigation and relative maneuver targeting

A natural motion circumnavigation (NMC) is a bounded relative trajectory that a chase spacecraft follows without continuous thrust in the ideal CW model. The target is the origin of the RIC frame. Radial position is x, positive away from the central body; in-track position is y, positive along the target's direction of transverse motion; cross-track position is z, positive along the target's orbital angular momentum. A true circumnavigation around the target also depends on the in-track center and the shape of the path; a bounded path need not enclose the target. Use the CW model only for nearby spacecraft around an unperturbed circular reference orbit. A nonlinear trajectory can depart from this ideal closed path even when the initial CW drift is zero.

### 15.1 Initial conditions and NMC characteristics

The instantaneous relative state is specified by six numbers: position components $`x_0,y_0,z_0`$ (km) and velocity components $`\dot x_0,\dot y_0,\dot z_0`$ (km/s). Velocities are rates of change of the coordinates in the rotating RIC frame, not simply the components of inertial velocity difference. The target's mean motion is $`n_{tgt}=\sqrt{\mu/a_{tgt}^3}`$ (rad/s), from Equation (95). In this chapter n denotes that rate; $`a_{tgt}`$ is the circular target radius (km), and $`\mu`$ is the central body's gravitational parameter (km³/s²).

The same state can be described by six relative motion orbital elements (RMOEs). Equation (112) converts the instantaneous state to these six quantities. Equation (113) reconstructs the state and advances it in time. The subscripts c and C used in the manuscript denote the same center convention; $`D_0`$ in Section 11 is the cross-track phase also written $`\Delta M_0`$. The cross-track phase is an independent phase at the reference epoch, not a difference to be added to the in-plane phase.

| Symbol | Meaning | Units |
|---|---|---|
| $`x_C`$ | Radial center; controls the long-term in-track drift | km |
| $`y_{C_0}`$ | In-track center at the reference epoch | km |
| $`C`$ | Radial oscillation amplitude; in-track amplitude is twice C | km |
| $`z_{\max}`$ | Cross-track oscillation amplitude | km |
| $`M_0`$ | In-plane phase at the reference epoch | rad |
| $`\Delta M_0`$ | Cross-track phase at the reference epoch | rad |

The radial center must be zero for a bounded CW trajectory, since Equation (115) gives an in-track drift of $`-3\pi x_C`$ km per revolution. If either oscillation amplitude is zero, its phase is undefined. The code returns null for that phase. For a bounded NMC, Equation (126) gives the following instantaneous in-plane boundary conditions at the four principal phases. The in-track center is constant in this case. These are phase states, not four successive burns.

| Phase | Position name | x (km) | y (km) | $`\dot x`$ (km/s) | $`\dot y`$ (km/s) |
|---|---|---|---|---|---|
| 0° | Bottom | $`-C`$ | $`y_{C_0}`$ | 0 | $`2nC`$ |
| 90° | Front | 0 | $`y_{C_0}+2C`$ | $`nC`$ | 0 |
| 180° | Top | $`C`$ | $`y_{C_0}`$ | 0 | $`-2nC`$ |
| 270° | Back | 0 | $`y_{C_0}-2C`$ | $`-nC`$ | 0 |

For cross-track motion, a phase of 0° gives z = 0 and positive cross-track velocity; 90° gives maximum positive z and zero cross-track velocity; 180° gives z = 0 and negative cross-track velocity; 270° gives maximum negative z and zero cross-track velocity. The in-plane and cross-track phases both advance at n but do not have to start at the same angle. In-track displacement due to drift must be included when comparing phase positions for a nonzero radial center.

### 15.2 Approximate characteristics from chase orbital elements

A nearby elliptical chase orbit around a circular target can be described using its semimajor axis, eccentricity and orbital-plane tilt. The difference in semimajor axes sets the approximate radial center. The product of chase semimajor axis and eccentricity gives its radial oscillation amplitude. The angle between the two orbital planes, measured between their unit angular momentum vectors, gives a small-angle estimate of the cross-track oscillation amplitude. Let $`a_{chase}`$ be the chase semimajor axis (km), $`e_{chase}`$ its eccentricity (dimensionless), and $`\theta`$ the angle between the planes (rad). The two-argument inverse tangent uses the sine and cosine of the plane angle, so it remains well behaved for nearly aligned planes.

<!-- @eq NMC-001 -->
```math
\begin{aligned}\theta&=\mathrm{atan2}(\|\hat{\mathbf h}_{tgt}\times\hat{\mathbf h}_{chase}\|,\hat{\mathbf h}_{tgt}\cdot\hat{\mathbf h}_{chase})\\x_C&\approx a_{chase}-a_{tgt},\quad C\approx a_{chase}e_{chase},\quad z_{\max}\approx a_{chase}\theta\end{aligned} \tag{160}
```

**Implementation Reference — NMC-001, Equation (160).** `math/relative-motion/rmoe.mjs::orbitalPlaneAngle` (lines 128–133). `math/relative-motion/rmoe.mjs::chaseOrbitCharacteristics` (lines 107–113). Returns the course chase-radius approximation, using the actual angle between orbital normals. Verified against independent three-dimensional rotations, including equatorial and retrograde equatorial references. **Status:** Confirmed Correct (stated mathematical and test scope).

These estimates describe the course geometry. The element-difference map in Equations (122)–(125) instead scales its cross-track components with the target radius. The two conventions agree to first order when the relative orbit is small. Neither should be treated as an exact nonlinear cross-track amplitude. For example, the exact height above the target orbital plane for a circular tilted chase orbit of radius $`a_{chase}`$ reaches $`a_{chase}\sin\theta`$, not $`a_{chase}\theta`$; the latter replaces sine by its small-angle approximation. For an actual propagated state, calculate the instantaneous RIC coordinates and use Equation (112) if a CW description is appropriate.

### 15.3 Scheduling an impulse by time or phase

A spacecraft may coast to a burn time chosen by the operator. Alternatively, choose the desired in-plane phase or cross-track phase. The phase increases by n radians per second. Subtract the current phase from the desired phase and wrap the difference into the interval from zero up to one full revolution. Let $`\alpha_d`$ be the desired phase, $`\alpha_0`$ the current phase (rad), and $`d`$ their positive wrapped difference (rad). If the phases already agree, the next occurrence is now unless the operator requests a strictly future passage, in which case the spacecraft coasts for one complete period. A zero-amplitude motion has no phase and cannot be scheduled by that phase.

<!-- @eq NMC-002 -->
```math
d=\mathrm{wrap}_{[0,2\pi)}(\alpha_d-\alpha_0),\qquad t_b=\begin{cases}2\pi/n&d=0\text{ and strictly future}\\d/n&\text{otherwise}\end{cases} \tag{161}
```

**Implementation Reference — NMC-002, Equation (161).** `math/relative-motion/rmoe.mjs::nextNmcPhase` (lines 115–124). Treats differences within a small floating-point angular tolerance of zero as the same phase. Returns the elapsed time and state at that phase; phase is undefined at zero amplitude. **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.4 Signed axis burns and before/after trajectories

An impulse may be directed along any one of the three target RIC axes, or in a combination of all three. Its sign indicates the direction along the chosen axis. Let $`b`$ be the signed delta-v in km/s. The three axis commands below are alternatives, not successive burns.

<!-- @eq NMC-003 -->
```math
\Delta\mathbf u_R=(b,0,0)^T,\quad\Delta\mathbf u_I=(0,b,0)^T,\quad\Delta\mathbf u_C=(0,0,b)^T \tag{162}
```

**Implementation Reference — NMC-003, Equation (162).** `math/relative-motion/maneuvers.mjs::axisDeltaV` (lines 80–84). Creates a single-axis velocity increment. `applyAxisBurn` (lines 85–88 in the same file) applies Equation (103) and reconstructs both sets of RMOEs. **Status:** Confirmed Correct (stated mathematical and test scope).

To compare the relative path with and without an impulse, first propagate the initial state to burn time $`t_b`$ using the CW state-transition matrix. The position is unchanged at the impulse. Let $`\tau`$ be elapsed time since the burn, $`\mathbf s_b^-`$ and $`\mathbf s_b^+`$ the pre- and post-burn states, and $`\mathbf 0`$ a three-component zero vector. The two paths start from the same point but generally have different velocities. Sample each path at the same future times to compare them. A nonzero radial center causes the sampled path to drift; the drift-frozen geometric ellipse of Equation (117) must not be mistaken for the actual sampled path.

<!-- @eq NMC-004 -->
```math
\begin{aligned}\mathbf s_b^-&=\Phi(t_b)\mathbf s_0,\quad\mathbf s_b^+=\mathbf s_b^-+\begin{bmatrix}\mathbf 0\\\Delta\mathbf u\end{bmatrix}\\\mathbf s_{unburned}(\tau)&=\Phi(\tau)\mathbf s_b^-,\quad\mathbf s_{burned}(\tau)=\Phi(\tau)\mathbf s_b^+\end{aligned} \tag{163}
```

**Implementation Reference — NMC-004, Equation (163).** `math/relative-motion/maneuvers.mjs::planBurnAtTime` (lines 90–100). Returns both instantaneous RMOE sets and two six-component trajectories sampled on a shared time axis, using the equivalent modal solution (113) after the burn. `planBurnAtPhase` (lines 101–105 in the same file) first computes the burn time from Equation (161). **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.5 Inverse targeting: calculating the required delta-v

Instead of prescribing a burn, the operator may prescribe a desired radial center, in-track center, oscillation amplitude or phase. A single impulse cannot move the spacecraft to a different position. The desired relative orbit must pass through the current relative position at the burn time. This restriction determines which simultaneous changes can be made.

Write x, y and z for the instantaneous position components (km), and u, v and w for their rates (km/s). Define the new radial oscillator components A and B (km) so that A equals the new radial center minus x and B equals the new radial velocity divided by n. The equations for C and the in-plane phase then give the following relationships. If a radial center and C are specified, the required B may have either sign. Choose the sign closest to the original radial velocity to minimize the radial velocity increment for that fixed center. If an in-track center is prescribed, it fixes B directly; the specified C must agree. If a phase is prescribed, it fixes the oscillator direction. The phase cannot be defined when C is zero.

<!-- @eq NMC-005 -->
```math
\begin{aligned}A&=x_C^+-x,\quad B=u^+/n=(y-y_{C_0}^+)/2,\quad C^+=\sqrt{A^2+B^2}\\B&=\pm\sqrt{(C^+)^2-A^2},\quad (A,B)=C^+(\cos M_0^+,\sin M_0^+)\end{aligned} \tag{164}
```

**Implementation Reference — NMC-005, Equation (164).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 111–132). Uses the requested phase if supplied; otherwise holds the radial center at its original value unless specified. For amplitude-only changes, chooses the nearest admissible radial velocity. Rejects incompatible constraints rather than moving the position. **Status:** Confirmed Correct (stated mathematical and test scope).

The same idea applies to cross-track motion. The position z is fixed at the instant of the burn. Let W be the desired cross-track velocity divided by n (km). If only the amplitude is specified, choose the sign of W that is closest to the original cross-track velocity. If the desired phase is given, the specified amplitude and phase must reproduce the current cross-track position.

<!-- @eq NMC-006 -->
```math
W=w^+/n,\quad z_{\max}^+=\sqrt{z^2+W^2},\quad W=\pm\sqrt{(z_{\max}^+)^2-z^2},\quad (z,W)=z_{\max}^+(\sin\Delta M_0^+,\cos\Delta M_0^+) \tag{165}
```

**Implementation Reference — NMC-006, Equation (165).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 133–139). The square root requires the specified amplitude to be at least the magnitude of the present cross-track position, within the position tolerance. A prescribed phase constrains both components. **Status:** Confirmed Correct (stated mathematical and test scope).

Recover the new relative velocity from A, B, W and the desired radial center. Subtract the original relative velocity to obtain the three-dimensional impulse. The cost is its Euclidean magnitude. Recalculate the achieved RMOEs from the resulting state; the constraints must agree within the specified tolerance. The phase residual is measured as the chord distance between oscillator phase vectors (in km), rather than as an unscaled angle. A zero-amplitude phase may be requested as undefined. The tolerance is a numerical acceptance budget, not a statement of physical accuracy.

<!-- @eq NMC-007 -->
```math
\Delta\mathbf u=\begin{bmatrix}nB-u\\n(x_C^+-4x)/2-v\\nW-w\end{bmatrix},\qquad \Delta V=\|\Delta\mathbf u\| \tag{166}
```

**Implementation Reference — NMC-007, Equation (166).** `math/relative-motion/maneuvers.mjs::planNmcChange` (lines 140–150). Checks an optional delta-v limit and verifies the achieved modal constraints. The method chooses one admissible solution under the stated center and sign conventions; it is not a global fuel optimizer. `planNmcChangeAtTime` and `planNmcChangeAtPhase` (lines 195–204 in the same file) combine the inverse calculation with the timed trajectory preview. **Status:** Confirmed Correct (stated mathematical and test scope).

The quick maneuver rules in Equation (119) follow directly from these equations. They are useful for selecting a burn direction and estimating its size. The rules below use km and km/s, and K is a positive number of target revolutions.

| Desired change | Delta-v rule | Condition |
|---|---|---|
| Shift the in-track center | $`\Delta V_x=-n\Delta y_C/2`$ | Radial impulse; may also change C and phase |
| Change the in-plane amplitude | $`\Delta V_x=\sigma_x n\Delta C`$ | Front or back, with the radial center held fixed and no reversal of oscillator velocity |
| Raise or lower the radial center | $`\Delta V_y=n\Delta x_C/2`$ | In-track impulse; also changes drift and may change C and phase |
| Change accumulated in-track drift | $`\Delta V_y=-n\Delta y/(6\pi K)`$ | Delta-y is the desired change in the drift component over K revolutions, not the full instantaneous in-track position |
| Change cross-track amplitude | $`\Delta V_z=\sigma_z n\Delta z_{\max}`$ | Cross-track plane crossing, without reversing the chosen oscillator direction |

Here $`\sigma_x`$ and $`\sigma_z`$ are signs of the relevant oscillator velocities. If the amplitude is initially zero, either direction is possible and determines the new phase. The full targeting equations should be used when the desired changes are coupled or the burn is not at a principal phase. A burn that creates a nonzero radial center produces a drifting relative trajectory rather than a bounded NMC. A desired relative orbit that does not intersect the current position requires a coast to an intersection or a sequence of burns.

### 15.6 R-bar and V-bar hops

The R-bar is the target's radial axis and the V-bar is its in-track axis in the circular-reference model. A hop transfers the chase between positions on one of these axes. The path between the two positions generally leaves the axis. Specify the start state, signed destination distance from the target (km), and coast time (s). Use the position blocks of the CW state-transition matrix to calculate the departure velocity, then apply an impulse to reach that velocity. The arrival impulse is optional; if supplied it sets the desired arrival velocity. Zero arrival velocity does not produce a stationary radial perch away from the target: CW radial acceleration is nonzero there.

At a half orbital period, the sine of the coast angle is zero. The cross-track position at the end of a planar coast is then independent of the initial cross-track velocity. The full three-dimensional targeting system has no unique cross-track solution, but a planar solution can be selected by requiring zero departure cross-track velocity. The in-plane block must still be invertible. Let $`\vec{\rho}_d`$ be the desired final position, and $`\mathbf u_d`$ the departure velocity. The endpoint residual is measured in km. When the coast angle equals pi, the V-bar transfer between two positions on that axis has zero departure in-track velocity and radial velocity equal to minus n times the change in in-track position divided by four. An R-bar transfer from x to minus x has zero departure radial velocity and departure in-track velocity equal to minus twice n times x. These are consequences of the half-period STM, not additional assumptions about course burn conventions.

<!-- @eq NMC-008 -->
```math
\begin{aligned}\Phi_{rv,RI}\mathbf u_{d,RI}&=\vec{\rho}_{d,RI}-(\Phi_{rr}\vec{\rho}_0)_{RI},\quad u_{d,C}=0\quad\text{(planar coast)}\\\Delta\mathbf u_d&=\mathbf u_d-\mathbf u_0,\quad \varepsilon_r=\|\vec{\rho}(t_f)-\vec{\rho}_d\|\end{aligned} \tag{167}
```

**Implementation Reference — NMC-008, Equation (167).** `math/relative-motion/maneuvers.mjs::planBarHop` (lines 155–168). `planRBarHop` and `planVBarHop` (lines 169–170) select the destination axis. For nonsingular durations the usual three-dimensional solver is used; at a nonunique cross-track solution the planar branch selects zero departure cross-track velocity only when the starting cross-track position is zero. Rejects off-axis starts, singular in-plane systems and excessive endpoint residuals. A rejected singular system is not necessarily physically infeasible; a different duration or additional constraints may be required. **Status:** Confirmed Correct (stated mathematical and test scope).

The R-bar and V-bar planners return the departure and arrival states, the impulses, their times and total delta-v. A nonlinear replay of the planned burns can reveal errors caused by the assumptions of CW. The hop endpoint test does not establish safe passage around the target or continuous keep-out-zone clearance.

### 15.7 Nonlinear inertial orbit after a relative impulse

To determine the actual osculating orbit predicted by the selected force model, propagate the target and chase independently to the same burn epoch. A target-RIC impulse is a velocity difference vector; rotate it into ECI using the transpose of the target's RIC rotation matrix Q. No rotating-frame transport term is added to the impulse itself because the position and the frame are unchanged during the instantaneous burn. The transport term is still necessary when transforming the complete pre- and post-burn relative states (Equation (31)). Calculate the new orbital elements from the updated chase position and velocity. This works for any admissible three-dimensional impulse, not just a burn within the orbital plane. With perturbations present the osculating elements may continue changing during the subsequent coast.

<!-- @eq NMC-009 -->
```math
\mathbf r_{chase}^+=\mathbf r_{chase}^-,\qquad \mathbf v_{chase}^+=\mathbf v_{chase}^-+Q^T\Delta\mathbf u_{RIC} \tag{168}
```

**Implementation Reference — NMC-009, Equation (168).** `math/relative-motion/maneuvers.mjs::previewRelativeImpulse` (lines 174–192). Uses the actual target basis and simultaneous inertial states. Returns the exact Cartesian jump, pre- and post-burn orbital elements and relative states. Optional paired trajectories independently propagate the two chase states using the same force options and return individual state availability. Spacecraft mass and force parameters are held fixed for this preview; use the maneuver-execution and propulsion services when mass changes must be included. **Status:** Confirmed Correct (stated mathematical and test scope).

### 15.8 Specifying changes rather than final values

An operator may specify a signed increase or decrease in a characteristic instead of its final value. Let q denote any one of the six modal parameters, and $`\Delta q`$ its desired change in the same units as q. The desired value is the current value plus that change, evaluated at the burn epoch. A phase change cannot be defined relative to an undefined phase; specify a new amplitude and absolute phase instead. Apply the inverse constraints in Equations (164)–(166) to determine the impulse.

<!-- @eq NMC-010 -->
```math
q_{desired}=q^-+\Delta q \tag{169}
```

**Implementation Reference — NMC-010, Equation (169).** `math/relative-motion/maneuvers.mjs::planNmcDelta` (lines 206–215). Converts signed changes to absolute modal constraints and uses the same inverse targeting routine. The operator may first coast to a specified time or phase; all values must refer to that burn epoch. **Status:** Confirmed Correct (stated mathematical and test scope).

The CW trajectory and hop calculations have been compared with the independent matrix exponential of the CW differential equations and a separate planar linear-system solution. The nonlinear impulse is checked against the Cartesian velocity jump, a separate replay of the burn sequence, and independently integrated central-gravity-plus-J2 trajectories using DOP853. The independent relative velocities use the derivative of the RIC basis rather than its angular-velocity formula. These checks establish numerical agreement for the tested conditions; the CW approximation itself is limited to its circular-reference, small-relative-motion domain. For a spacecraft maneuver with a physical target, the actual propagated state and the required arrival tolerances determine whether the maneuver objective has been achieved.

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

## 18. Bound-orbit geometry and ideal mean Sun

These relationships support the geometrical and energy descriptions of unperturbed orbits and the idealized annual motion of the Sun.

### 18.1 Ellipse geometry

For a bound ellipse, the semimajor axis $`a`$ and semiminor axis $`b`$ are lengths in km, and the eccentricity $`e`$ is dimensionless with $`0\le e<1`$. The focus offset is $`ae`$, so the two apsidal distances are $`a\mp ae`$. The right triangle formed by the center, focus and minor-axis endpoint gives $`b^2=a^2-(ae)^2`$; the semilatus rectum is $`p=b^2/a`$.

<!-- @eq ELL-001 -->
```math
p=a(1-e^2),\qquad b=a\sqrt{1-e^2},\qquad r_p=a(1-e),\qquad r_a=a(1+e) \tag{202}
```

**Implementation Reference — ELL-001, Equation (202).** `math/orbital-elements/elements.mjs::ellipseGeometry` (lines 72–77). Signed eccentricity is also accepted for an apsis-referenced planar transfer; the physical apsidal distances then use the magnitude of eccentricity. **Status:** Confirmed Correct (stated test domain).

### 18.2 Focus-centered ellipse position

Eccentric anomaly $`E`$ parametrizes the centered ellipse. Subtract the center-to-focus displacement $`ae`$ in the periapsis direction to obtain the focus-centered point in the perifocal frame. Even increments of $`E`$ are useful for drawing smooth ellipses, but do not represent equal time intervals.

<!-- @eq ELL-002 -->
```math
\vec r_{PQW}=\begin{bmatrix}a(\cos E-e)\\ b\sin E\\0\end{bmatrix} \tag{203}
```

**Implementation Reference — ELL-002, Equation (203).** `math/orbital-elements/elements.mjs::ellipsePositionFromE` (lines 90–94). Bound elliptical geometry only. **Status:** Confirmed Correct (stated test domain).

### 18.3 Bound-orbit energy and speed

Substitute the bound-orbit semimajor axis relation into specific mechanical energy (Equations (39) and (42)), then solve for speed $`V`$ in km/s. The circular case has $`a=r`$, giving $`V_c`$. Specific energy $`\varepsilon`$ has units km²/s².

<!-- @eq ELL-003 -->
```math
\varepsilon=-\frac{\mu}{2a},\qquad V=\sqrt{\mu\left(\frac{2}{r}-\frac{1}{a}\right)},\qquad V_c=\sqrt{\frac{\mu}{r}} \tag{204}
```

**Implementation Reference — ELL-003, Equation (204).** `math/orbital-elements/elements.mjs::ellipseEnergy` (lines 116–120); `math/orbital-elements/elements.mjs::ellipticalSpeed` (lines 102–106); `math/orbital-elements/elements.mjs::circularSpeed` (lines 108–108). Two-body energy relation for bound orbits; not an energy conservation claim under drag or other nonconservative forces. **Status:** Confirmed Correct (stated test domain).

### 18.4 Uniform mean Sun direction

For the idealized mean Sun, elapsed time $`t`$ and year duration $`Y`$ are in seconds; longitude $`\ell`$ and obliquity $`\epsilon`$ are in radians. Longitude is zero at the March equinox. Rotate the ecliptic unit direction about the common x axis by obliquity to express it in equatorial axes.

<!-- @eq CEL-006 -->
```math
\ell=\frac{2\pi t}{Y},\qquad \hat s=Q_x(\epsilon)\begin{bmatrix}\cos\ell\\\sin\ell\\0\end{bmatrix} \tag{205}
```

**Implementation Reference — CEL-006, Equation (205).** `math/celestial/celestial.mjs::uniformSunDirection` (lines 59–63). Uniform longitude, fixed obliquity and equinox origin are educational approximations, not an epoch-dependent precision ephemeris. **Status:** Confirmed Correct (stated test domain).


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

## 20. Engineering application composition and final audit qualifications

The canonical library is independent of the website. Application adapters select models, units, time grids and display conventions. These relationships affect the engineering visualizations even when they are not alternative force laws. The following groups retain permanent equation identifiers and document additional application-level behavior. The independent application probes and their evidence are identified in [Verification](docs/VERIFICATION.md). Source references identify the current implementation and its registered hashes.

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

The numerical verification record includes both physical-profile regression suites, 74 strict scientific checks, independent reference generators, 90 long-arc records, 600 independent conic reconstructions and ten exact singular-reference cases. The corrected WGS-84 marker and ideal maneuver continuity have dedicated regression tests. The owner reported 15/15 automated offline pages on an earlier revision; raw browser output was not supplied. Individual browser inspection and hosted acceptance remain deferred. See [Verification](docs/VERIFICATION.md) and [Known limitations](docs/KNOWN_LIMITATIONS.md) for evidence, open findings and the scope of acceptance.

The canonical Sun and Moon series (Equations 80–81) retain their physical-accuracy/epoch limitations, independent of arithmetic verification. Relative-motion naming (Equation 127) is a heuristic. Fixed nominal GEO radius in the perturbation lesson is an approximation, not an exact profile-specific synchronous radius. The supplementary application audit below distinguishes equations, delegated calculations, display diagnostics and presentation geometry. Source inspection and registered references are not equivalent to independent runtime verification of every private branch.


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

**Implementation Reference — APP-018, Equation (226).** `app/relative-trajectory.mjs::coeAt` (lines 31–34); `app/relative-trajectory.mjs::sampleRelativeSats` (lines 127–135). Canonical anomaly solve and simultaneous state request; sampling policy source-inspected. **Status:** Confirmed Correct. Additional audited callers: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::rebuild` (lines 228–238).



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

**Implementation Reference — APP-020, Equation (228).** `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::updateCwChecks` (lines 547–582); `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::updateModelLabels` (lines 980–997). Thresholds are heuristics, not certified applicability or physical-distance bounds. Proximity bands are 0.002 and 0.01; drift or bend bands 0.1 and 1 km; height-ratio bands 0.0001 and 0.001. **Status:** Potential Concern. Additional audited callers: `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::rebuild` (lines 228–267); `tools/relative-frame/burn-sandbox/burn-sandbox.js::updateLive` (lines 261–273).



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


## 22. Source-first semantic review: replay, frame and display relationships

The following audit supplements the canonical derivations. Confirmed application discrepancies are identified rather than described as correct engineering behavior. No new physical constant or canonical algorithm is introduced.

### 22.1 Continuity of an ideal two-body maneuver

The Orbital Maneuvers tool is an ideal impulsive two-body visualizer. Its Hohmann planning equations (137)–(139) specify transfer velocities and time. The scene initializes the transfer satellite with the planned first-burn velocity and explicitly propagates it with Kepler for the fraction k of the half-period T. Here a_t is the transfer semimajor axis in km, μ is the selected profile's gravitational parameter in km³/s², and T is in seconds. The ideal opposite apsis is the same physical position as the end of this transfer, to numerical precision. At an instantaneous impulse the position is unchanged while the velocity changes by the planned impulse. Inclination-only and polar RAAN changes use ideal circle geometry. Combined maneuvers use the ideal transfer plane and the chosen ideal plane-change location. The page capability policy rejects Cowell and force settings even when they were stored by another tool; the transfer code also calls Kepler explicitly.

<!-- @eq APP-027 -->
```math
\begin{aligned}\mathbf r_{\rm transfer}(k)&=\mathrm{Kepler}(\mathbf r_1,\mathbf v_{t1},kT)_{r},\quad T=\pi\sqrt{a_t^3/\mu}\\\mathbf r(T^-)&=\mathbf r_{2,\rm ideal}=\mathbf r(T^+),\qquad \mathbf v(T^+)=\mathbf v(T^-)+\Delta\mathbf v\end{aligned} \tag{235}
```

**Implementation Reference — APP-027, Equation (235).** `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::transferPropagated` (lines 861–873); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::satelliteTransfer` (lines 875–887); `tools/inertial-frame/orbital-maneuvers/orbital-maneuvers-scene.js::satellitePlane` (lines 889–896); `app/tool-capabilities.mjs::TOOL_CAPABILITIES` (lines 7–21); `app/tool-capabilities.mjs::effectiveSettings` (lines 35–43); `app/tool-capabilities.mjs::permittedPatch` (lines 47–61). SEM-01: corrected by restricting the supported physical model; the scene draws the ideal post-burn geometry rather than a new independently propagated perturbed state. The numerical replay regression checks position continuity and transfer arrival speed for both profiles and raising/lowering orbits. **Status:** Confirmed Correct (ideal model; browser rendering deferred).

Historical counterexample (not a supported operating mode): under the earlier selectable Cowell model, a 7,000 km to 14,000 km equatorial Hohmann transfer with PD78 and J₂ only at epoch 2026-01-01 UTC arrived approximately 87.1428148 km away from the ideal apsis under OTC and 87.1425473 km under WGS-84. Those diagnostics remain archived as SEM-01. They explain the Kepler-only restriction, not an error in the canonical force model.

### 22.2 Physical impulses and curvilinear coordinate derivatives

The canonical transformations (104)–(109) use target radius r_t, chase radius P, relative longitude θ and latitude φ. A physical impulse expressed in the target rectilinear RIC basis changes velocity, not position. For curvilinear rates, let e_r, e_θ, e_φ be the spherical radial, unit longitude and unit latitude directions expressed in the same target basis. At fixed position and fixed target radius and radial rate during the impulse, differentiating the radius and angular arc coordinates gives the required increment below. The recorded Burn Sandbox before/after state instead adds the physical impulse directly to the three curvilinear rates. The exact inertial replay uses a physical vector addition; the two results diverge. For r_t=7,000 km, curvilinear position (0,100,50) km and zero rates, and impulse (0,0.01,0) km/s, Equation (236) gives θ=100/7000 rad and φ=50/7000 rad. Substituting the spherical direction components gives the rate increments (0.000142848639645,0.00999923469062,−0.00000102036477924) km/s. The recorded rates are (0,0.01,0) km/s. At a −10 km in-track perch the required radial-rate change is −0.0142857094 m/s; the recorded radial-rate change is zero. The numerical probe uses the canonical inverse and forward transformations independently of the controller phase logic.

<!-- @eq APP-028 -->
```math
\begin{aligned}\Delta\dot{\vec{\rho}}_{\rm recorded}&=\Delta\mathbf v_{RIC}\\\Delta\dot{\vec{\rho}}_{\rm required}&=\begin{bmatrix}\hat{\mathbf e}_r\cdot\Delta\mathbf v_{RIC}\\r_t(\hat{\mathbf e}_\theta\cdot\Delta\mathbf v_{RIC})/(P\cos\phi)\\r_t(\hat{\mathbf e}_\phi\cdot\Delta\mathbf v_{RIC})/P\end{bmatrix}\\\theta&=\rho_I/r_t,\quad\phi=\rho_C/r_t,\quad P=r_t+\rho_R\end{aligned} \tag{236}
```

**Implementation Reference — APP-028, Equation (236).** `tools/relative-frame/burn-sandbox/burn-sandbox.js::burnNow` (lines 376–395); `tools/relative-frame/burn-sandbox/burn-sandbox.js::exactChain` (lines 96–115); `tools/relative-frame/burn-sandbox/burn-sandbox.js::updateBeforeAfter` (lines 297–324); `math/relative-motion/exact.mjs::curvilinearFromRect` (lines 9–21); `math/relative-motion/exact.mjs::rectFromCurvilinear` (lines 22–33). SEM-02. The required Jacobian is derived from the existing canonical transformations, not implemented as a new controller equation. Use actual pre/post inertial states and convert both to the selected axes; use actual target basis for the physical impulse. The recorded chaseBefore/chaseAfter also treat curvilinear coordinates as rectilinear. Deferred at the owner’s direction until Burn Sandbox redevelopment; no implementation change made. **Status:** Confirmed Error (deferred).

### 22.3 Historical trajectory and transitional frame drawing

The frame observatory samples N trail points over the preceding time window W seconds. For each sample the normal trail uses the selected reference frame at that sample time and converts kilometers to Earth-radius units. The surface overlay uses a normalized radius of 1.004 Earth radii except near the origin. The animated frame transition rotates the historical inertial sample about the spin axis by a fraction s of Earth rotation since the sample, and about the current RIC cross-track axis by a fraction w of the nominal target mean motion n over the same interval. Q and b represent the current scene rotation and translation. These fractional rotations are a visual interpolation, not an exact historical RIC transform for eccentric or perturbed orbits. The exact final coordinate transform uses the appropriate basis rows and origin at the requested sample time.

<!-- @eq APP-029 -->
```math
\begin{aligned}t_j&=t-W(1-j/(N-1)),\quad j=0,\ldots,N-1\\\mathbf x_j&=Q(t_j)[\mathbf r(t_j)-\mathbf o(t_j)]/R_E\\\mathbf x_{j,\rm morph}&=Q(t)R_{\hat C(t)}(wn(t-t_j))R_z(s[\theta_E(t)-\theta_E(t_j)])\mathbf r(t_j)/R_E+\mathbf b(t)\end{aligned} \tag{237}
```

**Implementation Reference — APP-029, Equation (237).** `tools/frames-and-time/frame-observatory/frame-observatory.js::computeTrail` (lines 577–595); `tools/frames-and-time/frame-observatory/frame-observatory.js::computeFrameMorph` (lines 607–629); `tools/frames-and-time/frame-observatory/frame-observatory.js::frameTransform` (lines 690–705). Source-inspected. The intermediate morph is deliberately illustrative and not a physical frame transformation. Exact frame relations (33)–(37) remain separate; actual scene rendering not retested. **Status:** Optional Improvement.

### 22.4 Relative-motion initial phase adjustment

The start-phase selector changes the chase mean anomaly to a selected value M* (degrees) and compensates its argument of periapsis ω to preserve their sum modulo 360 degrees. The new true anomaly follows the Kepler mean-to-true mapping (120)–(121). This is an initial-condition edit, not a time propagation. For an eccentric orbit preserving ω+M does not generally preserve the inertial position, since true and mean anomaly are different.

<!-- @eq APP-030 -->
```math
\omega^{\prime}=\mathrm{wrap}_{360}(\omega+M-M^*),\qquad \nu^{\prime}=\nu(M^*,e),\qquad \omega^{\prime}+M^*\equiv\omega+M\pmod{360^\circ} \tag{238}
```

**Implementation Reference — APP-030, Equation (238).** `tools/relative-frame/relative-motion-explorer/relative-motion-explorer.js::bindSegmented` (lines 712–719). Source-inspected phase edit; no claim of identical Cartesian state for eccentric cases. **Status:** Confirmed Correct.

### 22.5 Inertial and carried relative trajectory drawings

Let B_j contain the sampled target radial, in-track and cross-track unit vectors as columns, r_T,j be target position in kilometers, ρ_j be the sampled rectilinear RIC position, and k the dimensionless relative magnification. The inertial drawing uses the target and basis at each historical sample. The carried drawing places every sample in the present target basis and position (subscript 0). Both then use the view rotation and length scaling of (232). Magnified trajectories and carried drawings are visualization representations, not physical inertial spacecraft trajectories.

<!-- @eq APP-031 -->
```math
\mathbf r_{j,\rm inertial}=\mathbf r_{T,j}+k B_j\vec{\rho}_j,\qquad \mathbf r_{j,\rm carried}=\mathbf r_{T,0}+k B_0\vec{\rho}_j \tag{239}
```

**Implementation Reference — APP-031, Equation (239).** `assets/rpo-views.js::inertialPoints` (lines 1438–1449); `assets/rpo-views.js::carriedPoints` (lines 1451–1460). Source-inspected composition of frame basis and translation. The carried drawing is not an independent orbit propagation. **Status:** Confirmed Correct.

### 22.6 Perturbations display thresholds

The drag phase label changes from circularizing to spiral decay at eccentricity 0.05. It is a descriptive cutoff, not a dynamical bifurcation. The J₂ node-rate display sets the secular rate to zero for an absolute cosine of inclination below 10⁻⁹; the perigee direction label is none within 0.05 degree of either critical inclination. The exact secular equations are unchanged. The critical inclination values are the lesson constants; the directional labels and zero thresholds are separate from propagation.

<!-- @eq APP-032 -->
```math
\begin{aligned}L_{\rm drag}&=\begin{cases}1&e>0.05\\2&e\le0.05\end{cases}\\\dot\Omega_{\rm display}&=\begin{cases}0&|\cos i|<10^{-9}\\(86400)(180/\pi)\dot\Omega&\text{otherwise}\end{cases}\\L_{\omega}&=\text{none}\quad\text{if }\min_j|i_{\rm deg}-i_{c,j}|\le0.05^\circ\end{aligned} \tag{240}
```

**Implementation Reference — APP-032, Equation (240).** `tools/inertial-frame/perturbations/perturbations-math.js::dragPhase` (lines 105–105); `tools/inertial-frame/perturbations/perturbations-math.js::j2Rates` (lines 113–118); `tools/inertial-frame/perturbations/perturbations-math.js::perigeeDirection` (lines 120–123). Source-inspected display labels. These empirical thresholds must not be interpreted as exact zeros of the underlying secular laws. **Status:** Optional Improvement.

### 22.7 Fixed nominal GEO reference in the equation sheet

The J₂,₂ equation sheet uses a fixed reference angular frequency n_g=0.0000729212 rad/s, defines an ideal circular reference radius from the active gravitational parameter, adds the simulated semimajor-axis offset Δa, and calculates the displayed period and speed. It is an explanatory reference sheet, not necessarily identical to the selected profile’s simulated GEO radius or spin. The displayed verbal equality uses a 0.05 km threshold. For Δa=0, the sheet has n=n_g by construction, independent of profile. The reference rate is hard-coded, not a new physical constant in the canonical library.

<!-- @eq APP-033 -->
```math
a_{\rm sheet}=(\mu/n_g^2)^{1/3}+\Delta a,\qquad n_{\rm sheet}=\sqrt{\mu/a_{\rm sheet}^3},\qquad T_{\rm sheet}=2\pi/n_{\rm sheet},\qquad v_{\rm sheet}=\sqrt{\mu/a_{\rm sheet}} \tag{241}
```

**Implementation Reference — APP-033, Equation (241).** `tools/inertial-frame/perturbations/perturbations.js::equations` (lines 1165–1180). Source-inspected. The explanatory sheet should explicitly distinguish its fixed nominal reference from the propagated active-profile model. **Status:** Potential Concern.
