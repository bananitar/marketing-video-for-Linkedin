// Render stills or the full video through headless Chromium + ffmpeg.
//   node scripts/render.mjs --stills 1.6,14.2,28.4 --out out/stills
//   node scripts/render.mjs --video out/your-ai-ads-suck.mp4 [--from 0 --to 40]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => {
  if (v.startsWith('--')) a.push([v.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return a;
}, []));
const FPS = 30, W = 1080, H = 1350;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(0);
page.on('console', (m) => console.log('[page]', m.text()));
page.on('pageerror', (e) => { console.error('[pageerror]', e); process.exitCode = 1; });
await page.goto(`http://localhost:${port}/src/${args.page || 'index.html'}${args.query ? '?' + args.query : ''}`);
await page.evaluate(() => window.__ready);
if (args.dbg) await page.evaluate(() => { globalThis.__dbg = 1; });
const stage = page.locator('#stage');

async function shot(t) {
  await page.evaluate((t) => window.renderAt(t), t);
  return stage.screenshot({ type: 'png' });
}

if (args.stills) {
  const out = path.resolve(ROOT, args.out || 'out/stills');
  fs.mkdirSync(out, { recursive: true });
  for (const t of String(args.stills).split(',').map(Number)) {
    const f = path.join(out, `t${t.toFixed(2)}.png`);
    fs.writeFileSync(f, await shot(t));
    console.log('wrote', f);
  }
}

// Resumable frame dump: --frames DIR --from A --to B  (skips frames already on disk)
if (args.frames && !args.frameset) {
  const dir = path.resolve(ROOT, args.frames);
  fs.mkdirSync(dir, { recursive: true });
  const a = Math.round(Number(args.from ?? 0) * FPS), b = Math.round(Number(args.to ?? 40) * FPS);
  const t0 = Date.now();
  for (let i = a; i < b; i++) {
    const f = path.join(dir, `f${String(i).padStart(5, '0')}.jpg`);
    if (fs.existsSync(f)) continue;
    await page.evaluate((t) => window.renderAt(t), i / FPS);
    fs.writeFileSync(f + '.tmp', await stage.screenshot({ type: 'jpeg', quality: 95 }));
    fs.renameSync(f + '.tmp', f);
    if (i % 15 === 0) console.log(`frame ${i} (${a}-${b})  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  console.log('done', a, b);
}

// Explicit frame list: --frameset 2.5,2.53,... --frames DIR (writes fNNNNN by list index)
if (args.frameset && args.frames) {
  const dir = path.resolve(ROOT, args.frames); fs.mkdirSync(dir, { recursive: true });
  const ts = String(args.frameset).split(',').map(Number);
  const off = Number(args.offset ?? 0);
  for (let i = 0; i < ts.length; i++) {
    const f = path.join(dir, `f${String(i + off).padStart(5, '0')}.jpg`);
    if (fs.existsSync(f)) continue;
    await page.evaluate((t) => window.renderAt(t), ts[i]);
    fs.writeFileSync(f, await stage.screenshot({ type: 'jpeg', quality: 92 }));
  }
  console.log('done frameset', ts.length);
}

if (args.video) {
  const from = Number(args.from ?? 0), to = Number(args.to ?? 40);
  const out = path.resolve(ROOT, args.video);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((to - from) * FPS);
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const buf = await shot(from + i / FPS);
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 30 === 0) console.log(`frame ${i}/${n}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  console.log('wrote', out);
}

await browser.close();
server.close();
