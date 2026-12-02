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
  ctx.moveTo(14, 0);
  ctx.bezierCurveTo(26, 1, 42, 8, 43, 21);
  ctx.bezierCurveTo(45, 35, 33, 57, 29, 77);
  ctx.bezierCurveTo(27, 86, 31, 89, 29, 94);
  ctx.bezierCurveTo(28, 100, 22, 100, 17, 99);
  ctx.bezierCurveTo(11, 101, 5, 100, 3, 97);
  ctx.bezierCurveTo(-1, 93, 1, 88, 3, 83);
  ctx.bezierCurveTo(5, 74, 4, 63, 6, 49);
  ctx.bezierCurveTo(9, 32, 9, 10, 14, 0);
  ctx.closePath();
  const sock = ctx.createLinearGradient(0, 0, 10, 99);
  const cuff = side < 0 ? 0.56 : 0.49;
  sock.addColorStop(0, 'rgba(240,236,224,0)');
  sock.addColorStop(0.19, '#e4dfd2');
  sock.addColorStop(0.31, '#595450');
  sock.addColorStop(cuff - 0.09, '#605b56');
  sock.addColorStop(cuff - 0.025, '#3a3635');
  sock.addColorStop(cuff + 0.035, '#dfdcd0');
  sock.addColorStop(cuff + 0.13, '#f7f5ea');
  sock.addColorStop(0.87, '#faf8ef');
  sock.addColorStop(1, '#e5dfd0');
  ctx.fillStyle = sock;
  ctx.fill();
  ctx.clip();
  // The pale fur continues down the inside of each forearm. A fine shadow
  // on its outside separates the wrist from the haunch at desktop scale.
  const round = ctx.createLinearGradient(3, 48, 37, 55);
  round.addColorStop(0, 'rgba(104,94,81,.29)');
  round.addColorStop(0.19, 'rgba(249,245,231,.56)');
  round.addColorStop(0.56, 'rgba(246,241,225,.05)');
  round.addColorStop(1, 'rgba(61,54,52,.20)');
  ctx.fillStyle = round;
  ctx.fill();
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
