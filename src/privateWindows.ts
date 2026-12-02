import { listen } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { KuroCatEngine } from './catEngine';
import type { KuroCatEngine3D } from './catEngine3d';
import { BUILTIN_WEB_CATS } from '../website/src/builtinCats';

const flatCanvas = document.querySelector<HTMLCanvasElement>('#flat')!;
const plushCanvas = document.querySelector<HTMLCanvasElement>('#plush')!;
const status = document.querySelector<HTMLOutputElement>('#error')!;
const skins = BUILTIN_WEB_CATS.filter((skin) => skin.id !== 'dafeiyu');
const flat = new KuroCatEngine(flatCanvas, { embedded: true });
let plush: KuroCatEngine3D | undefined;
let engine: KuroCatEngine | KuroCatEngine3D = flat;
let skinIndex = 0;
let preferFlat = false;
let loading = false;

function showMessage(text: string) {
  status.textContent = text;
  status.hidden = false;
}

function selectEngine() {
  const next = !preferFlat && plush ? plush : flat;
  if (engine !== next) engine.stop();
  engine = next;
  flatCanvas.hidden = engine !== flat;
  plushCanvas.hidden = engine === flat;
  engine.showKeyBubbles = false;
  if (engine === flat) flat.setCatAppearance(skins[skinIndex].id, skins[skinIndex]);
  else plush?.setCatSkin(skins[skinIndex]);
  engine.resize();
  engine.start();
}

async function setRenderMode(useFlat: boolean) {
  preferFlat = useFlat;
  if (preferFlat || plush || loading) {
    selectEngine();
    return;
  }
  loading = true;
  try {
    const { KuroCatEngine3D } = await import('./catEngine3d');
    if (preferFlat) return;
    const candidate = new KuroCatEngine3D(plushCanvas, { embedded: true });
    if (candidate.isContextLost()) {
      candidate.dispose();
      throw new Error('WebGL unavailable');
    }
    plush = candidate;
    plush.setRenderStyle('3d');
    plush.setFpsCap(30);
  } catch {
    showMessage('3D 暂不可用，已切换到 2D。');
  } finally {
    loading = false;
    selectEngine();
  }
}

// These are animation targets, independent of the contents of every input packet.
const pawTargets = [0x46, 0x4a, 0x44, 0x4b];
let step = 0;
function typingPulse() {
  const target = pawTargets[step];
  step = (step + 1) % pawTargets.length;
  const recipient = engine;
  recipient.onKeyDown(target, false);
  window.setTimeout(() => recipient.onKeyUp(target), 80);
}

let down: { x: number; y: number } | undefined;
window.addEventListener('pointerdown', (event) => {
  if (event.button === 0) down = { x: event.clientX, y: event.clientY };
});
window.addEventListener('pointermove', (event) => {
  if (down && event.buttons === 1 && Math.hypot(event.clientX - down.x, event.clientY - down.y) > 4) {
    down = undefined;
    void getCurrentWindow().startDragging().catch(() => showMessage('窗口移动失败。'));
    return;
  }
  engine.onGlobalMouseMove(event.clientX / innerWidth, event.clientY / innerHeight);
});
window.addEventListener('pointerup', (event) => {
  if (down && event.button === 0) engine.onCatTapAtClientPoint(event.clientX, event.clientY);
  down = undefined;
});
window.addEventListener('pointercancel', () => { down = undefined; });
window.addEventListener('blur', () => { down = undefined; });
window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  void invoke('show_menu').catch(() => showMessage('请使用系统托盘菜单。'));
});

async function init() {
  selectEngine();
  await Promise.all([
    listen('typing-pulse', typingPulse),
    listen<boolean>('flat-mode', ({ payload }) => { void setRenderMode(payload); }),
    listen('next-skin', () => { skinIndex = (skinIndex + 1) % skins.length; selectEngine(); }),
    listen('input-error', () => showMessage('Windows 未能切换键盘感应状态。')),
  ]);
  await setRenderMode(false);
}
void init().catch(() => showMessage('桌宠输入服务未连接。'));
