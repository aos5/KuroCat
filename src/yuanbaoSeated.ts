// Front view of the resting leg, in units of shoulder-to-floor height. Each leg
// is painted separately so the other paw stays planted when a key is pressed.
export function drawYuanbaoRestLeg(
  ctx: CanvasRenderingContext2D,
  side: -1 | 1,
  chestX: number,
  chestY: number,
  baseX: number,
  floorY: number,
  span: number,
): void {
  ctx.save();
  const height = floorY - chestY;
  ctx.transform((side * span) / 100, 0, (baseX - chestX) / 100, height / 100, chestX, chestY);
  ctx.beginPath();
  // Start inside the bib. The lower half has a silhouette; the upper half
  // picks up the existing chest instead of painting a separate shoulder cap.
  ctx.moveTo(19, 0);
  ctx.bezierCurveTo(34, 0, 44, 10, 42, 26);
  ctx.bezierCurveTo(41, 45, 32, 64, 29, 80);
  ctx.bezierCurveTo(28, 87, 32, 91, 29, 95);
  ctx.bezierCurveTo(27, 100, 21, 100, 17, 99);
  ctx.bezierCurveTo(12, 101, 5, 100, 3, 97);
  ctx.bezierCurveTo(0, 93, 1, 88, 4, 83);
  ctx.bezierCurveTo(6, 73, 5, 62, 7, 50);
  ctx.bezierCurveTo(10, 31, 12, 10, 19, 0);
  ctx.closePath();
  ctx.clip();
  const sock = ctx.createLinearGradient(0, 0, 0, 100);
  sock.addColorStop(0.12, 'rgba(249,247,238,0)');
  sock.addColorStop(0.40, 'rgba(247,244,233,.65)');
  sock.addColorStop(0.67, '#f6f3e9');
  sock.addColorStop(0.89, '#faf8ef');
  sock.addColorStop(1, '#e7e1d2');
  ctx.fillStyle = sock;
  ctx.fillRect(0, 0, 46, 102);
  // A tapered piece of flank pigment continues onto the outer foreleg.
  // The inner half stays pale from the chest to the toes.
  ctx.save();
  if (side < 0) ctx.translate(-1, 4);
  ctx.beginPath();
  ctx.moveTo(48, 9);
  ctx.bezierCurveTo(43, 17, 38, 23, 32, 29);
  ctx.bezierCurveTo(29, 33, 30, 38, 28, 42);
  ctx.bezierCurveTo(27, 46, 25, 53, 22, 56);
  ctx.bezierCurveTo(28, 55, 34, 53, 39, 47);
  ctx.lineTo(48, 41);
  ctx.closePath();
  const patch = ctx.createLinearGradient(27, 45, 45, 49);
  patch.addColorStop(0, 'rgba(86,79,73,.18)');
  patch.addColorStop(.34, 'rgba(75,68,63,.62)');
  patch.addColorStop(1, '#322f2e');
  ctx.fillStyle = patch;
  ctx.fill();
  ctx.clip();
  ctx.beginPath();
  ctx.moveTo(31, 38);
  ctx.quadraticCurveTo(36, 41, 42, 38);
  ctx.moveTo(27, 46);
  ctx.quadraticCurveTo(34, 48, 39, 44);
  ctx.strokeStyle = 'rgba(48,43,41,.25)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
  // Keep only a tapered crease between the legs, fading into the white chest.
  const crease = ctx.createLinearGradient(0, 48, 0, 99);
  crease.addColorStop(0, 'rgba(144,129,111,0)');
  crease.addColorStop(.64, 'rgba(144,129,111,.30)');
  crease.addColorStop(1, 'rgba(144,129,111,.49)');
  ctx.strokeStyle = crease;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(8, 48);
  ctx.bezierCurveTo(6, 63, 7, 76, 4, 84);
  ctx.quadraticCurveTo(0, 92, 4, 97);
  ctx.stroke();
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = 'rgba(110,100,86,.48)';
  for (const x of [11, 20]) {
    ctx.beginPath();
    ctx.moveTo(x, 98);
    ctx.quadraticCurveTo(x + 1, 95.5, x, 93.2);
    ctx.stroke();
  }
  ctx.restore();
}
