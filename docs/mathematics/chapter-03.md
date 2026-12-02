[Previous chapter](chapter-02.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-04.md)

<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->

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

[Previous chapter](chapter-02.md) · [Contents](README.md) · [Complete manuscript](../../MATHEMATICS.md) · [Next chapter](chapter-04.md)
