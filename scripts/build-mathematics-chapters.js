// Generate GitHub reading copies from the sole editable master, MATHEMATICS.md.
// Usage: node scripts/build-mathematics-chapters.js [--check]
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'docs', 'mathematics');
const master = fs.readFileSync(path.join(root, 'MATHEMATICS.md'), 'utf8');
const headings = [...master.matchAll(/^## (\d+)\. (.+)$/gm)];
if (!headings.length) throw Error('No numbered chapters found');
const name = h => `chapter-${h[1].padStart(2, '0')}.md`;
const files = new Map();
const index = '# Mathematics of Orbital Motion and Propagation — chapters\n\n[Complete master manuscript](../../MATHEMATICS.md) · [Equation traceability](../traceability.json)\n\n' + headings.map(h => `- [${h[1]}. ${h[2]}](${name(h)})`).join('\n') + '\n';
files.set('README.md', index);
for (let i = 0; i < headings.length; i++) {
  const h = headings[i], next = headings[i+1], prev = headings[i-1];
  const nav = [prev && `[Previous chapter](${name(prev)})`, '[Contents](README.md)', '[Complete manuscript](../../MATHEMATICS.md)', next && `[Next chapter](${name(next)})`].filter(Boolean).join(' · ');
  const body = master.slice(h.index, next ? next.index : master.length).trimEnd().replace(/\]\(docs\/([^ )]+)\)/g, "](../$1)");
  files.set(name(h), `${nav}\n\n<!-- Generated from MATHEMATICS.md; edit the master, then regenerate. -->\n\n${body}\n\n${nav}\n`);
}
const check = process.argv.includes('--check');
if (!check) fs.mkdirSync(output, {recursive:true});
for (const [file, content] of files) {
  const target = path.join(output,file);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target,'utf8') !== content) throw Error(`Out-of-date reading copy: ${file}`);
  } else fs.writeFileSync(target,content);
}
for (const file of fs.readdirSync(output)) {
  if (/^chapter-\d+\.md$/.test(file) && !files.has(file)) throw Error(`Unexpected obsolete chapter: ${file}`);
}
console.log(`${check ? 'Verified' : 'Generated'} ${headings.length} chapter reading copies and contents page.`);
