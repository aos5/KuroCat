import { acquirePooledCanvas } from './canvasPool.js';

// Side poses use stage pixels: x increases toward the tail, y=0 is the floor.
// The head, coat, tail and contact cues still come from the original exposure.
const coats = {
  black: ['#222225', '#1a1a1e', '#18181a', '#474348', '#383539'],
  tuxedo: ['#29292d', '#232427', '#faf9f3', '#b6b7b5', '#37373b'],
  xiaoyuanbao: ['#302c2c', '#282526', '#faf8ef', '#bdbab3', '#494441'],
  siamese: ['#b5967e', '#584239', '#46342d', '#4a3931', '#74584a'],
  ragdoll: ['#eee4d6', '#e8dfd2', '#fff9ee', '#cabeb2', '#d3c5b7'],
  'orange-tabby': ['#d69855', '#cd8d51', '#f7dbab', '#c8ac87', '#ac723f'],
  calico: ['#38363a', '#b9834f', '#fbf6e9', '#c2b9aa', '#675b50'],
};

function clamp(x, lo, hi) {
  return Math.max(lo, Math.min(hi, x));
}

// Intersect two circles to bend the elbow/hock without pulling the ribcage.
function joint(root, end, upper, lower, bend) {
  const dx = end.x - root.x,
    dy = end.y - root.y;
  const span = Math.max(0.01, Math.hypot(dx, dy));
  const d = clamp(span, Math.abs(upper - lower) + 0.01, upper + lower - 0.01);
  const along = (upper * upper - lower * lower + d * d) / (2 * d);
  const cross = bend * Math.sqrt(Math.max(0, upper * upper - along * along));
  return { x: root.x + (along * dx + cross * dy) / span, y: root.y + (along * dy - cross * dx) / span };
}

function normal(a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    n = Math.max(0.01, Math.hypot(dx, dy));
  return { x: -dy / n, y: dx / n };
}

function limb(ctx, coat, hip, far, root, pad, cuff) {
  // A lifted pad rotates along the forearm. Planted pads stay flat on the desk.
  const reach = hip ? 0 : clamp((-pad.y - 25) / 105, 0, 1);
  const end = { x: pad.x + 5 + 19 * reach, y: pad.y - 18 + 18 * reach };
  const knee = joint(root, end, hip ? 93 : 96, hip ? 96 : 102, hip ? -1 : 1);
  const upper = normal(root, knee),
    lower = normal(knee, end),
    middle = normal(root, end);
  const depth = far ? 0.84 : 1;
  const r = (hip ? 44 : 30) * depth,
    k = (hip ? 26 : 21) * depth,
    w = 17 * depth;
  const gradient = ctx.createLinearGradient(root.x, root.y, end.x, end.y);
  const top = hip ? coat[1] : coat[0];
  const sock = far ? coat[3] : coat[2];
  gradient.addColorStop(0, top);
  if (coat === coats.xiaoyuanbao) {
    for (const c of [0.32, 0.6, 0.84]) {
      gradient.addColorStop((c - 0.09) * cuff, top);
      gradient.addColorStop(c * cuff, '#3b3735');
      gradient.addColorStop((c + 0.09) * cuff, top);
    }
  }
  gradient.addColorStop(cuff, top);
  gradient.addColorStop(Math.min(1, cuff + 0.09), sock);
  gradient.addColorStop(1, sock);
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(root.x + upper.x * r, root.y + upper.y * r);
  const edge = (p, n, width) => ({ x: p.x + n.x * width, y: p.y + n.y * width });
  const along = (p, n, d) => [p.x + n.y * d, p.y - n.x * d];
  const elbow = edge(knee, middle, k),
    wrist = edge(end, lower, w);
  const innerElbow = edge(knee, middle, -k),
    innerWrist = edge(end, lower, -w);
  const shoulder = edge(root, upper, r),
    innerShoulder = edge(root, upper, -r);
  ctx.bezierCurveTo(...along(shoulder, upper, 36), ...along(elbow, middle, -18), elbow.x, elbow.y);
  ctx.bezierCurveTo(...along(elbow, middle, 18), ...along(wrist, lower, -26), wrist.x, wrist.y);
  // Roll the toe from a planted pad to a horizontal cap. Matching both
  // wrist tangents keeps the silhouette smooth through intermediate angles.
  const angle = (0.67 + 0.33 * reach) * Math.PI;
  const dir = { x: Math.cos(angle), y: Math.sin(angle) };
  const across = { x: -dir.y, y: dir.x };
  const padRadius = (21 - 7 * reach) * depth;
  const toe = { x: pad.x + dir.x * 16 * depth, y: pad.y + dir.y * 12 * depth };
  const outer = edge(pad, across, padRadius),
    inner = edge(pad, across, -padRadius);
  const cap = 0.55 * padRadius;
  ctx.bezierCurveTo(...along(wrist, lower, 10), ...along(outer, across, -7), outer.x, outer.y);
  ctx.bezierCurveTo(...along(outer, across, 9), toe.x + across.x * cap, toe.y + across.y * cap, toe.x, toe.y);
  ctx.bezierCurveTo(
    toe.x - across.x * cap,
    toe.y - across.y * cap,
    ...along(inner, across, 9),
    inner.x,
    inner.y,
  );
  ctx.bezierCurveTo(...along(inner, across, -7), ...along(innerWrist, lower, 10), innerWrist.x, innerWrist.y);
  ctx.bezierCurveTo(
    ...along(innerWrist, lower, -26),
    ...along(innerElbow, middle, 18),
    innerElbow.x,
    innerElbow.y,
  );
  ctx.bezierCurveTo(
    ...along(innerElbow, middle, -18),
    ...along(innerShoulder, upper, 36),
    innerShoulder.x,
    innerShoulder.y,
  );
  ctx.quadraticCurveTo(...along(root, upper, -r), shoulder.x, shoulder.y);
  ctx.fill();
  const shade = ctx.createLinearGradient(
    end.x - lower.x * w,
    end.y - lower.y * w,
    end.x + lower.x * w,
    end.y + lower.y * w,
  );
  shade.addColorStop(0, 'rgba(18,16,16,.12)');
  shade.addColorStop(0.42, 'rgba(255,246,224,.07)');
  shade.addColorStop(0.76, 'rgba(255,246,224,.03)');
  shade.addColorStop(1, 'rgba(18,16,16,.12)');
  ctx.fillStyle = shade;
  ctx.fill();
}

// Build the ribcage in pose space so reaching and stepping never deform its underside.
function torso(ctx, id, shift, arch, paintExposure) {
  const coat = coats[id],
    back = -295 - 24 * arch;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-168 + shift, -261);
  ctx.bezierCurveTo(-139 + shift, back - 4, -90, back - 19, -35, back - 23);
  for (let i = 0; i < 3; i++) {
    const x = -35 + 39 * i,
      y = back - 23 + i * i * 1.35;
    ctx.quadraticCurveTo(x + 17, y - 3 - arch * 6, x + 24, y - arch * (11 - i));
    ctx.quadraticCurveTo(x + 32, y - 1, x + 39, y + (2 * i + 1) * 1.35);
  }
  ctx.quadraticCurveTo(120, back - 8, 143, back + 8);
  ctx.bezierCurveTo(190, back + 34, 203, -164, 161, -129);
  ctx.bezierCurveTo(125, -97, 84, -120, 57, -130);
  ctx.bezierCurveTo(-4, -153, -53, -102, -109 + shift, -128);
  ctx.bezierCurveTo(-156 + shift, -146, -184 + shift, -214, -168 + shift, -261);
  ctx.closePath();
  const fur = ctx.createLinearGradient(0, back - 25, 0, -107);
  fur.addColorStop(0, coat[4]);
  fur.addColorStop(0.34, coat[0]);
  fur.addColorStop(1, coat[1]);
  ctx.fillStyle = fur;
  ctx.fill();
  ctx.clip();
  if (id === 'xiaoyuanbao' || id === 'tuxedo') {
    // Broad shading rounds the flank at the same scale as the painted head.
    const flank = ctx.createLinearGradient(0, back + 36, 38, -108);
    flank.addColorStop(0, 'rgba(220,210,195,.045)');
    flank.addColorStop(0.49, 'rgba(255,244,221,.015)');
    flank.addColorStop(1, 'rgba(0,0,0,.20)');
    ctx.fillStyle = flank;
    ctx.fill();
  }
  if (id === 'xiaoyuanbao' || id === 'orange-tabby') {
    for (let i = 0; i < 3; i++) {
      const x = 4 + i * 53;
      ctx.beginPath();
      ctx.moveTo(x - 16, back - 22);
      ctx.quadraticCurveTo(x + 17, back + 52, x + 8, -158 - i * 3);
      ctx.quadraticCurveTo(x + 38, back + 47, x + 7, back - 22);
      ctx.closePath();
      const band = ctx.createLinearGradient(0, back, 0, -145);
      band.addColorStop(0, id === 'xiaoyuanbao' ? 'rgba(98,89,79,.23)' : 'rgba(128,71,31,.50)');
      band.addColorStop(1, 'rgba(70,59,48,0)');
      ctx.fillStyle = band;
      ctx.fill();
    }
  }
  if (id !== 'xiaoyuanbao' && id !== 'tuxedo') {
    // Preserve each original coat and its markings over the new ribcage.
    paintExposure();
  }
  if (id === 'tuxedo' || id === 'xiaoyuanbao' || id === 'calico' || id === 'ragdoll') {
    const bib = ctx.createLinearGradient(-158, 0, -33, 0);
    bib.addColorStop(0, coat[2]);
    bib.addColorStop(1, id === 'calico' ? '#ede5d7' : '#e4dfd2');
    ctx.fillStyle = bib;
    ctx.beginPath();
    ctx.moveTo(-198 + shift, -292);
    ctx.bezierCurveTo(-137 + shift, -246, -83 + shift, -258, -67 + shift, -230);
    ctx.bezierCurveTo(-69 + shift, -205, -99 + shift, -171, -96 + shift, -139);
    ctx.quadraticCurveTo(-108 + shift, -145, -119 + shift, -157);
    ctx.quadraticCurveTo(-121 + shift, -139, -130 + shift, -117);
    ctx.lineTo(-215 + shift, -121);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function sideProfile(ctx, id, shift, feet, paintExposure, resident, arch) {
  const coat = coats[id];
  const roots = [
    { x: 79, y: -168 },
    { x: -75 + shift, y: -181 },
    { x: 130, y: -179 },
    { x: -122 + shift, y: -190 },
  ];
  const tipY = -368 - 27 * arch;
  ctx.save();
  ctx.lineWidth = 32;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const tail = ctx.createLinearGradient(135, 0, 298, 0);
  tail.addColorStop(0, coat[0]);
  tail.addColorStop(0.74, coat[1]);
  const tip = id === 'tuxedo' ? coat[2] : id === 'xiaoyuanbao' ? coat[4] : coat[1];
  tail.addColorStop(0.89, id === 'tuxedo' ? coat[1] : tip);
  tail.addColorStop(0.98, tip);
  ctx.strokeStyle = tail;
  ctx.beginPath();
  ctx.moveTo(133, -213);
  ctx.bezierCurveTo(240, -209, 201, tipY + 65, 246, tipY + 17);
  ctx.quadraticCurveTo(260, tipY - 4, 290, tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,222,.035)';
  ctx.lineWidth = 23;
  ctx.stroke();
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.restore();
  limb(ctx, coat, true, true, roots[0], feet[0], 0.59);
  limb(ctx, coat, false, true, roots[1], feet[1], 0.48);
  limb(ctx, coat, true, false, roots[2], feet[2], 0.56);
  limb(ctx, coat, false, false, roots[3], feet[3], 0.48);
  torso(ctx, id, shift, arch, paintExposure);
  if (resident) {
    ctx.save();
    ctx.translate(shift, 0);
    ctx.beginPath();
    ctx.moveTo(-345, -610);
    ctx.lineTo(-8, -610);
    ctx.lineTo(-8, -328);
    ctx.bezierCurveTo(5, -256, -29, -217, -91, -205);
    ctx.bezierCurveTo(-147, -191, -232, -211, -285, -266);
    ctx.lineTo(-345, -275);
    ctx.closePath();
    ctx.clip();
    ctx.translate(-shift, 0);
    paintExposure();
    ctx.restore();
  }
}

// Blend complete registered poses in premultiplied alpha. Blending the legs
// and torso separately makes overlapping areas translucent on a dark desktop.
export function sideTransition(ctx, weight, x, y, profile, original) {
  if (weight >= 1) {
    profile(ctx);
    return;
  }
  if (weight <= 0) {
    original(ctx);
    return;
  }
  const w = 752,
    h = 584,
    left = x - 400,
    top = y - 568;
  const old = acquirePooledCanvas('side-blend-old', w, h, false);
  const next = acquirePooledCanvas('side-blend-next', w, h, false);
  for (const [layer, draw] of [
    [old, original],
    [next, profile],
  ]) {
    layer.ctx.save();
    layer.ctx.translate(-left, -top);
    draw(layer.ctx);
    layer.ctx.restore();
  }
  old.ctx.save();
  old.ctx.globalCompositeOperation = 'destination-in';
  old.ctx.fillStyle = 'rgba(0,0,0,' + (1 - weight) + ')';
  old.ctx.fillRect(0, 0, w, h);
  old.ctx.globalCompositeOperation = 'lighter';
  old.ctx.globalAlpha = weight;
  old.ctx.drawImage(next.canvas, 0, 0);
  old.ctx.restore();
  ctx.drawImage(old.canvas, left, top);
}

// Recover pads obscured by a nearer leg using their adjacent walk exposures.
export function guestFeet(frames) {
  const bands = [
    [5, 125],
    [-139, -2],
    [132, 265],
  ];
  const tracks = bands.map(([lo, hi]) => {
    const found = frames.map((f) => f[10].find(([x]) => x >= lo && x <= hi));
    return found.map((v, i) => {
      if (v) return v;
      let before = 1,
        after = 1;
      while (before < frames.length && !found[(i - before + frames.length) % frames.length]) before++;
      while (after < frames.length && !found[(i + after) % frames.length]) after++;
      const a = found[(i - before + frames.length) % frames.length],
        b = found[(i + after) % frames.length];
      if (!a || !b) return [(lo + hi) / 2, 0, 1];
      const u = before / (before + after);
      return a.map((n, j) => n + (b[j] - n) * u);
    });
  });
  return (f, walk) => {
    const feet = bands.map(([lo, hi], leg) => {
      let row;
      if (walk) {
        const a = tracks[leg][walk.i],
          b = tracks[leg][(walk.i + 1) % frames.length];
        row = a.map((v, j) => v + (b[j] - v) * walk.u);
      } else row = f[10].find(([x]) => x >= lo && x <= hi) || tracks[leg][0];
      const lift = walk ? 13 * Math.max(0, 1 - row[2]) ** 2 : 0;
      return { x: row[0], y: (leg === 2 ? -12 : -16) - lift };
    });
    const a = walk ? frames[walk.i] : f,
      b = walk ? frames[(walk.i + 1) % frames.length] : f,
      u = walk?.u ?? 0;
    feet.push({ x: a[6] + (b[6] - a[6]) * u + 14, y: Math.min(-12, a[7] + (b[7] - a[7]) * u + 5) });
    return feet;
  };
}
