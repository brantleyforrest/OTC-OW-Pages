// Load presentation assets in their existing order. ESM imports manage all math dependencies.
// Classic rendering libraries remain unchanged; no scientific global variables are created.
export async function loadPage(scripts, base=document.baseURI, version=Date.now()) {
 for (const [src,kind] of scripts) {
  const url=new URL(src,base);
  if (kind==='module') await import(url.href);
  else await new Promise((resolve,reject)=>{
   const s=document.createElement('script');s.src=url.href+'?t='+version;s.async=false;
   s.onload=resolve;s.onerror=()=>reject(new Error('Could not load '+url.href));document.body.appendChild(s);
  });
 }
}
