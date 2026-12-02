[Previous chapter](chapter-04.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-06.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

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

[Previous chapter](chapter-04.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-06.md)
