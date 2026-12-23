import { drawBeatCueBar, drawCard, drawOutlinedText, INK, roundRectPath } from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

const PPT_SLIDES = [
  '第一乐章：赋能抓手与底层节拍',
  '第二乐章：打通生态闭环矩阵',
  '第三乐章：颗粒度对齐八分音符',
  '终极乐章：准点下班交响曲_v99',
];

/**
 * 第 5 关（节拍重构版）：《生死下班PPT》
 * 致敬《节奏天国》军团踏步与休止符急停：
 * 每 3 个小节为一循环：
 * - 第 1、2 小节（敲字小节）：踩着每拍（或半拍八分音符）敲击键盘，踩拍暴击进度翻倍！
 *   第 2 小节末尾两拍响起 "⚠️ 嘟—嘟—" 卡死预警音！
 * - 第 3 小节（休止符转圈小节）：前 3 拍背景音乐骤停（1·停 - 2·停 - 3·停，严禁敲击否则蓝屏！），第 4 拍 "叮!" 恢复伴奏继续敲！
 */
export class Level5PptRush implements ILevel {
  public readonly meta: LevelMeta = {
    id: 5,
    title: '生死下班PPT',
    subtitle: '踩拍猛敲PPT，遇到三拍休止符转圈立刻停手',
    promptText: '踩拍急停！',
    controlHint: '跟鼓点踩拍敲字，听两声警报后【休止3拍】别碰屏幕！',
    archetype: '踩拍连打+休止符',
    bpm: 126,
    groove: 'march',
    accentColor: '#3A86FF',
    bgTint: '#DBEAFE',
    icon: '💻',
    maxMistakes: 2,
  };

  private pptProgress = 0; // 0 ~ 100
  private baseBeat = 0;
  private bsodTimer = 0;
  private keyBounce = 0;

  public onEnter(ctx: LevelContext): void {
    this.pptProgress = 0;
    this.bsodTimer = 0;
    this.keyBounce = 0;
    ctx.setProgress(0);
    ctx.beat.suppressGroove = false;

    this.baseBeat = Math.ceil(ctx.beat.beat);

    ctx.beat.onHalfBeat((hb) => {
      if (hb % 2 !== 0) return;
      const b = hb / 2;
      const cycleBeat = ((b - this.baseBeat) % 12 + 12) % 12; // 12拍 = 3个4/4小节一循环

      if (cycleBeat === 6 || cycleBeat === 7) {
        // 第2小节第3、4拍：提前两拍发出 Windows 内存警告双音 "嘟! 嘟!"
        ctx.audio.playWarning();
      } else if (cycleBeat >= 8 && cycleBeat <= 10) {
        // 第3小节第1、2、3拍：进入无伴奏休止符转圈！只响清脆秒针滴答提示停手
        ctx.beat.suppressGroove = true;
        ctx.audio.playCuePip(392, 0.12);
      } else if (cycleBeat === 11) {
        // 第3小节第4拍：恢复响应叮咚提示音！
        ctx.beat.suppressGroove = false;
        ctx.audio.playCoin();
      } else {
        ctx.beat.suppressGroove = false;
      }
    });
  }

  /** 判断当前拍是否处于第3小节的 3 拍休止符死锁期 (cycleFloat: 8.18 ~ 10.92) */
  private getCycleFloat(ctx: LevelContext): number {
    const rel = ctx.beat.beat - this.baseBeat;
    if (rel < 0) return 0;
    return rel % 12;
  }

  public onPointerDown(ctx: LevelContext, x: number, y: number): void {
    this.keyBounce = 1;
    if (this.bsodTimer > 0) return;

    const cf = this.getCycleFloat(ctx);
    const isFrozenRest = cf >= 8.18 && cf <= 10.9;

    if (isFrozenRest) {
      this.bsodTimer = 0.85;
      this.pptProgress = Math.max(0, this.pptProgress - 8);
      ctx.setProgress(this.pptProgress / 100);
      ctx.damage(
        '音乐都停下来进 3 拍休止符转圈了，你还没刹住手多敲了一下，PPT当场蓝屏！',
        '💀 休止符手贱蓝屏!!',
        ctx.width / 2,
        355
      );
      return;
    }

    // 检查是否踩在正拍或八分音符半拍点上（距离最近的 0.5 拍误差 <= 0.16 拍算律动暴击！）
    const nearestHalf = Math.round(ctx.beat.beat * 2) / 2;
    const onBeat = Math.abs(ctx.beat.beat - nearestHalf) <= 0.17;

    const gain = onBeat ? 4.8 : 2.8;
    this.pptProgress = Math.min(100, this.pptProgress + gain);
    ctx.setProgress(this.pptProgress / 100);

    ctx.audio.playTap(onBeat ? 1.25 : 0.95);
    ctx.juice.burst(x, Math.min(620, Math.max(480, y)), onBeat ? '#FFBE0B' : '#60A5FA', 6, 150, 'rect');

    if (onBeat) {
      ctx.addCombo('🎵 踩拍盲打!', ctx.width / 2, 468, '#3A86FF');
    }

    if (this.pptProgress >= 100) {
      ctx.beat.suppressGroove = false;
      ctx.win('律动机械键盘演奏家', '正拍猛敲、休止符急刹，把赶下班PPT硬生生敲成了钢琴协奏曲！');
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.keyBounce > 0) this.keyBounce = Math.max(0, this.keyBounce - dt * 7);
    if (this.bsodTimer > 0) this.bsodTimer = Math.max(0, this.bsodTimer - dt);

    // 限制在 48 拍（4轮循环约23秒）内敲完
    const elapsedBeats = ctx.beat.beat - this.baseBeat;
    if (elapsedBeats > 48) {
      ctx.beat.suppressGroove = false;
      ctx.fail('过了 48 拍末班车发车时间，PPT 还没敲满 100%，被迫留下来加班！');
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const cf = this.getCycleFloat(ctx);
    const isPreWarn = cf >= 6 && cf < 8;
    const isFrozen = cf >= 8 && cf < 11;

    g.fillStyle = isFrozen ? '#FEE2E2' : '#EFF6FF';
    g.fillRect(0, 0, ctx.width, ctx.height);

    // 顶部小节口令指示器
    const beatInBar = Math.floor(cf) % 4;
    const labels = isFrozen
      ? ['1·🤫停手!', '2·🤫停手!', '3·🤫停手!', '4·叮!恢复']
      : isPreWarn
        ? ['1·敲♪', '2·敲♪', '3·⚠️预警!', '4·⚠️急刹!']
        : ['1·踩拍敲♪', '2·踩拍敲♪', '3·踩拍敲♪', '4·踩拍敲♪'];
    drawBeatCueBar(g, cx, 122, labels, beatInBar, pulse, isFrozen ? beatInBar : -1);

    // 剩余拍数倒计时条
    const beatsLeft = Math.max(0, 48 - Math.max(0, ctx.beat.beat - this.baseBeat));
    drawCard(g, 64, 154, ctx.width - 128, 32, 12, beatsLeft < 12 ? '#EF4444' : '#1E293B', 2, 2.5);
    g.fillStyle = '#FFFFFF';
    g.font = '900 13px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`⏰ 距下班打卡还剩 ${Math.ceil(beatsLeft)} 拍`, cx, 170);

    this.renderLaptopScreen(ctx, g, isPreWarn, isFrozen, cf);
    this.renderKeyboard(ctx, g, isFrozen, pulse);
  }

  private renderLaptopScreen(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    isPreWarn: boolean,
    isFrozen: boolean,
    cf: number
  ): void {
    const sx = 28;
    const sy = 200;
    const sw = ctx.width - 56;
    const sh = 262;
    const cx = ctx.width / 2;

    drawCard(g, sx, sy, sw, sh, 18, '#0F172A', 6, 3.5);
    roundRectPath(g, sx + 10, sy + 10, sw - 20, sh - 24, 12);
    g.save();
    g.clip();

    if (this.bsodTimer > 0) {
      g.fillStyle = '#0078D7';
      g.fillRect(sx, sy, sw, sh);
      g.fillStyle = '#FFFFFF';
      g.font = '900 52px sans-serif';
      g.textAlign = 'left';
      g.fillText(':(', sx + 30, sy + 85);
      g.font = 'bold 15px "PingFang SC", sans-serif';
      g.fillText('休止符期间手贱敲击，PPT 崩了！', sx + 30, sy + 135);
    } else {
      g.fillStyle = isPreWarn ? '#FEF08A' : '#FFFFFF';
      g.fillRect(sx, sy, sw, sh);

      g.fillStyle = isFrozen ? '#E11D48' : '#EA580C';
      g.fillRect(sx, sy, sw, 34);
      g.fillStyle = '#FFFFFF';
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.textAlign = 'left';
      g.fillText(
        isFrozen ? '🤫 休止符 3 拍 (未响应) - 别碰屏幕！' : '📊 终版_踩点交响版_v99.pptx',
        sx + 18,
        sy + 24
      );

      const slideIdx = Math.min(
        PPT_SLIDES.length - 1,
        Math.floor((this.pptProgress / 100) * PPT_SLIDES.length)
      );
      g.fillStyle = INK;
      g.font = '900 15px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(PPT_SLIDES[slideIdx], cx, sy + 72);

      drawOutlinedText(
        g,
        `已完成 ${Math.floor(this.pptProgress)}%`,
        cx,
        sy + 122,
        '900 32px "PingFang SC", sans-serif',
        '#3A86FF',
        5
      );

      if (isPreWarn) {
        drawCard(g, sx + 22, sy + 162, sw - 44, 54, 14, '#F59E0B', 3, 3);
        drawOutlinedText(
          g,
          `⚠️ 嘟—嘟—！还有 ${Math.ceil(8 - cf)} 拍进入休止符！`,
          cx,
          sy + 189,
          '900 14.5px "PingFang SC", sans-serif',
          '#FFFFFF',
          4
        );
      }

      if (isFrozen) {
        g.fillStyle = 'rgba(255, 255, 255, 0.88)';
        g.fillRect(sx, sy + 34, sw, sh - 34);
        drawCard(g, sx + 24, sy + 64, sw - 48, 145, 16, '#FFF1F2', 4, 3.5);

        g.save();
        g.translate(cx, sy + 108);
        g.rotate(cf * 5);
        g.beginPath();
        g.arc(0, 0, 20, 0, Math.PI * 1.45);
        g.lineWidth = 5.5;
        g.strokeStyle = '#0284C7';
        g.lineCap = 'round';
        g.stroke();
        g.restore();

        drawOutlinedText(
          g,
          `🤫 休止符！默数 ${Math.max(1, Math.ceil(11 - cf))} 拍别点！`,
          cx,
          sy + 160,
          '900 17px "PingFang SC", sans-serif',
          '#E11D48',
          4.5
        );
      }
    }
    g.restore();
  }

  private renderKeyboard(
    ctx: LevelContext,
    g: CanvasRenderingContext2D,
    isFrozen: boolean,
    pulse: number
  ): void {
    const kx = 30;
    const ky = 492 + this.keyBounce * 6 - pulse * 3;
    const kw = ctx.width - 60;
    const kh = 242;
    const cx = ctx.width / 2;

    drawCard(g, kx, ky, kw, kh, 24, isFrozen ? '#FECDD3' : '#DBEAFE', 6, 3.5);

    const labels = ['咚', '哒', '咚', '哒', '闭环', '抓手'];
    labels.forEach((txt, idx) => {
      const col = idx % 3;
      const row = Math.floor(idx / 3);
      const bx = kx + 20 + col * 102;
      const by = ky + 22 + row * 68;
      drawCard(g, bx, by, 86, 52, 12, '#FFFFFF', 4, 2.5);
      g.fillStyle = INK;
      g.font = '900 15px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(txt, bx + 43, by + 26);
    });

    drawCard(g, kx + 24, ky + 166, kw - 48, 54, 16, isFrozen ? '#E11D48' : '#3A86FF', 4, 3);
    drawOutlinedText(
      g,
      isFrozen ? '🚫 休止符静音中！严禁按键！' : '🎵 踩着进行曲鼓点连敲屏幕 / 空格！',
      cx,
      ky + 193,
      '900 14.5px "PingFang SC", sans-serif',
      '#FFFFFF',
      4
    );
  }
}
