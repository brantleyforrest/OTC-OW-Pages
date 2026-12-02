#!/usr/bin/env python3
"""Local offline UI acceptance. Run after fetching and verifying pinned Three.js.
This exercises representative controls, not every possible interaction or visual design.
Exit nonzero on failed checks; JSON and screenshots are retained locally.
"""
import argparse
import functools
import http.server
import json
from pathlib import Path
import subprocess
import sys
import threading
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PAGES = {
    'frames-and-time/frame-observatory': ('both', True),
    'frames-and-time/solar-sidereal-day': ('none', False),
    'inertial-frame/ground-track': ('two-body', True),
    'inertial-frame/mechanical-energy': ('two-body', True),
    'inertial-frame/orbit-equation': ('two-body', True),
    'inertial-frame/orbital-elements': ('two-body', True),
    'inertial-frame/orbital-maneuvers': ('two-body', True),
    'inertial-frame/inertial-rendezvous': ('both', True),
    'inertial-frame/perturbations': ('none', True),
    'inertial-frame/sun-synchronous': ('none', True),
    'relative-frame/relative-motion-explorer': ('relative', True),
    'relative-frame/burn-sandbox': ('relative', True),
}

def require(condition, message):
    if not condition:
        raise AssertionError(message)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.mjs': 'text/javascript', '.js': 'text/javascript'}
    def log_message(self, fmt, *args):
        pass

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--chromium', help='Optional installed Chromium executable')
    ap.add_argument('--headed', action='store_true')
    ap.add_argument('--output', type=Path, default=ROOT / 'browser-acceptance-output')
    args = ap.parse_args()
    subprocess.run([sys.executable, str(ROOT / 'scripts/fetch_vendor.py'), '--verify-three'], check=True)
    args.output.mkdir(parents=True, exist_ok=True)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(ROOT)))
    thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
    origin = f'http://127.0.0.1:{server.server_port}'
    pages = [('index.html', 'site', True)] + [(f'tools/{k}/index.html', *v) for k,v in PAGES.items()] + [(f'study/test-{i}-practice/index.html', 'education', False) for i in (1,2)]
    results = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=args.chromium, headless=not args.headed, args=['--enable-unsafe-swiftshader'])
            for filename, mode, profile in pages:
                row = {'page': filename, 'checks': [], 'errors': [], 'external': [], 'missing': []}
                ctx = browser.new_context(viewport={'width': 1440, 'height': 900}, service_workers='block')
                def route(r):
                    if urlsplit(r.request.url).netloc != urlsplit(origin).netloc:
                        row['external'].append(r.request.url); r.abort()
                    else:
                        r.continue_()
                ctx.route('**/*', route)
                page = ctx.new_page(); page.set_default_timeout(20000)
                page.on('pageerror', lambda e: row['errors'].append(str(e)))
                page.on('console', lambda m: row['errors'].append(m.text) if m.type == 'error' else None)
                page.on('response', lambda r: row['missing'].append(f'{r.status} {r.url}') if r.status >= 400 else None)
                page.on('requestfailed', lambda r: row['errors'].append(f'{r.failure} {r.url}'))
                try:
                    page.goto(origin+'/'+filename, wait_until='networkidle', timeout=45000)
                    page.wait_for_function('window.OrbitSettingsPanel && typeof window.OrbitSettingsPanel.open === "function"')
                    state = lambda: page.evaluate("async()=> (await import('/app/settings.mjs')).Settings.get()")
                    require(not page.evaluate('!!(window.OrbitMath||window.OrbitConstants)'), 'Legacy mathematical globals')
                    row['checks'].append('native settings and no legacy globals')
                    if mode != 'site' and 'solar-sidereal-day' not in filename:
                        require(page.evaluate('async()=> (await Vendor.three()).REVISION') == '170', 'Three.js revision')
                        row['checks'].append('local Three.js revision 170')
                    page.evaluate('window.OrbitSettingsPanel.open()')
                    wgs = page.locator('input[name="orbit-constants"][value="wgs84"]')
                    cowell = page.locator('input[name="orbit-propagator"][value="cowell"]')
                    exact = page.locator('input[name="orbit-ric-model"][value="exact"]')
                    cw = page.locator('input[name="orbit-ric-model"][value="cw"]')
                    require(wgs.is_enabled() == profile, 'Constant profile availability')
                    require(cowell.is_enabled() == (mode in ('both','site')), 'Initial Cowell availability')
                    require(exact.is_enabled() == (mode in ('relative','site')), 'Relative model availability')
                    if profile:
                        wgs.check(); require(state()['constants']=='wgs84', 'WGS84 selection')
                        page.locator('input[name="orbit-constants"][value="otc"]').check()
                        require(state()['constants']=='otc', 'OTC selection')
                    if mode == 'relative':
                        exact.check()
                    
                        if 'relative-motion-explorer' in filename:
                            dialog = page.locator('#choice-dialog')
                            dialog.wait_for(state='visible')
                    
                            require(
                                dialog.locator('#choice-title').inner_text()
                                == 'RMOEs need the CW model',
                                'Expected RMOE compatibility dialog'
                            )
                    
                            dialog.get_by_role(
                                'button', name='Use COEs', exact=True
                            ).click()
                    
                            dialog.wait_for(state='hidden')
                    
                            require(
                                page.evaluate(
                                    'window.relativeMotionExplorer.state.mode'
                                ) == 'coe',
                                'COE input mode selected'
                            )
                    
                            row['checks'].append('RMOE compatibility dialog')
                    
                        require(
                            state()['ricModel'] == 'exact'
                            and cowell.is_enabled(),
                            'Exact enables Cowell'
                        )
                    if mode in ('both','relative','site'):
                        cowell.check(); require(state()['propagator']=='cowell', 'Cowell selection')
                        solver=page.locator('#orbit-settings-solver')
                        require(solver.is_enabled(), 'Solver selection enabled')
                        solver.select_option('RK4'); require(state()['solver']=='RK4', 'RK4 selection')
                        solver.select_option('PD78'); require(state()['solver']=='PD78', 'PD78 selection')
                        j2=page.locator('input[data-force="j2"]'); j2.check(); require(state()['forces']['j2'], 'J2 selection')
                        if mode == 'relative':
                            cw.check(); s=state(); require(s['ricModel']=='cw' and s['propagator']=='kepler' and not any(s['forces'].values()), 'CW excludes Cowell and forces')
                        else:
                            j2.uncheck(); page.locator('input[name="orbit-propagator"][value="kepler"]').check()
                    else:
                        s=state(); require(s['propagator']=='kepler' and not any(s['forces'].values()), 'Restricted settings')
                    page.locator('.orbit-settings-close').click()
                    row['checks'].append('profile, propagation, relative-mode and force restrictions')
                    if mode=='education':
                        require(state()['constants']=='otc', 'Practice independent constants')
                        page.wait_for_function("document.querySelector('#problem-prompt')?.textContent.trim().length > 0")
                        page.locator('#new-problem').click()
                        require(page.locator('#problem-prompt').inner_text().strip(), 'New practice problem')
                        row['checks'].append('practice generation')
                    elif mode != 'site':
                        # The Relative Motion Explorer has separate simple and Advanced
                        # playback buttons; select a visible control, not a hidden match.
                        control = page.locator('#play:visible, #sp-play:visible, #btn-next:visible').first
                        control.wait_for(state='visible')
                        if 'relative-motion-explorer' in filename:
                            playing = lambda: page.evaluate('window.relativeMotionExplorer.state.playing')
                            before = playing()
                            control.click()
                            require(playing() != before, 'Playback state toggled')
                            control.click()
                            require(playing() == before, 'Playback state restored')
                        else:
                            control.click()
                        page.wait_for_timeout(350)
                        row['checks'].append('animation/step interaction')
                        page.wait_for_function("Array.from(document.querySelectorAll('canvas')).some(c=>c.width>0&&c.height>0&&c.getBoundingClientRect().width>0)")
                        row['checks'].append('nonempty visible canvas')
                    page.wait_for_timeout(500)
                    page.screenshot(path=str(args.output/(filename.replace('/','_')+'.png')))
                except Exception as e:
                    row['errors'].append(str(e))
                row['pass']=not (row['errors'] or row['external'] or row['missing'])
                results.append(row); print(json.dumps(row),flush=True); ctx.close()
            browser.close()
    finally:
        server.shutdown();server.server_close(); thread.join()
        (args.output/'results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
    print(f'{sum(r["pass"] for r in results)}/{len(pages)} pages passed representative offline acceptance. Inspect screenshots manually.')
    return 0 if len(results)==len(pages) and all(r['pass'] for r in results) else 1

if __name__=='__main__':
    sys.exit(main())
