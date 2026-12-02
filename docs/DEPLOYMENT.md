# Development and deployment

The site is a static website using native HTML/CSS/JavaScript, ES modules, and local vendor dependencies. There is no application server, npm build, or backend required for visitors. Preserve current public tool and study routes. The current development branch is not a certified release; do not merge it into `main` until the owner has reviewed the site and the remaining scientific acceptance gates.

## Local website

From the repository root (the directory containing `index.html`):

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open <http://localhost:8000/>. Stop the server with Ctrl+C. Do not open `file://` or serve a nonexistent build directory.

## Dependencies and offline acceptance

The pinned Three.js 0.170.0 module and MIT license are committed under `vendor/three/`; KaTeX and fonts are also committed with licenses. `vendor/three-pin.json` records the upstream blob hashes and byte counts. Verify using `python scripts/fetch_vendor.py --verify-three`. The loader has a CDN recovery fallback, but offline acceptance must not depend on it. A clean clone should not need to download the pinned Three.js bytes again. If restoring missing files is necessary, run `python scripts/fetch_vendor.py` on a connected machine and verify before committing.

For development-only browser testing install Python requirements and Chromium:

```sh
python -m pip install -r tests/requirements-reference.txt
python -m playwright install chromium
python tests/browser-acceptance.py
```

The acceptance script creates its own local server, blocks external requests, checks representative page controls, and saves screenshots and `results.json` in ignored `browser-acceptance-output/`. A passing representative check does not replace the manual review of equations, scene geometry, controls, responsiveness, and course grading.

## GitHub Pages

Use the repository's configured Pages source (branch and `/(root)` if deploying directly from a branch). `.nojekyll` preserves static paths, including underscore-prefixed files. The owner controls which branch is publicly deployed; no deployment settings are changed by documentation work. Validate the actual hosted URL, not the upstream attribution link in the README. Preserve the original project credits and license.

## Mathematical documentation

`MATHEMATICS.md` is the editable engineering reference; `MATHEMATICS.tex` is the synchronized formal manuscript. Generate the chapter and browser-readable copies with `node scripts/build-mathematics-chapters.js` and `python scripts/build-mathematics-html.py` (requires Python markdown-it-py and MathJax 3.2.1). The HTML builder uses `GITHUB_REF=development` by default for linked repository Markdown; set `GITHUB_REF=main` when preparing a release on main. The static HTML includes rendered equation SVGs and does not require an external renderer. Read it at `docs/mathematics/`. Compile LaTeX locally with XeLaTeX twice; PDF files and auxiliary output are not tracked. See [Contributing](../CONTRIBUTING.md) for the regression commands and [Verification](VERIFICATION.md) for recorded results.
