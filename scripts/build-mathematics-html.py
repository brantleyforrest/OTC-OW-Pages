#!/usr/bin/env python3
"""Generate a static reading copy from MATHEMATICS.md. Requires markdown-it-py,
Node.js and mathjax-full v3 (set MATHJAX_MODULE to its package directory if needed).
No browser JavaScript, CDN, or GitHub math renderer is required for the output.
"""
import json, re, subprocess, html, os
from urllib.parse import quote
from pathlib import Path
from markdown_it import MarkdownIt
ROOT = Path(__file__).resolve().parent.parent
source = (ROOT / 'MATHEMATICS.md').read_text(encoding='utf-8')
expressions = []
def placeholder(tex, display):
    key = f'OTCMATHPLACEHOLDER{len(expressions):04d}END'
    expressions.append(dict(tex=tex.strip(), display=display, key=key))
    return key
text = re.sub(r'^```math\n([\s\S]*?)^```[ \t]*$|^\$\$\n([\s\S]*?)^\$\$[ \t]*$', lambda m: '\n\n'+placeholder(m[1] or m[2],True)+'\n\n', source, flags=re.M)
def inline(m):
    tex=m[1]
    return placeholder(tex[1:-1] if tex.startswith('`') and tex.endswith('`') else tex,False)
text = re.sub(r'(?<!\$)\$([^$\n]+)\$(?!\$)',inline,text)
node = r'''
const fs=require('node:fs'); const base=process.env.MATHJAX_MODULE||'mathjax-full'; const load=p=>require(base+'/'+p);
const {mathjax}=load('js/mathjax.js'),{TeX}=load('js/input/tex.js'),{SVG}=load('js/output/svg.js');
const {liteAdaptor}=load('js/adaptors/liteAdaptor.js'),{RegisterHTMLHandler}=load('js/handlers/html.js');
load('js/input/tex/ams/AmsConfiguration.js'); const adaptor=liteAdaptor(); RegisterHTMLHandler(adaptor);
const doc=mathjax.document('',{InputJax:new TeX({packages:['base','ams'],tags:'ams',formatError:(jax,err)=>{throw err;}}),OutputJax:new SVG({fontCache:'global'})});
const out=JSON.parse(fs.readFileSync(0,'utf8')).map(b=>{const svg=adaptor.outerHTML(doc.convert(b.tex,{display:b.display})); if(svg.includes('data-mml-node="merror"')||!svg.includes('<svg'))throw Error(b.tex); return svg;});const cache=adaptor.outerHTML(doc.outputJax.pageElements(doc));process.stdout.write(JSON.stringify({out,cache}));
'''
rendered=json.loads(subprocess.run(['node','-e',node],input=json.dumps(expressions),text=True,capture_output=True,check=True).stdout)
svgs=rendered['out']; glyph_cache=rendered['cache']
md=MarkdownIt('commonmark',{'html':False}).enable('table')
# Source comments are traceability metadata; keep them in the Markdown master only.
text=re.sub(r'^<!--.*?-->\s*$', '',text,flags=re.M)
tokens=md.parse(text); toc=[]
for i,t in enumerate(tokens):
    if t.type=='heading_open' and t.tag in ('h2','h3'):
        label=tokens[i+1].content
        match=re.match(r'([\d.]+)\s',label)
        if match:
            anchor='section-'+match[1].rstrip('.').replace('.','-'); t.attrSet('id',anchor)
            if t.tag=='h2':toc.append(f'<li><a href="#{anchor}">{html.escape(label)}</a></li>')
body=md.renderer.render(tokens,md.options,{})
for b,svg in zip(expressions,svgs):
    key=b['key']; label=html.escape(b['tex'],quote=True)
    tag=re.search(r'\\tag\{(\d+)\}',b['tex']); anchor=f' id="eq-{tag[1]}"' if tag else ''
    if b['display']:
        pattern=f'<p>{key}</p>'
        assert body.count(pattern)==1, key
        body=body.replace(pattern,f'<div class="math-display"{anchor} role="math" aria-label="{label}">{svg}</div>')
    else:
        assert body.count(key)==1,key
        body=body.replace(key,f'<span class="math-inline" role="math" aria-label="{label}">{svg}</span>')
assert 'OTCMATHPLACEHOLDER' not in body
# Resolve repository documentation links to the branch being prepared. GitHub Pages
# serves the static reader, not rendered Markdown files.
ref=quote(os.environ.get('GITHUB_REF','development'),safe='')
repo_url='https://github.com/GNehls/Orbital-Tools-Development/blob/'+ref+'/'
body=re.sub(r'href="(docs/[^"#?]+\.md)"',lambda m: 'href="'+repo_url+m[1]+'"',body)
css='''body{font:16px/1.65 system-ui,sans-serif;color:#20252b;background:#fff;margin:0 auto;padding:2rem 1.25rem;max-width:1100px}h1,h2,h3{line-height:1.25}h2{border-bottom:1px solid #cbd5e1;padding-bottom:.35rem;margin-top:2.5rem}a{color:#145a9e}nav{background:#f4f7fa;padding:1rem 1.5rem;border-radius:.4rem}nav ul{columns:2;padding-left:1.5rem}code{font-size:.86em;overflow-wrap:anywhere}table{border-collapse:collapse;display:block;overflow-x:auto;margin:1rem 0}th,td{border:1px solid #d5dde5;padding:.4rem .6rem}th{background:#edf2f7}.math-display{overflow-x:auto;padding:.65rem 0;text-align:center;max-width:100%}.math-inline{display:inline-block;max-width:100%;vertical-align:baseline}mjx-container[jax="SVG"]{direction:ltr}mjx-container[jax="SVG"]>svg{overflow:visible;min-width:0;min-height:0}mjx-container[display="true"]{display:block}svg{color:inherit} @media(max-width:650px){nav ul{columns:1}} @media print{body{max-width:none;padding:0}nav{display:none}}'''
page='<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Cache-Control" content="no-cache, no-store, must-revalidate"><meta http-equiv="Pragma" content="no-cache"><meta http-equiv="Expires" content="0"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Mathematics of Orbital Motion and Propagation</title><style>'+css+'</style></head><body>'+glyph_cache+'<nav aria-label="Chapter contents"><strong>Chapter contents</strong><ul>'+''.join(toc)+'</ul></nav>'+body+'</body></html>\n'
output=ROOT/'docs'/'mathematics'/'index.html'; output.write_text(page,encoding='utf-8')
assert len(svgs)==len(expressions)
matrix = json.loads((ROOT / "docs/traceability.json").read_text())
expected = sorted(r["equationNumber"] for r in matrix["records"] if r["manuscript"] == matrix["draftManuscript"] and r["equationNumber"] is not None)
assert len(expected) == matrix["draftEquationCount"]
assert sorted(int(x) for x in re.findall(r'id="eq-(\d+)"',page)) == expected
print(f'Rendered {len(expressions)} expressions; {json.loads((ROOT / "docs/traceability.json").read_text())["draftEquationCount"]} numbered equation anchors; {output.stat().st_size:,} bytes')
