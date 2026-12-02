#!/usr/bin/env python3
"""Website smoke test using HTTP interception. No external requests unless --online."""
import argparse,json,mimetypes,shutil
from pathlib import Path
from urllib.parse import urlsplit,unquote
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='https://orbital.test/'
ap=argparse.ArgumentParser();ap.add_argument('--online',action='store_true');ap.add_argument('--chromium',default=shutil.which('chromium'));args=ap.parse_args()
files=['index.html']+[str(p.relative_to(ROOT)) for p in sorted((ROOT/'tools').rglob('index.html')) if '_template' not in p.parts]+[str(p.relative_to(ROOT)) for p in sorted((ROOT/'study').rglob('index.html'))]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--enable-unsafe-swiftshader']);ctx=b.new_context(viewport={'width':1280,'height':900});results=[]
 def route(r):
  if not r.request.url.startswith(BASE):return r.continue_() if args.online else r.abort()
  f=(ROOT/unquote(urlsplit(r.request.url).path.lstrip('/'))).resolve();assert f.is_relative_to(ROOT)
  if f.is_dir():f=f/'index.html'
  if not f.exists():return r.fulfill(status=404,body='Missing file')
  r.fulfill(status=200,content_type='text/javascript' if f.suffix in ['.js','.mjs'] else (mimetypes.guess_type(f)[0] or 'application/octet-stream'),body=f.read_bytes())
 ctx.route('**/*',route)
 for file in files:
  page=ctx.new_page();errors=[];logs=[];missing=[]
  page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:logs.append(m.text) if m.type=='error' else None);page.on('response',lambda r:missing.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
  try:
   page.goto(BASE+file,wait_until='domcontentloaded',timeout=10000);page.wait_for_timeout(800)
   state=page.evaluate('''async()=>{const s=await import('/app/settings.mjs');return {profile:s.getActiveProfile().id,legacyGlobals:!!(globalThis.OrbitMath||globalThis.OrbitConstants),canvas:document.querySelectorAll('canvas').length,title:document.title}}''')
   result={'file':file,**state,'errors':errors,'consoleErrors':logs,'missing':missing}
  except Exception as e:result={'file':file,'navigationError':str(e),'errors':errors,'consoleErrors':logs,'missing':missing}
  results.append(result);print(json.dumps(result),flush=True);page.close()
 b.close()
 print(json.dumps({'pages':len(results),'navigationSucceeded':sum('navigationError' not in r for r in results),'errorFree':sum(not r.get('errors') and not r.get('navigationError') and not r.get('consoleErrors') and not r.get('missing') for r in results)}))
 if any(r.get('errors') or r.get('navigationError') or r.get('consoleErrors') or r.get('missing') or r.get('legacyGlobals') for r in results):raise SystemExit(1)
