// Loaded only in the CI probe build. The release executable is staged first.
import { invoke } from '@tauri-apps/api/core';
import { prepareActorScene, flushHandoverWarmCache } from '../src/handoverLite/scene';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
async function checkHandoverPoses() {
  const scene = await prepareActorScene('tuxedo', 'xiaoyuanbao');
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 540;
    canvas.height = 565;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.translate(-930, 0);
    const resident = scene.drawResident(ctx, 0.72);
    ctx.clearRect(930, 0, canvas.width, canvas.height);
    const guest = scene.drawGuest(ctx, 0.72);
    if (Math.hypot(guest.paw[0] - resident.tail[0], guest.paw[1] - resident.tail[1]) > 1) {
      throw new Error('Extended forepaw missed the tail at contact');
    }
    // At contact one paw is raised. A scan just above the socks must cross
    // three distinct support legs, with transparent gaps between them.
    const pixels = ctx.getImageData(0, 493, canvas.width, 1).data;
    let legs = 0;
    let width = 0;
    for (let i = 3; i < pixels.length; i += 4) {
      width = pixels[i] > 128 ? width + 1 : 0;
      if (width === 8) legs++;
    }
    if (legs !== 3) throw new Error(`Expected three support legs, found ${legs}`);

    // At the end of the handover each white sock must be visible below its
    // darker forearm, with the pale chest still visible between the forelegs.
    ctx.setTransform(1, 0, 0, 1, -260, 0);
    ctx.clearRect(260, 0, canvas.width, canvas.height);
    scene.drawGuest(ctx, 6);
    const red = (x, y) => ctx.getImageData(x - 260, y, 1, 1).data[0];
    for (const [outer, inner, toe] of [[438, 474, 469], [565, 528, 533]]) {
      if (red(outer, 450) + 40 > red(toe, 530) || Math.abs(red(inner, 395) - red(500, 395)) > 20) {
        throw new Error('Seated sock or the pale chest-to-foreleg transition is missing');
      }
    }

    // Measure the crown and bridge against the pink nose in the front-facing frame.
    const paleRun = (y) => {
      const row = ctx.getImageData(476 - 260, y, 51, 1).data;
      const xs = [];
      for (let i = 0; i < 51; i++) {
        if (row[4 * i + 1] > 170) xs.push(476 + i);
      }
      if (!xs.length) throw new Error('Missing seated nose blaze');
      return { center: (xs[0] + xs[xs.length - 1]) / 2, width: xs.length };
    };
    const crown = paleRun(187);
    const bridge = paleRun(202);
    if ([crown, bridge].some(row => Math.abs(row.center - 501) > 1.5) ||
        crown.width < 8 || crown.width > bridge.width - 2 || bridge.width < 14) {
      throw new Error('Seated blaze must have a rounded crown centered over the nose');
    }
  } finally {
    scene.dispose();
    flushHandoverWarmCache();
  }
}

async function probe() {
  // The run has a disposable profile. Its existing counter reports progress to PowerShell
  // without enabling browser debugging or adding an IPC command to the distributed binary.
  const mark = () => invoke('record_treat_fed', { flavor: null });
  await mark();
  let painted = false;
  for (let attempt = 0; attempt < 100 && !painted; attempt++) {
    const canvas = document.querySelector('#pet-canvas');
    if (canvas?.offsetWidth && canvas.width > 1 && canvas.height > 1) {
      const pixels = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
      painted = pixels.some((value, index) => index % 4 === 3 && value > 100);
    }
    if (!painted) await delay(250);
  }
  if (!painted) throw new Error('No painted desktop canvas pixels');
  await checkHandoverPoses();
  await mark();
  try {
    const res = await fetch('http://127.0.0.1:27439/privacy-probe', { signal: AbortSignal.timeout(2000) });
    if (res.status !== 403) return;
  } catch {
    // CSP or the native filter may reject the request. The external listener separately
    // checks that no TCP connection reached the destination.
  }
  await mark();
}
void probe();
