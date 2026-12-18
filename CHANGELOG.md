# Mathematical and architectural changelog

## Baseline and scope

This is the initial technical comparison of the original `main` branch and the native-module development architecture, followed by an ongoing change history. It is intended for maintainers and AI-assisted development. Read `ARCHITECTURE.md` for the current contract, `MATHEMATICS.md` for the equations, `docs/traceability.json` for exact source ranges and hashes, `docs/VERIFICATION.md` for evidence, and `docs/KNOWN_LIMITATIONS.md` for open findings.

| Revision | Git commit | Role |
|---|---|---|
| Original `main` | `d3d379463dbcb34b2259e2d157be26b779547509` | Comparison baseline; existing live architecture |
| Development immediately before permanent cleanup | `ef7d3a223844460188271109166cb11790ae9d92` | Tested ideal two-body maneuver scope, equilibrium correction and continuously numbered reference |
| Permanent development architecture | Commit containing this document | Same runtime mathematics as pre-cleanup development; consolidated permanent documentation and verification infrastructure |

The [complete archived development tree](https://github.com/GNehls/Orbital-Tools-Development/tree/ef7d3a223844460188271109166cb11790ae9d92) is also reachable through `archive/pre-permanent-cleanup`. It preserves earlier manifests, intermediate reports, raw logs and review ledgers. The exact initial comparison is [main to archived development](https://github.com/GNehls/Orbital-Tools-Development/compare/d3d379463dbcb34b2259e2d157be26b779547509...ef7d3a223844460188271109166cb11790ae9d92). Direct recursive Git tree comparison found 456 tracked files on main and 639 on archived development: 234 identical paths/blobs, 110 changed at the same path, 295 added paths and 112 removed paths. Moves count as additions/removals in that path-level comparison. The final cleaned tree contains 385 tracked files: 265 archived/removed paths, 11 new paths (including renamed permanent assets) and 20 modified paths compared with the 639-file pre-cleanup revision. No scientific or application runtime file was modified.

This comparison distinguishes actual implementation changes, reuse of equivalent equations, deliberate domain restrictions, and scientific verification. It is not a claim that every expression in the controller/scene code has been exhaustively audited. Previous corrections already present in the original main revision are not counted as newly introduced changes merely because they appear in historical reports.

## Architecture transformation

| Responsibility | Main baseline | Permanent development |
|---|---|---|
| Mathematical API | `math/index.js` assembles classic scripts, registers `globalThis.OrbitMath` and depends on load order. `math/index.mjs` provides a parallel portable engine not yet the production website entry. | `math/index.mjs` is the single native ESM public entry; production tools import canonical functions or explicit app services. No production `OrbitMath` or `OrbitConstants` globals or generated classic bridge. |
| Ownership | Flat portable modules plus classic duplicate implementations and settings in `math/`. | Scientific subsystems under `math/`; explicit model inputs; no DOM, UI preferences or application dependencies in canonical math. |
| Constants | `math/constants/{shared,course,wgs84}.js` populate a mutable registration object; `math/constants/profiles.mjs` is generated from classic values. | `math/foundations/constants/` holds authoritative immutable catalog, shared data and explicit profile modules. OTC renamed from `course` to `otc` without changing its numeric physical constants; WGS-84 retained. |
| Application configuration | `math/settings.js`, ambient active constants and selected propagation model; classic math reads settings. | `app/settings.mjs`, `tool-capabilities.mjs`, `model-inputs.mjs`, `profile-cache.mjs`; requested preferences separated from effective route settings; explicit physical inputs. |
| State propagation/display | Classic `propagate.js`, `cowell.js`, `rpo.js` expose global wrappers; tool-local formulas coexist with portable equivalents. | `app/trajectory.mjs`, `cowell-service.mjs`, `relative-trajectory.mjs`, `relative-display.mjs` compose canonical algorithms; unit/format adapters in `orbit-units.mjs`, `orbit-display.mjs`, `two-body-display.mjs`, `cw-display.mjs`, `time-display.mjs`; force configuration in `force-inputs.mjs`. Application and canonical service sampling policies remain distinct. |
| Website initialization | Each page lists classic scripts in dependency order. | `app/load-page.mjs` loads declared native module/classic presentation dependencies in order; controllers import mathematical services directly. Cache-busting metadata and dynamic loading retained. |
| Tool-local ownership | Page scripts obtain lesson sections from global registries. | Each `tools/.../` folder owns its HTML, controller, tool-local mathematical composition and optional scene; the Relative Motion Explorer directly consumes shared relative services. No generic lesson-model registry. |
| Study | `math/practice-common.js` plus course problem math and registries. | `study/practice-common.js` and the existing practice composition scripts consume canonical functions with explicit educational context; engineering preferences do not determine course answers. |
| Rendering | Shared assets, local fonts/KaTeX, Three.js fallback. | Same shared rendering responsibilities; pinned Three.js r170 / 0.170.0 and MIT license now committed and byte-verified. Local-first loader retains recovery fallback; offline acceptance rejects network access. |
| Verification | `_tests/`, classic/portable bridge, original archive and migration evidence. | `tests/` with canonical/application/profile/reference and browser suites; test-only `load-math.js` adapts legacy-shaped test interfaces to native imports. Old migration-only manifest/bridge demonstrations are retired and archived; current source-hash and module-contract tests remain. |
| Documentation | Combined numbered mathematical manuscript, flat module guides, historical reports. | Engineering manuscript plus independent education reference, adjacent subsystem/module guides, machine-readable registry and traceability, regenerated chapter/HTML/LaTeX views, one changelog, verification and limitations registers. |
| Deployment | Native static site already has current tool routes plus 16 historical redirects. | Static HTTP site; current `tools/` and `study/` URLs unchanged. Previously approved legacy redirects under `frames/`, `orbits/`, `rpo/`, `time/`, `practice/` removed before cleanup. No additional public route removal during cleanup. No runtime build/server required. |

### Scientific module path mapping

Each destination is an authoritative scientific subsystem; adjacent `.README.md` guides follow the module. Unchanged paths can still contain mathematical or implementation corrections described below.

| Main portable module | Current portable module |
|---|---|
| `math/index.mjs` | `math/index.mjs` |
| `math/vectors.mjs` | `math/foundations/vectors.mjs` |
| `math/numerics.mjs` | `math/foundations/numerics.mjs` |
| `math/constants/profiles.mjs` | `math/foundations/constants/profiles.mjs`, `shared.mjs`, `profiles/otc.mjs`, `profiles/wgs84.mjs` (in that directory) |
| `math/time.mjs` | `math/time/time.mjs` |
| `math/frames.mjs` | `math/frames/frames.mjs` |
| `math/elements.mjs` | `math/orbital-elements/elements.mjs` |
| `math/propagation/kepler.mjs` | same path |
| `math/propagation/integrators.mjs` | same path |
| `math/propagation/forces.mjs` | same path |
| `math/propagation/cowell.mjs` | same path |
| `math/propagation/propagate.mjs` | same path |
| `math/relative-motion/cw.mjs` | same path |
| `math/relative-motion/exact.mjs` | same path |
| `math/relative-motion/rmoe.mjs` | same path |
| `math/relative-motion/maneuvers.mjs` | same path |
| `math/maneuvers.mjs` | `math/maneuvers/maneuvers.mjs` |
| `math/propulsion.mjs` | `math/propulsion/propulsion.mjs` |
| `math/ground-track.mjs` | `math/ground-track/ground-track.mjs` |
| `math/celestial.mjs` | `math/celestial/celestial.mjs` |
| `math/secular.mjs` | `math/secular/secular.mjs` |

### Retired classic source mapping

| Retired source | Replacement ownership |
|---|---|
| `math/index.js` | native `math/index.mjs`; `app/load-page.mjs` for page dependencies |
| `math/common.js` | `math/foundations/`, `app/orbit-units.mjs`, canonical anomaly/element functions |
| `math/settings.js` | `app/settings.mjs`, `app/tool-capabilities.mjs` |
| `math/constants/shared.js`, `course.js`, `wgs84.js` | immutable scientific catalog above |
| `math/time.js`, `math/elements.js` | canonical time/frames/elements and application adapters |
| `math/propagation/solvers.js` | canonical integrator tableaux, only RK4 and PD78 supported |
| `math/propagation/kepler.js`, `cowell.js`, `perturbations.js`, `propagate.js` | canonical `kepler.mjs`, `cowell.mjs`, `forces.mjs`, `propagate.mjs`; app force/trajectory composition |
| `math/relative-motion/cw.js`, `exact.js`, `rpo.js` | canonical relative-motion subsystem and app CW/relative services |
| `math/practice-common.js` | `study/practice-common.js`, explicit educational callers |

## Mathematical changes by subsystem

The main portable engine already implemented many scientific models. In development those models became the production source of truth, with consolidation, boundary corrections and numerical robustness improvements. Unless specified below, moving a module or switching a caller to the canonical API is not a new physical equation. Permanent equation IDs are authoritative; the current engineering equation numbers are listed in `MATHEMATICS.md` and machine-readable traceability. Equation ranges below identify current report sections; historical numbering belongs to the archive.

### Foundations, physical constants and units

- `math/foundations/vectors.mjs`: finite 3-vector and finite-result checks; robust `Math.hypot` norm; scaled unit-vector normalization rather than division by an unscaled norm; finite arithmetic checks for vector addition/subtraction/scaling. Existing dot/cross and matrix conventions preserved. See VEC/MAT/ANG families, Chapter 1. Canonical units km, km/s, seconds, radians; display adapters convert to degrees and SI where necessary.
- `math/foundations/numerics.mjs`: retained bracketed root solver, quintic Hermite interpolation and scaled pivoting; added `exteriorHermiteSegment` (EVT family, Chapter 19), a sufficient convex-hull certificate for exterior *interpolants*. Projects six Bezier control points onto the initial radial direction with a roundoff margin; rejects uncertain segments for refinement, does not prove exact ODE collision time.
- Constants: original `course` and current `otc` share μ=398600.44 km³/s², R=6378.137 km, J2=0.00108263, ω=7.2921e-5 rad/s, g0=9.81 m/s², J22=1.8e-6 and phase −15°. WGS-84 retains μ=398600.4418, R=6378.137, J2=0.00108262668, ω=7.292115e-5, g0=9.80665 and derives J22/phase from the shared C22/S22 coefficients. `verify-constant-profiles.js` checks the frozen reference catalog. The old stored `course` choice falls back to the OTC default; unrelated valid saved preferences are retained. Physical profiles are not equation-model selectors.

### Epochs, frames and orbital elements

- `math/time/time.mjs`: retained Julian date and simplified Greenwich mean sidereal time (GMST) model; computes the 360-degree daily part separately from the residual linear coefficient, reducing cancellation; added `advanceUniformAngle` for explicit unwrapped uniform rotation. No precision UT1/EOP or full precession/nutation claim. `app/time-display.mjs` owns display/time conversions. See Chapters 5–6, TIM/FRM families.
- `math/frames/frames.mjs`: production PQW/ECI, ECI/ECEF and RIC transforms use canonical operations, including rotating-frame velocity transport and RIC frame rate with cross-track acceleration when available. Added `perifocalBasis`, `inPlaneVector`, and `circularOrbitGeometry`; reject nonpositive radius and inclination outside [0,π]. Fixed-plane r/v-only RIC basis is a limited model; exact RIC rotation is not simply a constant angular rate. Some physical corrections were already present in main portable or classic code; the principal change is a single canonical path and explicit acceleration/units in callers.
- `math/orbital-elements/elements.mjs`: retains signed conic invariants and radial classification; separates `canonical` reconstruction from `displayCanonical` stand-ins for undefined classical angles. Near-circular/equatorial display tolerance no longer snaps resolved physical eccentricity/inclination to zero; reconstruction has a separate 32-machine-epsilon resolution convention. Undefined angles remain null with alternate angular references. Radial states are physically valid, but undefined planes cannot be represented by classical angles. Uses `conicRadius` and `conicVelocity` for reconstruction; the latter rejects nonphysical open-conic branches. Added `ellipseGeometry`, `ellipseRadius`, `planarPosition`, `ellipsePositionFromE`, `ellipticalSpeed`, `circularSpeed`, `specificEnergies`, `ellipseEnergy`, `ellipsePeriod`, `apsisSpeed`, `reciprocalSemimajorAxis`, `semimajorAxisFromPeriod` for shared geometry and vis-viva/period calculations. Signed eccentricity is retained for explicitly apsis-oriented transfer drawings. See COE/ELL families and Chapters 7, 17–18. Tested randomized conics, singular cases and independent reconstruction.

### Analytical and numerical propagation

- `math/propagation/kepler.mjs`: production uses native elliptical and universal-variable Kepler propagation. Consolidated scalar elliptic Kepler/anomaly operations (`solveEllipticAnomaly`, `ellipticEccentricFromTrue`, `ellipticMeanFromTrue`, `ellipticTrueFromEccentric`, `ellipticMeanFromEccentric`). The scalar solver reduces mean anomaly into a signed principal interval, brackets a nonnegative root, uses cancellation-resistant expressions and restores whole revolutions. Near-parabolic, open-conic and radial propagation use documented applicable universal path; do not force every conic into an elliptic solver. See KEP family, Chapter 8. Reference comparisons and closure tests preserve signed time.
- `math/propagation/integrators.mjs`: retained classical RK4 and Prince–Dormand embedded 8(7) tableaux; classic DP45 and RKF45 were hidden preferences and are not supported in the canonical API. Use cached typed weights, finite stage/derivative/output checks and embedded error accumulation. `validateTableau` checks explicit row lengths and consistency to 1e-13; formal order is separately tested by rooted-tree conditions and sampled convergence. No change of claimed method order. See INT family, Chapter 9.
- `math/propagation/forces.mjs`: same physical central gravity, zonal J2/J3/J4, longitude-dependent C22/S22, exponential atmosphere/drag, Sun/Moon third-body, SRP and cylindrical shadow model families. Numerical expression changes use normalized directions and radial ratios, stable differential third-body evaluation, typed density/lunar tables, and cached ephemerides at repeated epochs. These are not new high-fidelity force laws. Physical time and acceleration are evaluated at the propagated epoch. Hidden J3/J4 UI preference remains restricted; mathematical capability retained. See FOR family, Chapter 9.
- `math/propagation/cowell.mjs`: `createCowellStepper` binds immutable model options once for independent arcs. RK4 nominal/local dynamical limits and PD78 adaptive control remain separate. Accepted/rejected trials preserve actual time; endpoint derivative reuse, event cap and step halving permit conservative exterior stopping. Positive `minRadius` guards numerical stage/endpoint and Hermite interpolant; exact event location not certified. Point-mass default does not invent a physical surface. See INT/EVT families, Chapters 9 and 19.
- `math/propagation/propagate.mjs` and `app/trajectory.mjs`: canonical signed-direction caching/interpolation and app-specific sampling; actual stop state/time preserved when guard fails, guarded direct advance when an interpolant cannot be certified. App grid cache includes initial r/v/t, epoch, solver, force and spacecraft inputs rather than stale state identity alone; publishes a computed cache entry after successful calculation. Application drag path uses a spherical exclusion radius. Do not conflate requested and accepted time, nor local error tolerance and global accuracy. See Chapter 10 and application policies in Chapters 20–21. Long-arc and independent numerical benchmarks recorded in `docs/VERIFICATION.md`.

### Relative motion and maneuvers

- `math/relative-motion/cw.mjs`, `exact.mjs`, `maneuvers.mjs`: main portable formulations are retained, integrated as production mathematical authority. CW closed-form STM/targeting assumes a circular unperturbed reference and small separation. Exact relative state subtracts independent inertial trajectories and transforms position and velocity to selected axes. Physical RIC versus curvilinear derivatives are distinct. Canonical nonlinear frame transport and CW/RMOE/periodic/NMC targeting now feed tools and educational adapters. No guarantee that a CW-designed nonlinear replay achieves the linear target. See Chapters 11, 13, 15.
- `math/relative-motion/rmoe.mjs`: reuses canonical elliptic anomaly functions; adds `orbitalPlaneAngle` via atan2(norm(cross),dot) instead of ill-conditioned acos near parallel planes, with inclination bounds. RMOE geometry and descriptive naming thresholds remain limited to their documented approximations. Relative-motion controls guard circular CW vs exact compatibility and input representation. See RMO family.
- `math/maneuvers/maneuvers.mjs`: canonical impulsive burns, plane/combined changes, Hohmann and phasing used by app and practice; added `rendezvousPhaseTiming` and `circularRendezvousTiming`. Stable near-equal radius evaluation uses `log1p`/`expm1` for differential mean motion and desired phase, reduces phase before dividing; equal-rate status rather than invented finite wait. Extremely long waits lose absolute epoch/phase precision. Ideal analysis is separate from achieved replay. See MAN family and Chapters 12, 19.
- Orbital Maneuvers now deliberately uses **ideal Kepler two-body motion only**. Both capability checks and actual `transferPropagated` dispatch exclude Cowell. This resolves the previously diagnosed approximately 87.14 km discontinuity between a J2-perturbed 7000→14000 km transfer and an ideal arrival endpoint by removing the unsupported perturbed mode, not by introducing a perturbed targeter. APP-027, Eq. 235; `tests/ideal-maneuver-replay.test.js` checks 32 continuity cases.
- Inertial Rendezvous retains Kepler/Cowell replay of ideal analytical impulses; computes actual achieved arrival instead of forcibly copying target coordinates. The corresponding practice replay also evaluates the actual final impulse independently within its ideal educational model. Canonical/legacy arrival fixes already existed in portions of the main baseline; development routes to one source of truth and preserves residual reporting. A remaining concern with arbitrary stopped-state scene queries is documented, not fixed by cleanup.
- Burn Sandbox's physical impulse to curvilinear derivative mismatch remains a confirmed deferred application defect (APP-028, Eq. 236; `docs/KNOWN_LIMITATIONS.md`). Exact canonical transformations are not changed by this finding. The independent diagnostic remains executable; it is not a passed correctness test.

### Propulsion, ground tracks, celestial geometry and perturbation lessons

- `math/propulsion/propulsion.mjs`: existing rocket equation and ideal constant-thrust mass-flow estimates retained. Added `rocketMassRatio`, `rocketFinalMass`, `rocketInitialMass`, `rocketSpecificImpulse`, `thrustAcceleration`, `ignitionBurnDuration`, `ignitionThrust`; validates positive mass/thrust/Isp and explicit km/s↔m/s scaling. Ignition-mass duration/thrust is an intentional distinct course approximation, not exact changing-mass duration or integrated finite-thrust trajectory. See Chapters 14 and 17; educational-only conventions have their own reference.
- `math/ground-track/ground-track.mjs`: uniform Earth angle delegates to canonical time routine; mean anomaly uses canonical conversion; added `eccentricityFromQuarterAnomalyTime` with explicit elliptic bracket, 60 bisections and a period-scaled endpoint tolerance (default course e≤0.95). No silent clamp beyond the valid bracket. Ground Track tool uses the chosen physical profile and fixed two-body orbit; the course's 15 deg/h and pole display convention remain deliberate education choices. See Chapter 16 and educational reference.
- `math/celestial/celestial.mjs`: stable synodic period `lo/((hi-lo)/hi)` with equal-period null, instead of cancellation-prone reciprocal differences. Added `uniformSunDirection` for ideal mean Sun geometry. No precision solar ephemeris claim. `math/secular/secular.mjs` retains existing averaged/secular force-lesson relationships; current tools use them rather than parallel copied scientific formulas.
- Perturbations Explorer: selected profile now drives canonical tesseral equilibrium arrays, nearest-stable libration amplitude, period, wedges, labels and plot/3D markers. OTC stable longitude 75°; WGS-84 75.0712154216°. `tests/geo-equilibria.test.js` verifies signs, acceleration residual, independent period quadrature, and profile switching. APP-011, Eq. 219. This corrects a display/model mismatch; canonical C22/S22 force law and constants unchanged. Mean/averaged drag, J2 and solar estimates remain limited models; no general Cowell trajectory selector in this lesson.

## Tool integration map

All standalone tools use the engineering model. Exact route declarations are in `app/tool-capabilities.mjs`, and each tool README gives its ownership. The current options are deliberately narrower than the entire canonical library.

| Route beneath `tools/` | Current model and changes from the global classic approach |
|---|---|
| `frames-and-time/frame-observatory/` | Canonical geometry/physical velocities and actual propagated state; explicit frame velocity instead of a finite-difference speed estimate; Kepler or Cowell. |
| `frames-and-time/solar-sidereal-day/` | Uniform mean Sun / Earth angular geometry; no spacecraft propagator, no selectable physical profile. |
| `inertial-frame/orbit-equation/` | Shared bound conic/vis-viva; Kepler only. |
| `inertial-frame/mechanical-energy/` | Shared central-energy/ellipse relations; Kepler only. |
| `inertial-frame/orbital-elements/` | Canonical state conversion and fixed classical-element orbit geometry; Kepler only, no misleading perturbation settings. |
| `inertial-frame/ground-track/` | Canonical ground-track/rotation/anomaly timing; fixed two-body plane, Kepler only. |
| `inertial-frame/orbital-maneuvers/` | Canonical ideal transfer plan and explicit Kepler animation; no Cowell, perturbations or solver controls. |
| `inertial-frame/inertial-rendezvous/` | Shared phase timing; analytical plan with actual replay and residual under Kepler/Cowell, not a numerical perturbed transfer optimizer. |
| `inertial-frame/perturbations/` | Selected-profile explicit secular/averaged/magnitude models and corrected equilibrium geometry; no general propagator selector. |
| `inertial-frame/sun-synchronous/` | Circular averaged J2 rate and mean Sun; feasible inclination required; no general propagator selector. |
| `relative-frame/relative-motion-explorer/` | Shared relative services, CW or exact; CW restricts Kepler and rectilinear coordinates; exact allows Cowell and selected axes. RMOE compatibility dialog retained. |
| `relative-frame/burn-sandbox/` | Shared CW and exact relative/burn services with same capability limits; deferred curvilinear display inconsistency remains. |

The current UI supports OTC/WGS-84 where the tool depends on physical profiles. The settings store retains requested global options for other compatible pages while returning effective page-scoped options. Invalid or incompatible edits/shared links cannot activate unavailable models. Practice entry scripts load as native modules before their dependent classic problem controllers; this fixed the earlier blank practice initialization. No new UI redesign is part of permanent cleanup.

## Educational models and future extension

Both practice pages keep their original course problem families, expected answer conventions, OTC constants and grading model by default. Where the mathematics is identical they now import canonical orbital invariants, conic/Kepler, CW, RMOE, ground-track, propulsion and maneuver functions. Course-only rounded circular/equatorial classification, mean 15°/h Earth rotation, ignition-mass approximation and prescribed answer rules remain explicit rather than silently replaced by a physical model. Test 1 and Test 2 math modules are educational consumers; the engineering settings panel cannot modify their course model. A future custom course configuration requires immutable model ID/revision, named verified equation variants, constants/units, domains, rounding and grading tolerances, and one consistent context for problem generation, solution and visualization. Arbitrary JavaScript equation execution and a user-facing configurable course editor are not implemented. See `ARCHITECTURE.md` and `docs/EDUCATIONAL_MATHEMATICS.md`.

## Verification and documentation differences

- The original main already contains independent fixtures and a portable-engine test suite; development expands numerical acceptance, randomized conics, radial/singular cases, long-arc convergence and error accumulation, conservative surface guards, cache failure handling, profile capability tests, GEO equilibria and ideal maneuver continuity. New reference fixtures are independently evaluated with NumPy, SciPy DOP853/matrix exponentials and mpmath; no production JS used to generate the independent reference values. Exact profiles, reference inputs, acceptance budgets and reproduction commands are recorded in `docs/VERIFICATION.md` and `docs/SCIENTIFIC_ACCEPTANCE.md`.
- The last pre-cleanup full tests passed 764/764 per physical profile, strict science 74/74; an initial OTC timing-budget failure was retained and an isolated rerun passed. Browser acceptance 15/15 was reported by the owner on an earlier revision, not re-established for the later scene corrections. No full external GMAT or high-fidelity ephemeris validation claimed.
- The original manuscript had 207 numbered equation groups and 218 requirements in the earlier portable baseline. The present engineering manuscript has 241 consecutive groups and 252 requirements; six educational-only equations are independently E1–E6. Permanent IDs persist across renumbering. The current traceability records retain exact paths/function/ranges/source SHA-256 and verification status, with related callers. The historical crosswalk and old labels remain in the archive, not live duplicate documentation. The old combined numbering is not a stable public equation ID; reference the permanent ID.
- `MATHEMATICS.md` is the editable engineering master; `MATHEMATICS.tex` is the synchronized formal source. Static generated HTML and chapter Markdown are retained under `docs/mathematics/`; PDF is a local build product, excluded from Git. The permanent builders live under `scripts/`. All current equations, constant values, source paths and scientific tolerance assertions remain intact during cleanup.
- Remaining exhaustive semantic review is not closed: archived source-first ledgers identified 2,684 expression-bearing groups awaiting individual disposition. These are review candidates, not 2,684 defects. Confirmed deferred Burn Sandbox issue, stopped-state concern, approximate ephemerides and illustrative/co-rotating scene conventions are maintained in `docs/KNOWN_LIMITATIONS.md`. Do not infer final release acceptance from successful regression or a cleaner repository.

## Permanent architecture consolidation — 1 December 2026

- Created `archive/pre-permanent-cleanup` at the exact previous development commit. Removed transient root update instructions, historical audit reports and raw logs, duplicate obsolete architecture guide, and one-time original archive migration manifests from the active tree. Historical data remains retrievable from the pinned archive and Git history.
- Consolidated living documentation into the root architecture, this changelog, mathematical masters, contribution/AI rules, and `docs/` permanent references. Retained all adjacent mathematical and tool guides, generated chapter reading copies and the public HTML route. Removed milestone identifiers from active filenames and stage-specific prose/metadata, not legitimate mathematical variable names or SVG path commands.
- Renamed the numerical acceptance test/reference generator/fixture by purpose, moved report builders to `scripts/`, and changed the ignored browser output directory to `browser-acceptance-output/`. Updated dependencies and references. Retired original-archive integrity test and classic-facade demonstration, retained the independent scalar energy assertion, corrected numerical baselines, live module/traceability tests and all other permanent scientific tests. Old unconsumed browser output and original unconsumed tool snapshot are archived; corrected active fixture remains.
- Replaced migration-only integrity assertions with permanent repository/dependency/route checks; source hash validation is still performed by `tests/traceability.test.js`. No scientific thresholds, reference values, scientific algorithms, application runtime modules, study generators, rendering assets, or public tool/study routes changed during this consolidation. Obsolete hypothetical perturbed-transfer diagnostic is archived; the deferred Burn Sandbox diagnostic remains active.
- Static mathematical HTML shares one document-wide MathJax SVG glyph cache rather than repeating identical glyph paths; no CDN or runtime renderer required. Mathematical content and equation anchors are checked against the previous rendering. Deployment configuration and `main` are not modified.
- See `docs/VERIFICATION.md` for cleanup verification results and `docs/KNOWN_LIMITATIONS.md` for the release gates still open.

## Merge into the OTC-OW-Pages `dev` branch — 9 December 2026

- Merged this architecture into the site's `dev` branch together with the site's Beta 2 changes: the practice pages are named Inertial Frame Problems and Relative Frame Problems, and Relative Frame Problems gains the Burn Effects on RMOEs section (`study/test-2-practice/test-2-burn-signs-problems.js`, loaded as a classic script after the burn problems). No scientific algorithm, constant value or tolerance changed.
- `tests/traceability.test.js` and `tests/markdown-math.test.js` compare LF text, so a Windows checkout that converts to CRLF gives the same source hashes and math fences as the committed files. Source hashes in `docs/traceability.json` were updated for the files whose comments changed in the merge; line ranges are unchanged.
- Live documentation links in the generated mathematics page and its builder point at this repository; links to the archived development revision are unchanged.

## Relative Motion Explorer link, page layout and documentation scope — 18 December 2026

- **Two circular orbits no longer show an NMC.** The Relative Motion Explorer read the CW start on the target's own straight axes, where a chase ahead on the same circle sits y²/2a below the in-track axis; CW turned that into an ellipse of 3y²/2a and a drift. The relative state is now taken on straight axes at the point of the target's orbit level with the NMC's center, in both directions between orbits and RMOEs, and a circular chase (e below 5e-7) has C = 0 and x_C = Δa exactly. The canonical equations (RMO-001, RMO-002, CW-010) are unchanged. The exact model's path is unchanged; its dotted NMC trace, motion name and drift readout follow the same rule. The optional CW overlay still starts from the state on the axes chosen in Settings. Tests: `tests/relative-motion-explorer.test.js` covers 30 circular pairs in three settings.
- **Text fits its container at every width from 320 to 2560 px.** Givens, section buttons, segmented controls and long values wrap, page titles shrink on phones, and `assets/tex-render.js` scales an equation line that is too long for its column.
- **The last old-address page is gone.** `study-guides.html` only sent old links to `index.html#study`.
- **Markdown is private by default.** `.gitignore` ignores every `.md` file except the public documentation it names; `tests/public-markdown.test.js` checks the tracked files.

## Maintaining this file

Record meaningful changes here by date/revision and scientific subsystem. Include prior/current behavior, rationale, permanent equation IDs, affected source/test paths, verification evidence and residual limitations. Do not replace an independently verified result with an unverified assumption. Keep the initial baseline comparison and archived evidence immutable; do not add temporary installation instructions or milestone-coded files to the permanent tree.
