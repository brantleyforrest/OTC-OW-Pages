// Optional independent MathJax syntax/render check; not the live GitHub sanitizer or renderer.
// Set MATHJAX_MODULE to a mathjax-full v3 package directory, or install mathjax-full separately.
const path=require('node:path'),fs=require('node:fs');
const base=process.env.MATHJAX_MODULE||'mathjax-full';const load=p=>require(base+'/'+p);
const {mathjax}=load('js/mathjax.js'),{TeX}=load('js/input/tex.js'),{SVG}=load('js/output/svg.js');
const {liteAdaptor}=load('js/adaptors/liteAdaptor.js'),{RegisterHTMLHandler}=load('js/handlers/html.js');
load('js/input/tex/ams/AmsConfiguration.js');
const adaptor=liteAdaptor();RegisterHTMLHandler(adaptor);
const doc=mathjax.document('',{InputJax:new TeX({packages:['base','ams'],tags:'ams',formatError:(jax,err)=>{throw err;}}),OutputJax:new SVG({fontCache:'none'})});
const md=fs.readFileSync(path.join(__dirname,'../MATHEMATICS.md'),'utf8'),blocks=[];
const rest=md.replace(/^```math\n([\s\S]*?)^```\s*$|^\$\$\n([\s\S]*?)^\$\$\s*$/gm,(_m,a,b)=>{blocks.push({tex:(a??b).trim(),display:true});return '\n';});
const inline=[...rest.matchAll(/(?<!\$)\$([^$\n]+)\$(?!\$)/g)].map(m=>({tex:m[1].startsWith('`')&&m[1].endsWith('`')?m[1].slice(1,-1):m[1],display:false}));
let count=0;for(const b of [...blocks,...inline]){try{const el=doc.convert(b.tex,{display:b.display});const html=adaptor.outerHTML(el);if(html.includes('data-mml-node="merror"')||!html.includes('<svg'))throw Error('render error');if(process.env.MATHJAX_SAMPLE&&b.tex.includes('\\tag{29}'))fs.writeFileSync(process.env.MATHJAX_SAMPLE,html);count++;}catch(e){console.error('MathJax failure:',b.tex,e.message);process.exitCode=1;}}
console.log(`MathJax ${mathjax.version}: rendered ${count}/${blocks.length+inline.length} expressions (${blocks.length} display, ${inline.length} inline)`);
