import { drawBeatCueBar, drawCard, drawOutlinedText, INK } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type GarmentKind = 'SHIRT_SINGLE' | 'SOCKS_DOUBLE' | 'BOSS_WIG_HOLD';

interface LaundryWave {
  kind: GarmentKind;
  startBeat: number;
  targets: Array<{ beat: number; done: boolean }>;
  holdChecked: boolean;
}

/**
 * 第 8 关（全新脑洞关卡）：《天台晾衣夹》
 * 致敬《节奏天国·组装流水线 + 合唱团捂嘴》：
 * 狂风按拍把衣物吹过中央大夹子 (x=195)：
 * - 花衬衫（4拍单夹）：1(吹) - 2(吹) - 3(近) - 【4·咔嚓单点夹住！】
 * - 鸳鸯双袜（反拍双连夹）：听 "嗖-嗖!" 双哨，在【3.5拍 + 4.0拍】连夹两下！
 * - 老板尊贵假发（警报捂头）：不能用夹子夹！第 3 拍【按住护头】直到第 4 拍过后放行！
 */
export class Level8RooftopLaundry implements ILevel {
  public readonly meta: LevelMeta = {
    id: 8,
    title: '天台晾衣夹',
    subtitle: '第4拍夹住吹来的衣服，飞来老板假发按住护头',
    promptText: '踩拍晾衣！',
    controlHint: '衣服第【4】拍点夹子；双袜打双连；老板假发【长按捂头】！',
    archetype: '流水线+长按分流',
    bpm: 120,
    groove: 'stealth',
    accentColor: '#0284C7',
    bgTint: '#E0F2FE',
    icon: '👕',
    maxMistakes: 3,
  };

  private plan: GarmentKind[] = [
    'SHIRT_SINGLE',
    'SHIRT_SINGLE',
    'SOCKS_DOUBLE',
    'BOSS_WIG_HOLD',
    'SHIRT_SINGLE',
    'SOCKS_DOUBLE',
    'BOSS_WIG_HOLD',
  ];

  private waveIdx = 0;
  private wave!: LaundryWave;
  private clearedWaves = 0;
  private clipSnapAnim = 0;

  public onEnter(ctx: LevelContext): void {
    this.waveIdx = 0;
    this.clearedWaves = 0;
    this.clipSnapAnim = 0;
    ctx.setProgress(0);

    const start = Math.ceil(ctx.beat.beat);
    this.setupWave(start, this.plan[0]);

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      const rel = b - this.wave.startBeat;

      if (this.wave.kind === 'SHIRT_SINGLE') {
        if (rel === 0 || rel === 1 || rel === 2) {
          ctx.audio.playCuePip(587.33 + rel * 110, 0.18);
        }
      } else if (this.wave.kind === 'SOCKS_DOUBLE') {
        if (rel === 1.5) ctx.audio.playKiKiCue(false);
        else if (rel === 2.0) ctx.audio.playKiKiCue(true);
      } else if (this.wave.kind === 'BOSS_WIG_HOLD') {
        if (rel === 1 || rel === 2) {
          ctx.audio.playWarning();
        }
      }
    });
  }

  private setupWave(startBeat: number, kind: GarmentKind): void {
    if (kind === 'SHIRT_SINGLE') {
      this.wave = {
        kind,
        startBeat,
        targets: [{ beat: startBeat + 3, done: false }],
        holdChecked: false,
      };
    } else if (kind === 'SOCKS_DOUBLE') {
      this.wave = {
        kind,
        startBeat,
        targets: [
          { beat: startBeat + 2.5, done: false },
          { beat: startBeat + 3.0, done: false },
        ],
        holdChecked: false,
      };
    } else {
      this.wave = {
        kind,
        startBeat,
        targets: [],
        holdChecked: false,
      };
    }
  }

  public onPointerDown(ctx: LevelContext): void {
    if (this.wave.kind === 'BOSS_WIG_HOLD') {
      ctx.audio.playTap(0.9);
      return;
    }

    this.clipSnapAnim = 0.25;
    ctx.audio.playTap(1.3);

    const pending = this.wave.targets.find((t) => !t.done);
    if (!pending) return;

    const { result } = ctx.beat.judge(pending.beat, 0.25, 0.39);
    if (result !== 'MISS') {
      pending.done = true;
      ctx.juice.hitstop(0.035);
      ctx.juice.shake(6);
      ctx.juice.burst(ctx.width / 2, 395, '#38BDF8', 14, 210, 'star');
      ctx.addCombo(
        this.wave.kind === 'SOCKS_DOUBLE' ? '🧦 双袜连夹!!' : '👕 咔嚓夹稳!',
        ctx.width / 2,
        320,
        '#0284C7'
      );
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.clipSnapAnim > 0) this.clipSnapAnim = Math.max(0, this.clipSnapAnim - dt);
    const b = ctx.beat.beat;
    const rel = b - this.wave.startBeat;

    if (this.wave.kind === 'BOSS_WIG_HOLD') {
      // 假发在第 4 拍 (rel === 3.0) 经过头顶：玩家必须正处于按住捂头状态！
      if (!this.wave.holdChecked && rel >= 3.05) {
        this.wave.holdChecked = true;
        if (ctx.isPointerHeld) {
          ctx.audio.playCoin();
          ctx.juice.burst(ctx.width / 2, 560, '#10B981', 16, 220, 'circle');
          ctx.addCombo('🎩 成功按住护住老板假发!', ctx.width / 2, 470, '#059669');
        } else {
          const dead = ctx.damage(
            '狂风吹来老板两万块定制的假发，你没按住护头，假发直接飞进隔壁广场舞大爷头上！',
            '🎩 假发飞走啦! -1❤️',
            ctx.width / 2,
            460
          );
          if (dead) return;
        }
      }
    } else {
      for (const t of this.wave.targets) {
        if (!t.done && b > t.beat + 0.4) {
          t.done = true;
          const dead = ctx.damage(
            '漏拍没夹住，刚洗好的花裤衩随风飘落到了公司大楼正门旗杆上！',
            '🩲 衣服吹飞社死! -1❤️',
            ctx.width / 2,
            340
          );
          if (dead) return;
        }
      }
    }

    if (rel >= 4.0) {
      this.clearedWaves += 1;
      ctx.setProgress(Math.min(1, this.clearedWaves / this.plan.length));
      if (this.clearedWaves >= this.plan.length) {
        ctx.win('天台御风晾衣掌门', '八级狂风天台之上，衬衫鸳鸯袜件件卡拍入夹，老板假发稳如泰山！');
        return;
      }
      this.waveIdx += 1;
      this.setupWave(this.wave.startBeat + 4, this.plan[this.waveIdx]);
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const rel = b - this.wave.startBeat;

    // 蓝天白云狂风天台背景
    const grad = g.createLinearGradient(0, 0, 0, ctx.height);
    grad.addColorStop(0, '#BAE6FD');
    grad.addColorStop(1, '#F0F9FF');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部口令节拍灯条
    const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
    const labels =
      this.wave.kind === 'BOSS_WIG_HOLD'
        ? ['1·假发来', '2·⚠️警报', '3·【按住!】', '4·【捂稳!】']
        : this.wave.kind === 'SOCKS_DOUBLE'
          ? ['1·风起', '2·嗖-嗖!', '3·准备', '3.5&4·双夹!']
          : ['1·吹来', '2·吹近', '3·准备', '4·【夹住!】'];
    drawBeatCueBar(g, cx, 122, labels, activeBeat, pulse, 3);

    // 晾衣绳与中央大木夹判定区 (y = 380)
    g.beginPath();
    g.moveTo(0, 340);
    g.lineTo(ctx.width, 340);
    g.lineWidth = 4;
    g.strokeStyle = '#475569';
    g.stroke();

    // 中央大衣夹准星
    const clipY = 322 + (this.clipSnapAnim > 0 ? 12 : 0);
    drawCard(g, cx - 18, clipY - 38, 36, 58, 10, '#F59E0B', 3, 3);
    g.beginPath();
    g.arc(cx, 395, 48 + pulse * 4, 0, Math.PI * 2);
    g.strokeStyle = this.wave.kind === 'BOSS_WIG_HOLD' ? '#10B981' : '#0284C7';
    g.lineWidth = 3.5;
    g.setLineDash([8, 6]);
    g.stroke();
    g.setLineDash([]);

    // 按拍横向吹过的衣物 / 双袜 / 老板假发
    if (this.wave.kind === 'BOSS_WIG_HOLD') {
      const wx = 30 + (rel / 3.0) * (cx - 30);
      const wy = 490 + Math.sin(b * 6) * 14;
      g.save();
      g.translate(Math.min(ctx.width + 50, wx), wy);
      drawCard(g, -46, -28, 92, 56, 22, '#1E1E2C', 3, 3);
      drawOutlinedText(g, '🎩老板假发', 0, 2, '900 13px "PingFang SC", sans-serif', '#FFD166', 3);
      g.restore();
    } else {
      this.wave.targets.forEach((t, idx) => {
        const progressToCenter = 1 - (t.beat - b) / 3.0;
        const gx = t.done ? cx + idx * 14 : -40 + progressToCenter * (cx + 40);
        const gy = t.done ? 395 : 395 + Math.sin(b * 8 + idx) * 12;
        g.save();
        g.translate(gx, gy);
        g.rotate(t.done ? 0 : -0.25);
        g.font = this.wave.kind === 'SOCKS_DOUBLE' ? '48px sans-serif' : '64px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(this.wave.kind === 'SOCKS_DOUBLE' ? '🧦' : '👕', 0, 0);
        g.restore();
      });
    }

    // 底部老板护头状态提示
    drawCard(
      g,
      36,
      746,
      ctx.width - 72,
      54,
      16,
      this.wave.kind === 'BOSS_WIG_HOLD'
        ? ctx.isPointerHeld
          ? '#059669'
          : '#E11D48'
        : '#0284C7',
      4,
      3
    );
    g.fillStyle = '#FFFFFF';
    g.font = '900 14.5px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      this.wave.kind === 'BOSS_WIG_HOLD'
        ? ctx.isPointerHeld
          ? '🤲 已按住死死护住假发！稳住到第4拍结束！'
          : '🚨 假发来了！快【长按屏幕不放】护住头顶！'
        : this.wave.kind === 'SOCKS_DOUBLE'
          ? '🧦 双连袜子！第 3.5 拍 & 第 4 拍连点两下！'
          : '👕 衣物进圈第 4 拍准点点击夹住！',
      cx,
      773
    );
  }
}
