# Scientific acceptance policy

## Release objective

The astrodynamics mathematical engine has been independently verified and validated against documented mathematical models, supported operating domains and quantitative numerical acceptance criteria. Scientific assumptions, implementation references, verification evidence and known limitations are fully documented.

Use this claim only after the relevant release gates are satisfied, with the tested revision, model scopes and evidence identified. This is not universal correctness or certification. Independent means a mathematical or numerical reference constructed separately from the implementation being tested; it does not require an outside reviewer.

## Required evidence

- Bidirectional semantic equation coverage: every substantive implemented engineering scientific relationship has an identified documented equation and source location; every claimed implemented equation has a verified implementation.
- Supported domains, model assumptions, units, singularities, input rejection and quantitative acceptance criteria for each scientific capability. Establish accuracy budgets before acceptance runs; distinguish numerical error from model fidelity.
- Independent analytical solutions, invariants, dimensional checks, independent numerical calculations and reproducible fixtures as appropriate. Verify convergence, boundary behavior, randomized cases and accumulation of error. External software and data are optional when they materially improve validation; no mandatory authoritative equation-source search or independent human scientific peer review. Retain existing source provenance, licenses and relevant references.
- All confirmed defects resolved, acceptance tests passed without weakening criteria, and known residual limitations documented with evidence and scope. Preserve OTC Constants values and deliberate educational approximations.
- Model-appropriate tool configuration, integration checks, actual interaction and visual acceptance, reproducible results tied to the release revision, and reconciled engineering Markdown/HTML/LaTeX/PDF and source traceability. Educational variants require model-specific tests and reproducible answers, but need not appear in the engineering manuscript.

## Finite numerical acceptance budgets

The budgets below apply to specified sampled domains; do not interpret them as guarantees for arbitrary inputs, intervals, force combinations or measured mission accuracy. Use stricter existing tests where applicable. Establish new budgets before running new cases.

| Capability | Acceptance scenario and metric |
|---|---|
| Vector, time and frame operations | Existing independent algebra/time fixtures; ECI/rotating-frame round trips on finite Earth-orbit states and valid nondegenerate bases: position ≤ 1 mm, velocity ≤ 1 μm/s; no precision Earth-orientation claim |
| Orbital elements | Cartesian–elements–Cartesian reconstruction for nondegenerate conics and canonical singularity branches; same round-trip targets; compare physical state, not undefined angles |
| Analytical propagation | Bound test orbits (a=7000, 10000, 26600 km; e=0, 0.25, 0.74 respectively, exterior periapsis), signed times and independent high-precision references: position ≤ 1 mm over one revolution; characterize up to 1000 revolutions. Additional near-parabolic, hyperbolic and radial cases use independent bounded-interval references and applicable surface guards |
| Cowell integration | Same unperturbed bound cases, existing RK4 step policy and PD78 defaults: position ≤ 1 cm over one orbit; ≤ 1 m over 100 tested orbits; PD78 circular 1000-orbit case ≤ 10 m; do not generalize to other settings or force models. Verify RK4/PD78 order, adaptive tolerance sensitivity and rejection. Report invariant and phase errors |
| Force models | Existing pointwise independent force fixtures, signs and units; compare matched central+J2 trajectories against independent DOP853 at specified max step. Existing ten-orbit 2 s benchmark is a baseline, not a bound on model fidelity. Quantify each force combination's numerical error separately |
| Relative motion | CW versus independent matrix exponential within stated small-separation linear model: target 1 μm position and 1 μm/s velocity for specified short-arc fixtures; distinguish CW approximation error from numerical error against exact motion. Verify nondegenerate rotating-frame transformation round trips and singular targeting rejection |
| Maneuver and propulsion | Analytical impulse magnitudes against independent closed forms: target 1 μm/s on defined well-conditioned ideal cases; compare propagated arrival position/velocity rather than imposing coincidence. Verify mass/units/feasibility and explicit ideal-vs-finite-burn assumptions |
| Ground track, celestial, secular models | Independent calculations of the same idealized angle/rate equations; compare wrapped angular differences and domain boundaries. Establish per-model angular/rate budgets on the exact time ranges and inputs before acceptance runs; no external precision ephemeris requirement |
| Surface and cache | Existing exact-node, signed-time and surface tests; report actual terminal state/time, interpolation safeguards and limitations. No rigorous physical collision-time certification |
| Educational models | Fixed-seed 900-record equivalence and independent grading checks; any deliberate future model revision has its own fixtures, equation choices, constants, units and grading policy |

See [Verification](VERIFICATION.md) for recorded results and reproducible commands; [Known limitations](KNOWN_LIMITATIONS.md) tracks the remaining semantic review and browser/hosted release gates. Preserve the full scope of scientific validation despite repository consolidation. The known Burn Sandbox defect remains deferred by the owner and is not a passing acceptance assertion.
