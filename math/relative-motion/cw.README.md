# cw — Mathematical module guide

Source: `math/relative-motion/cw.mjs`. CW state transition and targeting.

## Mathematical responsibilities and inputs/outputs

Linear differential equations of relative motion for a circular target; six rectilinear RIC components [x,y,z,xdot,ydot,zdot], km and km/s, n in rad/s and t in seconds.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `relativeState6`
- `validateMeanMotion`
- `circularMeanMotion`
- `cwDerivative`
- `cwStm`
- `cwPropagate`
- `cwTransferVelocity`
- `applyRelativeBurn`

## Assumptions and limitations

Small relative separation, unperturbed circular target and coast; singular endpoint targeting requires additional constraints or alternate time.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (95) — `CW-001`: Circular reference mean motion
- Equation (96) — `CW-002`: CW differential equations
- Equation (97) — `CW-003`: Stable trigonometric evaluation
- Equation (98) — `CW-004`: CW position STM blocks
- Equation (99) — `CW-005`: CW velocity STM blocks
- Equation (100) — `CW-006`: State transition
- Equation (101) — `CW-007`: Targeting equation
- Equation (102) — `CW-008`: In-plane and cross-track velocity solution
- Equation (103) — `CW-009`: Impulsive relative velocity update

## Verification

- `tests/relative-dynamics.test.js`

Run `node --test --test-concurrency=1 tests/relative-dynamics.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
