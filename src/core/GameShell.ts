import { AudioSynth } from './AudioSynth';
import { BeatEngine } from './BeatEngine';
import { JuiceSystem } from './JuiceSystem';
import { drawCard, drawOutlinedText, INK, roundRectPath } from './DrawUtils';
import type { ILevel, LevelContext, LevelProgressSave, RankGrade } from './Types';

type ShellScene = 'MENU' | 'INTRO' | 'PLAYING' | 'WIN' | 'FAIL';

interface ButtonRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const SAVE_KEY = 'magic_rhythm_mvp_save_v2';

export class GameShell {
  public readonly width = 390;
  public readonly height = 844;

  public readonly audio = new AudioSynth();
  public readonly juice = new JuiceSystem();
  public readonly beat = new BeatEngine();

  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private levels: ILevel[];
  private currentIndex = 0;

  private scene: ShellScene = 'MENU';
  private sceneTimer = 0;
  private globalTime = 0;

  // 局内公共状态
  private progress = 0;
  private combo = 0;
  private maxCombo = 0;
  private mistakes = 0;
  private isSlowMo = false;
  private isPointerHeld = false;

  // 局内动态大字指令横幅
  private flashText = '';
  private flashColor = '#FFBE0B';
  private flashTimer = 0;
  private flashDuration = 0.75;

  // 结算数据
  private winBadge = '';
  private winSummary = '';
  private earnedRank: RankGrade = 'S';
  private failReason = '';

  // 交互热区
  private activeButtons: ButtonRect[] = [];
  private saves: Record<number, LevelProgressSave> = {};

  private lastFrameTime = 0;

  constructor(canvas: HTMLCanvasElement, levels: ILevel[]) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.g = ctx;
    this.levels = levels;

    this.loadSaves();
    this.setupCanvasDpi();
    this.bindInputs();
    window.addEventListener('resize', () => this.setupCanvasDpi());
  }

  public start(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      this.update(rawDt);
      this.render();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private setupCanvasDpi(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.canvas.width = Math.round(this.width * dpr);
    this.canvas.height = Math.round(this.height * dpr);
    this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private loadSaves(): void {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        this.saves = JSON.parse(raw);
      }
    } catch {
      this.saves = {};
    }
  }

  private persistSaves(): void {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.saves));
    } catch {
      // ignore storage errors
    }
  }

  private toLogicalCoords(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * this.width;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * this.height;
    return { x, y };
  }

  private bindInputs(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.audio.unlock();
      const { x, y } = this.toLogicalCoords(e.clientX, e.clientY);
      this.handlePointerDown(x, y);
    });

    window.addEventListener('pointerup', (e) => {
      if (!this.isPointerHeld) return;
      const { x, y } = this.toLogicalCoords(e.clientX, e.clientY);
      this.handlePointerUp(x, y);
    });

    window.addEventListener('pointercancel', () => {
      if (this.isPointerHeld) {
        this.handlePointerUp(this.width / 2, this.height / 2);
      }
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        this.audio.unlock();
        if (this.scene === 'FAIL') {
          this.startLevel(this.currentIndex, this.isSlowMo);
          return;
        }
        if (this.scene === 'WIN') {
          const next = (this.currentIndex + 1) % this.levels.length;
          this.startLevel(next, false);
          return;
        }
        this.handlePointerDown(this.width / 2, this.height * 0.65);
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (this.isPointerHeld) {
          this.handlePointerUp(this.width / 2, this.height * 0.65);
        }
      }
    });
  }

  public startLevel(index: number, slowMo = false): void {
    this.currentIndex = Math.max(0, Math.min(this.levels.length - 1, index));
    this.isSlowMo = slowMo;
    this.progress = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.mistakes = 0;
    this.isPointerHeld = false;
    this.flashTimer = 0;
    this.juice.reset();

    const lvl = this.levels[this.currentIndex];
    this.beat.configure(lvl.meta.bpm, lvl.meta.groove, true);

    this.scene = 'INTRO';
    this.sceneTimer = 0;
    this.audio.playCommandSlam();
    lvl.onEnter(this.createLevelContext());
  }

  private createLevelContext(): LevelContext {
    const lvl = this.levels[this.currentIndex];
    const self = this;
    return {
      width: this.width,
      height: this.height,
      audio: this.audio,
      juice: this.juice,
      beat: this.beat,
      get isSlowMo() {
        return self.isSlowMo;
      },
      get combo() {
        return self.combo;
      },
      get maxCombo() {
        return self.maxCombo;
      },
      get mistakes() {
        return self.mistakes;
      },
      get maxMistakes() {
        return lvl.meta.maxMistakes;
      },
      get progress() {
        return self.progress;
      },
      get isPointerHeld() {
        return self.isPointerHeld;
      },
      setProgress: (val: number) => {
        this.progress = Math.max(0, Math.min(1, val));
      },
      addCombo: (popupText?: string, x?: number, y?: number, color = '#FFBE0B') => {
        this.combo += 1;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.audio.playPerfect(this.combo);
        if (popupText) {
          const label = this.combo >= 3 ? `${popupText} x${this.combo}` : popupText;
          this.juice.popup(x ?? this.width / 2, y ?? 340, label, color, this.combo >= 5 ? 1.15 : 1);
        }
        return this.combo;
      },
      resetCombo: () => {
        this.combo = 0;
      },
      damage: (reason: string, popupText?: string, x?: number, y?: number) => {
        if (this.scene !== 'PLAYING') return true;
        this.mistakes += 1;
        this.combo = 0;
        this.audio.playHurt();
        this.juice.shake(12);
        this.juice.flash('#FF0055', 0.34);
        if (popupText) {
          this.juice.popup(x ?? this.width / 2, y ?? 320, popupText, '#FF2A55', 1.1);
        }
        if (this.mistakes >= lvl.meta.maxMistakes) {
          this.triggerFail(reason);
          return true;
        }
        return false;
      },
      flashCommand: (text: string, color = '#FFBE0B', durationSec = 0.78) => {
        this.flashText = text;
        this.flashColor = color;
        this.flashDuration = durationSec;
        this.flashTimer = durationSec;
        this.audio.playCommandSlam();
      },
      win: (funnyBadge: string, summary: string) => {
        if (this.scene !== 'PLAYING') return;
        this.triggerWin(funnyBadge, summary);
      },
      fail: (funnyReason: string) => {
        if (this.scene !== 'PLAYING') return;
        this.triggerFail(funnyReason);
      },
    };
  }

  private triggerWin(badge: string, summary: string): void {
    this.isPointerHeld = false;
    this.scene = 'WIN';
    this.sceneTimer = 0;
    this.winBadge = badge;
    this.winSummary = summary;
    this.earnedRank = this.mistakes === 0 && !this.isSlowMo ? 'S' : this.mistakes <= 1 ? 'A' : 'B';

    const id = this.levels[this.currentIndex].meta.id;
    const prev = this.saves[id];
    const rankOrder: Record<RankGrade, number> = { S: 3, A: 2, B: 1 };
    const bestRank =
      prev?.bestRank && rankOrder[prev.bestRank] > rankOrder[this.earnedRank]
        ? prev.bestRank
        : this.earnedRank;

    this.saves[id] = {
      cleared: true,
      bestRank,
      bestCombo: Math.max(prev?.bestCombo ?? 0, this.maxCombo),
    };
    this.persistSaves();

    this.audio.playWin();
    this.juice.burst(this.width / 2, 270, '#FFD166', 24, 300, 'star');
    this.juice.burst(this.width / 2, 270, '#06D6A0', 18, 240, 'circle');
  }

  private triggerFail(reason: string): void {
    this.isPointerHeld = false;
    this.scene = 'FAIL';
    this.sceneTimer = 0;
    this.failReason = reason;
    this.audio.playFail();
    this.juice.shake(15);
    this.juice.flash('#FF1E56', 0.42);
  }

  private handlePointerDown(x: number, y: number): void {
    for (const btn of this.activeButtons) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        this.onButtonClick(btn.id);
        return;
      }
    }

    if (this.scene === 'INTRO') {
      if (this.sceneTimer > 0.25) {
        this.scene = 'PLAYING';
        this.sceneTimer = 0;
      }
      return;
    }

    if (this.scene === 'PLAYING') {
      this.isPointerHeld = true;
      const lvl = this.levels[this.currentIndex];
      lvl.onPointerDown(this.createLevelContext(), x, y);
    }
  }

  private handlePointerUp(x: number, y: number): void {
    if (!this.isPointerHeld) return;
    this.isPointerHeld = false;
    if (this.scene === 'PLAYING') {
      const lvl = this.levels[this.currentIndex];
      lvl.onPointerUp(this.createLevelContext(), x, y);
    }
  }

  private onButtonClick(id: string): void {
    this.audio.playTap(1.1);
    if (id === 'toggle_mute') {
      this.audio.muted = !this.audio.muted;
      return;
    }
    if (id === 'back_menu') {
      this.isPointerHeld = false;
      this.scene = 'MENU';
      this.juice.reset();
      return;
    }
    if (id === 'toggle_slowmo') {
      this.isSlowMo = !this.isSlowMo;
      this.juice.popup(
        this.width / 2,
        145,
        this.isSlowMo ? '⚡ 已开启 0.7x 慢拍辅助' : '⚡ 已恢复原速 BPM',
        this.isSlowMo ? '#7209B7' : '#2B2D42'
      );
      return;
    }
    if (id.startsWith('level_')) {
      const idx = Number(id.replace('level_', ''));
      this.startLevel(idx, false);
      return;
    }
    if (id === 'retry_normal') {
      this.startLevel(this.currentIndex, false);
      return;
    }
    if (id === 'retry_slowmo') {
      this.startLevel(this.currentIndex, true);
      return;
    }
    if (id === 'next_level') {
      const next = (this.currentIndex + 1) % this.levels.length;
      this.startLevel(next, false);
      return;
    }
  }

  private update(rawDt: number): void {
    this.globalTime += rawDt;
    this.sceneTimer += rawDt;

    const frozen = this.juice.update(rawDt);

    if (this.flashTimer > 0) {
      this.flashTimer = Math.max(0, this.flashTimer - rawDt);
    }

    if (this.scene === 'INTRO') {
      if (this.sceneTimer >= 1.1) {
        this.scene = 'PLAYING';
        this.sceneTimer = 0;
      }
      return;
    }

    if (this.scene === 'PLAYING' && !frozen) {
      const timeScale = this.isSlowMo ? 0.7 : 1.0;
      const dt = rawDt * timeScale;
      const ctx = this.createLevelContext();
      this.beat.update(dt, this.audio);
      const lvl = this.levels[this.currentIndex];
      lvl.onUpdate(ctx, dt);
    }
  }

  private render(): void {
    const g = this.g;
    this.activeButtons = [];

    g.save();
    g.clearRect(0, 0, this.width, this.height);

    if (this.scene === 'MENU') {
      this.renderMenu(g);
      g.restore();
      return;
    }

    g.save();
    g.translate(this.juice.shakeOffsetX, this.juice.shakeOffsetY);
    const lvl = this.levels[this.currentIndex];
    lvl.onRender(this.createLevelContext(), g);
    this.juice.renderOverlay(g, this.width, this.height);
    g.restore();

    this.renderHud(g, lvl);

    if (this.scene === 'PLAYING' && this.flashTimer > 0) {
      this.renderFlashCommand(g);
    }

    if (this.scene === 'INTRO') {
      this.renderIntroOverlay(g, lvl);
    }

    if (this.scene === 'WIN' || this.scene === 'FAIL') {
      this.renderResultModal(g);
    }

    g.restore();
  }

  private renderMenu(g: CanvasRenderingContext2D): void {
    // 活力波普浅黄底纹
    g.fillStyle = '#FFFBEB';
    g.fillRect(0, 0, this.width, this.height);

    g.strokeStyle = 'rgba(245, 158, 11, 0.11)';
    g.lineWidth = 1;
    for (let x = 0; x < this.width; x += 26) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, this.height);
      g.stroke();
    }
    for (let y = 0; y < this.height; y += 26) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(this.width, y);
      g.stroke();
    }

    // 静音按钮
    drawCard(g, 14, 10, 84, 28, 14, '#FFFFFF', 2, 2.5);
    g.fillStyle = INK;
    g.font = 'bold 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(this.audio.muted ? '🔇 已静音' : '🔊 律动开', 56, 24);
    this.activeButtons.push({ id: 'toggle_mute', x: 14, y: 10, w: 84, h: 28 });

    // 主标题贴纸（随节拍律动摇摆）
    g.save();
    const bob = Math.sin(this.globalTime * 4.2) * 2.5;
    g.translate(this.width / 2, 74 + bob);
    g.rotate(-0.02);
    drawCard(g, -166, -26, 332, 52, 18, '#FFBE0B', 4, 3.2);
    drawOutlinedText(
      g,
      '🎵 魔性节奏大闯关',
      0,
      0,
      '900 26px "PingFang SC", "Microsoft YaHei", sans-serif',
      '#FFFFFF',
      5.5
    );
    g.restore();

    // 副标题胶囊
    drawCard(g, 42, 111, 306, 24, 12, '#1E1E2C', 0, 0);
    g.fillStyle = '#FFD166';
    g.font = 'bold 11px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('致敬《节奏天国》· 全关卡踩点卡拍 · 建议开声音玩！', this.width / 2, 123);

    const clearedCount = Object.values(this.saves).filter((s) => s.cleared).length;
    g.fillStyle = '#5C5F77';
    g.font = 'bold 12px "PingFang SC", sans-serif';
    g.fillText(`已通关：${clearedCount} / ${this.levels.length} 关（全10关开放试玩）`, this.width / 2, 150);

    // 10 张选关卡片（2列 x 5行，一屏完整呈现！）
    const startX = 16;
    const startY = 166;
    const colGap = 12;
    const rowGap = 10;
    const cardW = (this.width - startX * 2 - colGap) / 2; // 173
    const cardH = 118;

    this.levels.forEach((lvl, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = startX + col * (cardW + colGap);
      const y = startY + row * (cardH + rowGap);
      const save = this.saves[lvl.meta.id];
      const isBoss = idx === this.levels.length - 1;
      const isNewBrainhole = lvl.meta.id >= 6 && lvl.meta.id <= 9;

      drawCard(g, x, y, cardW, cardH, 15, isBoss ? '#2B193D' : '#FFFFFF', 4, 2.8);

      // 左侧色块图标底托
      roundRectPath(g, x + 7, y + 32, 46, 52, 11);
      g.fillStyle = lvl.meta.bgTint;
      g.fill();

      // 顶部关卡角标
      drawCard(g, x + 7, y + 7, 52, 20, 8, lvl.meta.accentColor, 1.5, 2);
      g.fillStyle = '#FFFFFF';
      g.font = '900 10px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(isBoss ? 'REMIX' : `第 ${lvl.meta.id} 关`, x + 33, y + 17);

      // NEW 标签（第6~9关新脑洞关卡醒目提示）
      if (isNewBrainhole && !save?.bestRank) {
        drawCard(g, x + 63, y + 7, 38, 19, 7, '#FF2A55', 1, 1.8);
        g.fillStyle = '#FFFFFF';
        g.font = '900 9px sans-serif';
        g.fillText('NEW!', x + 82, y + 17);
      }

      // 通关评级章
      if (save?.bestRank) {
        const rankColor =
          save.bestRank === 'S' ? '#FFB703' : save.bestRank === 'A' ? '#06D6A0' : '#4CC9F0';
        drawCard(g, x + cardW - 31, y + 7, 24, 21, 7, rankColor, 1.5, 2);
        drawOutlinedText(g, save.bestRank, x + cardW - 19, y + 18, '900 13px sans-serif', '#FFF', 2.5);
      } else {
        g.fillStyle = isBoss ? '#C084FC' : '#94A3B8';
        g.font = 'bold 10px sans-serif';
        g.textAlign = 'right';
        g.fillText(`♪${lvl.meta.bpm}`, x + cardW - 9, y + 18);
      }

      // 图标
      g.font = '26px sans-serif';
      g.textAlign = 'center';
      g.fillText(lvl.meta.icon, x + 30, y + 59);

      // 右侧标题 + 节拍原型
      g.fillStyle = isBoss ? '#FFFFFF' : INK;
      g.font = '900 14px "PingFang SC", "Microsoft YaHei", sans-serif';
      g.textAlign = 'left';
      g.fillText(lvl.meta.title, x + 59, y + 48);

      g.fillStyle = isBoss ? '#FDE047' : '#64748B';
      g.font = 'bold 10.5px "PingFang SC", sans-serif';
      g.fillText(lvl.meta.archetype, x + 59, y + 69);

      // 底部口令条
      drawCard(g, x + 10, y + 90, cardW - 20, 21, 8, lvl.meta.accentColor, 1.5, 2);
      g.fillStyle = '#FFFFFF';
      g.font = '900 11px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText(`♪ 口令：${lvl.meta.promptText}`, x + cardW / 2, y + 100.5);

      this.activeButtons.push({ id: `level_${idx}`, x, y, w: cardW, h: cardH });
    });

    g.fillStyle = '#64748B';
    g.font = '11.5px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText('💡 第6关《夺命打卡钟》致敬旋转时钟 · 全10关均按音乐节拍卡点', this.width / 2, 820);
  }

  private renderHud(g: CanvasRenderingContext2D, lvl: ILevel): void {
    // 第一排：返回 + 静音 + 慢拍辅助（右侧避让微信胶囊）
    drawCard(g, 12, 12, 68, 30, 14, 'rgba(255,255,255,0.94)', 2, 2.5);
    g.fillStyle = INK;
    g.font = 'bold 12px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('← 选关', 46, 27);
    this.activeButtons.push({ id: 'back_menu', x: 12, y: 12, w: 68, h: 30 });

    drawCard(g, 86, 12, 34, 30, 14, 'rgba(255,255,255,0.94)', 2, 2.5);
    g.font = '14px sans-serif';
    g.fillText(this.audio.muted ? '🔇' : '🔊', 103, 28);
    this.activeButtons.push({ id: 'toggle_mute', x: 86, y: 12, w: 34, h: 30 });

    drawCard(
      g,
      126,
      12,
      106,
      30,
      14,
      this.isSlowMo ? '#7209B7' : 'rgba(255,255,255,0.94)',
      2,
      2.5
    );
    g.fillStyle = this.isSlowMo ? '#FFFFFF' : INK;
    g.font = 'bold 11px "PingFang SC", sans-serif';
    g.fillText(this.isSlowMo ? '⚡0.7x慢拍中' : '⚡0.7x慢拍', 179, 27);
    this.activeButtons.push({ id: 'toggle_slowmo', x: 126, y: 12, w: 106, h: 30 });

    // 第二排：目标进度条 + 生命心
    const barX = 14;
    const barY = 50;
    const barW = 246;
    const barH = 18;
    drawCard(g, barX, barY, barW, barH, 9, '#FFFFFF', 2, 2.5);
    const fillW = Math.max(0, (barW - 6) * this.progress);
    if (fillW > 2) {
      roundRectPath(g, barX + 3, barY + 3, fillW, barH - 6, 6);
      g.fillStyle = '#06D6A0';
      g.fill();
    }
    g.fillStyle = INK;
    g.font = '900 10px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.fillText(
      `${lvl.meta.title} · ${Math.round(this.progress * 100)}%`,
      barX + barW / 2,
      barY + barH / 2 + 0.5
    );

    const maxHearts = lvl.meta.maxMistakes;
    const heartsLeft = Math.max(0, maxHearts - this.mistakes);
    g.font = '16px sans-serif';
    g.textAlign = 'right';
    let heartStr = '';
    for (let i = 0; i < maxHearts; i++) {
      heartStr += i < heartsLeft ? '❤️' : '🖤';
    }
    g.fillText(heartStr, this.width - 14, barY + 10);

    // 第三排：实时《节奏天国》4拍子节拍器律动灯 (1 - 2 - 3 - 4)
    const metX = 14;
    const metY = 75;
    drawCard(g, metX, metY, 176, 22, 11, 'rgba(30, 30, 44, 0.88)', 0, 0);
    g.fillStyle = '#FFD166';
    g.font = '900 10px sans-serif';
    g.textAlign = 'left';
    g.fillText(`♪ ${this.beat.bpm} BPM`, metX + 10, metY + 11.5);

    const activeBeat = this.beat.beatInBar;
    const pulse = this.beat.pulse;
    for (let b = 0; b < 4; b++) {
      const dotX = metX + 86 + b * 22;
      const dotY = metY + 11;
      const isCur = b === activeBeat && this.scene === 'PLAYING';
      const r = isCur ? 5.5 + pulse * 2.5 : 4;
      g.beginPath();
      g.arc(dotX, dotY, r, 0, Math.PI * 2);
      g.fillStyle = isCur ? (b === 3 ? '#FF2A55' : '#06D6A0') : 'rgba(255,255,255,0.28)';
      g.fill();
    }

    // 连击火焰角标
    if (this.combo >= 2) {
      const bounce = 1 + pulse * 0.1;
      g.save();
      g.translate(this.width - 56, 86);
      g.scale(bounce, bounce);
      drawCard(g, -44, -12, 88, 24, 12, '#FFBE0B', 2, 2.5);
      drawOutlinedText(g, `🎵 x${this.combo} 连击`, 0, 0.5, '900 12px "PingFang SC", sans-serif', '#FFF', 3);
      g.restore();
    }
  }

  private renderIntroOverlay(g: CanvasRenderingContext2D, lvl: ILevel): void {
    g.save();
    g.fillStyle = 'rgba(20, 21, 34, 0.62)';
    g.fillRect(0, 0, this.width, this.height);

    const t = Math.min(1, this.sceneTimer / 0.22);
    const scale = t < 1 ? 1.85 - 0.85 * t : 1 + Math.sin((this.sceneTimer - 0.22) * 14) * 0.04;

    g.translate(this.width / 2, this.height * 0.44);
    g.scale(scale, scale);

    drawCard(g, -158, -78, 316, 156, 26, lvl.meta.accentColor, 7, 4);
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.font = 'bold 13px "PingFang SC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(`第 ${lvl.meta.id} 关 · ${lvl.meta.title} (♪ ${lvl.meta.bpm} BPM)`, 0, -46);

    drawOutlinedText(
      g,
      lvl.meta.promptText,
      0,
      2,
      '900 44px "PingFang SC", "Microsoft YaHei", sans-serif',
      '#FFBE0B',
      8
    );

    g.fillStyle = '#FFFFFF';
    g.font = 'bold 12.5px "PingFang SC", sans-serif';
    this.drawWrappedText(g, lvl.meta.controlHint, 0, 40, 276, 18);
    g.restore();
  }

  private renderFlashCommand(g: CanvasRenderingContext2D): void {
    const ratio = this.flashTimer / Math.max(0.1, this.flashDuration);
    const scale = ratio > 0.75 ? 1.35 - (1 - ratio) * 1.4 : 1;
    const alpha = ratio < 0.25 ? ratio / 0.25 : 1;

    g.save();
    g.globalAlpha = alpha;
    g.translate(this.width / 2, 165);
    g.scale(scale, scale);
    drawOutlinedText(
      g,
      this.flashText,
      0,
      0,
      '900 36px "PingFang SC", "Microsoft YaHei", sans-serif',
      this.flashColor,
      8
    );
    g.restore();
  }

  private renderResultModal(g: CanvasRenderingContext2D): void {
    g.save();
    g.fillStyle = 'rgba(18, 19, 32, 0.74)';
    g.fillRect(0, 0, this.width, this.height);

    const isWin = this.scene === 'WIN';
    const cardX = 26;
    const cardY = 175;
    const cardW = this.width - 52;
    const cardH = isWin ? 465 : 495;

    drawCard(g, cardX, cardY, cardW, cardH, 26, '#FFFDF7', 8, 4);

    drawCard(
      g,
      cardX + 18,
      cardY - 24,
      cardW - 36,
      50,
      18,
      isWin ? '#06D6A0' : '#FF2A55',
      4,
      3.5
    );
    drawOutlinedText(
      g,
      isWin ? '🎵 律动完美！过关！' : '💥 抢拍漏拍！社死！',
      this.width / 2,
      cardY + 1,
      '900 22px "PingFang SC", sans-serif',
      '#FFFFFF',
      5
    );

    if (isWin) {
      const rankColors: Record<RankGrade, string> = {
        S: '#FFB703',
        A: '#06D6A0',
        B: '#4CC9F0',
      };
      drawCard(g, this.width / 2 - 44, cardY + 46, 88, 88, 24, rankColors[this.earnedRank], 5, 3.5);
      drawOutlinedText(g, this.earnedRank, this.width / 2, cardY + 92, '900 56px sans-serif', '#FFFFFF', 7);

      g.fillStyle = '#64748B';
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText('获得节奏称号', this.width / 2, cardY + 158);

      drawCard(g, cardX + 22, cardY + 174, cardW - 44, 44, 14, '#FEF3C7', 2, 2.5);
      g.fillStyle = '#B45309';
      g.font = '900 17px "PingFang SC", sans-serif';
      g.fillText(`「${this.winBadge}」`, this.width / 2, cardY + 197);

      g.fillStyle = '#334155';
      g.font = 'bold 13px "PingFang SC", sans-serif';
      this.drawWrappedText(g, this.winSummary, this.width / 2, cardY + 245, cardW - 48, 20);

      g.fillStyle = '#64748B';
      g.font = '12px "PingFang SC", sans-serif';
      g.fillText(`最高连击：x${this.maxCombo}   失误次数：${this.mistakes}`, this.width / 2, cardY + 292);

      const nextY = cardY + 320;
      drawCard(g, cardX + 22, nextY, cardW - 44, 56, 18, '#06D6A0', 5, 3);
      drawOutlinedText(
        g,
        this.currentIndex < this.levels.length - 1 ? '下一关 ▶ (空格)' : '🔥 再战终极 REMIX',
        this.width / 2,
        nextY + 28,
        '900 19px "PingFang SC", sans-serif',
        '#FFFFFF',
        4
      );
      this.activeButtons.push({ id: 'next_level', x: cardX + 22, y: nextY, w: cardW - 44, h: 56 });

      const subY = cardY + 392;
      const halfW = (cardW - 56) / 2;
      drawCard(g, cardX + 22, subY, halfW, 44, 14, '#FFBE0B', 3, 2.5);
      g.fillStyle = INK;
      g.font = '900 14px "PingFang SC", sans-serif';
      g.fillText('🔄 重刷 S 评', cardX + 22 + halfW / 2, subY + 22);
      this.activeButtons.push({ id: 'retry_normal', x: cardX + 22, y: subY, w: halfW, h: 44 });

      drawCard(g, cardX + 34 + halfW, subY, halfW, 44, 14, '#E2E8F0', 3, 2.5);
      g.fillStyle = INK;
      g.fillText('📋 返回选关', cardX + 34 + halfW + halfW / 2, subY + 22);
      this.activeButtons.push({ id: 'back_menu', x: cardX + 34 + halfW, y: subY, w: halfW, h: 44 });
    } else {
      g.font = '52px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('🚑', this.width / 2, cardY + 76);

      drawCard(g, cardX + 20, cardY + 118, cardW - 40, 88, 16, '#FFF1F2', 2, 2.5);
      g.fillStyle = '#BE123C';
      g.font = '900 15px "PingFang SC", sans-serif';
      this.drawWrappedText(g, this.failReason, this.width / 2, cardY + 150, cardW - 64, 22);

      g.fillStyle = '#64748B';
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.fillText(
        `断在 ${Math.round(this.progress * 100)}% 进度 · 跟着鼓点再来一次！`,
        this.width / 2,
        cardY + 230
      );

      const retryY = cardY + 256;
      drawCard(g, cardX + 20, retryY, cardW - 40, 58, 18, '#FFBE0B', 5, 3.5);
      drawOutlinedText(
        g,
        '🔥 跟准节拍！0秒重开 (空格)',
        this.width / 2,
        retryY + 29,
        '900 18px "PingFang SC", sans-serif',
        '#FFFFFF',
        4.5
      );
      this.activeButtons.push({ id: 'retry_normal', x: cardX + 20, y: retryY, w: cardW - 40, h: 58 });

      const adY = cardY + 332;
      drawCard(g, cardX + 20, adY, cardW - 40, 48, 15, '#7209B7', 4, 3);
      g.fillStyle = '#FFFFFF';
      g.font = '900 14px "PingFang SC", sans-serif';
      g.fillText('🎬 开启 0.7x 慢拍辅助重玩 (免广告体验)', this.width / 2, adY + 24);
      this.activeButtons.push({ id: 'retry_slowmo', x: cardX + 20, y: adY, w: cardW - 40, h: 48 });

      const subY = cardY + 398;
      const halfW = (cardW - 52) / 2;
      drawCard(g, cardX + 20, subY, halfW, 44, 14, '#E0F2FE', 3, 2.5);
      g.fillStyle = INK;
      g.font = '900 13px "PingFang SC", sans-serif';
      g.fillText('⏭ 跳过本关', cardX + 20 + halfW / 2, subY + 22);
      this.activeButtons.push({ id: 'next_level', x: cardX + 20, y: subY, w: halfW, h: 44 });

      drawCard(g, cardX + 32 + halfW, subY, halfW, 44, 14, '#E2E8F0', 3, 2.5);
      g.fillStyle = INK;
      g.fillText('📋 返回选关', cardX + 32 + halfW + halfW / 2, subY + 22);
      this.activeButtons.push({ id: 'back_menu', x: cardX + 32 + halfW, y: subY, w: halfW, h: 44 });
    }

    g.restore();
  }

  private drawWrappedText(
    g: CanvasRenderingContext2D,
    text: string,
    cx: number,
    startY: number,
    maxWidth: number,
    lineHeight: number
  ): void {
    const chars = Array.from(text);
    let line = '';
    const lines: string[] = [];
    for (const ch of chars) {
      const test = line + ch;
      if (g.measureText(test).width > maxWidth && line.length > 0) {
        lines.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);

    lines.forEach((l, idx) => {
      g.fillText(l, cx, startY + idx * lineHeight);
    });
  }
}
