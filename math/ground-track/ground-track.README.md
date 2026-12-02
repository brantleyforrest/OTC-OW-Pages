# ground-track — Mathematical module guide

Source: `math/ground-track/ground-track.mjs`. Geocentric Earth-fixed ground tracks and node timing.

## Mathematical responsibilities and inputs/outputs

Rotate ECI position to Earth-fixed coordinates, calculate spherical latitude/longitude, node crossings and track samples.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `eccentricityFromQuarterAnomalyTime`: Validated course bracket; boundary tolerance 1e-10 times period, with 60 bisections. EDU-006, Equation (200).

- `groundTrackPoint`
- `uniformEarthAngle`
- `groundTrackNodes`
- `groundTrackLongitudeShift`
- `sampleGroundTrack`

## Assumptions and limitations

Spherical geocentric latitude is not geodetic latitude. Node times use bound conic geometry; uniform rotation is a separate teaching convention.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/propagation/kepler.mjs`
- `math/propagation/propagate.mjs`
- `math/time/time.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (170) — `GND-001`: Spherical sub-satellite coordinates
- Equation (171) — `GND-002`: Uniform rotation
- Equation (172) — `GND-003`: Elliptical node geometry and times
- Equation (173) — `GND-004`: Ground track displacement

## Verification

- `tests/supplementary.test.js`

Run `node --test --test-concurrency=1 tests/supplementary.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
