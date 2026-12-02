// Loaded only in the CI probe build. The release executable is staged first.
import { invoke } from '@tauri-apps/api/core';

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));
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
