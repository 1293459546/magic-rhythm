import type { AudioSynth, GrooveStyle } from './AudioSynth';

export type BeatJudgment = 'PERFECT' | 'GOOD' | 'MISS';

/**
 * 《节奏天国》式音乐节拍同步引擎 (BeatEngine)
 * 负责维护全局 BPM、节拍脉冲 (Pulse)、程序化背景鼓点触发，以及精准卡拍判定
 */
export class BeatEngine {
  public bpm = 120;
  public grooveStyle: GrooveStyle = 'funk';
  /** 当前连续浮点拍数（从 0.0 开始持续增长，1.0 = 一拍四分音符） */
  public beat = 0;
  /** 是否暂时静音背景伴奏（如第 5 关电脑卡死转圈的休止符小节！） */
  public suppressGroove = false;

  private lastHalfBeat = -1;
  private halfBeatListeners: Array<(halfBeat: number) => void> = [];

  public configure(bpm: number, style: GrooveStyle, resetClock = true): void {
    this.bpm = bpm;
    this.grooveStyle = style;
    this.suppressGroove = false;
    this.halfBeatListeners = [];
    if (resetClock) {
      this.beat = 0;
      this.lastHalfBeat = -1;
    }
  }

  /** 注册每半拍（八分音符，0.5 beat）准点触发的回调，用于发出《节奏天国》口令提示音 */
  public onHalfBeat(cb: (halfBeat: number) => void): void {
    this.halfBeatListeners.push(cb);
  }

  public clearListeners(): void {
    this.halfBeatListeners = [];
  }

  /** 每秒拍数 */
  public get beatsPerSec(): number {
    return this.bpm / 60;
  }

  /** 一拍对应的秒数 */
  public get secPerBeat(): number {
    return 60 / this.bpm;
  }

  /** 当前整数拍号 (0, 1, 2, 3, 4...) */
  public get beatIndex(): number {
    return Math.floor(this.beat);
  }

  /** 当前在 4/4 小节内的拍号 (0, 1, 2, 3) */
  public get beatInBar(): number {
    return ((this.beatIndex % 4) + 4) % 4;
  }

  /** 当前一拍内的相位 (0.0 ~ 1.0) */
  public get phase(): number {
    return this.beat - Math.floor(this.beat);
  }

  /**
   * 视觉律动弹性脉冲 (1.0 -> 0.0 指数衰减)
   * 所有角色、表盘、UI 乘上 `1 + beat.pulse * 0.08` 即可全场跟着音乐点头晃动！
   */
  public get pulse(): number {
    return Math.exp(-this.phase * 5.8);
  }

  public update(dt: number, audio: AudioSynth): void {
    const prevBeat = this.beat;
    this.beat += dt * this.beatsPerSec;

    // 启动瞬间触发第 0 半拍
    if (this.lastHalfBeat < 0 && prevBeat === 0) {
      this.triggerHalfBeat(0, audio);
      this.lastHalfBeat = 0;
    }

    const currentHalf = Math.floor(this.beat * 2);
    while (this.lastHalfBeat < currentHalf) {
      this.lastHalfBeat += 1;
      this.triggerHalfBeat(this.lastHalfBeat, audio);
    }
  }

  private triggerHalfBeat(hb: number, audio: AudioSynth): void {
    if (!this.suppressGroove) {
      audio.playGrooveHalfBeat(hb, this.grooveStyle);
    }
    // 拷贝一份防止回调中修改列表
    const listeners = [...this.halfBeatListeners];
    for (const cb of listeners) {
      cb(hb);
    }
  }

  /**
   * 判定玩家当前点击距离目标节拍 `targetBeat` 的精准度
   * 默认在 120BPM 下：PERFECT = ±0.26拍 (±130ms)，GOOD = ±0.43拍 (±215ms)
   */
  public judge(
    targetBeat: number,
    perfectWindowBeats = 0.27,
    goodWindowBeats = 0.44
  ): { result: BeatJudgment; deltaBeats: number } {
    const deltaBeats = this.beat - targetBeat;
    const abs = Math.abs(deltaBeats);
    if (abs <= perfectWindowBeats) {
      return { result: 'PERFECT', deltaBeats };
    }
    if (abs <= goodWindowBeats) {
      return { result: 'GOOD', deltaBeats };
    }
    return { result: 'MISS', deltaBeats };
  }
}
