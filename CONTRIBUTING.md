# Contributing

Use the `development` branch and follow [architecture](ARCHITECTURE.md) and [AI development rules](AGENTS.md). Add scientific functionality only with independently verified equations, explicit physical parameters and tests. Document assumptions and exact source references. Keep the presentation design unchanged during mathematical work.

## Verification

Use Node.js 22 or later (native synchronous `require` of ESM in the regression harness), Python with dependencies in `tests/requirements-reference.txt`, Chromium/Playwright for browser checks, and MathJax 3.2.1 for generating the reading copy.

```bash
CONSTANTS=otc node --test --test-concurrency=1 tests/*.test.js
CONSTANTS=wgs84 node --test --test-concurrency=1 tests/*.test.js
STRICT_SCIENCE=1 node --test tests/scientific-regression.test.js
node tests/verify-constant-profiles.js
python tests/reference.py --check
node tests/render-math.js
node scripts/build-mathematics-chapters.js
python scripts/build-mathematics-html.py
python tests/browser-foundations.py
python tests/browser-acceptance.py
python tests/browser-check.py --online
```

Review any browser/CDN errors. Complete actual tool interaction and visual verification before merging. Keep archived evidence immutable. Record substantive changes in `CHANGELOG.md`, and update live implementation references and source hashes in `docs/traceability.json` when changing referenced scientific code. Do not regenerate golden scientific fixtures to hide regressions. Edit the master manuscript, not generated reading copies.

Follow [Scientific acceptance](docs/SCIENTIFIC_ACCEPTANCE.md) for release qualification and the educational model extension contract in `ARCHITECTURE.md`.

Engineering tools must use the declared capability policy; keep educational models independent of engineering preferences. The formal mathematics manuscript covers engineering equations only. Shared equations remain documented, while educational-only variants and grading conventions may be maintained with their course model.
