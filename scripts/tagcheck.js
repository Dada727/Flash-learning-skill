const fs = require('fs');
const file = process.argv[2];
if (!file) { console.error('usage: node tagcheck.js file.html'); process.exit(1); }
let h = fs.readFileSync(file, 'utf8');
// strip comments, script/style contents, doctype
h = h.replace(/<!--[\s\S]*?-->/g, '').replace(/<script[\s\S]*?<\/script>/gi, '<script></script>').replace(/<style[\s\S]*?<\/style>/gi, '<style></style>');
const VOID = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr','!doctype']);
const stack = [];
const errs = [];
const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*?)(\/?)>/g;
let m;
while ((m = re.exec(h))) {
  const raw = m[0], name = m[1].toLowerCase(), selfClose = m[3] === '/';
  if (raw.startsWith('</')) {
    if (VOID.has(name)) continue;
    if (!stack.length) { errs.push(`unexpected </${name}> at ${m.index}`); continue; }
    if (stack[stack.length - 1].name === name) { stack.pop(); continue; }
    // tolerate optional-close tags
    const idx = stack.map(s => s.name).lastIndexOf(name);
    if (idx === -1) { errs.push(`stray </${name}> at ${m.index} (stack top ${stack[stack.length - 1].name})`); }
    else {
      const unclosed = stack.slice(idx + 1).map(s => `<${s.name}>@${s.pos}`);
      if (unclosed.length) errs.push(`auto-closing ${unclosed.join(', ')} before </${name}> at ${m.index}`);
      stack.length = idx;
    }
  } else {
    if (VOID.has(name) || selfClose) continue;
    // raw text elements
    if (name === 'script' || name === 'style') {
      const end = h.indexOf('</' + name + '>', re.lastIndex);
      if (end === -1) { errs.push(`unclosed <${name}> at ${m.index}`); break; }
      re.lastIndex = end + name.length + 3;
      continue;
    }
    stack.push({ name, pos: m.index });
  }
}
for (const s of stack) errs.push(`unclosed <${s.name}> at ${s.pos} near "${h.slice(s.pos, s.pos + 60).replace(/\s+/g, ' ')}"`);
console.log(`${file}: ${errs.length ? errs.length + ' issue(s)' : 'tag balance OK'}`);
if (errs.length) console.log(errs.slice(0, 20).join('\n'));
process.exit(errs.length ? 2 : 0);
