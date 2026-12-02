# propagate — Mathematical module guide

Source: `math/propagation/propagate.mjs`. State requests, interpolation, cache and termination.

## Mathematical responsibilities and inputs/outputs

Select Kepler or Cowell, maintain independent forward/backward samples, interpolate position and velocity, and report actual/requested time, acceleration and stop status.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `trajectorySampleStep`
- `sampleBracket`
- `createPropagationService`
- `propagateState`

## Assumptions and limitations

Do not treat a last-valid state as the requested state. Spherical termination and sampled accuracy have finite resolution; the Cowell guard checks the numerical interpolant and may conservatively stop; rigorous ODE enclosure and exact collision/eclipses remain unsupported.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/numerics.mjs`
- `math/foundations/vectors.mjs`
- `math/orbital-elements/elements.mjs`
- `math/propagation/cowell.mjs`
- `math/propagation/forces.mjs`
- `math/propagation/kepler.mjs`
- `math/time/time.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (87) — `SVC-001`: Local trajectory sampling interval
- Equation (88) — `SVC-002`: Signed-time sample bracket
- Equation (89) — `SVC-003`: Absolute state epoch
- Equation (90) — `SVC-004`: Periapsis screening for spherical exclusion
- Equation (91) — `SVC-005`: Conservative speed bound outside sphere
- Equation (92) — `SVC-006`: Signed propagation interval
- Equation (93) — `SVC-007`: Conservative analytical surface step
- Equation (94) — `SVC-008`: Physical acceleration at interpolated state

## Verification

- `tests/propagation-services.test.js`

Run `node --test --test-concurrency=1 tests/propagation-services.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
