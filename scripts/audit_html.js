// Usage: node audit_html.js [file1.html file2.html ...]
// Audits teaching HTML pages with headless Edge/Chrome:
// console errors, desktop/mobile overflow, clipped SVG text, SVG text overlaps,
// duplicate ids, broken #anchors, external refs, empty details, counts.
//
// 环境变量（可选）：
//   COURSE_HTML_ROOT  未给参数时扫描的目录（默认 ./课件HTML）
//   EDGE_PATH         浏览器可执行文件路径
const { spawn } = require('child_process');
const path = require('path');
const http = require('http');
const fs = require('fs');
const os = require('os');

function pickBrowser() {
  const cands = [
    process.env.EDGE_PATH,
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  ].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return c;
  return cands[0];
}
const BROWSER = pickBrowser();
const ROOT = path.resolve(process.env.COURSE_HTML_ROOT || '课件HTML');

const args = process.argv.slice(2);
let files;
if (args.length) {
  files = args.map(a => {
    if (path.isAbsolute(a) || /^[A-Za-z]:/.test(a)) return path.normalize(a);
    const inRoot = path.join(ROOT, a);
    return fs.existsSync(inRoot) ? inRoot : path.resolve(a);
  });
} else {
  files = fs.existsSync(ROOT)
    ? fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).map(f => path.join(ROOT, f))
    : [];
}
if (!files.length) { console.error('NO HTML FILES (ROOT=' + ROOT + ')'); process.exit(1); }

const PORT = 9500 + (process.pid % 2000);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))); }).on('error', rej);
  });
}

(async () => {
  const prof = path.join(os.tmpdir(), 'qoder_audit_prof_' + PORT);
  const browser = spawn(BROWSER, [
    '--headless=new', '--remote-debugging-port=' + PORT, '--window-size=1100,1200',
    '--user-data-dir=' + prof, '--disable-gpu', '--hide-scrollbars', 'about:blank'
  ], { stdio: 'ignore' });
  let tabs;
  for (let i = 0; i < 60; i++) {
    try { tabs = await getJSON('http://127.0.0.1:' + PORT + '/json'); break; } catch (e) { await sleep(500); }
  }
  if (!tabs) { console.error('FAIL: browser did not start (' + BROWSER + ')'); process.exit(1); }
  const tab = tabs.find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  let id = 0; const pending = new Map();
  let errors = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
    if (m.method === 'Runtime.exceptionThrown') errors.push('EXC: ' + m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception && m.params.exceptionDetails.exception.description || ''));
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('CONSOLE: ' + m.params.args.map(a => a.value || a.description).join(' '));
  };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result && r.result.exceptionDetails) { errors.push('EVAL: ' + r.result.exceptionDetails.text); return null; }
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');

  const PROBE = `(function(){
    var q = function(s, r){ return Array.from((r||document).querySelectorAll(s)); };
    var out = {};
    q('details').forEach(function(d){ d.open = true; });
    document.querySelectorAll('.sec button').forEach(function(b){ try{ b.click(); }catch(e){} });
    document.querySelectorAll('.sec select').forEach(function(s){ if(s.options.length>1){ s.selectedIndex=(s.selectedIndex+1)%s.options.length; s.dispatchEvent(new Event('change',{bubbles:true})); } });
    document.querySelectorAll('.sec input[type=range]').forEach(function(r){ r.value=r.min; r.dispatchEvent(new Event('input',{bubbles:true})); });
    out.title = document.title;
    out.h1 = (document.querySelector('header.hero h1')||{}).textContent || '';
    out.sections = q('section.sec').map(function(s){ var h=s.querySelector('h2'); return (s.id||'(no id)') + ' :: ' + (h?h.textContent.trim().slice(0,60):'(no h2)'); });
    out.figures = q('figure.fig').length;
    out.figcaptions = q('figure.fig figcaption').length;
    out.svgs = q('svg').length;
    out.details = q('details').length;
    out.tables = q('table.tbl').length;
    out.warnbox = q('.warnbox').length;
    out.tip = q('.tip').length;
    out.imgs = q('img').length;
    out.scripts = q('script').length;
    out.buttons = q('button').length;
    out.sel = q('select').length;
    out.dupeIds = (function(){ var seen={}, dup=[]; q('[id]').forEach(function(e){ if(seen[e.id]) dup.push(e.id); seen[e.id]=1; }); return dup.slice(0,10); })();
    out.brokenAnchors = q('a[href^="#"]').map(function(a){ return a.getAttribute('href').slice(1); }).filter(function(t){ return t && !document.getElementById(t); });
    out.extLinks = q('a[href^="http"]').map(function(a){ return a.getAttribute('href'); }).slice(0,5);
    out.emptySummaries = q('details').filter(function(d){ var s=d.querySelector('summary'); return !s || !s.textContent.trim(); }).length;
    // desktop overflow
    out.desktop = { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    out.hOverflow = document.documentElement.scrollWidth - document.documentElement.clientWidth;
    var wide = [];
    q('section.sec *').forEach(function(el){
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > window.innerWidth + 2 && !el.closest('.tblwrap') && !el.closest('.navwrap')) {
        wide.push(el.tagName + '.' + (el.className && el.className.baseVal!==undefined ? el.className.baseVal : el.className || '') + ' right=' + Math.round(r.right));
      }
    });
    out.wideEls = wide.slice(0, 12);
    // clipped svg text + overlaps
    var clipped = [], overlaps = [];
    q('svg').forEach(function(s){
      var sr = s.getBoundingClientRect();
      if (sr.width < 5) return;
      var texts = q('text', s).map(function(t){ return { t: t, r: t.getBoundingClientRect() }; }).filter(function(o){ return o.r.width > 0; });
      texts.forEach(function(o){
        var r = o.r;
        if (r.left < sr.left - 2 || r.right > sr.right + 2 || r.top < sr.top - 2 || r.bottom > sr.bottom + 2) {
          clipped.push((s.id||'svg') + ': "' + o.t.textContent.slice(0,24) + '" dx=' + Math.round(r.right - sr.right) + ' dy=' + Math.round(r.bottom - sr.bottom));
        }
      });
      for (var i=0;i<texts.length;i++) for (var j=i+1;j<texts.length;j++) {
        var a=texts[i].r, b=texts[j].r;
        var ix = Math.min(a.right,b.right)-Math.max(a.left,b.left), iy = Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
        if (ix > 3 && iy > 3) overlaps.push((s.id||'svg') + ': "' + texts[i].t.textContent.slice(0,12) + '" x "' + texts[j].t.textContent.slice(0,12) + '"');
      }
    });
    out.clippedText = clipped.slice(0, 20);
    out.svgTextOverlaps = overlaps.slice(0, 20);
    // math/latex leftovers in visible text
    var bodyText = document.body.innerText || '';
    out.dollarCount = (bodyText.match(/\\$/g) || []).length;
    out.latexHits = (bodyText.match(/\\\\[a-zA-Z]+|\\\\frac|\\\\begin/g) || []).slice(0, 5);
    return out;
  })()`;

  const MOBILE = `(function(){
    var out = {};
    out.sw = document.documentElement.scrollWidth;
    out.cw = document.documentElement.clientWidth;
    out.hOverflow = out.sw - out.cw;
    var wide = [];
    document.querySelectorAll('section.sec *').forEach(function(el){
      var r = el.getBoundingClientRect();
      if (r.width > 0 && r.right > window.innerWidth + 2 && !el.closest('.tblwrap') && !el.closest('.navwrap')) {
        wide.push(el.tagName + '.' + (el.className && el.className.baseVal!==undefined ? el.className.baseVal : el.className || '') + ' right=' + Math.round(r.right) + ' w=' + Math.round(r.width) + ' txt=' + (el.textContent||'').trim().slice(0,14));
      }
    });
    out.wideEls = wide.slice(0, 12);
    var scrollers = [];
    document.querySelectorAll('section.sec *').forEach(function(el){
      if (el.scrollWidth > el.clientWidth + 2) {
        var cs = getComputedStyle(el);
        if (cs.overflowX === 'visible') scrollers.push(el.tagName + '.' + (typeof el.className==='string'?el.className:(el.className&&el.className.baseVal)||'') + ' sw=' + el.scrollWidth + ' cw=' + el.clientWidth + ' txt=' + (el.textContent||'').trim().slice(0,14));
      }
    });
    out.scrollers = scrollers.slice(0, 12);
    return out;
  })()`;

  for (const full of files) {
    const label = path.basename(full);
    errors = [];
    if (!fs.existsSync(full)) { console.log('=== ' + label + ' ===\nMISSING FILE (' + full + ')'); continue; }
    const src = fs.readFileSync(full, 'utf8');
    const badRefs = [];
    if (/https?:\/\//.test(src)) badRefs.push('http(s):// found');
    if (/<link\b/i.test(src)) badRefs.push('<link> found');
    if (/<script[^>]+src=/i.test(src)) badRefs.push('<script src> found');
    if (/MathJax|katex/i.test(src)) badRefs.push('MathJax/katex found');
    if (/<img\b/i.test(src)) badRefs.push('<img> found');
    await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 1200, deviceScaleFactor: 1, mobile: false });
    const url = 'file:///' + encodeURI(full.replace(/\\/g, '/'));
    await send('Page.navigate', { url });
    await sleep(1500);
    const info = await ev(PROBE);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 800, deviceScaleFactor: 1, mobile: true });
    await sleep(500);
    const mob = await ev(MOBILE);
    await sleep(200);
    console.log('=== ' + label + ' ===');
    console.log(JSON.stringify({ file: label, bytes: src.length, badRefs, consoleErrors: errors.slice(0, 10), desktop: info, mobile: mob }, null, 1));
  }
  try { ws.close(); } catch (e) {}
  try { browser.kill(); } catch (e) {}
  process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
