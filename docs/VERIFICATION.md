# Scientific and application verification

## Evidence provenance and release status

The [immutable pre-cleanup revision](https://github.com/GNehls/Orbital-Tools-Development/tree/ef7d3a223844460188271109166cb11790ae9d92) (`ef7d3a223844460188271109166cb11790ae9d92`), also preserved at `archive/pre-permanent-cleanup`, contains the complete prior audit reports, reference logs, raw numerical metrics, migration manifests, equation-number crosswalk, and source-function/callback/expression review ledgers. The archive is the historical evidence source; this report consolidates the applicable results without changing that evidence. Current equations and source hashes are in `traceability.json`, and current executable reference fixtures remain under `tests/`.

The archived revision has the ideal two-body Orbital Maneuvers restriction, active-profile GEO equilibria, and consecutive engineering equations (1)–(241). Passing finite tests is not a proof of every possible input or complete semantic coverage. The owner's earlier 15/15 offline browser pass predates these latest application changes; screenshots/raw local results were not independently supplied. Individual and hosted browser acceptance and the open semantic review remain required for final release.

## Recorded pre-cleanup results

| Verification | Result | Qualification |
|---|---:|---|
| OTC serial regression | 764/764 | First run 763/764 because of the existing 50 ms performance budget; isolated rerun passed at 38.3 ms. |
| WGS-84 serial regression | 764/764 | Passed; benchmark median 45.5 ms. |
| Strict scientific suite | 74/74 | Included in the full suites; not additive. |
| Ideal maneuver continuity | 32 cases | Raising/lowering transfers across both profiles and four inclinations. |
| Independent conic reconstruction | 600 cases + 10 exact singular cases | Application probes; maximum 2.23e-12 km and 7.50e-15 km/s in the recorded sample. |
| Independent references | 680 new records + original fixtures | Reproduced; includes 144 conic, 24 radial, 320 CW and 192 geometry records. |
| Long arcs | 90 records | See measured errors below. |
| Seeded educational equivalence | 900 records | Fixed seed, 15 sections, historical baseline comparison; not every possible problem. |
| Registered equations | 241 engineering, 6 educational | Continuous independent number series; 252 engineering requirement records, 576 implementation/caller locations. |
| Mathematical rendering | 961/961 expressions | 241 numbered HTML anchors; compiled 115-page XeLaTeX report, 31 layout warnings, no out-of-page text detected. |
| Local Three.js | Byte-verified | Module and license pinned to upstream Git blobs. |
| Offline browser | 15/15 (owner report) | Earlier revision; not re-executed on the final corrected scenes. |

The test count includes three old migration-era test entries (original archive integrity, classic facade demonstration, and an energy example); the permanent suite retires the migration machinery while retaining an independent energy comparison and live architecture safeguards. Compare scientific assertions rather than treating totals alone as accuracy measures.

## Independent numerical evidence

| Capability and finite acceptance domain | Acceptance target | Largest observed error / result |
|---|---|---|
| COE reconstruction, 10,000 seeded point-mass conics per profile, p 13,000–83,000 km, eccentricities from exactly circular through near-parabolic/parabolic/hyperbolic, inclinations near 0 and pi as well as general inclinations; away from open-conic asymptotes | 1 mm, 1 micrometer/s | 1.5271 micrometers position; velocity < 0.00002 micrometer/s; pass |
| Signed universal round trips, same states, times within +/-3000 s; mathematical point-mass arcs, not an exterior-Earth assertion | 1 mm, 1 micrometer/s; normalized energy and relative angular momentum <= 1e-10 | Position 0.120 micrometer; pass |
| Rotating Earth and RIC round trips, same seed | 1 mm, 1 micrometer/s | ECEF 0.1302 micrometer; RIC 1.333e-12 m; pass |
| 144 independently constructed conic arcs and 24 radial signed short arcs, external-to-engine SciPy reference calculations; exterior sampled nonradial periapses 6900–30000 km, bounded times | Analytical position 1 mm; numerical short-arc 1 cm / 10 micrometers/s; radial analytical 1 mm | Analytical 4.366e-8 m; radial 7.276e-9 m; RK4 3.052e-6 m; PD78 2.130e-7 m; pass |
| 320 CW matrix-exponential cases (independent SciPy state-transition calculation) | 1 micrometer, 1 micrometer/s | 4.471 nm position; pass. Linear-model error against exact relative motion is separate. |
| 192 ground, time, GEO geometry and averaged J2 model reference cases; explicit epoch and uniform-angle offsets within one year of J2000, stated model only | 1e-10 rad angle, 1e-17 rad/s rate, 1e-12 elliptic integral | 4.237e-13 rad; 1.106e-21 rad/s; elliptic integral < 1e-12; pass |
| 32 existing matched-force solver comparisons across profiles, J2, J3/J4, J22, drag, Sun/Moon, SRP and combinations; signed short arcs, original settings | RK4 0.1 m / 0.1 mm/s; PD78 0.01 m / 0.01 mm/s | RK4 0.2182 mm; PD78 0.007105 mm; pass |
| 2,000 seeded ideal Hohmann, combined plane change and propulsion scenarios (1,000 per profile); circular radii 6700–41700 km, masses 100–5000 kg, positive Isp/thrust | 1 micrometer/s dV; 1e-8 kg mass; 1e-8 s thrust duration | dV 7.106e-15 km/s; duration 9.314e-10 s; pass |
| Surface/cache | Existing conservative interpolant, signed-time, endpoint and actual stop tests | Pass existing regression; not rigorous physical collision certification |
| Education | 900 seeded records exact equivalence | Byte-identical; pass |

The 32 force comparisons reuse independent fixtures; they are not 32 distinct force models. Comparisons are against independently evaluated matching equations, not precision external ephemerides. The full reference data and assertions are in `tests/acceptance-reference.json`, `tests/numerical-acceptance.test.js` and other reference fixtures. The raw archived metrics and long-arc logs preserve the measured values.

## Long-duration propagation

Executed `node tests/audit-long-arcs.mjs`: 90 records, no failures, using independent high-precision and J2 reference fixtures. Three two-body cases a=7000,10000,26600 km, e=0,.25,.74; both profiles; 2000 RK4 nominal steps per characteristic period, default PD78 tolerances. Position error in meters, maximum across sampled cases; 1000-revolution PD78 is circular only. RK4 was not run at 1000 revolutions.

| Revolutions | Kepler | Universal | RK4 | PD78 |
|---:|---:|---:|---:|---:|
| 1 | 8.772e-8 | 1.526e-7 | 0.001031 | 0.000155 |
| 10 | 7.636e-7 | 7.636e-7 | 0.012241 | 0.002595 |
| 100 | 1.308e-5 | 1.302e-5 | 0.208852 | 0.451938 |
| 1000 | 7.689e-5 | 7.696e-5 | not tested | 8.773890 |

The 1 mm analytical, 1 cm one-orbit numerical, 1 m hundred-orbit numerical and 10 m circular PD78 1000-orbit budgets pass on these samples. The J2 ten-orbit comparisons with a 2 s maximum step show RK4 0.259519 mm and PD78 0.019344 mm maximum position discrepancies. Reference resolution difference at most 0.005665 mm. Detailed energy drift, step counts, velocity errors and reference differences are retained in the archived raw logs. Local error tolerance does not bound global phase or position error.

## Integration convergence and adaptive control

The existing rooted-tree order-condition checks remain in place. A separate nondimensional circular orbit integrated over one period provides a known exact terminal state. With 16,32,64,128,256 uniform steps, RK4's final measured refinement order is 4.1666; the PD78 primary solution exhibits orders 8.8734 and 8.9952 on the first two refinements, embedded solution 7.6081 and 7.3511. Later PD78 primary refinements approach the roundoff floor. These are observed error slopes on one smooth case, consistent with 4 and 8/7 formal order; they do not demonstrate a ninth-order method. Five circular revolutions, same numerical relative/absolute tolerances at each level (absolute position km, velocity km/s):

| Tolerance | Worst position discrepancy | Accepted steps | Rejected trials |
|---:|---:|---:|---:|
| 1e-9 | 86.767 mm | 127 | 0 |
| 1e-11 | 2.350 mm | 192 | 4 |
| 1e-13 | 0.021311 mm | 326 | 6 |

Rejections do not advance accepted time. Error decreases with tolerance in the sampled case. Original all-forces five-orbit median-of-five budget of 50 ms passed: OTC 47.6 ms, WGS84 44.9 ms; individual runs exceeded 50 ms, hardware/load dependent.

## Reproduction

Use Node 22+, Python dependencies in `tests/requirements-reference.txt`, and MathJax 3.2.1. From the repository root:

```sh
CONSTANTS=otc node --test --test-concurrency=1 tests/*.test.js
CONSTANTS=wgs84 node --test --test-concurrency=1 tests/*.test.js
STRICT_SCIENCE=1 node --test tests/scientific-regression.test.js
python tests/reference.py --check
python tests/acceptance-reference.py --check
python tests/audit-reference.py --check
node tests/audit-long-arcs.mjs
node tests/verify-constant-profiles.js
python scripts/fetch_vendor.py --verify-three
node tests/render-math.js
node scripts/build-mathematics-chapters.js --check
python scripts/build-mathematics-html.py
node tests/semantic-audit-probes.mjs
```

The last command reproduces the deferred Burn Sandbox error; it is a diagnostic, not an acceptance test. Nine external GMAT comparison records remain pending; do not count them as external validation. The owner is not required to install Node.js or run the regression tests personally. See [Deployment](DEPLOYMENT.md) for the browser procedure and [Known limitations](KNOWN_LIMITATIONS.md) for remaining gates.

## Permanent architecture cleanup verification

Executed on the permanent-cleanup tree with Node.js 22.16.0, MathJax 3.2.1, NumPy 2.3.5, SciPy 1.17.0 and mpmath 1.3.0. Runtime source and current routes are byte-identical to the archived revision; no numerical acceptance thresholds changed.

| Check | Fresh result |
|---|---|
| OTC complete serial regression | 764/764 pass; all-forces benchmark median 45.5 ms (50 ms budget) |
| WGS-84 complete serial regression | 764/764 pass; all-forces benchmark median 40.8 ms (50 ms budget) |
| Strict scientific regression | 74/74 pass |
| Original, acceptance and long-arc reference reproduction | All pass; 680 acceptance reference cases |
| Long-arc propagation | 90 records, exit status 0 |
| Constant preservation and pinned Three.js verification | Pass |
| Live equation traceability | 258 requirements, 247 numbered equations across both manuscripts |
| Module and permanent structure contracts | Pass, including relative imports and public routes |
| Chapter copies | 22 verified |
| MathJax rendering and equation anchors | 961/961 expressions, 241 numbered engineering anchors |
| HTML equivalence | All 961 equation SVG trees match after resolving cached glyphs; all 961 Markdown math expressions unchanged |
| XeLaTeX | Two compilations completed; 114-page local PDF; layout and cross-reference warnings remain. No PDF committed. |
| Deferred Burn Sandbox diagnostic | Reproduced for both profiles; not a pass on the affected physics behavior |

The static HTML was reduced from 9,710,667 to 3,269,048 bytes by deduplicating the identical glyph paths. This is structural equation equivalence, not a browser visual acceptance test. No new complete browser acceptance or exhaustive semantic coverage closure is claimed. See [Known limitations](KNOWN_LIMITATIONS.md).
