# integrators — Mathematical module guide

Source: `math/propagation/integrators.mjs`. RK4 and PD78 stages and error control.

## Mathematical responsibilities and inputs/outputs

General explicit RK stages for the fourth-order RK4 and embedded Prince–Dormand 8(7) tableaus. Derivative callback returns rates in units consistent with the supplied state and time.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `TABLEAUS`
- `rkStep`
- `errorRatio`
- `stepFactor`

## Assumptions and limitations

RK4 is fixed-step; PD78 uses an embedded local error estimate. An error estimate is not a global error guarantee. No physical equations or event detection in this layer.

## Dependencies

- `math/foundations/vectors.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (67) — `INT-003`: Runge–Kutta stages
- Equation (68) — `INT-004`: Runge–Kutta output and embedded difference
- Equation (69) — `INT-005`: Component-scaled local error
- Equation (70) — `INT-006`: PD78 step factor

## Verification

- `tests/cowell-integration.test.js`

Run `node --test --test-concurrency=1 tests/cowell-integration.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
