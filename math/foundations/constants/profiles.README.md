# profiles — Mathematical module guide

Source: `math/foundations/constants/profiles.mjs`. Frozen constant profiles and gravitational parameter validation.

## Mathematical responsibilities and inputs/outputs

Explicit frozen OTC and WGS84-labeled model constants; select a profile by ID or pass a positive gravitational parameter.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `constants`
- `getProfile`
- `validateMu`

## Assumptions and limitations

The WGS84 label does not imply a complete gravity or geodetic model. Keep SI physical parameters distinct from km-based dynamics.

## Dependencies

- `math/foundations/constants/profiles/otc.mjs`
- `math/foundations/constants/profiles/wgs84.mjs`
- `math/foundations/constants/shared.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

Configuration; no numbered equation is implemented directly.

## Verification

- `tests/foundations.test.js`

Run `node --test --test-concurrency=1 tests/foundations.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
