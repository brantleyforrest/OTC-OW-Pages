# rmoe — Mathematical module guide

Source: `math/relative-motion/rmoe.mjs`. Relative motion elements and course mapping.

## Mathematical responsibilities and inputs/outputs

Convert between instantaneous relative states and CW relative-orbit center, amplitudes and phases; sample motion and compute phase times and course COE approximations.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `orbitalPlaneAngle`: Robust plane angle from dot and cross products of normals. NMC-001, Equation (160).

- `rmoeFromState`
- `stateFromRmoe`
- `rmoeAt`
- `driftRate`
- `sampleCwTrajectory`
- `nmcLoop`
- `timeToPhase`
- `rmoeBurnRules`
- `classifyRelativeMotion`
- `rmoeFromCoes`
- `coesFromRmoe`
- `boundaryTable`
- `coeDifference`
- `coeFromDifference`
- `chaseOrbitCharacteristics`
- `nextNmcPhase`

## Assumptions and limitations

Bounded NMC requires zero radial-center offset; zero oscillation amplitude makes phase undefined. COE mapping is first-order and intended for nearby, nearly circular orbits.

## Dependencies

- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/propagation/kepler.mjs`
- `math/relative-motion/cw.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (160) — `NMC-001`: Chase-element NMC characteristics
- Equation (161) — `NMC-002`: Time to selected phase
- Equation (112) — `RMO-001`: CW modal parameters from state
- Equation (113) — `RMO-002`: CW modal propagation
- Equation (114) — `RMO-003`: Advance modal epoch
- Equation (115) — `RMO-004`: Modal drift rates
- Equation (116) — `RMO-005`: Modal trajectory sampling
- Equation (117) — `RMO-006`: Natural-motion geometric loop
- Equation (118) — `RMO-007`: Time to phase
- Equation (119) — `RMO-008`: Phase-specific CW burn rules
- Equation (120) — `RMO-009`: True anomaly to mean anomaly (delegated to Kepler module)
- Equation (121) — `RMO-010`: Mean anomaly to true anomaly (delegated to Kepler module)
- Equation (122) — `RMO-011`: Course in-plane COE-to-RMOE mapping
- Equation (123) — `RMO-012`: Course cross-track COE-to-RMOE mapping
- Equation (124) — `RMO-013`: Inverse cross-track course mapping
- Equation (125) — `RMO-014`: Inverse in-plane course mapping
- Equation (126) — `RMO-015`: Modal boundary positions and rates
- Equation (127) — `RMO-016`: Motion naming tolerance
- Equation (128) — `RMO-017`: Element differences
- Equation (129) — `RMO-018`: Reconstruct elements from differences

## Verification

- `tests/nmc-targeting.test.js`
- `tests/remaining-integration.test.js`

Run `node --test --test-concurrency=1 tests/nmc-targeting.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
