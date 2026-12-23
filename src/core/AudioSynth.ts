export type GrooveStyle = 'taiko' | 'funk' | 'clock' | 'stealth' | 'march' | 'remix';

/**
 * 零外部资源的 Web Audio API 律动伴奏 +《节奏天国》风格口令音效合成器
 */
export class AudioSynth {
  private ctx: AudioContext | null = null;
  private unlockedBuffer = false;
  public muted = false;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    // iOS Safari & 微信内置 WebView 首次触摸需播放 1 帧静音 Buffer 彻底激活硬件声道
    if (!this.unlockedBuffer && this.ctx.state === 'running') {
      try {
        const buf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlockedBuffer = true;
      } catch {
        // ignore unlock error
      }
    }
  }

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    this.unlock();
    return this.ctx;
  }

  /**
   * 每半拍（八分音符）驱动一次的程序化背景律动伴奏
   * halfBeat: 0,1,2,3,4,5,6,7 (一节 4/4 拍共 8 个半拍)
   */
  public playGrooveHalfBeat(halfBeat: number, style: GrooveStyle): void {
    const ac = this.ensure();
    if (!ac) return;
    const step = ((halfBeat % 8) + 8) % 8;
    const isDownBeat = step % 2 === 0;
    const beatInBar = Math.floor(step / 2); // 0, 1, 2, 3

    if (style === 'clock') {
      // 致敬《猴子时钟》：清脆钟摆木鱼 滴-嗒-滴-嗒 + 俏皮马林巴低音
      if (isDownBeat) {
        this.woodblock(beatInBar % 2 === 0 ? 880 : 660, 0.14);
        const bassNotes = [261.63, 329.63, 392.0, 329.63];
        this.synthBass(bassNotes[beatInBar], 0.11, 'triangle', 0.11);
      } else {
        this.hiHat(0.035);
      }
      return;
    }

    if (style === 'taiko') {
      // 热血武道太鼓：1、3拍重太鼓，2、4拍清脆竹板
      if (isDownBeat) {
        if (beatInBar === 0 || beatInBar === 2) {
          this.kickDrum(135, 0.24);
        } else {
          this.woodblock(1040, 0.16);
        }
      } else if (step === 7) {
        this.woodblock(1280, 0.08);
      }
      return;
    }

    if (style === 'stealth') {
      // 鬼祟摸鱼拨弦贝斯 (Pink Panther / Sneaky Spirit 风味)
      const scale = [130.81, 155.56, 174.61, 185.0, 196.0, 185.0, 174.61, 155.56];
      if (isDownBeat) {
        this.synthBass(scale[step], 0.14, 'triangle', 0.13);
        if (beatInBar === 1 || beatInBar === 3) {
          this.hiHat(0.07);
        }
      } else if (step === 3 || step === 7) {
        this.synthBass(scale[step], 0.08, 'sine', 0.08);
      }
      return;
    }

    if (style === 'march') {
      // 8-bit 职场冲刺进行曲
      if (isDownBeat) {
        if (beatInBar % 2 === 0) this.kickDrum(150, 0.2);
        else this.snareHit(0.13);
        const arp = [220, 261.63, 329.63, 293.66];
        this.synthBass(arp[beatInBar], 0.1, 'square', 0.055);
      } else {
        this.hiHat(0.04);
      }
      return;
    }

    // 'funk' 或 'remix'
    if (isDownBeat) {
      if (beatInBar === 0 || beatInBar === 2 || style === 'remix') {
        this.kickDrum(style === 'remix' ? 160 : 145, 0.22);
      }
      if (beatInBar === 1 || beatInBar === 3) {
        this.snareHit(style === 'remix' ? 0.16 : 0.12);
      }
      const funkBass = [146.83, 174.61, 196.0, 220.0];
      this.synthBass(funkBass[beatInBar], 0.12, 'sawtooth', 0.07);
    } else {
      this.hiHat(style === 'remix' ? 0.065 : 0.04);
    }
  }

  private kickDrum(startFreq: number, vol: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private snareHit(vol: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.08);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(now);
  }

  private hiHat(vol: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const len = Math.floor(ac.sampleRate * 0.035);
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.3));
    }
    const src = ac.createBufferSource();
    src.buffer = buf;
    const filter = ac.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5500, now);
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    src.connect(filter);
    filter.connect(g);
    g.connect(ac.destination);
    src.start(now);
  }

  private woodblock(freq: number, vol: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.045);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  private synthBass(freq: number, dur: number, type: OscillatorType, vol: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  /** 《猴子时钟》风格反拍紫猴子高音口令：“奇-奇！(Ki-Ki!)” */
  public playKiKiCue(secondHit = false): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const base = secondHit ? 1567.98 : 1318.51;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.22, now + 0.075);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** 通用节拍预备口令音（1、2、3 拍提示音，支持音阶指定） */
  public playCuePip(pitchHz = 784, vol = 0.2): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitchHz, now);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Remix 换关过门鼓花 */
  public playDrumFill(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    [320, 260, 200, 140].forEach((f, idx) => {
      const t = now + idx * 0.055;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.06);
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  /** 清脆敲击音 */
  public playTap(pitchScale = 1): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitchScale, now);
    osc.frequency.exponentialRampToValueAtTime(180 * pitchScale, now + 0.065);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  /** 连击音高递增的爽感命中音 (Pitch Escalation) */
  public playPerfect(combo: number): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const rate = 1 + Math.min(Math.max(combo - 1, 0), 15) * 0.045;

    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const gain = ac.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(587.33 * rate, now);
    osc1.frequency.setValueAtTime(880 * rate, now + 0.045);

    osc2.frequency.setValueAtTime(1174.66 * rate, now);
    osc2.frequency.exponentialRampToValueAtTime(1560 * rate, now + 0.14);

    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ac.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.19);
    osc2.stop(now + 0.19);
  }

  /** 空手接白刃 / 金属锵声 */
  public playBladeClang(combo = 1): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const rate = 1 + Math.min(combo, 10) * 0.035;

    const freqs = [1046 * rate, 1480 * rate, 2349 * rate];
    freqs.forEach((f, idx) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.24);
      g.gain.setValueAtTime(0.16 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    });
  }

  /** 巴掌拍击声（heavy=true 为扇醒老板光头的响亮耳光！） */
  public playSlap(heavy = false): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const duration = heavy ? 0.19 : 0.1;

    const bufferSize = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = ac.createBufferSource();
    noise.buffer = buffer;

    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 1500 : 2300, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = ac.createGain();
    gain.gain.setValueAtTime(heavy ? 0.65 : 0.42, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    noise.start(now);

    if (heavy) {
      const thud = ac.createOscillator();
      const tg = ac.createGain();
      thud.type = 'sawtooth';
      thud.frequency.setValueAtTime(220, now);
      thud.frequency.exponentialRampToValueAtTime(55, now + 0.22);
      tg.gain.setValueAtTime(0.35, now);
      tg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      thud.connect(tg);
      tg.connect(ac.destination);
      thud.start(now);
      thud.stop(now + 0.24);
    }
  }

  /** 收到红包/好菜的治愈叮咚音 */
  public playCoin(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.06);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /** 危险预警哔哔声 */
  public playWarning(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    [0, 0.085].forEach((offset) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(820, now + offset);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.065);
    });
  }

  /** 开场口令砸屏重鼓音 */
  public playCommandSlam(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** 受伤扣血闷响 */
  public playHurt(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.linearRampToValueAtTime(85, now + 0.18);
    g.gain.setValueAtTime(0.26, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  /** 魔性社死滑稽下滑音 */
  public playFail(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [392, 370, 349, 240];
    notes.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      const t = now + i * 0.13;
      const dur = i === 3 ? 0.42 : 0.11;
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      if (i === 3) {
        osc.frequency.exponentialRampToValueAtTime(110, t + dur);
      }
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    });
  }

  /** 过关欢快号角 */
  public playWin(): void {
    const ac = this.ensure();
    if (!ac) return;
    const now = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      const t = now + i * 0.085;
      const dur = i === 3 ? 0.34 : 0.1;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    });
  }
}
