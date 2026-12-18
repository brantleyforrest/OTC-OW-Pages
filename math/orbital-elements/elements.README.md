# elements — Mathematical module guide

Source: `math/orbital-elements/elements.mjs`. Osculating conic invariants and classical elements.

## Mathematical responsibilities and inputs/outputs

Compute specific energy, angular momentum, eccentricity, conic classification and classical elements from Cartesian state; reconstruct using semilatus rectum p in km.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `semimajorAxisFromPeriod`: Inverse two-body period relation. EDU-001, Equation (198).

- `orbitalInvariants`
- `angleAbout`
- `elementsFromState`
- `stateFromElements`

## Assumptions and limitations

Classical angles can be undefined at circular, equatorial or radial states; use precision `canonical` reconstruction values where defined. `displayCanonical` preserves caller-selected circular/equatorial display conventions; its snapped geometry is approximate. No valid angular reconstruction for radial motion; reject nonphysical conic branches.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (38) — `COE-001`: Specific angular momentum
- Equation (39) — `COE-002`: Specific mechanical energy
- Equation (40) — `COE-003`: Eccentricity vector and magnitude
- Equation (41) — `COE-004`: Semilatus rectum
- Equation (42) — `COE-005`: Energy scale, conic classification and semimajor axis
- Equation (43) — `COE-006`: Oriented angle
- Equation (44) — `COE-007`: Node vector and inclination
- Equation (45) — `COE-008`: Classical angle extraction
- Equation (46) — `COE-009`: Polar radius and perifocal position
- Equation (47) — `COE-010`: Perifocal velocity
- Equation (48) — `COE-011`: Inertial reconstruction

## Verification

- `tests/frames-elements.test.js`

Run `node --test --test-concurrency=1 tests/frames-elements.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.

`apsisSpeed(kind,r,e,mu)` and `reciprocalSemimajorAxis(r,v,mu)` implement Equation (199). The former is restricted to bound ellipses and accepts `perigee` or `apogee`; the latter is signed (km⁻¹) and does not require a bound orbit.
