import { drawBeatCueBar, drawCard, drawOutlinedText, INK, roundRectPath } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

/**
 * 第 3 关（节拍重构版）：《老板头上有蚊子》
 * 致敬《节奏天国》按拍蓄力松手：
 * 标准4拍小节：
 *   第1拍 (嗡! 蚊子落光头) -> 第2拍 (【按住】蓄力1格) -> 第3拍 (蓄满绿区2格) -> 第4拍 (【准点松手拍下！】)
 * 憋过第4拍不松手 = 蓄力爆表第5拍一巴掌把老板光头扇出五指山红印！
 */
export class Level3BossMosquito implements ILevel {
  public readonly meta: LevelMeta = {
    id: 3,
    title: '老板头上有蚊子',
    subtitle: '第2拍按住蓄力，第4拍准点松手灭蚊',
    promptText: '按拍蓄力！',
    controlHint: '1(蚊落) - 2(按住) - 3(蓄满) - 【4·松手拍!】',
    archetype: '四拍蓄力松手',
    bpm: 116,
    groove: 'clock',
    accentColor: '#FB5607',
    bgTint: '#FFEDD5',
    icon: '🦟',
    maxMistakes: 3,
  };

  private readonly headX = 195;
  private readonly headY = 550;
  private readonly headRx = 110;
  private readonly headRy = 94;

  private targetKills = 5;
  private kills = 0;

  private barStartBeat = 0;
  private roundResolved = false;
  private charging = false;
  private chargeStartBeat = 0;

  private mosquitoX = 195;
  private mosquitoY = 485;
  private landOffsetX = 0;
  private bossAngryTimer = 0;
  private handprintAlpha = 0;
  private slapAnim = 0;

  public onEnter(ctx: LevelContext): void {
    this.kills = 0;
    this.charging = false;
    this.bossAngryTimer = 0;
    this.handprintAlpha = 0;
    this.slapAnim = 0;
    ctx.setProgress(0);

    const start = Math.ceil(ctx.beat.beat);
    this.setupBar(start);

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      if (this.roundResolved) return;
      const rel = b - this.barStartBeat;
      if (rel === 0) {
        // 第1拍：蚊子落头定音 "嗡!"
        ctx.audio.playCuePip(440, 0.22);
      } else if (rel === 1) {
        // 第2拍：提示按住 "蓄—"
        ctx.audio.playCuePip(587.33, 0.2);
      } else if (rel === 2) {
        // 第3拍：蓄满提示 "满—"
        ctx.audio.playCuePip(783.99, 0.24);
      }
    });
  }

  private setupBar(startBeat: number): void {
    this.barStartBeat = startBeat;
    this.roundResolved = false;
    this.charging = false;
    this.landOffsetX = ((this.kills % 3) - 1) * 38;
  }

  public onPointerDown(ctx: LevelContext): void {
    if (this.roundResolved || this.bossAngryTimer > 0) return;
    this.charging = true;
    this.chargeStartBeat = ctx.beat.beat;
    ctx.audio.playTap(0.95);
  }

  public onPointerUp(ctx: LevelContext): void {
    if (!this.charging || this.roundResolved) return;
    this.charging = false;
    this.slapAnim = 0.35;

    const releaseTarget = this.barStartBeat + 3; // 第4拍正拍松手！
    const heldBeats = ctx.beat.beat - this.chargeStartBeat;
    const { result } = ctx.beat.judge(releaseTarget, 0.3, 0.48);

    // 按住太短 (< 0.85 拍) 或在第3拍前就松手了 -> 力道太轻挠痒痒！
    if (ctx.beat.beat < releaseTarget - 0.48 || heldBeats < 0.75) {
      ctx.audio.playTap(1.4);
      ctx.resetCombo();
      ctx.juice.popup(
        this.headX,
        395,
        '🦟 松太早力气不够！数到【第4拍】再松手！',
        '#F59E0B',
        0.92
      );
      return;
    }

    if (result !== 'MISS') {
      // 黄金第4拍松手拍扁蚊子！
      this.roundResolved = true;
      this.kills += 1;
      ctx.audio.playSlap(false);
      ctx.juice.hitstop(0.06);
      ctx.juice.shake(7);
      ctx.juice.burst(this.mosquitoX, this.mosquitoY, '#EF4444', 18, 230, 'star');
      ctx.addCombo(
        result === 'PERFECT' ? '🎵 第4拍完美寸劲灭蚊!!' : '👏 踩拍灭蚊成功!',
        this.headX,
        375,
        result === 'PERFECT' ? '#FFBE0B' : '#06D6A0'
      );
      ctx.setProgress(Math.min(1, this.kills / this.targetKills));
      return;
    }
  }

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.slapAnim > 0) this.slapAnim = Math.max(0, this.slapAnim - dt);
    if (this.bossAngryTimer > 0) this.bossAngryTimer = Math.max(0, this.bossAngryTimer - dt);
    if (this.handprintAlpha > 0) this.handprintAlpha = Math.max(0, this.handprintAlpha - dt * 0.65);

    const b = ctx.beat.beat;
    const rel = b - this.barStartBeat;

    // 蚊子位置：第0拍前飞入，第0拍准点钉在光头上
    if (rel < 0) {
      this.mosquitoX = this.headX + Math.sin(b * 6) * 85;
      this.mosquitoY = 350 - rel * 40;
    } else {
      this.mosquitoX = this.headX + this.landOffsetX;
      this.mosquitoY = this.headY - 52;
    }

    if (!this.roundResolved) {
      // 如果憋过第4拍 (rel > 3.48) 还不松手 -> 蓄力过载直接一巴掌扇醒老板！！
      if (this.charging && rel > 3.48) {
        this.charging = false;
        this.roundResolved = true;
        this.bossAngryTimer = 0.9;
        this.handprintAlpha = 1;
        this.slapAnim = 0.35;
        ctx.audio.playSlap(true);
        const dead = ctx.damage(
          '憋过了第4拍还没松手，蓄力爆表一巴掌在老板光头上扇出五指山红手印！',
          '🖐️ 晚松手蓄爆啦!! 扇醒老板!',
          this.headX,
          395
        );
        if (dead) return;
      } else if (!this.charging && rel > 3.65) {
        // 整整一小节都没按蓄力，蚊子吸饱血跑路重来一小节（不扣血但断连击提醒）
        this.roundResolved = true;
        ctx.resetCombo();
        ctx.juice.popup(this.headX, 395, '🦟 漏拍啦！第2拍按住、第4拍松手！', '#64748B', 0.92);
      }
    } else if (rel >= 4.0) {
      if (this.kills >= this.targetKills) {
        ctx.win('爵士寸劲护头宗师', '1落-2按-3蓄-4拍，踩着钟摆节拍连灭五只花蚊子！');
        return;
      }
      this.setupBar(Math.ceil(b));
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const rel = b - this.barStartBeat;

    const grad = g.createLinearGradient(0, 0, 0, ctx.height);
    grad.addColorStop(0, '#FFF7ED');
    grad.addColorStop(1, '#FFEDD5');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部《节奏天国》4拍子口令条
    const activeBeat = Math.max(-1, Math.min(3, Math.floor(rel)));
    drawBeatCueBar(
      g,
      cx,
      122,
      ['1·蚊落', '2·按住!', '3·蓄力~', '4·松手拍!'],
      activeBeat,
      pulse,
      3
    );

    // 节拍蓄力槽（按拍充能：0~1拍蓝区，1.5~2.4拍黄金绿区，>2.5拍红区爆表！）
    this.renderBeatChargeMeter(ctx, g, rel);

    // 老板光头（随节拍打呼噜起伏！）
    this.renderBossBaldHead(g, pulse);

    // 蚊子绘制
    if (!this.roundResolved || this.bossAngryTimer > 0) {
      this.renderMosquito(g, rel >= 0, pulse);
    }

    // 蓄力大手
    const heldBeats = this.charging ? Math.max(0, b - this.chargeStartBeat) : 0;
    const hx = ctx.width - 66;
    const hy = this.slapAnim > 0.15 ? 475 : 378 - Math.min(2.5, heldBeats) * 16;
    g.save();
    g.translate(hx, hy);
    const s = 1 + Math.min(0.4, heldBeats * 0.16);
    g.scale(s, s);
    g.font = '62px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('🤚', 0, 0);
    g.restore();

    g.fillStyle = '#7C2D12';
    g.font = '900 13px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(`已踩拍灭蚊：${this.kills} / ${this.targetKills} 只`, cx, 795);
  }

  private renderBeatChargeMeter(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    relBeat: number
  ): void {
    const gx = 34;
    const gy = 166;
    const gw = ctx.width - 68;
    const gh = 34;

    drawCard(g, gx - 6, gy - 8, gw + 12, 66, 16, '#FFFFFF', 3, 2.8);

    // 把 0~3.5 拍映射成清晰蓄力进度条
    const ratio = this.charging ? Math.min(1, Math.max(0, (relBeat - 0.8) / 2.7)) : 0;

    roundRectPath(g, gx, gy, gw, gh, 10);
    g.save();
    g.clip();
    g.fillStyle = '#93C5FD';
    g.fillRect(gx, gy, gw * 0.52, gh);
    g.fillStyle = '#10B981';
    g.fillRect(gx + gw * 0.52, gy, gw * 0.34, gh);
    g.fillStyle = '#EF4444';
    g.fillRect(gx + gw * 0.86, gy, gw * 0.14, gh);
    g.restore();

    roundRectPath(g, gx, gy, gw, gh, 10);
    g.lineWidth = 2.8;
    g.strokeStyle = INK;
    g.stroke();

    g.font = '900 11px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#1E3A8A';
    g.fillText('第2~3拍蓄力中', gx + gw * 0.26, gy + gh / 2 + 1);
    g.fillStyle = '#FFFFFF';
    g.fillText('✨第4拍松手!', gx + gw * 0.69, gy + gh / 2 + 1);
    g.fillText('💀爆', gx + gw * 0.93, gy + gh / 2 + 1);

    const px = gx + gw * ratio;
    drawCard(g, px - 6, gy - 5, 12, gh + 10, 5, '#FFBE0B', 2, 2.5);

    g.fillStyle = '#475569';
    g.font = 'bold 11.5px "PingFang SC", sans-serif';
    g.fillText(
      this.charging
        ? '🎵 稳住别急… 等第 4 拍亮起瞬间松手！'
        : '👉 第 2 拍【按住屏幕】开始跟拍蓄力',
      ctx.width / 2,
      gy + gh + 15
    );
  }

  private renderBossBaldHead(g: CanvasRenderingContext2D, pulse: number): void {
    const angry = this.bossAngryTimer > 0;
    g.save();
    g.translate(this.headX, this.headY + (angry ? 0 : pulse * 3));

    drawCard(g, -140, 72, 280, 105, 36, '#1E293B', 0, 3.5);

    [-this.headRx + 4, this.headRx - 4].forEach((ex) => {
      g.beginPath();
      g.ellipse(ex, 16, 15, 25, 0, 0, Math.PI * 2);
      g.fillStyle = angry ? '#FCA5A5' : '#FED7AA';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
    });

    g.beginPath();
    g.ellipse(0, 0, this.headRx, this.headRy, 0, 0, Math.PI * 2);
    g.fillStyle = angry ? '#FCA5A5' : '#FED7AA';
    g.fill();
    g.lineWidth = 3.5;
    g.strokeStyle = INK;
    g.stroke();

    g.fillStyle = 'rgba(255, 255, 255, 0.8)';
    g.beginPath();
    g.ellipse(-36, -48, 25, 11, -0.45, 0, Math.PI * 2);
    g.fill();

    if (this.handprintAlpha > 0.02) {
      g.save();
      g.globalAlpha = this.handprintAlpha * 0.85;
      g.font = '66px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.rotate(-0.25);
      g.fillText('🖐️', 10, -36);
      g.restore();
    }

    if (angry) {
      drawOutlinedText(g, '💢', 56, -56, '28px sans-serif', '#EF4444', 0);
      [-36, 36].forEach((ex) => {
        g.beginPath();
        g.arc(ex, 16, 17, 0, Math.PI * 2);
        g.fillStyle = '#FFF';
        g.fill();
        g.lineWidth = 3;
        g.stroke();
        g.beginPath();
        g.arc(ex, 16, 6, 0, Math.PI * 2);
        g.fillStyle = '#DC2626';
        g.fill();
      });
    } else {
      g.lineWidth = 3.5;
      g.strokeStyle = INK;
      [-36, 36].forEach((ex) => {
        g.beginPath();
        g.arc(ex, 18, 15, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      });
      const bubbleR = 11 + pulse * 6;
      g.beginPath();
      g.arc(24, 38, bubbleR, 0, Math.PI * 2);
      g.fillStyle = 'rgba(186, 230, 253, 0.75)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = '#0284C7';
      g.stroke();
    }

    g.restore();
  }

  private renderMosquito(g: CanvasRenderingContext2D, landed: boolean, pulse: number): void {
    g.save();
    g.translate(this.mosquitoX, this.mosquitoY - pulse * 2);
    if (landed) {
      g.beginPath();
      g.arc(0, 0, 24 + pulse * 5, 0, Math.PI * 2);
      g.strokeStyle = '#10B981';
      g.lineWidth = 3;
      g.setLineDash([6, 4]);
      g.stroke();
      g.setLineDash([]);
    }
    g.beginPath();
    g.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
    g.fillStyle = landed ? '#DC2626' : '#334155';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();
  }
}
