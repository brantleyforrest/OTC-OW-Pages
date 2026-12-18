# numerics — Mathematical module guide

Source: `math/foundations/numerics.mjs`. Root solving, interpolation and linear systems.

## Mathematical responsibilities and inputs/outputs

Scalar root solving on a sign-changing bracket, quintic interpolation using endpoint position/velocity/acceleration, and pivoted linear solves.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `exteriorHermiteSegment`: Sufficient convex-hull exterior test for the quintic Hermite interpolant, not the exact ODE. EVT-001, Equation (206).

- `solveBracketed`
- `quinticHermite`
- `solveLinear`

## Assumptions and limitations

Root solver requires a continuous function and bracket. Interpolation requires distinct node times and is not an orbital propagator. Singular/ill-conditioned systems require a diagnostic.

## Dependencies

- `math/foundations/vectors.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (14) — `NUM-001`: Bisection midpoint
- Equation (15) — `NUM-002`: Root acceptance
- Equation (16) — `NUM-003`: Normalized interpolation time
- Equation (17) — `NUM-004`: Hermite coefficients
- Equation (18) — `NUM-005`: Interpolated kinematics
- Equation (19) — `NUM-006`: Scaled pivot selection
- Equation (20) — `NUM-007`: Gaussian elimination
- Equation (21) — `NUM-008`: Back substitution

## Verification

- `tests/foundations.test.js`

Run `node --test --test-concurrency=1 tests/foundations.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
