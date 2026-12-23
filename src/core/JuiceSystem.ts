export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  shape: 'circle' | 'star' | 'rect';
  rot: number;
  vRot: number;
}

export interface FloatingPopup {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

/**
 * 爽感管理器 (JuiceSystem)
 * 统一封装：顿帧 (Hitstop)、震屏 (Screen Shake)、闪屏、粒子爆破、Q弹飘字
 */
export class JuiceSystem {
  public hitstopTimer = 0;
  private shakeIntensity = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;

  private flashColor = '#FFFFFF';
  private flashAlpha = 0;

  private particles: Particle[] = [];
  private popups: FloatingPopup[] = [];

  public reset(): void {
    this.hitstopTimer = 0;
    this.shakeIntensity = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.flashAlpha = 0;
    this.particles = [];
    this.popups = [];
  }

  /** 触发卡肉顿帧 (例如 0.055 秒) */
  public hitstop(durationSec = 0.055): void {
    this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
  }

  /** 触发震屏 + 移动端短震动 */
  public shake(intensity = 8): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(Math.min(40, Math.round(intensity * 2.5)));
      } catch {
        // ignore vibration restriction
      }
    }
  }

  /** 屏幕瞬间闪光 */
  public flash(color = '#FFFFFF', alpha = 0.35): void {
    this.flashColor = color;
    this.flashAlpha = Math.max(this.flashAlpha, alpha);
  }

  /** 爆出卡通粒子 */
  public burst(
    x: number,
    y: number,
    color = '#FFB703',
    count = 14,
    speed = 240,
    shape: 'circle' | 'star' | 'rect' = 'star'
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const maxLife = 0.35 + Math.random() * 0.25;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        size: 4 + Math.random() * 6,
        color,
        life: maxLife,
        maxLife,
        shape,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 10,
      });
    }
  }

  /** 弹出魔性飘字 */
  public popup(x: number, y: number, text: string, color = '#FF3366', scale = 1): void {
    this.popups.push({
      x: Math.max(65, Math.min(325, x)),
      y,
      vy: -75,
      text,
      color,
      life: 0.8,
      maxLife: 0.8,
      scale,
    });
  }

  /** 返回当前帧是否处于顿帧冻结中 */
  public update(rawDt: number): boolean {
    if (this.shakeIntensity > 0.2) {
      this.shakeOffsetX = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeOffsetY = (Math.random() * 2 - 1) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.0015, rawDt);
    } else {
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - rawDt * 2.4);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= rawDt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * rawDt;
      p.y += p.vy * rawDt;
      p.vy += 520 * rawDt;
      p.rot += p.vRot * rawDt;
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const t = this.popups[i];
      t.life -= rawDt;
      if (t.life <= 0) {
        this.popups.splice(i, 1);
        continue;
      }
      t.y += t.vy * rawDt;
      t.vy *= 0.93;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      return true;
    }
    return false;
  }

  public renderOverlay(g: CanvasRenderingContext2D, width: number, height: number): void {
    // 粒子绘制
    for (const p of this.particles) {
      const ratio = Math.max(0, p.life / p.maxLife);
      g.save();
      g.globalAlpha = ratio;
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.color;
      const s = p.size * (0.4 + 0.6 * ratio);
      if (p.shape === 'circle') {
        g.beginPath();
        g.arc(0, 0, s, 0, Math.PI * 2);
        g.fill();
      } else if (p.shape === 'rect') {
        g.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
      } else {
        this.drawStar(g, 0, 0, 4, s * 1.3, s * 0.5);
        g.fill();
      }
      g.restore();
    }

    // 飘字绘制
    for (const t of this.popups) {
      const progress = 1 - t.life / t.maxLife;
      const popScale =
        progress < 0.18
          ? 0.5 + (progress / 0.18) * 0.72
          : 1.22 - Math.min(1, (progress - 0.18) / 0.3) * 0.22;
      const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;

      g.save();
      g.globalAlpha = alpha;
      g.translate(t.x, t.y);
      g.scale(popScale * t.scale, popScale * t.scale);
      g.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 5;
      g.strokeStyle = '#1A1A2E';
      g.strokeText(t.text, 0, 0);
      g.fillStyle = t.color;
      g.fillText(t.text, 0, 0);
      g.restore();
    }

    // 闪屏层
    if (this.flashAlpha > 0.01) {
      g.save();
      g.globalAlpha = this.flashAlpha;
      g.fillStyle = this.flashColor;
      g.fillRect(-20, -20, width + 40, height + 40);
      g.restore();
    }
  }

  private drawStar(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spikes: number,
    outerR: number,
    innerR: number
  ): void {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    g.beginPath();
    g.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      g.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      g.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    g.closePath();
  }
}
