/**
 * 粗描边魔性卡通矢量绘制工具集（《瓦里奥制造》/《节奏天国》高对比波普风）
 */
export const INK = '#1E1E2C';

export function roundRectPath(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + radius, y);
  g.arcTo(x + w, y, x + w, y + h, radius);
  g.arcTo(x + w, y + h, x, y + h, radius);
  g.arcTo(x, y + h, x, y, radius);
  g.arcTo(x, y, x + w, y, radius);
  g.closePath();
}

export function drawCard(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  shadowOffset = 4,
  strokeWidth = 3
): void {
  if (shadowOffset > 0) {
    roundRectPath(g, x, y + shadowOffset, w, h, r);
    g.fillStyle = INK;
    g.fill();
  }
  roundRectPath(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  if (strokeWidth > 0) {
    g.lineWidth = strokeWidth;
    g.strokeStyle = INK;
    g.stroke();
  }
}

export function drawOutlinedText(
  g: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  fill: string,
  outlineWidth = 5,
  align: CanvasTextAlign = 'center'
): void {
  g.save();
  g.font = font;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  if (outlineWidth > 0) {
    g.lineWidth = outlineWidth;
    g.strokeStyle = INK;
    g.strokeText(text, x, y);
  }
  g.fillStyle = fill;
  g.fillText(text, x, y);
  g.restore();
}

/**
 * 绘制《节奏天国》风格 4 拍子口令节拍灯条
 * labels 例如 ['1·嘿', '2·哈', '3·咻', '4·夹!']，activeStep = 0..3
 */
export function drawBeatCueBar(
  g: CanvasRenderingContext2D,
  cx: number,
  y: number,
  labels: string[],
  activeStep: number,
  pulse: number,
  actionStepIndex = labels.length - 1
): void {
  const count = labels.length;
  const itemW = Math.min(72, Math.floor(310 / Math.max(1, count)));
  const gap = 8;
  const totalW = count * itemW + (count - 1) * gap;
  const startX = cx - totalW / 2;

  for (let i = 0; i < count; i++) {
    const isCurrent = i === activeStep;
    const isAction = i === actionStepIndex;
    const scale = isCurrent ? 1 + pulse * 0.14 : 1;
    const bx = startX + i * (itemW + gap) + itemW / 2;

    g.save();
    g.translate(bx, y);
    g.scale(scale, scale);
    const fill = isCurrent
      ? isAction
        ? '#FF2A55'
        : '#FFBE0B'
      : isAction
        ? '#FFE4E6'
        : '#FFFFFF';
    drawCard(g, -itemW / 2, -16, itemW, 32, 10, fill, isCurrent ? 3 : 2, 2.5);
    g.fillStyle = isCurrent && isAction ? '#FFFFFF' : INK;
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(labels[i], 0, 1);
    g.restore();
  }
}

/** 绘制漫画放射速度线背景（强化律动感） */
export function drawActionLines(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  time: number,
  color = 'rgba(30, 30, 44, 0.055)'
): void {
  g.save();
  g.translate(cx, cy);
  g.fillStyle = color;
  const rays = 18;
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2 + time * 0.15;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 560, Math.sin(a) * 560);
    g.lineTo(Math.cos(a + 0.07) * 560, Math.sin(a + 0.07) * 560);
    g.closePath();
    g.fill();
  }
  g.restore();
}

/** 绘制魔性打工人头像（支持节拍点头 & 表情切换） */
export function drawWorkerAvatar(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale = 1,
  mood: 'normal' | 'panic' | 'cool' | 'ko' = 'normal',
  beatPulse = 0
): void {
  g.save();
  // 随音乐节拍 Q 弹点头 (Head Bop!)
  const bopY = beatPulse * 4;
  const squashX = 1 + beatPulse * 0.045;
  const squashY = 1 - beatPulse * 0.045;
  g.translate(cx, cy + bopY);
  g.scale(scale * squashX, scale * squashY);

  // 身体衬衫
  roundRectPath(g, -34, 24, 68, 46, 16);
  g.fillStyle = '#4CC9F0';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();

  // 红领带
  g.beginPath();
  g.moveTo(0, 26);
  g.lineTo(7, 46);
  g.lineTo(0, 56);
  g.lineTo(-7, 46);
  g.closePath();
  g.fillStyle = '#F72585';
  g.fill();
  g.stroke();

  // 圆脑袋
  g.beginPath();
  g.arc(0, 0, 32, 0, Math.PI * 2);
  g.fillStyle = '#FFE5D9';
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = INK;
  g.stroke();

  // 呆毛头发
  g.beginPath();
  g.moveTo(-26, -16);
  g.quadraticCurveTo(0, -42, 26, -16);
  g.quadraticCurveTo(10, -28, -26, -16);
  g.fillStyle = '#2B2D42';
  g.fill();
  g.stroke();

  g.beginPath();
  g.moveTo(2, -30);
  g.quadraticCurveTo(12, -48, 22, -38);
  g.lineWidth = 3;
  g.stroke();

  // 表情
  if (mood === 'cool') {
    g.fillStyle = '#111';
    g.fillRect(-24, -10, 20, 12);
    g.fillRect(4, -10, 20, 12);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-4, -5);
    g.lineTo(4, -5);
    g.stroke();
    g.beginPath();
    g.moveTo(-8, 12);
    g.quadraticCurveTo(4, 19, 13, 9);
    g.stroke();
  } else if (mood === 'ko') {
    g.lineWidth = 3;
    [-12, 12].forEach((ex) => {
      g.beginPath();
      g.moveTo(ex - 6, -9);
      g.lineTo(ex + 6, 3);
      g.moveTo(ex + 6, -9);
      g.lineTo(ex - 6, 3);
      g.stroke();
    });
    g.beginPath();
    g.arc(0, 15, 7, 0, Math.PI * 2);
    g.stroke();
  } else if (mood === 'panic') {
    g.fillStyle = '#FFF';
    g.beginPath();
    g.arc(-11, -4, 8, 0, Math.PI * 2);
    g.arc(11, -4, 6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = INK;
    g.beginPath();
    g.arc(-11, -4, 2.5, 0, Math.PI * 2);
    g.arc(11, -4, 2.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(-11, 14);
    g.quadraticCurveTo(-4, 8, 0, 14);
    g.quadraticCurveTo(4, 20, 11, 14);
    g.stroke();
    g.beginPath();
    g.moveTo(27, -18);
    g.quadraticCurveTo(35, -6, 27, -3);
    g.quadraticCurveTo(19, -6, 27, -18);
    g.fillStyle = '#48CAE4';
    g.fill();
    g.lineWidth = 2;
    g.stroke();
  } else {
    g.fillStyle = INK;
    g.beginPath();
    g.arc(-11, -4, 4, 0, Math.PI * 2);
    g.arc(11, -4, 4, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(0, 11, 7, 0.1 * Math.PI, 0.9 * Math.PI);
    g.stroke();
  }

  g.restore();
}
