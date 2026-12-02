[Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-02.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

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

[Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-02.md)
