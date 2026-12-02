# Permanent architecture

This is the native ECMAScript module (ESM) architecture for Orbital Tools. Scientific equations have one intended authoritative home in `math/`. This migration retires the classic mathematical registration system, its generated bundle, and the global `OrbitMath` and `OrbitConstants` objects. It preserves the existing website presentation and current tool URLs. Historical URL redirects are intentionally removed. A mathematical correction or a new tool should not require changing the architecture.

## Dependency rule

`math/` has no dependency on `app/`, `tools/`, `study/`, `assets/`, the DOM or website preferences. Applications import the public `math/index.mjs` API and pass physical parameters explicitly. `app/` manages application state and composes scientific functions for existing page conventions. Tool-specific composition lives in each tool's own `*-math.js`, never in a generic lesson-model library. Rendering assets may consume results or application services, but do not own physical equations. Native imports share one module instance within a document; navigation between pages creates a new document. Shared preferences persist through browser storage.

## Repository map

| Directory/file | Role | Keep? |
|---|---|---|
| `math/` | Reusable, testable scientific algorithms and constant catalog | Required |
| `app/` | Shared application settings, loader, unit/format adaptation and trajectory policy | Required by current website, not by math engine |
| `tools/` | Individual feature folders following the website's navigation | Required |
| `study/` | Course exercises and problem generation; course-specific approximations | Required for study features |
| `assets/` | Shared styles, rendering and UI | Required by website |
| `tests/` | Regression, independent numerical references, browser and documentation checks | Development/verification only |
| `scripts/` | Dependency and image maintenance utilities | Optional at runtime |
| `vendor/` | Third-party dependencies and fonts; pinned Three.js module and license required for offline release | Required as used by pages |
| `docs/` | Permanent model, verification, deployment and limitations references; machine-readable traceability and generated reading copies | Required supporting documentation |
| `index.html`, `study-guides.html` | Website entry points | Required |
| `MATHEMATICS.md`, `MATHEMATICS.tex` | Authoritative engineering manuscript and synchronized formal LaTeX source | Required for verification |
| `CHANGELOG.md` | Technical baseline comparison and ongoing change history | Required |
| `AGENTS.md`, `CONTRIBUTING.md` | Development rules | Required for consistent contributions |
| `LICENSE` | Original license and attribution | Required |

## Scientific modules

| Path under `math/` | Function |
|---|---|
| `index.mjs` | Public named exports; no settings or side effects |
| `foundations/vectors.mjs` | Vector/matrix operations, angle wrapping and unit conversion |
| `foundations/numerics.mjs` | Numerical root solving and interpolation |
| `foundations/constants/shared.mjs` | Common physical data, atmospheric table, ephemeris coefficients and educational constants |
| `foundations/constants/profiles/otc.mjs` | Original OTC constant values |
| `foundations/constants/profiles/wgs84.mjs` | WGS84-based Earth values and documented supplementary EGM96 data |
| `foundations/constants/profiles.mjs` | Immutable profile registry, explicit lookup and validation |
| `time/time.mjs` | Julian date, sidereal angle and approximate solar/lunar ephemerides |
| `frames/frames.mjs` | ECI/ECEF, RIC and rotating-frame transformations |
| `orbital-elements/elements.mjs` | Orbital invariants, state/element conversion, conic geometry, energy and periods |
| `propagation/kepler.mjs` | Elliptical/universal two-body propagation and anomaly conversions |
| `propagation/integrators.mjs` | RK4 and PD78 numerical stages, tableau validation |
| `propagation/forces.mjs` | Gravity, drag, third-body and radiation-pressure accelerations |
| `propagation/cowell.mjs` | Cowell integration and prepared stepping |
| `propagation/propagate.mjs` | General-purpose propagation services, interpolation and directional caching |
| `relative-motion/cw.mjs` | CW differential equations, state transition and targeting |
| `relative-motion/exact.mjs` | Nonlinear relative states and curvilinear transformations |
| `relative-motion/rmoe.mjs` | RMOE geometry and element mappings |
| `relative-motion/maneuvers.mjs` | Relative impulsive targeting, periodic coasts and NMC plans |
| `maneuvers/maneuvers.mjs` | Inertial impulses, transfers, plane changes and phasing |
| `propulsion/propulsion.mjs` | Rocket equation, propellant use, thrust and duration |
| `ground-track/ground-track.mjs` | Ground tracks, geocentric latitude and longitude, node calculations |
| `celestial/celestial.mjs` | Mean solar/sidereal periods and Sun/Earth/Moon geometry |
| `secular/secular.mjs` | Averaged perturbation effects, SSO and GEO behavior |

Each module guide explains API, units, applicability and equation references. See `docs/module-registry.json` and `docs/traceability.json` for exact paths and tests.

## Application modules

| File in `app/` | Responsibility |
|---|---|
| `settings.mjs` | Selected profile, propagator/force settings, persistence and listeners |
| `tool-capabilities.mjs` | Declares and enforces the engineering options appropriate for each tool |
| `model-inputs.mjs` | Explicit imported collection of catalog and preferences for application model composition |
| `profile-cache.mjs` | Memoizes models per immutable profile |
| `load-page.mjs` | Loads existing presentation assets and native page entry points in required order |
| `orbit-units.mjs` | Canonical operations adapted to display units and typed-array conventions |
| `time-display.mjs` | Dates and angle formats needed by visualizations |
| `orbit-display.mjs` | Degree-based orbital-element inputs and output names |
| `two-body-display.mjs` | Existing display contract for canonical Kepler solutions |
| `force-inputs.mjs` | Constructs force configurations from settings and profiles |
| `cowell-service.mjs` | Prepared canonical Cowell stepper; application stop/return contracts |
| `trajectory.mjs` | Page trajectory sampling, caching, epoch and termination policy |
| `cw-display.mjs` | CW/RMOE degree conventions and display formats |
| `relative-trajectory.mjs` | Simultaneous trajectory requests and relative state composition |
| `relative-display.mjs` | Relative display conventions, editor candidates and model selection |

These are not interchangeable with the mathematical public API. Some existing service policies and course-specific approximations remain to be scientifically reconciled. Do not add competing general-purpose formulas here. Convert reusable scientific logic to a canonical function, verify independently, and trace it before replacing any remaining application-specific calculations.

## Tool folders

Each `index.html` is the existing page layout; its main `.js` is the controller (input/events/animation), its `*-math.js` composes canonical equations, and any `*-scene.js` handles rendering. The Relative Motion Explorer uses the shared relative services directly. The template is a starting point, not a deployed tool. Use native imports and keep composition next to its caller. Each folder's README describes its purpose. Shared rendering: `earth-scene.js` Earth/space objects; `earth-land.js` land geometry; `rpo-views.js` RIC views; `tool-kit.js` canvas/controls; `tex-render.js` equation display; `vendor.js` library loading; `orbit-settings-panel.js` model controls; CSS files define presentation. These are not independent scientific libraries.

## Constants and settings

Add a new profile in `math/foundations/constants/profiles/`, with stable ID, name, units, recorded value provenance and all required fields. Register it in `profiles.mjs`; do not modify existing profiles to add a course. The current settings panel derives choices from the catalog. Profiles are immutable, and canonical scientific functions receive required values explicitly. Existing practice pages intentionally use OTC Constants. No additional university profile is invented here. The profile system does not automatically make an Earth-specific force model applicable to another body.

## Removed infrastructure

The old classic `math/index.js`, `common.js`, `settings.js`, constant scripts, element/time/propagation/relative scripts, generated classic bundle and registration mechanism are retired. No `lesson-models.mjs` library remains. The test-only fixture in `tests/load-math.js` groups explicit imports for regression tests; it is not a browser interface. The 16 historical redirect pages in root `frames/`, `orbits/`, `rpo/`, `time/`, and `practice/` are removed by explicit approval; current tool and study routes remain. Historical records are preserved on the [archive branch](https://github.com/GNehls/Orbital-Tools-Development/tree/ef7d3a223844460188271109166cb11790ae9d92); they are not live dependencies.

## Acceptance and deferred work

The capability policy below enforces supported models. [Scientific acceptance](docs/SCIENTIFIC_ACCEPTANCE.md), [Verification](docs/VERIFICATION.md), and [Known limitations](docs/KNOWN_LIMITATIONS.md) govern qualification. Full hosted visual/interaction acceptance remains required before merging to `main`. Preserve existing UI layouts, styling, current tool URLs and mathematical model assumptions unless explicitly approved. Architecture is the stable target, not a claim that all future scientific work is finished.

## Scientific safeguards

Positive spherical exclusion radii trigger conservative Cowell trial refinement and interpolant checks; actual stopped time/state must not be replaced by requested time/state. The application uses this protection for drag-enabled Cowell trajectories. Course practice keeps the prescribed educational models. See [Verification](docs/VERIFICATION.md) for test scope and [Known limitations](docs/KNOWN_LIMITATIONS.md) for residual limitations. Tool-specific capability controls are enforced in `app/tool-capabilities.mjs`; local Three.js is pinned and verified by `scripts/fetch_vendor.py`.

## Future configurable educational mathematical models

Constants and mathematical model selection are independent. `otc` (OTC Constants) is the current default physical-constant profile, not the identifier for a course syllabus or an equation variant. Preserve the existing practice methods by default.

Future course/instructor/learner customization must use explicit, immutable, versioned model configurations, with a stable model ID and revision, supported equations or named canonical algorithm variants, explicit constant profile, assumptions, units, rounding, grading tolerances, and supported input domain. Reuse canonical functions in `math/`; when two legitimate equations differ, implement and test separately named alternatives in the appropriate subsystem instead of overwriting an existing formula or making it depend on global UI preferences. Do not execute arbitrary user-provided JavaScript. A future equation editor would require a restricted, validated expression representation or reviewed named algorithms.

The existing practice binding permits explicit constant injection, but the default practice problem scripts capture their selected solver and grading conventions. Future customization requires passing a validated model context into problem generation, solution steps, answers, grading and visualization together; those consumers must use the same revision. Persist the model/constant IDs and revisions with a generated problem, and include them in cache keys. Do not silently change an already generated problem when preferences change. Test equivalence to the default course and independently verify every new variant within its own stated assumptions. This is an extension contract, not an implemented user-facing editor or model selector.


## Engineering and educational model boundary

All standalone visualization tools use engineering mathematics from `math/`. Valid analytical approximations (CW, averaged J2, ideal mean Sun, analytical transfers) remain engineering models with explicitly limited assumptions; an approximate model is not automatically a course model. The engineering settings store applies the route capability policy in `app/tool-capabilities.mjs` before returning effective settings or accepting edits/shared links. It preserves unrelated requested site preferences. New tools must opt in to supported capabilities. A tool may combine an analytical plan with separately identified numerical replay, but the replay does not validate the plan's assumptions or guarantee a successful maneuver.

Practice and test-preparation applications are educational consumers. The current OTC educational model is independent of engineering settings, and practice imports the constant catalog directly. Future course models may select separately validated equation variants and constant sets. Course-bound visualizations within practice follow that educational model, not the standalone engineering tool settings. Do not import `study/` into standalone engineering tools or use course selections to change engineering functions. All share the canonical mathematical library, without duplicating identical equations.

`MATHEMATICS.md` and its generated engineering HTML/LaTeX/PDF reading copies cover engineering equations only. Shared engineering equations remain even if originally introduced by practice work. Educational-only methods, grading and custom equations are not required in the engineering report. Preserve permanent IDs; equation display numbers must be continuous within each manuscript. The educational series uses E-prefixed numbers independent of the engineering series; the separate `docs/EDUCATIONAL_MATHEMATICS.md` retains previously documented OTC-specific relationships. `docs/traceability.json` explicitly distinguishes the two scopes. See the supported-model table below and [Scientific acceptance](docs/SCIENTIFIC_ACCEPTANCE.md).

## Supported tool options

| Tool | Engineering model and assumptions | Propagation controls | Relative controls |
|---|---|---|---|
| Frame Observatory | Inertial and rotating axes, actual state velocities; spherical rotating Earth and approximate celestial geometry | Kepler or Cowell; supported force settings under Cowell | Fixed physical rectilinear RIC frame, not a CW trajectory selector |
| Solar/Sidereal Day | Uniform mean-Sun geometry, mean solar day and tropical year; not a precision apparent-Sun ephemeris | None; profile-independent | None |
| Orbit Equation | Bound conic geometry, inverse-square gravity and vis-viva | Two-body only | None |
| Mechanical Energy | Bound central two-body motion; energy curves and trajectory use the same assumptions | Two-body only | None |
| Orbital Elements | Fixed Keplerian classical-element geometry and state conversion; singular angles follow canonical conventions | Kepler two-body only | None |
| Ground Track | Fixed two-body orbital plane and spherical Earth, uniform/profile Earth rate; start-date orientation uses the existing GMST model | Two-body only | None |
| Orbital Maneuvers | Ideal analytical impulsive plans and Keplerian playback within each maneuver's circular/apsis/plane assumptions | Kepler two-body only | None |
| Inertial Rendezvous | Ideal circular coplanar transfer/phasing plans; actual replay and residuals under Cowell. Worked-example geometry no longer overrides the selected physical constants | Kepler or Cowell replay; no guarantee of successful perturbed arrival | None |
| Perturbations | Explicit secular, averaged, empirical and magnitude-estimate models with their own assumptions; not general Cowell trajectories | None | None |
| Sun-Synchronous | Circular averaged J2 nodal model and mean Sun; feasible inclination must exist | None | None |
| Relative Motion Explorer | CW linear model on circular target and small separation, or nonlinear difference of independently propagated states | Kepler for CW; Kepler or Cowell for exact difference | CW or exact; rectilinear CW, rectilinear/curvilinear exact; optional labeled CW comparison |
| Burn Sandbox | CW impulsive planning on circular reference, or nonlinear replay under selected engineering forces; no automatic nonlinear guidance guarantee | Kepler for CW; Kepler or Cowell for exact difference | Same as explorer |
| Template | Must explicitly declare applicable equations and capability policy before becoming a tool | None by default | None |

OTC and WGS84 remain selectable in profile-dependent engineering tools. Only the existing supported RK4 and PD78 solvers and visible force settings are exposed; the existing hidden J3/J4 and old solver preference policy is unchanged. The mathematical API itself retains its documented force capability. The controls do not imply that every possible force-model combination is suitable for a real mission. Existing dynamic CW input guards and tool input limits remain. Approximate engineering models are retained when they are physically meaningful under stated assumptions; the engineering/education boundary is about selection and intended scope, not fidelity alone.

## Permanent documentation map

| Path | Ownership |
|---|---|
| `docs/EDUCATIONAL_MATHEMATICS.md` | Educational-only equation reference |
| `docs/SCIENTIFIC_ACCEPTANCE.md` | Required scientific release gates and finite numerical budgets |
| `docs/VERIFICATION.md` | Reproducible tests, evidence provenance and results |
| `docs/KNOWN_LIMITATIONS.md` | Open scientific and application findings |
| `docs/DEPLOYMENT.md` | Static hosting, dependencies and browser inspection |
| `docs/module-registry.json` | Scientific module registry and declared dependencies |
| `docs/traceability.json` | Permanent equation IDs, exact source locations/hashes, test links and statuses |
| `docs/mathematics/` | Generated chapter Markdown and static HTML at stable public URLs |

Build scripts live under `scripts/`; never edit generated reading copies directly. Detailed past audit reports, transient evidence and migration manifests are archived rather than mixed with live architecture. Keep the archive revision immutable.

## Adding a new visualization

1. Identify the physical model, reference frame, units, supported domain and failure conditions before implementing the scene. Locate the existing canonical functions using `math/index.mjs`, the module guides and `docs/module-registry.json`.
2. If an equation is genuinely new, add it to the matching scientific subsystem, with explicit physical inputs and no DOM/settings dependency. Independently verify it, add a permanent equation ID and implementation reference, and update `MATHEMATICS.md`, `MATHEMATICS.tex`, `docs/traceability.json` and the module registry. Maintain continuous display numbering separately in each manuscript.
3. Start from `tools/_template/tool-template/`. Keep page HTML, controller, tool-local mathematical composition and scene code separate where useful. Use `app/` for settings, time/units, force construction and trajectory services. Do not copy general equations into a scene or controller.
4. Declare the new route in `app/tool-capabilities.mjs`; restrict settings to the actual physical model. Keep unsupported preferences from influencing the tool, including when restoring shared links.
5. Bind visualization coordinates and readouts to the same computed states. Distinguish true frames, ideal plans, numerical replays and illustrative geometry. Three.js is a renderer, not the physics engine.
6. Add reference tests for the new math and input boundaries, application checks for model selection and numerical readouts, and representative browser interactions. Run the documented checks and inspect the scene manually. Update the tool README, navigation, mathematical documentation and changelog.
