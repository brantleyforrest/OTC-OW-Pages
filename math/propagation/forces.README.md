# forces — Mathematical module guide

Source: `math/propagation/forces.mjs`. Earth force models and approximate ephemerides.

## Mathematical responsibilities and inputs/outputs

Point-mass gravity plus optional Earth J2/J3/J4, C22/S22, drag, third-body Sun/Moon gravity and radiation pressure. Return total acceleration in km/s² at an explicit epoch.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `centralAcceleration`
- `zonalAcceleration`
- `sectoralAcceleration`
- `atmosphericDensity`
- `dragAcceleration`
- `thirdBodyAcceleration`
- `inCylindricalShadow`
- `radiationAcceleration`
- `approximateSun`
- `approximateMoon`
- `forceIds`
- `createAcceleration`

## Assumptions and limitations

Earth-specific approximations require compatible Earth constants. Atmosphere, ephemerides and cylindrical eclipse models are educational approximations. Singular distances and invalid spacecraft parameters are rejected.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`
- `math/time/time.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (71) — `FOR-001`: Central gravitational acceleration
- Equation (72) — `FOR-002`: Legendre polynomials and their derivatives
- Equation (73) — `FOR-003`: Zonal gravitational acceleration
- Equation (74) — `FOR-004`: Sectoral gravity acceleration
- Equation (75) — `FOR-005`: Piecewise exponential density
- Equation (76) — `FOR-006`: Atmospheric drag acceleration
- Equation (77) — `FOR-007`: Third-body differential gravity
- Equation (78) — `FOR-008`: Cylindrical shadow condition
- Equation (79) — `FOR-009`: Solar radiation pressure acceleration
- Equation (80) — `FOR-010`: Approximate Sun ephemeris
- Equation (81) — `FOR-011`: Approximate Moon ephemeris
- Equation (82) — `FOR-012`: Total acceleration

## Verification

- `tests/cowell-integration.test.js`

Run `node --test --test-concurrency=1 tests/cowell-integration.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
