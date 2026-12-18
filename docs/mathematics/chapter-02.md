[Previous chapter](chapter-01.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-03.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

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

[Previous chapter](chapter-01.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-03.md)
