import {
  drawActionLines,
  drawBeatCueBar,
  drawCard,
  drawOutlinedText,
  drawWorkerAvatar,
  INK,
} from '../core/DrawUtils';
import type { ILevel, LevelContext, LevelMeta } from '../core/Types';

type ServeKind = 'PAN_NORMAL' | 'PAN_RALLY' | 'BONUS_GIFT';

interface BeatProjectile {
  kind: ServeKind;
  label: string;
  launchBeat: number;
  hitBeat: number;
  rallyStage: number; // 0=首抽, 1=老板反抽快球
  state: 'FLYING' | 'BOUNCING_TO_BOSS' | 'SMASHED_AWAY' | 'DONE';
  smashX: number;
  smashY: number;
  vx: number;
  vy: number;
}

const PAN_LABELS = ['线上崩了', '周五改需求', '背锅指标', '历史屎山', '甲方急件'];
const BONUS_LABELS = ['¥8888红包', '霸王冰美式', '带薪年假单', '双倍年终奖'];

/**
 * 第 2 关（节拍重构版）：《甩锅大作战》
 * 致敬《节奏天国·节奏乒乓 Rhythm Rally》：
 * 标准发球：1(发球音) - 2(过网音) - 【3·正拍弹反！】
 * 黑锅出球低音“哐—哒—啪！”，福利红包出球高音风铃“叮—叮—(第3拍别点落袋)！”
 * 快球拉扯：扇回后老板立刻下一拍反手快抽回来（一拍去、一拍回）！
 */
export class Level2PanParry implements ILevel {
  public readonly meta: LevelMeta = {
    id: 2,
    title: '甩锅大作战',
    subtitle: '听节奏乒乓发球：第3拍扇黑锅、接红包',
    promptText: '踩拍扇锅！',
    controlHint: '1(发)-2(飞)-【3·拍!】扇黑锅，清脆风铃红包忍住别点',
    archetype: '节奏乒乓弹反',
    bpm: 122,
    groove: 'funk',
    accentColor: '#F72585',
    bgTint: '#FCE7F3',
    icon: '🍳',
    maxMistakes: 3,
  };

  private readonly bossY = 205;
  private readonly parryY = 560;

  private targetScore = 8;
  private score = 0;
  private serveIndex = 0;
  private proj!: BeatProjectile;
  private slapAnim = 0;
  private bossStun = 0;

  public onEnter(ctx: LevelContext): void {
    this.score = 0;
    this.serveIndex = 0;
    this.slapAnim = 0;
    this.bossStun = 0;
    ctx.setProgress(0);

    const startBeat = Math.ceil(ctx.beat.beat);
    this.scheduleServe(startBeat);

    ctx.beat.onHalfBeat((hb) => {
      const b = hb / 2;
      if (!this.proj || this.proj.state === 'DONE') return;

      if (this.proj.state === 'FLYING' && this.proj.rallyStage === 0) {
        const rel = b - this.proj.launchBeat;
        if (this.proj.kind === 'BONUS_GIFT') {
          // 福利红包：清脆高音双风铃 "叮~ 叮~"
          if (rel === 0) ctx.audio.playCuePip(1046.5, 0.2);
          else if (rel === 1) ctx.audio.playCuePip(1318.5, 0.22);
        } else {
          // 黑锅来袭：沉闷铁锅音 "哐— 哒—"
          if (rel === 0) ctx.audio.playCuePip(293.66, 0.24);
          else if (rel === 1) ctx.audio.playCuePip(440.0, 0.22);
        }
      } else if (this.proj.state === 'BOUNCING_TO_BOSS' && b === this.proj.launchBeat) {
        // 老板反抽快球高音提示！
        ctx.audio.playKiKiCue(true);
      }
    });
  }

  private scheduleServe(launchBeat: number): void {
    const seq: ServeKind[] = [
      'PAN_NORMAL',
      'PAN_NORMAL',
      'BONUS_GIFT',
      'PAN_RALLY',
      'PAN_NORMAL',
      'BONUS_GIFT',
      'PAN_RALLY',
      'PAN_NORMAL',
    ];
    const kind = seq[this.serveIndex % seq.length];
    const label =
      kind === 'BONUS_GIFT'
        ? BONUS_LABELS[this.serveIndex % BONUS_LABELS.length]
        : PAN_LABELS[this.serveIndex % PAN_LABELS.length];

    this.proj = {
      kind,
      label,
      launchBeat,
      hitBeat: launchBeat + 2, // 1(发) -> 2(飞) -> 3(正拍命中!)
      rallyStage: 0,
      state: 'FLYING',
      smashX: 195,
      smashY: this.parryY,
      vx: 0,
      vy: 0,
    };
  }

  private advanceNextServe(currentBeat: number): void {
    this.serveIndex += 1;
    // 对齐下一个 4 拍小节或偶拍起手，保持乒乓呼吸感
    const rawNext = Math.ceil(currentBeat + 0.8);
    const aligned = rawNext % 2 === 0 ? rawNext : rawNext + 1;
    this.scheduleServe(aligned);
  }

  public onPointerDown(ctx: LevelContext): void {
    this.slapAnim = 1;
    ctx.audio.playSlap(false);

    if (!this.proj || this.proj.state !== 'FLYING') return;

    const { result } = ctx.beat.judge(this.proj.hitBeat, 0.28, 0.45);
    if (result === 'MISS') {
      if (ctx.beat.beat < this.proj.hitBeat - 0.45) {
        ctx.juice.popup(ctx.width / 2, 485, '挥早啦！数 1-2-【3】再拍！', '#94A3B8', 0.9);
      }
      return;
    }

    if (this.proj.kind === 'BONUS_GIFT') {
      // 惨剧：卡着正拍把大红包一巴掌扇飞了！
      const lost = this.proj.label;
      this.proj.state = 'SMASHED_AWAY';
      this.proj.smashX = ctx.width / 2;
      this.proj.smashY = this.parryY;
      this.proj.vx = 460;
      this.proj.vy = -600;
      ctx.damage(
        `听见风铃声居然没收手，卡着节拍一巴掌把【${lost}】扇飞出了窗外！`,
        `💸 扇飞了${lost}!!`,
        ctx.width / 2,
        465
      );
      return;
    }

    // 成功踩拍弹反黑锅！
    const isPerfect = result === 'PERFECT';
    ctx.juice.hitstop(0.055);
    ctx.juice.shake(8);
    ctx.juice.burst(ctx.width / 2, this.parryY, '#FFBE0B', 16, 250, 'star');

    if (this.proj.kind === 'PAN_RALLY' && this.proj.rallyStage === 0) {
      // 进入《节奏乒乓》高速对抽：1拍飞回老板，下1拍立刻杀回来！
      this.proj.state = 'BOUNCING_TO_BOSS';
      this.proj.rallyStage = 1;
      const bounceBeat = Math.round(this.proj.hitBeat) + 1;
      this.proj.launchBeat = bounceBeat;
      this.proj.hitBeat = bounceBeat + 1;
      ctx.addCombo('🏓 快球对抽! 下一拍再接!', ctx.width / 2, 455, '#3A86FF');
    } else {
      this.proj.state = 'SMASHED_AWAY';
      this.proj.smashX = ctx.width / 2;
      this.proj.smashY = this.parryY;
      this.proj.vx = (this.serveIndex % 2 === 0 ? 1 : -1) * 350;
      this.proj.vy = -760;
      this.bossStun = 0.5;
      this.score += 1;
      ctx.addCombo(
        isPerfect ? '🎵 PERFECT 踩拍甩锅!!' : '🍳 GOOD 漂亮甩锅!',
        ctx.width / 2,
        455,
        isPerfect ? '#FFBE0B' : '#06D6A0'
      );
      ctx.setProgress(Math.min(1, this.score / this.targetScore));
    }
  }

  public onPointerUp(): void {}

  public onUpdate(ctx: LevelContext, dt: number): void {
    if (this.slapAnim > 0) this.slapAnim = Math.max(0, this.slapAnim - dt * 5);
    if (this.bossStun > 0) this.bossStun = Math.max(0, this.bossStun - dt);

    const b = ctx.beat.beat;
    const p = this.proj;

    if (p.state === 'BOUNCING_TO_BOSS') {
      if (b >= p.launchBeat) {
        p.state = 'FLYING';
        this.bossStun = 0.2;
      }
      return;
    }

    if (p.state === 'FLYING') {
      if (b > p.hitBeat + 0.44) {
        if (p.kind === 'BONUS_GIFT') {
          // 稳稳收下红包！
          this.score += 1;
          ctx.audio.playCoin();
          ctx.juice.burst(ctx.width / 2, 620, '#06D6A0', 16, 220, 'circle');
          ctx.addCombo(`🧧 卡拍稳接${p.label}!`, ctx.width / 2, 475, '#06D6A0');
          ctx.setProgress(Math.min(1, this.score / this.targetScore));
          p.state = 'DONE';
        } else {
          const panName = p.label;
          p.state = 'DONE';
          const dead = ctx.damage(
            `漏掉了第3拍弹反点，【${panName}】大黑锅卡着重拍扣在了你头上！`,
            `🍳 漏拍背锅! -1❤️`,
            ctx.width / 2,
            510
          );
          if (dead) return;
        }
      }
    } else if (p.state === 'SMASHED_AWAY') {
      p.smashX += p.vx * dt;
      p.smashY += p.vy * dt;
      if (p.smashY < -60 || Math.abs(p.smashX - ctx.width / 2) > 260) {
        p.state = 'DONE';
      }
    } else if (p.state === 'DONE') {
      if (this.score >= this.targetScore) {
        ctx.win('节奏乒乓甩锅宗师', '一拍接一拍的律动对抽滴水不漏，黑锅全飞、红包全收！');
        return;
      }
      this.advanceNextServe(b);
    }
  }

  public onRender(ctx: LevelContext, g: CanvasRenderingContext2D): void {
    const cx = ctx.width / 2;
    const pulse = ctx.beat.pulse;
    const b = ctx.beat.beat;
    const p = this.proj;

    const grad = g.createLinearGradient(0, 0, 0, ctx.height);
    grad.addColorStop(0, '#F3E8FF');
    grad.addColorStop(1, '#E0F2FE');
    g.fillStyle = grad;
    g.fillRect(0, 0, ctx.width, ctx.height);

    drawActionLines(g, cx, 390, b * 0.4, 'rgba(114, 9, 183, 0.045)');

    // 顶部三拍乒乓节奏灯条
    const cueLabels =
      p.rallyStage === 1
        ? ['反抽!', '【快拍!!】']
        : p.kind === 'BONUS_GIFT'
          ? ['1·叮~', '2·叮~', '3·别点接住!']
          : ['1·哐(发)', '2·哒(飞)', '3·啪(扇)!'];
    const relIdx = Math.floor(b - p.launchBeat);
    drawBeatCueBar(
      g,
      cx,
      122,
      cueLabels,
      Math.max(-1, Math.min(cueLabels.length - 1, relIdx)),
      pulse,
      cueLabels.length - 1
    );

    // 乒乓球台轨道
    g.save();
    g.beginPath();
    g.moveTo(cx - 58, 232);
    g.lineTo(cx + 58, 232);
    g.lineTo(cx + 145, 650);
    g.lineTo(cx - 145, 650);
    g.closePath();
    g.fillStyle = 'rgba(255, 255, 255, 0.58)';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 30, 44, 0.2)';
    g.stroke();
    g.restore();

    this.drawThrowingBoss(g, cx, this.bossY + pulse * 4, this.bossStun > 0);

    // 弹反判定圈（随节拍呼吸缩放）
    const nearBeat = p.state === 'FLYING' && Math.abs(b - p.hitBeat) <= 0.38;
    const isBonus = p.kind === 'BONUS_GIFT';
    g.save();
    g.beginPath();
    g.arc(cx, this.parryY, 60 + pulse * 5, 0, Math.PI * 2);
    g.fillStyle =
      nearBeat && isBonus
        ? 'rgba(6, 214, 160, 0.28)'
        : nearBeat
          ? 'rgba(247, 37, 133, 0.3)'
          : 'rgba(255, 255, 255, 0.45)';
    g.fill();
    g.lineWidth = nearBeat ? 4.5 : 3;
    g.setLineDash([10, 6]);
    g.strokeStyle = isBonus && nearBeat ? '#059669' : nearBeat ? '#F72585' : '#64748B';
    g.stroke();
    g.restore();

    // 严格按节拍插值计算飞行物位置与抛物跳高弧线
    if (p.state === 'FLYING' && b >= p.launchBeat - 0.15) {
      const duration = Math.max(0.5, p.hitBeat - p.launchBeat);
      const t = Math.max(0, (b - p.launchBeat) / duration);
      const y = this.bossY + 25 + t * (this.parryY - (this.bossY + 25));
      const arcHop = Math.sin(Math.min(1, t) * Math.PI) * 32;
      const x = cx + Math.sin(t * Math.PI) * (this.serveIndex % 2 === 0 ? 22 : -22);
      if (p.kind === 'BONUS_GIFT') {
        this.drawRedEnvelope(g, x, y - arcHop * 0.4, Math.sin(b * 6) * 0.14, p.label);
      } else {
        this.drawBlackPan(g, x, y - arcHop * 0.4, b * 5, p.label);
      }
    } else if (p.state === 'BOUNCING_TO_BOSS') {
      const t = Math.max(0, Math.min(1, 1 - (p.launchBeat - b)));
      const y = this.parryY - t * (this.parryY - (this.bossY + 25));
      this.drawBlackPan(g, cx, y, -b * 9, '反抽中!');
    } else if (p.state === 'SMASHED_AWAY') {
      if (p.kind === 'BONUS_GIFT') {
        this.drawRedEnvelope(g, p.smashX, p.smashY, 0.5, p.label);
      } else {
        this.drawBlackPan(g, p.smashX, p.smashY, b * 12, p.label);
      }
    }

    drawWorkerAvatar(g, cx, 712, 1.12, this.slapAnim > 0.2 ? 'cool' : 'normal', pulse);

    if (this.slapAnim > 0) {
      g.save();
      g.translate(cx + 58, this.parryY + 22);
      g.rotate(-0.6 + (1 - this.slapAnim) * 1.1);
      drawCard(g, -24, -36, 48, 56, 22, '#FFBE0B', 3, 3);
      drawOutlinedText(g, '啪!', 0, -8, '900 18px sans-serif', '#FFF', 4);
      g.restore();
    }
  }

  private drawThrowingBoss(
    g: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    stunned: boolean
  ): void {
    g.save();
    g.translate(cx, cy);
    drawCard(g, -44, 12, 88, 40, 14, '#334155', 3, 3);
    g.beginPath();
    g.arc(0, -6, 25, 0, Math.PI * 2);
    g.fillStyle = '#FDE68A';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();

    if (stunned) {
      drawOutlinedText(g, '💫', 0, -26, '20px sans-serif', '#FFF', 0);
      g.font = 'bold 15px sans-serif';
      g.fillStyle = INK;
      g.textAlign = 'center';
      g.fillText('>@<', 0, -2);
    } else {
      g.strokeRect(-17, -12, 13, 9);
      g.strokeRect(4, -12, 13, 9);
      g.beginPath();
      g.moveTo(-4, -8);
      g.lineTo(4, -8);
      g.stroke();
      g.beginPath();
      g.arc(0, 5, 7, 0, Math.PI);
      g.stroke();
    }
    g.restore();
  }

  private drawBlackPan(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    rot: number,
    label: string
  ): void {
    g.save();
    g.translate(x, y);
    g.save();
    g.rotate(rot);
    drawCard(g, 24, -7, 30, 14, 6, '#475569', 0, 3);
    g.beginPath();
    g.arc(0, 0, 35, 0, Math.PI * 2);
    g.fillStyle = '#1E293B';
    g.fill();
    g.lineWidth = 3.5;
    g.strokeStyle = INK;
    g.stroke();
    g.restore();

    drawCard(g, -42, -13, 84, 26, 8, '#FEF08A', 2, 2);
    g.fillStyle = '#991B1B';
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`💣${label}`, 0, 0);
    g.restore();
  }

  private drawRedEnvelope(
    g: CanvasRenderingContext2D,
    x: number,
    y: number,
    tilt: number,
    label: string
  ): void {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    drawCard(g, -28, -36, 56, 72, 12, '#EF4444', 4, 3);
    g.beginPath();
    g.arc(0, -2, 12, 0, Math.PI * 2);
    g.fillStyle = '#FACC15';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = '#991B1B';
    g.font = '900 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('賞', 0, -1);

    drawCard(g, -44, 23, 88, 21, 8, '#ECFDF5', 2, 2);
    g.fillStyle = '#047857';
    g.font = '900 11px "PingFang SC", sans-serif';
    g.fillText(`✨${label}`, 0, 33.5);
    g.restore();
  }
}
