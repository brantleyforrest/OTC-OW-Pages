# vectors — Mathematical module guide

Source: `math/foundations/vectors.mjs`. Vector, matrix and angle operations.

## Mathematical responsibilities and inputs/outputs

Three-component Cartesian vectors and ordinary matrices; vector arithmetic is independent of frame but operands must share a frame and compatible units.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `vector3`
- `finite`
- `dot`
- `cross`
- `norm`
- `unit`
- `add`
- `subtract`
- `scale`
- `matVec`
- `transpose`
- `matMul`
- `determinant`
- `D2R`
- `radians`
- `degrees`
- `wrapPositive`
- `wrapSigned`
- `wrap360`
- `wrap180`
- `wrapPi`

## Assumptions and limitations

Vector normalization requires a nonzero finite vector. Angle wrappers use their documented principal intervals; radians are used internally.

## Dependencies



## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (11) — `ANG-001`: Angular units
- Equation (12) — `ANG-002`: Positive angular wrap
- Equation (13) — `ANG-003`: Signed angular wrap
- Equation (7) — `MAT-001`: Matrix-vector product
- Equation (8) — `MAT-002`: Transpose
- Equation (9) — `MAT-003`: Matrix-matrix product
- Equation (10) — `MAT-004`: Determinant
- Equation (1) — `VEC-001`: Dot product
- Equation (2) — `VEC-002`: Cross product
- Equation (3) — `VEC-003`: Euclidean magnitude
- Equation (4) — `VEC-004`: Scaled unit vector
- Equation (5) — `VEC-005`: Vector sum and difference
- Equation (6) — `VEC-006`: Scalar multiplication

## Verification

- `tests/foundations.test.js`

Run `node --test --test-concurrency=1 tests/foundations.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
