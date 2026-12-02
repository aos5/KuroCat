// Inspect the real desktop WebView from the disposable Windows smoke-test profile.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

const endpoint = 'http://127.0.0.1:27439/json/list';
let target;
let discovery = 'No discovery response';
for (let attempt = 0; attempt < 45 && !target; attempt++) {
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(1500) });
    const pages = await response.json();
    discovery = JSON.stringify(pages.map(({type, url, title}) => ({type, url, title})));
    target = pages.find(page => page.webSocketDebuggerUrl && ['tauri.localhost', 'localhost'].includes(URL.parse(page.url)?.hostname));
  } catch (error) {
    discovery = String(error.cause || error);
  }
  if (attempt === 0 || attempt === 8) console.log('WebView2 discovery:', discovery);
  if (!target) await delay(1000);
}
assert.ok(target, `Packaged pet page must load in WebView2. Discovery: ${discovery}`);
const socket = new WebSocket(target.webSocketDebuggerUrl);
await once(socket, 'open');
let sequence = 0;
function evaluate(expression) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => finish(new Error('WebView evaluation timeout')), 10000);
    function finish(error, result) {
      clearTimeout(timer);
      socket.removeEventListener('message', receive);
      if (error) reject(error); else resolve(result);
    }
    function receive(event) {
      const msg = JSON.parse(event.data);
      if (msg.id !== id) return;
      const problem = msg.error || msg.result.exceptionDetails;
      finish(problem ? new Error(JSON.stringify(problem)) : undefined, msg.result?.result?.value);
    }
    socket.addEventListener('message', receive);
    socket.send(JSON.stringify({ id, method: 'Runtime.evaluate',
      params: {expression, awaitPromise: true, returnByValue: true} }));
  });
}

let received = 0;
const probe = createServer((_, res) => { received++; res.end(); });
probe.listen(0, '127.0.0.1');
await once(probe, 'listening');
try {
  // The test selects 2D so rendering is independent of the hosted runner's GPU.
  let painted = false;
  for (let attempt = 0; attempt < 25 && !painted; attempt++) {
    painted = await evaluate(`(() => {
      const canvas = document.querySelector('#pet-canvas');
      if (!canvas || !canvas.offsetWidth) return false;
      const ctx = canvas.getContext('2d');
      return !!ctx && ctx.getImageData(0,0,canvas.width,canvas.height).data.some((v,i) => i % 4 === 3 && v > 100);
    })()`);
    if (!painted) await delay(500);
  }
  assert.ok(painted, 'Pet canvas must contain visible pixels');
  const port = probe.address().port;
  const blocked = await evaluate(`(async () => {
    try { await fetch('http://127.0.0.1:${port}/privacy-probe'); return false; }
    catch { return true; }
  })()`);
  assert.ok(blocked, 'Page must refuse destinations outside the app origin');
  assert.equal(received, 0, 'The probe server must receive zero requests');
  console.log('WebView2 rendered the pet. Out-of-origin HTTP probe blocked before transmission.');
} finally {
  probe.close();
  socket.close();
}
