# Authoritative scientific engine

Native ECMAScript modules, no DOM or application state. Import named functions from `index.mjs`; supply physical constants explicitly. See [MATHEMATICS.md](../MATHEMATICS.md) for equations and [ARCHITECTURE.md](../ARCHITECTURE.md) for ownership.


| Path under `math/` | Function |
|---|---|
| `index.mjs` | Public named exports; no settings or side effects |
| `foundations/vectors.mjs` | Vector/matrix operations, angle wrapping and unit conversion |
| `foundations/numerics.mjs` | Numerical root solving and interpolation |
| `foundations/constants/shared.mjs` | Common physical data, atmospheric table, ephemeris coefficients and educational constants |
| `foundations/constants/profiles/otc.mjs` | Original OTC constant values |
| `foundations/constants/profiles/wgs84.mjs` | WGS84-based Earth values and documented supplementary EGM96 data |
| `foundations/constants/profiles.mjs` | Immutable profile registry, explicit lookup and validation |
| `time/time.mjs` | Julian date, sidereal angle and approximate solar/lunar ephemerides |
| `frames/frames.mjs` | ECI/ECEF, RIC and rotating-frame transformations |
| `orbital-elements/elements.mjs` | Orbital invariants, state/element conversion, conic geometry, energy and periods |
| `propagation/kepler.mjs` | Elliptical/universal two-body propagation and anomaly conversions |
| `propagation/integrators.mjs` | RK4 and PD78 numerical stages, tableau validation |
| `propagation/forces.mjs` | Gravity, drag, third-body and radiation-pressure accelerations |
| `propagation/cowell.mjs` | Cowell integration and prepared stepping |
| `propagation/propagate.mjs` | General-purpose propagation services, interpolation and directional caching |
| `relative-motion/cw.mjs` | CW differential equations, state transition and targeting |
| `relative-motion/exact.mjs` | Nonlinear relative states and curvilinear transformations |
| `relative-motion/rmoe.mjs` | RMOE geometry and element mappings |
| `relative-motion/maneuvers.mjs` | Relative impulsive targeting, periodic coasts and NMC plans |
| `maneuvers/maneuvers.mjs` | Inertial impulses, transfers, plane changes and phasing |
| `propulsion/propulsion.mjs` | Rocket equation, propellant use, thrust and duration |
| `ground-track/ground-track.mjs` | Ground tracks, geocentric latitude and longitude, node calculations |
| `celestial/celestial.mjs` | Mean solar/sidereal periods and Sun/Earth/Moon geometry |
| `secular/secular.mjs` | Averaged perturbation effects, SSO and GEO behavior |

Each module guide explains API, units, applicability and equation references. See `docs/module-registry.json` and `docs/traceability.json` for exact paths and tests.


The engineering manuscript covers general-purpose engineering relationships. Educational-only variants (for example, ignition-mass burn-duration approximations) are scoped separately; their pre-existing equation IDs are preserved in `docs/EDUCATIONAL_MATHEMATICS.md` and `docs/traceability.json`.
