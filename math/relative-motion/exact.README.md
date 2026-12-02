# exact — Mathematical module guide

Source: `math/relative-motion/exact.mjs`. Simultaneous nonlinear relative states.

## Mathematical responsibilities and inputs/outputs

Propagate target and chase independently, then transform simultaneous states to rectilinear or curvilinear RIC. CW service reconstructs inertial display state from a circular reference.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `curvilinearFromRect`
- `rectFromCurvilinear`
- `relativeAt`
- `chaseInitialFromRelative`
- `createRelativeMotionService`
- `createCwMotionService`

## Assumptions and limitations

Nonlinear service requires valid synchronized states and target acceleration. Curvilinear angles have branch/pole singularities. CW service does not represent nonlinear chase dynamics.

## Dependencies

- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/orbital-elements/elements.mjs`
- `math/propagation/propagate.mjs`
- `math/relative-motion/cw.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (130) — `CW-010`: CW prediction and inertial reconstruction
- Equation (104) — `REL-001`: Earth-centered chase position in RIC
- Equation (105) — `REL-002`: Curvilinear angles and radius rate
- Equation (106) — `REL-003`: Curvilinear angle rates
- Equation (107) — `REL-004`: Curvilinear position and velocity
- Equation (108) — `REL-005`: Recover spherical variables
- Equation (109) — `REL-006`: Spherical direction and inverse rectilinear state
- Equation (110) — `REL-007`: Simultaneous relative-state evaluation and range
- Equation (111) — `REL-008`: Construct inertial chase initial state

## Verification

- `tests/relative-dynamics.test.js`

Run `node --test --test-concurrency=1 tests/relative-dynamics.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
