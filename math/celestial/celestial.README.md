# celestial — Mathematical module guide

Source: `math/celestial/celestial.mjs`. Solar/lunar geometry, mean periods and position-provider interface.

## Mathematical responsibilities and inputs/outputs

Evaluate approximate solar/lunar position series at explicit epochs; translate between Earth, Sun and Earth–Moon barycenter origins and rotate to Earth-fixed coordinates. Compute phase and period geometry.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `solarSiderealPeriods`
- `synodicPeriod`
- `separationAngle`
- `lunarPhaseGeometry`
- `sunEarthMoonGeometry`
- `sampleSunEarthMoon`

## Assumptions and limitations

Not a coupled three-body solver or precision ephemeris. Mean period relations are idealized, and illumination alone does not determine an eclipse.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/propagation/forces.mjs`
- `math/time/time.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (174) — `CEL-001`: Mean solar and sidereal periods
- Equation (175) — `CEL-002`: Relative alignment period
- Equation (176) — `CEL-003`: Lunar illumination and longitude offset
- Equation (177) — `CEL-004`: Celestial origin translations
- Equation (178) — `CEL-005`: Earth-fixed celestial positions

## Verification

- `tests/supplementary.test.js`

Run `node --test --test-concurrency=1 tests/supplementary.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.

`synodicPeriod` evaluates the equivalent period ratio without subtracting reciprocal rates; equal periods have no finite repeat interval.
