// Regenerates the guide's screenshots into public/guide/.
// Usage: start `pnpm dev --port 5199`, then `node scripts/guide-shots/capture.mjs [baseUrl]`.
// Drives headless Chromium over the DevTools protocol (Node's built-in WebSocket).
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const base = process.argv[2] ?? 'http://localhost:5199';
const port = 9333;
const out = new URL('../../public/guide/', import.meta.url);

// name, workspace tab to open, element to capture, max height in CSS px.
const SHOTS = [
  ['residences', 'islands', '.population-section', 700],
  ['coverage', 'islands', '.coverage-section', 900],
  ['islands', 'islands', '.islands-section', 1300],
  ['production', 'production', '#workspace-production .production-section', 1100],
  ['growth', 'growth', '.growth-milestones', 1100],
];

const chromium = spawn('chromium', [
  '--headless=new', '--disable-gpu', '--no-sandbox', `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'guide-shots-'))}`, 'about:blank',
], { stdio: 'ignore' });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  let target;
  for (let attempt = 0; attempt < 50 && !target; attempt += 1) {
    await sleep(200);
    target = await fetch(`http://127.0.0.1:${port}/json/list`).then((res) => res.json())
      .then((list) => list.find((entry) => entry.type === 'page')).catch(() => undefined);
  }
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, (message) => (message.error ? reject(new Error(`${method}: ${message.error.message}`)) : resolve(message.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
  const waitFor = async (expression) => {
    for (let attempt = 0; attempt < 100; attempt += 1) {
      if (await evaluate(expression).catch(() => false)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for ${expression}`);
  };

  // The user's setup: a 2560 px wide window at 120% zoom.
  await send('Emulation.setDeviceMetricsOverride', { width: 2133, height: 1400, deviceScaleFactor: 1.2, mobile: false });
  await send('Page.navigate', { url: `${base}/scripts/guide-shots/seed.html` });
  await waitFor(`location.pathname === '/' && !!document.querySelector('.islands-section')`);

  for (const [name, workspace, selector, maxHeight] of SHOTS) {
    await evaluate(`document.getElementById('tab-${workspace}').click()`);
    await waitFor(`!!document.querySelector(${JSON.stringify(selector)})?.getClientRects().length`);
    await sleep(300);
    const rect = await evaluate(`(() => {
      const box = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
      return { x: box.left + scrollX, y: box.top + scrollY, width: box.width, height: box.height };
    })()`);
    const { data } = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { ...rect, height: Math.min(rect.height, maxHeight), scale: 1 },
    });
    writeFileSync(new URL(`${name}.png`, out), Buffer.from(data, 'base64'));
    console.log(`${name}.png ${Math.round(rect.width)}×${Math.round(Math.min(rect.height, maxHeight))}`);
  }
  socket.close();
} finally {
  chromium.kill();
}
