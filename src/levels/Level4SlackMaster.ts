import {
  drawBeatCueBar,
  drawCard,
  drawOutlinedText,
  drawWorkerAvatar,
  INK,
  roundRectPath,
} from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type MeasureType = 'SAFE' | 'DANGER_PEEK' | 'FAKE_CALL';

const MEASURE_PLAN: MeasureType[] = [
  'SAFE',
  'DANGER_PEEK',
  'SAFE',
  'FAKE_CALL',
  'DANGER_PEEK',
  'DANGER_PEEK',
];

/**
 * 第 4 关（节拍重构版）：《极限摸鱼王》
 * 致敬《节奏天国·潜行幽灵 Sneaky Spirit / 背后老妈》：
 * 所有巡逻严格踩在 4/4 拍小节上！
 * - 安全小节：按住屏幕，角色每拍点头爆出 ♪ 音符疯涨摸鱼值！
 * - 警报小节：1(踏!) - 2(踏!) - 3(快松手!) - 【4·老板准点探头瞪眼！】（第4拍~下小节第1拍严禁按住！）
 * - 假动作小节：1(踏?) - 2(叮~接电话走开!) - 3(继续摸!) - 4(双倍爽!)
 */
export class Level4SlackMaster implements ILevel {
  public readonly meta: LevelMeta = {
    id: 4,
    title: '极限摸鱼王',
    subtitle: '踩拍长按刷手机，听三声脚步第4拍定格装忙',
    promptText: '跟拍摸鱼！',
    controlHint: '长按跟拍攒进度，听 1(踏)-2(踏)-3(踏) 在【第4拍】前松手！',
    archetype: '四拍潜行定格',
    bpm: 122,
    groove: 'stealth',
    accentColor: '#06D6A0',
    bgTint: '#D1FAE5',
    icon: '📱',
    maxMistakes: 3,
  };

  private slackValue = 0; // 0 ~ 100
  private measureIndex = 0;
  private barStartBeat = 0;
  private currentType: MeasureType = 'SAFE';
  private caughtInThisBar = false;
  private holdComboBeats = 0;

  public onEnter(ctx: LevelContext): void {
    this.slackValue = 0;
    this.measureIndex = 0;
    this.caughtInThisBar = false;
    this.holdComboBeats = 0;
    ctx.setProgress(0);

    this.barStartBeat = Math.ceil(ctx.beat.beat);
    this.currentType = MEASURE_PLAN[0];

    ctx.beat.onHalfBeat((hb) => {
      if (hb % 2 !== 0) return; // 只在正拍触发
      const b = hb / 2;
      const rel = b - this.barStartBeat;

      // 每按住度过一个安全正拍，跳出音符加额外律动分！
      if (ctx.isPointerHeld && !this.isBossGlaring(b)) {
        this.holdComboBeats += 1;
        this.slackValue = Math.min(100, this.slackValue + 2.8);
        ctx.juice.popup(
          ctx.width / 2 + ((b % 2 === 0 ? -1 : 1) * 45),
          395,
          '♪ +摸鱼',
          '#FFBE0B',
          0.85
        );
      }

      if (this.currentType === 'DANGER_PEEK') {
        if (rel === 0 || rel === 1 || rel === 2) {
          // 1 - 2 - 3 三声急促皮鞋脚步声预警！
          ctx.audio.playCuePip(rel === 2 ? 987.77 : 740, 0.22);
        } else if (rel === 3) {
          // 第4拍：老板准点猛探头！
          ctx.audio.playWarning();
        }
      } else if (this.currentType === 'FAKE_CALL') {
        if (rel === 0) {
          ctx.audio.playCuePip(740, 0.2);
        } else if (rel === 1) {
          // 第2拍响起治愈叮咚音 = 老板转身接电话走啦！
          ctx.audio.playCoin();
          if (ctx.isPointerHeld) {
            ctx.addCombo('😎 听音识破假回头!', ctx.width / 2, 340, '#06D6A0');
          }
        }
      }
    });
  }

  private isBossGlaring(beat: number): boolean {
    if (this.currentType !== 'DANGER_PEEK' || this.caughtInThisBar) return false;
    const rel = beat - this.barStartBeat;
    // 第4拍 (rel: 3.16 ~ 3.95) 老板探头死亡凝视（给 0.16 拍人类松手缓冲）
    return rel >= 3.16 && rel <= 3.95;
  }

  public onPointerDown(ctx: LevelContext): void {
    ctx.audio.playTap(1.15);
  }

  public onPointerUp(ctx: LevelContext): void {
    this.holdComboBeats = 0;
    const rel = ctx.beat.beat - this.barStartBeat;
    if (this.currentType === 'DANGER_PEEK' && rel >= 1.8 && rel <= 3.18) {
      ctx.audio.playTap(0.85);
      ctx.addCombo('💻 卡拍秒切 Excel!', ctx.width / 2, 435, '#059669');
    }
  }

  public onUpdate(ctx: LevelContext, dt: number): void {
    const b = ctx.beat.beat;

    // 跨越 4 拍小节线，切换下一小节剧本
    if (b >= this.barStartBeat + 4) {
      this.barStartBeat += 4;
      this.measureIndex += 1;
      this.currentType = MEASURE_PLAN[this.measureIndex % MEASURE_PLAN.length];
      this.caughtInThisBar = false;
    }

    const glaring = this.isBossGlaring(b);

    if (ctx.isPointerHeld && !this.caughtInThisBar) {
      if (glaring) {
        this.caughtInThisBar = true;
        this.holdComboBeats = 0;
        const dead = ctx.damage(
          '都已经响了三拍脚步声了，第4拍老板准点探头抓到你在刷热舞视频！',
          '🚨 第4拍没松手被抓!!',
          ctx.width / 2,
          355
        );
        if (dead) return;
      } else {
        const speed = this.currentType === 'FAKE_CALL' ? 18 : 13.5;
        this.slackValue = Math.min(100, this.slackValue + speed * dt);
        ctx.setProgress(this.slackValue / 100);
        if (this.slackValue >= 100) {
          ctx.win('踩点摸鱼交响乐大师', '踩着贝斯鼓点带薪刷爆短视频，老板每次第4拍探头都只看到满屏Excel！');
          return;
        }
      }
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const rel = b - this.barStartBeat;
    const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
    const slacking = ctx.isPointerHeld && !this.caughtInThisBar;

    g.fillStyle =
      this.currentType === 'DANGER_PEEK' && activeBeat === 3
        ? '#FFE4E6'
        : this.currentType === 'DANGER_PEEK'
          ? '#FEF3C7'
          : '#ECFDF5';
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部《节奏天国》4拍子脚步预警条
    const cueLabels =
      this.currentType === 'DANGER_PEEK'
        ? ['1·踏!', '2·踏!', '3·快松手!', '4·老板瞪!']
        : this.currentType === 'FAKE_CALL'
          ? ['1·踏?', '2·接电话~', '3·放心摸♪', '4·双倍摸♪']
          : ['1·摸鱼♪', '2·摸鱼♪', '3·摸鱼♪', '4·摸鱼♪'];
    drawBeatCueBar(
      g,
      cx,
      122,
      cueLabels,
      activeBeat,
      pulse,
      this.currentType === 'DANGER_PEEK' ? 3 : -1
    );

    this.renderCubicleWindow(ctx, g, activeBeat, pulse);
    this.renderMonitor(ctx, g, slacking, pulse);

    drawWorkerAvatar(
      g,
      cx,
      680,
      1.14,
      this.caughtInThisBar ? 'ko' : slacking ? 'cool' : 'normal',
      slacking ? pulse * 1.4 : pulse * 0.4
    );

    const isGlareBeat = this.currentType === 'DANGER_PEEK' && activeBeat === 3;
    drawCard(
      g,
      36,
      760,
      ctx.width - 72,
      46,
      15,
      isGlareBeat ? '#E11D48' : slacking ? '#059669' : '#334155',
      4,
      3
    );
    g.fillStyle = '#FFFFFF';
    g.font = '900 14.5px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(
      isGlareBeat
        ? '👀 第 4 拍老板凝视中！千万别按！！'
        : slacking
          ? '🎵 正在跟拍快乐摸鱼中~ (注意听三声脚步!)'
          : '👉 【长按屏幕不放】跟着贝斯节拍摸鱼！',
      cx,
      783
    );
  }

  private renderCubicleWindow(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    activeBeat: number,
    pulse: number
  ): void {
    const wx = 34;
    const wy = 152;
    const ww = ctx.width - 68;
    const wh = 162;
    const cx = ctx.width / 2;

    drawCard(g, wx, wy, ww, wh, 18, '#CBD5E1', 4, 3.2);
    roundRectPath(g, wx + 10, wy + 10, ww - 20, wh - 20, 12);
    g.fillStyle = '#F8FAFC';
    g.fill();

    if (this.currentType === 'SAFE') {
      g.fillStyle = '#94A3B8';
      g.font = 'bold 14px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText('🍵 安全小节：放肆按住摸鱼！', cx, wy + wh / 2);
    } else if (this.currentType === 'FAKE_CALL') {
      g.fillStyle = activeBeat === 0 ? '#D97706' : '#059669';
      g.font = '900 15px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(
        activeBeat === 0 ? '👂 第 1 拍脚步声…？' : '🤣 叮咚！老板接电话走开啦，继续按住！',
        cx,
        wy + wh / 2
      );
    } else {
      // DANGER_PEEK：1、2、3 拍黑影按拍逐级放大，第 4 拍准点探头！
      if (activeBeat < 3) {
        const stepScale = activeBeat + 1; // 1, 2, 3
        g.save();
        g.globalAlpha = 0.32 + stepScale * 0.2;
        g.fillStyle = '#1E293B';
        g.beginPath();
        g.arc(cx, wy + 92, 18 + stepScale * 10 + pulse * 4, 0, Math.PI * 2);
        g.fill();
        g.fillRect(cx - 32 - stepScale * 10, wy + 108, 64 + stepScale * 20, 44);
        g.restore();

        drawOutlinedText(
          g,
          `👣 脚步倒数：${3 - activeBeat} 拍后探头！`,
          cx,
          wy + 40,
          '900 19px "PingFang SC", sans-serif',
          '#F59E0B',
          4.5
        );
      } else {
        g.save();
        g.translate(cx, wy + 102 + pulse * 4);
        g.beginPath();
        g.arc(0, 0, 45, 0, Math.PI * 2);
        g.fillStyle = '#FCA5A5';
        g.fill();
        g.lineWidth = 3.5;
        g.strokeStyle = INK;
        g.stroke();
        drawCard(g, -36, -15, 30, 20, 6, '#FEF08A', 0, 3);
        drawCard(g, 6, -15, 30, 20, 6, '#FEF08A', 0, 3);
        drawOutlinedText(g, '👁️ 第4拍查岗!!', 0, -60, '900 20px "PingFang SC", sans-serif', '#EF4444', 5);
        g.restore();
      }
    }
  }

  private renderMonitor(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    slacking: boolean,
    pulse: number
  ): void {
    const mx = 42;
    const my = 340;
    const mw = ctx.width - 84;
    const mh = 215;

    drawCard(g, ctx.width / 2 - 26, my + mh - 4, 52, 30, 6, '#64748B', 0, 3);
    drawCard(g, ctx.width / 2 - 60, my + mh + 22, 120, 13, 6, '#475569', 2, 3);
    drawCard(g, mx, my, mw, mh, 18, '#1E293B', 5, 3.5);

    roundRectPath(g, mx + 12, my + 12, mw - 24, mh - 30, 10);
    g.save();
    g.clip();

    if (slacking) {
      g.fillStyle = '#2E1065';
      g.fillRect(mx + 12, my + 12, mw - 24, mh - 30);
      g.font = '50px sans-serif';
      g.textAlign = 'center';
      g.fillText('💃🎵🍜', ctx.width / 2, my + 100 - pulse * 14);
      drawOutlinedText(
        g,
        `跟拍狂刷中~ ${Math.floor(this.slackValue)}%`,
        ctx.width / 2,
        my + 154,
        '900 16px "PingFang SC", sans-serif',
        '#FFBE0B',
        4
      );
    } else {
      g.fillStyle = '#FFFFFF';
      g.fillRect(mx + 12, my + 12, mw - 24, mh - 30);
      g.fillStyle = '#15803D';
      g.fillRect(mx + 12, my + 12, mw - 24, 28);
      g.fillStyle = '#FFFFFF';
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.textAlign = 'left';
      g.fillText('📊 Q4部门核心KPI奋斗报表.xlsx', mx + 20, my + 29);
      g.fillStyle = '#166534';
      g.font = '900 14px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText('😇 定格装忙中，滴水不漏', ctx.width / 2, my + 115);
    }
    g.restore();
  }
}
