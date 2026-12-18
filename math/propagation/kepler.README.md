# kepler — Mathematical module guide

Source: `math/propagation/kepler.mjs`. Analytical Kepler propagation.

## Mathematical responsibilities and inputs/outputs

Analytical two-body propagation using elliptical anomaly or universal variables; r in km, v in km/s, dt in seconds and mu in km³/s². Returns propagated states and convergence metadata.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `stumpff`
- `propagateElliptical`
- `propagateUniversal`
- `propagateKepler`
- `solveEllipticAnomaly(M,e)` — radians; signed mean anomaly with complete revolutions restored, for 0 ≤ e < 1
- `ellipticEccentricFromTrue(nu,e)` — principal eccentric anomaly, radians
- `ellipticMeanFromTrue(nu,e)` — principal mean anomaly, radians
- `ellipticTrueFromEccentric(E,e)` — true anomaly modulo a revolution, radians

## Assumptions and limitations

Elliptical solver requires bound nonradial motion. Universal variables handle open conics and radial motion only before collision. No perturbations; finite precision and convergence limits apply.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (50) — `KEP-003`: Initial-state scaling and energy
- Equation (51) — `KEP-004`: Signed bound period reduction
- Equation (52) — `KEP-005`: Stable anomaly difference series
- Equation (53) — `KEP-006`: Near-zero Stumpff series
- Equation (54) — `KEP-007`: Stumpff closed forms
- Equation (55) — `KEP-008`: Safeguarded Newton root acceptance
- Equation (56) — `KEP-009`: Radial flight time
- Equation (57) — `KEP-010`: Radial collision guard
- Equation (58) — `KEP-011`: Initial eccentric anomaly components
- Equation (59) — `KEP-012`: Elliptical difference-form root
- Equation (60) — `KEP-013`: Elliptical Lagrange coefficients
- Equation (61) — `KEP-014`: Lagrange state reconstruction
- Equation (62) — `KEP-015`: Universal time equation and derivative
- Equation (63) — `KEP-016`: Universal Lagrange coefficients
- Equation (64) — `KEP-017`: Radial anomaly bracket cap
- Equation (65) — `KEP-018`: Kepler method selection

- Equation (120) — `RMO-009`: True anomaly to mean anomaly
- Equation (121) — `RMO-010`: Mean anomaly to true anomaly

## Verification

- `tests/kepler.test.js`
- `tests/orbital-closure.test.js`
- `tests/remaining-integration.test.js`

Run `node --test --test-concurrency=1 tests/kepler.test.js tests/orbital-closure.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
