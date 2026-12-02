# maneuvers — Mathematical module guide

Source: `math/relative-motion/maneuvers.mjs`. Relative maneuver design and execution.

## Mathematical responsibilities and inputs/outputs

CW waypoint, NMC and hop targeting, timed impulses in target RIC, trajectory preview and nonlinear maneuver replay. Delta-v in km/s; phase in rad; time in seconds.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `planCwLeg`
- `planCwWaypoints`
- `planRmoeImpulse`
- `periodicCwWaypoints`
- `forcedCwCircle`
- `teardropCwHold`
- `executeRelativeManeuvers`
- `axisDeltaV`
- `applyAxisBurn`
- `planBurnAtTime`
- `planBurnAtPhase`
- `planNmcChange`
- `planRBarHop`
- `planVBarHop`
- `previewRelativeImpulse`
- `planNmcChangeAtTime`
- `planNmcChangeAtPhase`
- `planNmcDelta`

## Assumptions and limitations

A single impulse cannot change position. Singular targeting, incompatible constraints or insufficient budget must be rejected. No global optimality or continuous keep-out-zone guarantee.

## Dependencies

- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/maneuvers/maneuvers.mjs`
- `math/propagation/propagate.mjs`
- `math/relative-motion/cw.mjs`
- `math/relative-motion/exact.mjs`
- `math/relative-motion/rmoe.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (162) — `NMC-003`: Single-axis impulse
- Equation (163) — `NMC-004`: Timed CW burn and paired trajectories
- Equation (164) — `NMC-005`: Inverse in-plane oscillator constraints
- Equation (165) — `NMC-006`: Inverse cross-track oscillator constraints
- Equation (166) — `NMC-007`: Velocity recovery and impulse cost
- Equation (167) — `NMC-008`: Constrained planar bar-hop targeting
- Equation (168) — `NMC-009`: Nonlinear timed relative impulse
- Equation (169) — `NMC-010`: Signed modal parameter changes
- Equation (150) — `RMV-001`: CW waypoint departure and arrival burns
- Equation (151) — `RMV-002`: Multi-waypoint time and impulse cost
- Equation (152) — `RMV-003`: RMOE transition impulse
- Equation (153) — `RMV-004`: Periodic waypoint velocity closure
- Equation (154) — `RMV-005`: Forced circle waypoint geometry
- Equation (155) — `RMV-006`: Single-waypoint periodic hold
- Equation (156) — `RMV-007`: Target-RIC execution and achieved relative state

## Verification

- `tests/nmc-targeting.test.js`

Run `node --test --test-concurrency=1 tests/nmc-targeting.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
