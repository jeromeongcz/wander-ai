import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const folder = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright-core');
const project = JSON.parse(await readFile(path.join(folder, 'project.json'), 'utf8'));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const stills = process.argv.includes('--stills');
let encoder;
try {
  const page = await browser.newPage();
  await page.route('http://wander-studio.test/**', async route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/three/addons/"}}</script>' });
    const mapped = name.startsWith('vendor/three/addons/') ? name.replace('vendor/three/addons/', 'node_modules/three/examples/jsm/')
      : name.startsWith('vendor/three/') ? name.replace('vendor/three/', 'node_modules/three/build/') : name;
    const file = path.resolve(root, mapped);
    if (!file.startsWith(root + path.sep)) return route.fulfill({ status: 403 });
    try { await route.fulfill({ contentType: 'text/javascript', body: await readFile(file) }); }
    catch { await route.fulfill({ status: 404 }); }
  });
  await page.goto('http://wander-studio.test');
  await page.evaluate(async project => {
    const { createStage } = await import('/src/stage.js');
    const { sceneAt } = await import('/src/project.js');
    const canvas = document.createElement('canvas'), stage = createStage(canvas);
    window.renderFrame = time => {
      const { scene, progress } = sceneAt(project, time);
      stage.render(scene, progress, time, project.aspect);
      return canvas.toDataURL('image/jpeg', .94).split(',')[1];
    };
  }, project);
  if (stills) {
    const dir = path.join(folder, 'stills'); await mkdir(dir, { recursive: true });
    for (const t of [2, 22, 47, 62, 68, 78, 92, 104, 108, 117]) {
      const frame = await page.evaluate(t => window.renderFrame(t), t);
      await writeFile(path.join(dir, t + '.jpg'), Buffer.from(frame, 'base64'));
      console.log('Still ' + t);
    }
  } else {
    const fps = 8, frames = 120 * fps;
    encoder = spawn('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0', '-c:v', 'libx264', '-preset', 'fast', '-crf', '19', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', path.join(folder, 'picture.mp4')], { stdio: ['pipe', 'ignore', 'pipe'] });
    let errors = ''; encoder.stderr.on('data', c => errors += c);
    const done = once(encoder, 'exit');
    for (let i = 0; i < frames; i++) {
      const frame = await page.evaluate(t => window.renderFrame(t), i / fps);
      if (!encoder.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.stdin, 'drain');
      if (i % 80 === 0) console.log('Rendered ' + i + '/' + frames);
    }
    encoder.stdin.end();
    const [code] = await done; if (code !== 0) throw new Error(errors);
    console.log('Picture complete.');
  }
} finally { if (encoder?.exitCode === null) encoder.kill(); await browser.close(); }
