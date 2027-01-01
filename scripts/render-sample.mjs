import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : 'playwright-core');
const output = path.resolve(process.argv[2] || 'samples/Watching-the-Movie-3D.mp4');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const encoder = spawn(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', '16', '-i', 'pipe:0', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '24', '-movflags', '+faststart', output], { stdio: ['pipe', 'ignore', 'pipe'] });
let errors = ''; encoder.stderr.on('data', chunk => errors += chunk);
const done = once(encoder, 'exit');
try {
  const page = await browser.newPage();
  await page.route('http://wander-studio.test/**', async route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (!name) return route.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="importmap">{"imports":{"three":"/vendor/three/three.module.js","three/addons/":"/vendor/three/addons/"}}</script>' });
    const mapped = name.startsWith('vendor/three/addons/') ? name.replace('vendor/three/addons/', 'node_modules/three/examples/jsm/')
      : name.startsWith('vendor/three/') ? name.replace('vendor/three/', 'node_modules/three/build/') : name;
    const root = path.resolve('.'), file = path.resolve(root, mapped);
    if (!file.startsWith(root + path.sep)) return route.fulfill({ status: 403 });
    try { await route.fulfill({ contentType: 'text/javascript', body: await readFile(file) }); }
    catch { await route.fulfill({ status: 404 }); }
  });
  await page.goto('http://wander-studio.test');
  await page.evaluate(async () => {
    const { createStage } = await import('/src/stage.js');
    const { sampleProject, sceneAt } = await import('/src/project.js');
    const canvas = document.createElement('canvas'), stage = createStage(canvas), project = sampleProject();
    window.frame = time => {
      const { scene, progress } = sceneAt(project, time);
      stage.render(scene, progress, time, project.aspect);
      return canvas.toDataURL('image/jpeg', .92).split(',')[1];
    };
  });
  for (let i = 0; i < 240; i++) {
    const frame = await page.evaluate(t => window.frame(t), i / 16);
    if (!encoder.stdin.write(Buffer.from(frame, 'base64'))) await once(encoder.stdin, 'drain');
    if (i % 40 === 0) console.log('Rendered frame ' + i + '/240');
  }
  encoder.stdin.end();
  const [code] = await done;
  if (code !== 0) throw new Error(errors || 'ffmpeg exited ' + code);
  console.log('Saved ' + output);
} finally { encoder.stdin.destroy(); if (encoder.exitCode === null) encoder.kill(); await browser.close(); }
