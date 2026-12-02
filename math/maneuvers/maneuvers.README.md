# maneuvers — Mathematical module guide

Source: `math/maneuvers/maneuvers.mjs`. Inertial maneuvers, transfer and phasing plans.

## Mathematical responsibilities and inputs/outputs

Cartesian impulses in ECI or RIC, Gauss first-order element sensitivity, intersecting-orbit targeting, plane changes, Hohmann, phasing, and timed burn execution with arrival residuals.

Use the explicit function signatures in the source for the required input fields and options. Unless a name or documentation states otherwise, the engine uses km, km/s, seconds, radians and km³/s² for mu; absolute epochs use POSIX milliseconds. Output arrays follow the input frame unless a transformation explicitly changes it.

## Public functions and constants

- `circularRendezvousTiming`: Stable differential circular mean motion and phase; no achieved-arrival certification. MAN-021, Equation (208).

- `applyImpulse`
- `gaussVariation`
- `targetOrbitImpulse`
- `planeChangeImpulse`
- `combinedBurnMagnitude`
- `hohmannTransfer`
- `coplanarRendezvous`
- `coorbitalPhasing`
- `executeManeuvers`
- `rendezvousResidual`
- `planHohmann`
- `planCircularRendezvous`
- `planCoorbitalPhasing`
- `planGaussImpulse`

## Assumptions and limitations

Position is continuous across impulses. Gauss equations are local approximations with classical singularities. Transfer assumptions must hold; achieved arrival is independently evaluated, not assumed.

## Dependencies

- `math/foundations/constants/profiles.mjs`
- `math/foundations/numerics.mjs`
- `math/foundations/vectors.mjs`
- `math/frames/frames.mjs`
- `math/orbital-elements/elements.mjs`
- `math/propagation/propagate.mjs`
- `math/propulsion/propulsion.mjs`

## Mathematical references

See root `MATHEMATICS.md` for derivations, variable definitions, and exact source ranges; `docs/traceability.json` is the equation-to-code index.

- Equation (131) — `MAN-001`: Arbitrary impulsive velocity change
- Equation (132) — `MAN-002`: Exact changes in orbital invariants
- Equation (133) — `MAN-003`: Gauss changes in size and shape
- Equation (134) — `MAN-004`: Gauss changes in angular elements
- Equation (135) — `MAN-005`: Target orbit impulse
- Equation (136) — `MAN-006`: General plane change velocity
- Equation (137) — `MAN-007`: Combined speed and direction change
- Equation (138) — `MAN-008`: Hohmann geometry, speeds and time
- Equation (139) — `MAN-009`: Signed Hohmann impulses and cost
- Equation (140) — `MAN-010`: Coplanar circular rendezvous timing
- Equation (141) — `MAN-011`: Co-orbital phasing geometry
- Equation (142) — `MAN-012`: Co-orbital phasing burn cost
- Equation (143) — `MAN-013`: Chronological maneuver execution
- Equation (144) — `MAN-014`: Rendezvous residual and acceptance
- Equation (145) — `MAN-015`: Area-to-mass update
- Equation (146) — `MAN-016`: Vector Hohmann and combined plane change plan
- Equation (147) — `MAN-017`: Initial phase from inertial states
- Equation (148) — `MAN-018`: Vector phasing impulses
- Equation (149) — `MAN-019`: Inverse Gauss maneuver design

## Verification

- `tests/maneuvers.test.js`

Run `node --test --test-concurrency=1 tests/maneuvers.test.js` from the repository root. Passing cases establish evidence within their documented domains, not universal accuracy.
