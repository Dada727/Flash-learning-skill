// Usage: node shot.js <file.html | abs path> <outdir>
// 用无头 Edge/Chrome 给教学 HTML 整页（分段）与每个 SVG 截图。
// 环境变量（可选）：COURSE_HTML_ROOT 相对文件名的基准目录；EDGE_PATH 浏览器路径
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

const file = process.argv[2];
const outDir = process.argv[3] || path.resolve('shots');
if (!file) { console.error('usage: node shot.js file.html outdir'); process.exit(1); }
let full;
if (path.isAbsolute(file) || /^[A-Za-z]:/.test(file)) full = path.normalize(file);
else if (fs.existsSync(path.join(ROOT, file))) full = path.join(ROOT, file);
else full = path.resolve(file);

const PORT = 11500 + (process.pid % 2000);
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url) {
  return new Promise((res, rej) => {
    http.get(url, r => { let d = ''; r.on('data', c => d += c); r.on('end', () => res(JSON.parse(d))); }).on('error', rej);
  });
}
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const prof = path.join(os.tmpdir(), 'qoder_shot_prof_' + PORT);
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
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
  await new Promise(r => ws.onopen = r);
  const send = (method, params) => new Promise(res => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const ev = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    return r.result && r.result.result ? r.result.result.value : undefined;
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 1200, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file:///' + encodeURI(full.replace(/\\/g, '/')) });
  await sleep(1800);
  const info = await ev(`(function(){
    document.querySelectorAll('details').forEach(function(d){ d.open = true; });
    var svgs = Array.from(document.querySelectorAll('svg')).map(function(s,i){
      var r = s.getBoundingClientRect();
      return { i:i, x:Math.round(r.left+window.scrollX), y:Math.round(r.top+window.scrollY), w:Math.round(r.width), h:Math.round(r.height) };
    });
    return { svgs: svgs, size:[document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
  })()`);
  console.log('page size', info.size, 'svgs', info.svgs.length);
  const metrics = await send('Page.getLayoutMetrics');
  const H = Math.ceil(metrics.result.cssContentSize.height);
  const W = Math.ceil(metrics.result.cssContentSize.width);
  // full page in chunks if very tall
  const chunk = 8000;
  for (let y = 0, k = 0; y < H; y += chunk, k++) {
    const shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: y, width: W, height: Math.min(chunk, H - y), scale: 1 } });
    fs.writeFileSync(path.join(outDir, 'full_' + k + '.png'), Buffer.from(shot.result.data, 'base64'));
  }
  for (const s of info.svgs) {
    if (s.w < 10 || s.h < 10) continue;
    const sh = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: Math.max(0, s.x - 6), y: Math.max(0, s.y - 6), width: s.w + 12, height: s.h + 12, scale: 1.5 } });
    fs.writeFileSync(path.join(outDir, 'svg' + String(s.i).padStart(2, '0') + '.png'), Buffer.from(sh.result.data, 'base64'));
  }
  console.log('shots ->', outDir, 'file:', path.basename(outDir));
  try { ws.close(); } catch (e) {}
  try { browser.kill(); } catch (e) {}
  process.exit(0);
})().catch(e => { console.error('FAIL', e); process.exit(1); });
