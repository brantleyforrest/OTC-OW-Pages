# secular — Mathematical module guide

Source: `math/secular/secular.mjs`. Orbit-averaged perturbations and educational GEO models.

## Mathematical responsibilities and inputs/outputs

Orbit-averaged J2/drag, Sun-synchronous geometry, GEO longitude dynamics, simplified SRP and stationkeeping estimates. Distinguish averaged rates from instantaneous force accelerations.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `secularJ2Rates`
- `sunSynchronousInclination`
- `nodeMeanLocalTime`
- `ellipseFromApsisAltitudes`
- `averagedDragRates`
- `averagedDecayHistory`
- `geoLongitudeModel`
- `advanceGeoLongitude`
- `completeEllipticK`
- `geoLibrationPeriod`
- `inclinedGeoPoint`
- `solarPressureEccentricity`
- `tidalAccelerationScale`
- `geoTiltLesson`
- `geosynchronousRadius`
- `apoapsisLatitude`
- `perturbationMagnitudeEstimates`
- `dragHeatProxy`
- `geoStationkeepingLesson`

## Assumptions and limitations

Models use the stated small-perturbation/averaging assumptions; Earth-specific inputs and numerical quadrature bounds matter. GEO teaching estimates are not operational maneuver budgets.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`
- `math/propagation/forces.mjs`
- `math/propagation/integrators.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (179) — `SEC-001`: First-order secular J2 rates
- Equation (180) — `SEC-002`: Sun-synchronous inclination
- Equation (181) — `SEC-003`: Local mean solar time of nodes
- Equation (182) — `SEC-004`: Ellipse from apsis altitudes
- Equation (183) — `SEC-005`: Midpoint orbit-averaged drag
- Equation (184) — `SEC-006`: Averaged decay step
- Equation (185) — `SEC-007`: Near-GEO longitudinal dynamics
- Equation (186) — `SEC-008`: Scalar longitude integration
- Equation (187) — `SEC-009`: Complete elliptic integral
- Equation (188) — `SEC-010`: Longitude libration period
- Equation (189) — `SEC-011`: Inclined circular geosynchronous track
- Equation (190) — `SEC-012`: Simplified SRP eccentricity vector
- Equation (191) — `SEC-013`: Leading third-body tidal scale
- Equation (192) — `SEC-014`: Prescribed GEO tilt lesson
- Equation (193) — `SEC-015`: Geosynchronous circular radius
- Equation (194) — `SEC-016`: Apoapsis latitude
- Equation (195) — `SEC-017`: Characteristic acceleration scales
- Equation (196) — `SEC-018`: Drag visualization index
- Equation (197) — `SEC-019`: Prescribed stationkeeping budget

## Verification

- `tests/supplementary.test.js`

Run `node --test --test-concurrency=1 tests/supplementary.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
