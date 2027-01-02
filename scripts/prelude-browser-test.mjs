import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: 'inherit' });
const errors = [];
const messages = [];
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Vite preview did not start')), 30000);
    const poll = async () => {
      try { const r = await fetch('http://127.0.0.1:4173/worldhood/'); if (r.ok) { clearTimeout(timer); resolve(); } else setTimeout(poll, 500); }
      catch { setTimeout(poll, 500); }
    };
    poll();
  });
  browser = await chromium.launch({ headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await page.addInitScript(() => {
    const originalGetContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function(type, attributes) {
      if (typeof type === 'string' && /^(webgl2?|experimental-webgl)$/i.test(type)) {
        attributes = { ...(attributes || {}), preserveDrawingBuffer: true };
      }
      return originalGetContext.call(this, type, attributes);
    };
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', msg => { messages.push(msg.text()); if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('requestfailed', req => errors.push('Request failed: ' + req.url() + ' ' + req.failure()?.errorText));
  await page.goto('http://127.0.0.1:4173/worldhood/?city=mostoles&prelude=1', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => document.querySelector('canvas'), null, { timeout: 60000 });
  await page.waitForFunction(() => window.__MOSTOLES_READY__ === true || document.body.innerText.includes('Móstoles está listo'), null, { timeout: 180000 }).catch(() => {});
  await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('honda_prelude_4.glb')), null, { timeout: 30000 }).catch(() => {});
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => /Entrar en Móstoles/i.test(b.innerText)), null, { timeout: 30000 }).catch(() => {});
  const enter = page.getByRole('button', { name: /Entrar en Móstoles/i }).first();
  if (await enter.count()) { await enter.click({ timeout: 10000 }).catch(() => {}); await page.waitForTimeout(12000); }
  // Preserve the WebGL drawing buffer in this diagnostic browser session so the rendered frame can be read after the render loop.
  const canvasData = await page.locator('canvas').first().evaluate(canvas => {
    try { return canvas.toDataURL('image/png'); }
    catch (error) { return { captureError: error.message }; }
  }).catch(error => ({ captureError: error.message }));
  if (typeof canvasData === 'string' && canvasData.startsWith('data:image/png;base64,')) {
    const png = Buffer.from(canvasData.slice('data:image/png;base64,'.length), 'base64');
    if (png.length > 10000) {
      writeFileSync('prelude-browser-test.png', png);
      console.log('[BuenDia Prelude] Canvas image saved via toDataURL:', png.length, 'bytes');
    } else console.warn('[BuenDia Prelude] Canvas image was unexpectedly small:', png.length, 'bytes');
  } else console.warn('[BuenDia Prelude] Canvas dataURL unavailable:', canvasData);
  const success = messages.some(m => m.includes('Honda installed successfully'));
  const failed = messages.filter(m => m.includes('[BuenDia Prelude]') && /\\b(?:failed|rejected|not found)\\b|\\bInvalid [A-Z]/.test(m));
  console.log(JSON.stringify({ success, failed, errors: errors.slice(0, 30), messages: messages.filter(m => m.includes('[BuenDia Prelude]')).slice(-15) }, null, 2));
  if (!success || failed.length || errors.length) process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  server.kill('SIGTERM');
}
