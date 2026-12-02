# frames — Mathematical module guide

Source: `math/frames/frames.mjs`. Reference frames and position/velocity transformations.

## Mathematical responsibilities and inputs/outputs

Right-handed rotations, inertial/fixed coordinate and velocity transport, PQW orientation, and RIC axes defined by target position and angular momentum. Inputs r, v, a use km, km/s, km/s²; angles rad.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `rotationX`
- `rotationY`
- `rotationZ`
- `pqwToEciMatrix`
- `validateRotation`
- `rotatingState`
- `inertialState`
- `earthFrame`
- `eciToEcef`
- `ecefToEci`
- `ricBasis`
- `ricFrame`
- `relativeRic`
- `chaseFromRic`

## Assumptions and limitations

RIC requires nonzero radius and nonradial motion; perturbed RIC needs actual target acceleration. Rotation of a vector is not the same as transforming a velocity derivative.

## Dependencies

- `math/foundations/vectors.mjs`
- `math/time/time.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (29) — `FRM-004`: Elementary right-handed rotations
- Equation (30) — `FRM-005`: Perifocal to inertial rotation
- Equation (31) — `FRM-006`: Inertial to rotating state
- Equation (32) — `FRM-007`: Rotating to inertial state
- Equation (33) — `FRM-008`: Earth-fixed frame
- Equation (34) — `FRM-009`: RIC orthonormal basis
- Equation (35) — `FRM-010`: General RIC angular velocity
- Equation (36) — `FRM-011`: Inertial to relative RIC state
- Equation (37) — `FRM-012`: RIC relative state to chase inertial state
- Equation (49) — `FRM-013`: Proper rotation quality gate

## Verification

- `tests/frames-elements.test.js`

Run `node --test --test-concurrency=1 tests/frames-elements.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
