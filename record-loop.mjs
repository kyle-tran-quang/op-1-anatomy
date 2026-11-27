/**
 * Renders OP-1 anatomy showcase videos (line style) to seamless, looping
 * 1080 x 1080 MP4s in ./videos. The scene is stepped by hand, one fixed
 * timestep per frame, so the result is deterministic and not tied to
 * real-time playback.
 *
 *   python3 -m http.server 5599          (from this folder, in another shell)
 *   node record-loop.mjs [loop|select|all]
 *
 *   loop    4 s   assembled -> exploded -> assembled
 *   select  8 s   from the exploded view, isolate display & speaker, back,
 *                 isolate keys, back
 *
 * Needs playwright-core, Chromium and ffmpeg. Override paths with
 * PLAYWRIGHT_CORE and CHROMIUM_PATH if yours differ.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_CORE ?? '/Users/kyletran/career-ops/node_modules/playwright-core',
);

const URL = process.env.OP1_URL ?? 'http://127.0.0.1:5599/index.html';
const SIZE = 1080;
const FPS = 60;

/*
 * Timelines, in scene seconds. The video plays them at `speed` x.
 *  events    [time, scene method, ...args]
 *            'view' is special: ['view', az, el] sets the camera target angles in
 *            degrees. TOP_DOWN faces the isolated part square-on from above (the
 *            scene's own turn() clamps elevation at 78 degrees, and exactly 90 would
 *            leave lookAt with no up vector).
 *  labels    [in, out] runs: labels fade in at `in` and out at `out` (over `fade`).
 *            Selecting or going back swaps the label set instantly, so every
 *            run must finish fading before the next event.
 *  The last frame has to match the first so the loop is seamless: the exploded
 *  timeline starts settled with labels on, and ends the same way.
 */
const TOP_DOWN = [0, 89.9];

const TIMELINES = {
  loop: {
    out: 'videos/op-1-anatomy-loop.mp4',
    speed: 2,
    duration: 8, // collapse takes ~2.2 s with the stagger, the rest lets the camera settle
    fade: 0.4,
    startExploded: false,
    events: [
      [0.3, 'explode'],
      [4.6, 'collapse'],
    ],
    labels: [[2.0, 4.2]],
  },
  select: {
    out: 'videos/op-1-anatomy-select.mp4',
    speed: 1,
    duration: 8,
    fade: 0.3,
    startExploded: true,
    events: [
      [0.5, 'select', 'display'],
      [0.5, 'view', ...TOP_DOWN],
      [3.1, 'back'],
      [3.5, 'select', 'keys'],
      [3.5, 'view', ...TOP_DOWN],
      [6.3, 'back'],
    ],
    labels: [
      [-1, 0.2], // exploded overview
      [1.3, 2.8], // display & speaker
      [4.5, 6.0], // keys
      [7.0, Infinity], // exploded overview again
    ],
  },
};

const chromePath =
  process.env.CHROMIUM_PATH ??
  '/Users/kyletran/Library/Caches/ms-playwright/chromium-1254/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing';

function labelOpacityAt(t, { labels, fade }) {
  let best = 0;
  for (const [tin, tout] of labels) {
    const up = Math.min(1, Math.max(0, (t - tin) / fade));
    const down = Math.min(1, Math.max(0, 1 - (t - tout) / fade));
    best = Math.max(best, Math.min(up, down));
  }
  return best;
}

async function record(name, browser) {
  const tl = TIMELINES[name];
  mkdirSync(new globalThis.URL('./videos/', import.meta.url), { recursive: true });

  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: `
      .style-switch, .back, .caption, .panel { display: none !important; }
      .labels, .labels-svg g, .label { transition: none !important; }
    `,
  });
  await page.evaluate(() => document.fonts.ready);

  // line style, and take over the render loop
  await page.evaluate((startExploded) => {
    const s = window.op1;
    s.setStyle('line');
    cancelAnimationFrame(s.raf);
    document.querySelector('#labels').style.opacity = '0';
    if (startExploded) s.explode();
    // the camera starts mid-ease from its constructor values: settle it so frame 0 matches the last frame
    for (let i = 0; i < 200; i++) s.update(0.05);
  }, tl.startExploded);

  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe', '-framerate', String(FPS), '-i', '-',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '14',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      new globalThis.URL(`./${tl.out}`, import.meta.url).pathname,
    ],
    { stdio: ['pipe', 'inherit', 'inherit'] },
  );

  const frames = Math.round((tl.duration / tl.speed) * FPS);
  const dt = tl.speed / FPS; // scene seconds per frame
  const pending = [...tl.events];

  for (let i = 0; i < frames; i++) {
    const t = i * dt;
    const due = [];
    while (pending.length && t >= pending[0][0]) due.push(pending.shift().slice(1));

    await page.evaluate(
      ({ dt, due, labelOpacity }) => {
        const s = window.op1;
        for (const [method, ...args] of due) {
          if (method === 'view') {
            s.camTarget.az = args[0];
            s.camTarget.el = args[1];
          } else s[method](...args);
        }
        document.querySelector('#labels').style.opacity = String(labelOpacity);
        s.update(dt);
        s.renderer.render(s.scene, s.camera);
        s.onFrame();
      },
      { dt, due, labelOpacity: labelOpacityAt(t, tl) },
    );

    const png = await page.screenshot({ type: 'png' });
    if (!ffmpeg.stdin.write(png)) await new Promise((r) => ffmpeg.stdin.once('drain', r));
    if (i % 60 === 0) console.log(`${name}: frame ${i}/${frames}`);
  }

  ffmpeg.stdin.end();
  await new Promise((resolve, reject) => {
    ffmpeg.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
  });
  await page.close();
  console.log(`wrote ${tl.out}`);
}

const arg = process.argv[2] ?? 'all';
const names = arg === 'all' ? Object.keys(TIMELINES) : [arg];
if (names.some((n) => !TIMELINES[n])) {
  console.error(`unknown timeline "${arg}". Use: ${Object.keys(TIMELINES).join(' | ')} | all`);
  process.exit(1);
}

const browser = await chromium.launch({ executablePath: chromePath, args: ['--use-angle=metal'] });
for (const name of names) await record(name, browser);
await browser.close();
