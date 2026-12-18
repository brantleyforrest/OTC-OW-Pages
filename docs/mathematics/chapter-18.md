[Previous chapter](chapter-17.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-19.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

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

[Previous chapter](chapter-17.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-19.md)
