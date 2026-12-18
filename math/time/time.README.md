# time — Mathematical module guide

Source: `math/time/time.mjs`. Explicit epoch, Julian date and simplified Earth rotation.

## Mathematical responsibilities and inputs/outputs

Convert explicit epochs to POSIX milliseconds and Julian dates, with optional UT1−UTC offset in seconds; compute mean sidereal rotation and its rate.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `epochMilliseconds`
- `julianDate`
- `earthRotation`
- `advanceUniformAngle` — uniform, unwrapped angle in radians from initial angle, rate (rad/s) and elapsed seconds.

## Assumptions and limitations

Simplified astronomical model: no leap-second, precession, nutation or polar-motion transformations. No ambient clock input.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (25) — `TIM-001`: Julian date from explicit epoch
- Equation (26) — `TIM-002`: Days and centuries from J2000
- Equation (27) — `TIM-003`: GMST angle
- Equation (28) — `TIM-004`: GMST angular rate
- Equation (171) — `GND-002`: uniform angle advance

## Verification

- `tests/frames-elements.test.js`

Run `node --test --test-concurrency=1 tests/frames-elements.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
