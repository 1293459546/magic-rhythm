"use strict";
(() => {
  // src/core/AudioSynth.ts
  var AudioSynth = class {
    constructor() {
      this.ctx = null;
      this.unlockedBuffer = false;
      this.muted = false;
    }
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (!this.ctx) return;
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {
        });
      }
      if (!this.unlockedBuffer && this.ctx.state === "running") {
        try {
          const buf = this.ctx.createBuffer(1, 1, 22050);
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          src.connect(this.ctx.destination);
          src.start(0);
          this.unlockedBuffer = true;
        } catch {
        }
      }
    }
    ensure() {
      if (this.muted) return null;
      this.unlock();
      return this.ctx;
    }
    /**
     * 每半拍（八分音符）驱动一次的程序化背景律动伴奏
     * halfBeat: 0,1,2,3,4,5,6,7 (一节 4/4 拍共 8 个半拍)
     */
    playGrooveHalfBeat(halfBeat, style) {
      const ac = this.ensure();
      if (!ac) return;
      const step = (halfBeat % 8 + 8) % 8;
      const isDownBeat = step % 2 === 0;
      const beatInBar = Math.floor(step / 2);
      if (style === "clock") {
        if (isDownBeat) {
          this.woodblock(beatInBar % 2 === 0 ? 880 : 660, 0.14);
          const bassNotes = [261.63, 329.63, 392, 329.63];
          this.synthBass(bassNotes[beatInBar], 0.11, "triangle", 0.11);
        } else {
          this.hiHat(0.035);
        }
        return;
      }
      if (style === "taiko") {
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
      if (style === "stealth") {
        const scale = [130.81, 155.56, 174.61, 185, 196, 185, 174.61, 155.56];
        if (isDownBeat) {
          this.synthBass(scale[step], 0.14, "triangle", 0.13);
          if (beatInBar === 1 || beatInBar === 3) {
            this.hiHat(0.07);
          }
        } else if (step === 3 || step === 7) {
          this.synthBass(scale[step], 0.08, "sine", 0.08);
        }
        return;
      }
      if (style === "march") {
        if (isDownBeat) {
          if (beatInBar % 2 === 0) this.kickDrum(150, 0.2);
          else this.snareHit(0.13);
          const arp = [220, 261.63, 329.63, 293.66];
          this.synthBass(arp[beatInBar], 0.1, "square", 0.055);
        } else {
          this.hiHat(0.04);
        }
        return;
      }
      if (isDownBeat) {
        if (beatInBar === 0 || beatInBar === 2 || style === "remix") {
          this.kickDrum(style === "remix" ? 160 : 145, 0.22);
        }
        if (beatInBar === 1 || beatInBar === 3) {
          this.snareHit(style === "remix" ? 0.16 : 0.12);
        }
        const funkBass = [146.83, 174.61, 196, 220];
        this.synthBass(funkBass[beatInBar], 0.12, "sawtooth", 0.07);
      } else {
        this.hiHat(style === "remix" ? 0.065 : 0.04);
      }
    }
    kickDrum(startFreq, vol) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.12);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }
    snareHit(vol) {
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
      filter.type = "highpass";
      filter.frequency.setValueAtTime(900, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.08);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(now);
    }
    hiHat(vol) {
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
      filter.type = "highpass";
      filter.frequency.setValueAtTime(5500, now);
      const g = ac.createGain();
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.035);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(now);
    }
    woodblock(freq, vol) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.045);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    }
    synthBass(freq, dur, type, vol) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }
    /** 《猴子时钟》风格反拍紫猴子高音口令：“奇-奇！(Ki-Ki!)” */
    playKiKiCue(secondHit = false) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const base = secondHit ? 1567.98 : 1318.51;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.22, now + 0.075);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.085);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
    /** 通用节拍预备口令音（1、2、3 拍提示音，支持音阶指定） */
    playCuePip(pitchHz = 784, vol = 0.2) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(pitchHz, now);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.09);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.095);
    }
    /** Remix 换关过门鼓花 */
    playDrumFill() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      [320, 260, 200, 140].forEach((f, idx) => {
        const t = now + idx * 0.055;
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(65, t + 0.06);
        g.gain.setValueAtTime(0.28, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.065);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        osc.stop(t + 0.07);
      });
    }
    /** 清脆敲击音 */
    playTap(pitchScale = 1) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520 * pitchScale, now);
      osc.frequency.exponentialRampToValueAtTime(180 * pitchScale, now + 0.065);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.07);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    }
    /** 连击音高递增的爽感命中音 (Pitch Escalation) */
    playPerfect(combo) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const rate = 1 + Math.min(Math.max(combo - 1, 0), 15) * 0.045;
      const osc1 = ac.createOscillator();
      const osc2 = ac.createOscillator();
      const gain = ac.createGain();
      osc1.type = "sine";
      osc2.type = "triangle";
      osc1.frequency.setValueAtTime(587.33 * rate, now);
      osc1.frequency.setValueAtTime(880 * rate, now + 0.045);
      osc2.frequency.setValueAtTime(1174.66 * rate, now);
      osc2.frequency.exponentialRampToValueAtTime(1560 * rate, now + 0.14);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.18);
      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(ac.destination);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.19);
      osc2.stop(now + 0.19);
    }
    /** 空手接白刃 / 金属锵声 */
    playBladeClang(combo = 1) {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const rate = 1 + Math.min(combo, 10) * 0.035;
      const freqs = [1046 * rate, 1480 * rate, 2349 * rate];
      freqs.forEach((f, idx) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 0.92, now + 0.24);
        g.gain.setValueAtTime(0.16 / (idx + 1), now);
        g.gain.exponentialRampToValueAtTime(1e-3, now + 0.25);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now);
        osc.stop(now + 0.26);
      });
    }
    /** 巴掌拍击声（heavy=true 为扇醒老板光头的响亮耳光！） */
    playSlap(heavy = false) {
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
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(heavy ? 1500 : 2300, now);
      filter.Q.setValueAtTime(1.2, now);
      const gain = ac.createGain();
      gain.gain.setValueAtTime(heavy ? 0.65 : 0.42, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + duration);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      noise.start(now);
      if (heavy) {
        const thud = ac.createOscillator();
        const tg = ac.createGain();
        thud.type = "sawtooth";
        thud.frequency.setValueAtTime(220, now);
        thud.frequency.exponentialRampToValueAtTime(55, now + 0.22);
        tg.gain.setValueAtTime(0.35, now);
        tg.gain.exponentialRampToValueAtTime(1e-3, now + 0.23);
        thud.connect(tg);
        tg.connect(ac.destination);
        thud.start(now);
        thud.stop(now + 0.24);
      }
    }
    /** 收到红包/好菜的治愈叮咚音 */
    playCoin() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(987.77, now);
      osc.frequency.setValueAtTime(1318.51, now + 0.06);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    }
    /** 危险预警哔哔声 */
    playWarning() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      [0, 0.085].forEach((offset) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "square";
        osc.frequency.setValueAtTime(820, now + offset);
        g.gain.setValueAtTime(0.11, now + offset);
        g.gain.exponentialRampToValueAtTime(1e-3, now + offset + 0.06);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.065);
      });
    }
    /** 开场口令砸屏重鼓音 */
    playCommandSlam() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.18);
      g.gain.setValueAtTime(0.42, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.2);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }
    /** 受伤扣血闷响 */
    playHurt() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.linearRampToValueAtTime(85, now + 0.18);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.2);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    }
    /** 魔性社死滑稽下滑音 */
    playFail() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [392, 370, 349, 240];
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const t = now + i * 0.13;
        const dur = i === 3 ? 0.42 : 0.11;
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, t);
        if (i === 3) {
          osc.frequency.exponentialRampToValueAtTime(110, t + dur);
        }
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        osc.stop(t + dur + 0.01);
      });
    }
    /** 过关欢快号角 */
    playWin() {
      const ac = this.ensure();
      if (!ac) return;
      const now = ac.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        const t = now + i * 0.085;
        const dur = i === 3 ? 0.34 : 0.1;
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.24, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + dur);
        osc.connect(g);
        g.connect(ac.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      });
    }
  };

  // src/core/BeatEngine.ts
  var BeatEngine = class {
    constructor() {
      this.bpm = 120;
      this.grooveStyle = "funk";
      /** 当前连续浮点拍数（从 0.0 开始持续增长，1.0 = 一拍四分音符） */
      this.beat = 0;
      /** 是否暂时静音背景伴奏（如第 5 关电脑卡死转圈的休止符小节！） */
      this.suppressGroove = false;
      this.lastHalfBeat = -1;
      this.halfBeatListeners = [];
    }
    configure(bpm, style, resetClock = true) {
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
    onHalfBeat(cb) {
      this.halfBeatListeners.push(cb);
    }
    clearListeners() {
      this.halfBeatListeners = [];
    }
    /** 每秒拍数 */
    get beatsPerSec() {
      return this.bpm / 60;
    }
    /** 一拍对应的秒数 */
    get secPerBeat() {
      return 60 / this.bpm;
    }
    /** 当前整数拍号 (0, 1, 2, 3, 4...) */
    get beatIndex() {
      return Math.floor(this.beat);
    }
    /** 当前在 4/4 小节内的拍号 (0, 1, 2, 3) */
    get beatInBar() {
      return (this.beatIndex % 4 + 4) % 4;
    }
    /** 当前一拍内的相位 (0.0 ~ 1.0) */
    get phase() {
      return this.beat - Math.floor(this.beat);
    }
    /**
     * 视觉律动弹性脉冲 (1.0 -> 0.0 指数衰减)
     * 所有角色、表盘、UI 乘上 `1 + beat.pulse * 0.08` 即可全场跟着音乐点头晃动！
     */
    get pulse() {
      return Math.exp(-this.phase * 5.8);
    }
    update(dt, audio) {
      const prevBeat = this.beat;
      this.beat += dt * this.beatsPerSec;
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
    triggerHalfBeat(hb, audio) {
      if (!this.suppressGroove) {
        audio.playGrooveHalfBeat(hb, this.grooveStyle);
      }
      const listeners = [...this.halfBeatListeners];
      for (const cb of listeners) {
        cb(hb);
      }
    }
    /**
     * 判定玩家当前点击距离目标节拍 `targetBeat` 的精准度
     * 默认在 120BPM 下：PERFECT = ±0.26拍 (±130ms)，GOOD = ±0.43拍 (±215ms)
     */
    judge(targetBeat, perfectWindowBeats = 0.27, goodWindowBeats = 0.44) {
      const deltaBeats = this.beat - targetBeat;
      const abs = Math.abs(deltaBeats);
      if (abs <= perfectWindowBeats) {
        return { result: "PERFECT", deltaBeats };
      }
      if (abs <= goodWindowBeats) {
        return { result: "GOOD", deltaBeats };
      }
      return { result: "MISS", deltaBeats };
    }
  };

  // src/core/JuiceSystem.ts
  var JuiceSystem = class {
    constructor() {
      this.hitstopTimer = 0;
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.flashColor = "#FFFFFF";
      this.flashAlpha = 0;
      this.particles = [];
      this.popups = [];
    }
    reset() {
      this.hitstopTimer = 0;
      this.shakeIntensity = 0;
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      this.flashAlpha = 0;
      this.particles = [];
      this.popups = [];
    }
    /** 触发卡肉顿帧 (例如 0.055 秒) */
    hitstop(durationSec = 0.055) {
      this.hitstopTimer = Math.max(this.hitstopTimer, durationSec);
    }
    /** 触发震屏 + 移动端短震动 */
    shake(intensity = 8) {
      this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(Math.min(40, Math.round(intensity * 2.5)));
        } catch {
        }
      }
    }
    /** 屏幕瞬间闪光 */
    flash(color = "#FFFFFF", alpha = 0.35) {
      this.flashColor = color;
      this.flashAlpha = Math.max(this.flashAlpha, alpha);
    }
    /** 爆出卡通粒子 */
    burst(x, y, color = "#FFB703", count = 14, speed = 240, shape = "star") {
      for (let i = 0; i < count; i++) {
        const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.45;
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
          vRot: (Math.random() - 0.5) * 10
        });
      }
    }
    /** 弹出魔性飘字 */
    popup(x, y, text, color = "#FF3366", scale = 1) {
      this.popups.push({
        x: Math.max(65, Math.min(325, x)),
        y,
        vy: -75,
        text,
        color,
        life: 0.8,
        maxLife: 0.8,
        scale
      });
    }
    /** 返回当前帧是否处于顿帧冻结中 */
    update(rawDt) {
      if (this.shakeIntensity > 0.2) {
        this.shakeOffsetX = (Math.random() * 2 - 1) * this.shakeIntensity;
        this.shakeOffsetY = (Math.random() * 2 - 1) * this.shakeIntensity;
        this.shakeIntensity *= Math.pow(15e-4, rawDt);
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
    renderOverlay(g, width, height) {
      for (const p of this.particles) {
        const ratio = Math.max(0, p.life / p.maxLife);
        g.save();
        g.globalAlpha = ratio;
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        const s = p.size * (0.4 + 0.6 * ratio);
        if (p.shape === "circle") {
          g.beginPath();
          g.arc(0, 0, s, 0, Math.PI * 2);
          g.fill();
        } else if (p.shape === "rect") {
          g.fillRect(-s, -s * 0.6, s * 2, s * 1.2);
        } else {
          this.drawStar(g, 0, 0, 4, s * 1.3, s * 0.5);
          g.fill();
        }
        g.restore();
      }
      for (const t of this.popups) {
        const progress = 1 - t.life / t.maxLife;
        const popScale = progress < 0.18 ? 0.5 + progress / 0.18 * 0.72 : 1.22 - Math.min(1, (progress - 0.18) / 0.3) * 0.22;
        const alpha = progress > 0.65 ? Math.max(0, (1 - progress) / 0.35) : 1;
        g.save();
        g.globalAlpha = alpha;
        g.translate(t.x, t.y);
        g.scale(popScale * t.scale, popScale * t.scale);
        g.font = '900 22px "PingFang SC", "Microsoft YaHei", sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = 5;
        g.strokeStyle = "#1A1A2E";
        g.strokeText(t.text, 0, 0);
        g.fillStyle = t.color;
        g.fillText(t.text, 0, 0);
        g.restore();
      }
      if (this.flashAlpha > 0.01) {
        g.save();
        g.globalAlpha = this.flashAlpha;
        g.fillStyle = this.flashColor;
        g.fillRect(-20, -20, width + 40, height + 40);
        g.restore();
      }
    }
    drawStar(g, cx, cy, spikes, outerR, innerR) {
      let rot = Math.PI / 2 * 3;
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
  };

  // src/core/DrawUtils.ts
  var INK = "#1E1E2C";
  function roundRectPath(g, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + radius, y);
    g.arcTo(x + w, y, x + w, y + h, radius);
    g.arcTo(x + w, y + h, x, y + h, radius);
    g.arcTo(x, y + h, x, y, radius);
    g.arcTo(x, y, x + w, y, radius);
    g.closePath();
  }
  function drawCard(g, x, y, w, h, r, fill, shadowOffset = 4, strokeWidth = 3) {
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
  function drawOutlinedText(g, text, x, y, font, fill, outlineWidth = 5, align = "center") {
    g.save();
    g.font = font;
    g.textAlign = align;
    g.textBaseline = "middle";
    g.lineJoin = "round";
    if (outlineWidth > 0) {
      g.lineWidth = outlineWidth;
      g.strokeStyle = INK;
      g.strokeText(text, x, y);
    }
    g.fillStyle = fill;
    g.fillText(text, x, y);
    g.restore();
  }
  function drawBeatCueBar(g, cx, y, labels, activeStep, pulse, actionStepIndex = labels.length - 1) {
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
      const fill = isCurrent ? isAction ? "#FF2A55" : "#FFBE0B" : isAction ? "#FFE4E6" : "#FFFFFF";
      drawCard(g, -itemW / 2, -16, itemW, 32, 10, fill, isCurrent ? 3 : 2, 2.5);
      g.fillStyle = isCurrent && isAction ? "#FFFFFF" : INK;
      g.font = '900 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(labels[i], 0, 1);
      g.restore();
    }
  }
  function drawActionLines(g, cx, cy, time, color = "rgba(30, 30, 44, 0.055)") {
    g.save();
    g.translate(cx, cy);
    g.fillStyle = color;
    const rays = 18;
    for (let i = 0; i < rays; i++) {
      const a = i / rays * Math.PI * 2 + time * 0.15;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 560, Math.sin(a) * 560);
      g.lineTo(Math.cos(a + 0.07) * 560, Math.sin(a + 0.07) * 560);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  function drawWorkerAvatar(g, cx, cy, scale = 1, mood = "normal", beatPulse = 0) {
    g.save();
    const bopY = beatPulse * 4;
    const squashX = 1 + beatPulse * 0.045;
    const squashY = 1 - beatPulse * 0.045;
    g.translate(cx, cy + bopY);
    g.scale(scale * squashX, scale * squashY);
    roundRectPath(g, -34, 24, 68, 46, 16);
    g.fillStyle = "#4CC9F0";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(0, 26);
    g.lineTo(7, 46);
    g.lineTo(0, 56);
    g.lineTo(-7, 46);
    g.closePath();
    g.fillStyle = "#F72585";
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, 0, 32, 0, Math.PI * 2);
    g.fillStyle = "#FFE5D9";
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = INK;
    g.stroke();
    g.beginPath();
    g.moveTo(-26, -16);
    g.quadraticCurveTo(0, -42, 26, -16);
    g.quadraticCurveTo(10, -28, -26, -16);
    g.fillStyle = "#2B2D42";
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(2, -30);
    g.quadraticCurveTo(12, -48, 22, -38);
    g.lineWidth = 3;
    g.stroke();
    if (mood === "cool") {
      g.fillStyle = "#111";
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
    } else if (mood === "ko") {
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
    } else if (mood === "panic") {
      g.fillStyle = "#FFF";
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
      g.fillStyle = "#48CAE4";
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

  // src/core/GameShell.ts
  var SAVE_KEY = "magic_rhythm_mvp_save_v2";
  var GameShell = class {
    constructor(canvas, levels) {
      this.width = 390;
      this.height = 844;
      this.audio = new AudioSynth();
      this.juice = new JuiceSystem();
      this.beat = new BeatEngine();
      this.currentIndex = 0;
      this.scene = "MENU";
      this.sceneTimer = 0;
      this.globalTime = 0;
      // 局内公共状态
      this.progress = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.mistakes = 0;
      this.isSlowMo = false;
      this.isPointerHeld = false;
      // 局内动态大字指令横幅
      this.flashText = "";
      this.flashColor = "#FFBE0B";
      this.flashTimer = 0;
      this.flashDuration = 0.75;
      // 结算数据
      this.winBadge = "";
      this.winSummary = "";
      this.earnedRank = "S";
      this.failReason = "";
      // 交互热区
      this.activeButtons = [];
      this.saves = {};
      this.lastFrameTime = 0;
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas 2D context unavailable");
      this.g = ctx;
      this.levels = levels;
      this.loadSaves();
      this.setupCanvasDpi();
      this.bindInputs();
      window.addEventListener("resize", () => this.setupCanvasDpi());
    }
    start() {
      this.lastFrameTime = performance.now();
      const tick = (now) => {
        const rawDt = Math.min(0.05, Math.max(1e-3, (now - this.lastFrameTime) / 1e3));
        this.lastFrameTime = now;
        this.update(rawDt);
        this.render();
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    setupCanvasDpi() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.canvas.width = Math.round(this.width * dpr);
      this.canvas.height = Math.round(this.height * dpr);
      this.g.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    loadSaves() {
      try {
        const raw = localStorage.getItem(SAVE_KEY);
        if (raw) {
          this.saves = JSON.parse(raw);
        }
      } catch {
        this.saves = {};
      }
    }
    persistSaves() {
      try {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.saves));
      } catch {
      }
    }
    toLogicalCoords(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const x = (clientX - rect.left) / Math.max(1, rect.width) * this.width;
      const y = (clientY - rect.top) / Math.max(1, rect.height) * this.height;
      return { x, y };
    }
    bindInputs() {
      this.canvas.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.audio.unlock();
        const { x, y } = this.toLogicalCoords(e.clientX, e.clientY);
        this.handlePointerDown(x, y);
      });
      window.addEventListener("pointerup", (e) => {
        if (!this.isPointerHeld) return;
        const { x, y } = this.toLogicalCoords(e.clientX, e.clientY);
        this.handlePointerUp(x, y);
      });
      window.addEventListener("pointercancel", () => {
        if (this.isPointerHeld) {
          this.handlePointerUp(this.width / 2, this.height / 2);
        }
      });
      window.addEventListener("keydown", (e) => {
        if (e.code === "Space" && !e.repeat) {
          e.preventDefault();
          this.audio.unlock();
          if (this.scene === "FAIL") {
            this.startLevel(this.currentIndex, this.isSlowMo);
            return;
          }
          if (this.scene === "WIN") {
            const next = (this.currentIndex + 1) % this.levels.length;
            this.startLevel(next, false);
            return;
          }
          this.handlePointerDown(this.width / 2, this.height * 0.65);
        }
      });
      window.addEventListener("keyup", (e) => {
        if (e.code === "Space") {
          e.preventDefault();
          if (this.isPointerHeld) {
            this.handlePointerUp(this.width / 2, this.height * 0.65);
          }
        }
      });
    }
    startLevel(index, slowMo = false) {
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
      this.scene = "INTRO";
      this.sceneTimer = 0;
      this.audio.playCommandSlam();
      lvl.onEnter(this.createLevelContext());
    }
    createLevelContext() {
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
        setProgress: (val) => {
          this.progress = Math.max(0, Math.min(1, val));
        },
        addCombo: (popupText, x, y, color = "#FFBE0B") => {
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.audio.playPerfect(this.combo);
          if (popupText) {
            const label = this.combo >= 3 ? `${popupText} x${this.combo}` : popupText;
            this.juice.popup(x != null ? x : this.width / 2, y != null ? y : 340, label, color, this.combo >= 5 ? 1.15 : 1);
          }
          return this.combo;
        },
        resetCombo: () => {
          this.combo = 0;
        },
        damage: (reason, popupText, x, y) => {
          if (this.scene !== "PLAYING") return true;
          this.mistakes += 1;
          this.combo = 0;
          this.audio.playHurt();
          this.juice.shake(12);
          this.juice.flash("#FF0055", 0.34);
          if (popupText) {
            this.juice.popup(x != null ? x : this.width / 2, y != null ? y : 320, popupText, "#FF2A55", 1.1);
          }
          if (this.mistakes >= lvl.meta.maxMistakes) {
            this.triggerFail(reason);
            return true;
          }
          return false;
        },
        flashCommand: (text, color = "#FFBE0B", durationSec = 0.78) => {
          this.flashText = text;
          this.flashColor = color;
          this.flashDuration = durationSec;
          this.flashTimer = durationSec;
          this.audio.playCommandSlam();
        },
        win: (funnyBadge, summary) => {
          if (this.scene !== "PLAYING") return;
          this.triggerWin(funnyBadge, summary);
        },
        fail: (funnyReason) => {
          if (this.scene !== "PLAYING") return;
          this.triggerFail(funnyReason);
        }
      };
    }
    triggerWin(badge, summary) {
      var _a;
      this.isPointerHeld = false;
      this.scene = "WIN";
      this.sceneTimer = 0;
      this.winBadge = badge;
      this.winSummary = summary;
      this.earnedRank = this.mistakes === 0 && !this.isSlowMo ? "S" : this.mistakes <= 1 ? "A" : "B";
      const id = this.levels[this.currentIndex].meta.id;
      const prev = this.saves[id];
      const rankOrder = { S: 3, A: 2, B: 1 };
      const bestRank = (prev == null ? void 0 : prev.bestRank) && rankOrder[prev.bestRank] > rankOrder[this.earnedRank] ? prev.bestRank : this.earnedRank;
      this.saves[id] = {
        cleared: true,
        bestRank,
        bestCombo: Math.max((_a = prev == null ? void 0 : prev.bestCombo) != null ? _a : 0, this.maxCombo)
      };
      this.persistSaves();
      this.audio.playWin();
      this.juice.burst(this.width / 2, 270, "#FFD166", 24, 300, "star");
      this.juice.burst(this.width / 2, 270, "#06D6A0", 18, 240, "circle");
    }
    triggerFail(reason) {
      this.isPointerHeld = false;
      this.scene = "FAIL";
      this.sceneTimer = 0;
      this.failReason = reason;
      this.audio.playFail();
      this.juice.shake(15);
      this.juice.flash("#FF1E56", 0.42);
    }
    handlePointerDown(x, y) {
      for (const btn of this.activeButtons) {
        if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
          this.onButtonClick(btn.id);
          return;
        }
      }
      if (this.scene === "INTRO") {
        if (this.sceneTimer > 0.25) {
          this.scene = "PLAYING";
          this.sceneTimer = 0;
        }
        return;
      }
      if (this.scene === "PLAYING") {
        this.isPointerHeld = true;
        const lvl = this.levels[this.currentIndex];
        lvl.onPointerDown(this.createLevelContext(), x, y);
      }
    }
    handlePointerUp(x, y) {
      if (!this.isPointerHeld) return;
      this.isPointerHeld = false;
      if (this.scene === "PLAYING") {
        const lvl = this.levels[this.currentIndex];
        lvl.onPointerUp(this.createLevelContext(), x, y);
      }
    }
    onButtonClick(id) {
      this.audio.playTap(1.1);
      if (id === "toggle_mute") {
        this.audio.muted = !this.audio.muted;
        return;
      }
      if (id === "back_menu") {
        this.isPointerHeld = false;
        this.scene = "MENU";
        this.juice.reset();
        return;
      }
      if (id === "toggle_slowmo") {
        this.isSlowMo = !this.isSlowMo;
        this.juice.popup(
          this.width / 2,
          145,
          this.isSlowMo ? "\u26A1 \u5DF2\u5F00\u542F 0.7x \u6162\u62CD\u8F85\u52A9" : "\u26A1 \u5DF2\u6062\u590D\u539F\u901F BPM",
          this.isSlowMo ? "#7209B7" : "#2B2D42"
        );
        return;
      }
      if (id.startsWith("level_")) {
        const idx = Number(id.replace("level_", ""));
        this.startLevel(idx, false);
        return;
      }
      if (id === "retry_normal") {
        this.startLevel(this.currentIndex, false);
        return;
      }
      if (id === "retry_slowmo") {
        this.startLevel(this.currentIndex, true);
        return;
      }
      if (id === "next_level") {
        const next = (this.currentIndex + 1) % this.levels.length;
        this.startLevel(next, false);
        return;
      }
    }
    update(rawDt) {
      this.globalTime += rawDt;
      this.sceneTimer += rawDt;
      const frozen = this.juice.update(rawDt);
      if (this.flashTimer > 0) {
        this.flashTimer = Math.max(0, this.flashTimer - rawDt);
      }
      if (this.scene === "INTRO") {
        if (this.sceneTimer >= 1.1) {
          this.scene = "PLAYING";
          this.sceneTimer = 0;
        }
        return;
      }
      if (this.scene === "PLAYING" && !frozen) {
        const timeScale = this.isSlowMo ? 0.7 : 1;
        const dt = rawDt * timeScale;
        const ctx = this.createLevelContext();
        this.beat.update(dt, this.audio);
        const lvl = this.levels[this.currentIndex];
        lvl.onUpdate(ctx, dt);
      }
    }
    render() {
      const g = this.g;
      this.activeButtons = [];
      g.save();
      g.clearRect(0, 0, this.width, this.height);
      if (this.scene === "MENU") {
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
      if (this.scene === "PLAYING" && this.flashTimer > 0) {
        this.renderFlashCommand(g);
      }
      if (this.scene === "INTRO") {
        this.renderIntroOverlay(g, lvl);
      }
      if (this.scene === "WIN" || this.scene === "FAIL") {
        this.renderResultModal(g);
      }
      g.restore();
    }
    renderMenu(g) {
      g.fillStyle = "#FFFBEB";
      g.fillRect(0, 0, this.width, this.height);
      g.strokeStyle = "rgba(245, 158, 11, 0.11)";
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
      drawCard(g, 14, 10, 84, 28, 14, "#FFFFFF", 2, 2.5);
      g.fillStyle = INK;
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(this.audio.muted ? "\u{1F507} \u5DF2\u9759\u97F3" : "\u{1F50A} \u5F8B\u52A8\u5F00", 56, 24);
      this.activeButtons.push({ id: "toggle_mute", x: 14, y: 10, w: 84, h: 28 });
      g.save();
      const bob = Math.sin(this.globalTime * 4.2) * 2.5;
      g.translate(this.width / 2, 74 + bob);
      g.rotate(-0.02);
      drawCard(g, -166, -26, 332, 52, 18, "#FFBE0B", 4, 3.2);
      drawOutlinedText(
        g,
        "\u{1F3B5} \u9B54\u6027\u8282\u594F\u5927\u95EF\u5173",
        0,
        0,
        '900 26px "PingFang SC", "Microsoft YaHei", sans-serif',
        "#FFFFFF",
        5.5
      );
      g.restore();
      drawCard(g, 42, 111, 306, 24, 12, "#1E1E2C", 0, 0);
      g.fillStyle = "#FFD166";
      g.font = 'bold 11px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\u81F4\u656C\u300A\u8282\u594F\u5929\u56FD\u300B\xB7 \u5168\u5173\u5361\u8E29\u70B9\u5361\u62CD \xB7 \u5EFA\u8BAE\u5F00\u58F0\u97F3\u73A9\uFF01", this.width / 2, 123);
      const clearedCount = Object.values(this.saves).filter((s) => s.cleared).length;
      g.fillStyle = "#5C5F77";
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.fillText(`\u5DF2\u901A\u5173\uFF1A${clearedCount} / ${this.levels.length} \u5173\uFF08\u516810\u5173\u5F00\u653E\u8BD5\u73A9\uFF09`, this.width / 2, 150);
      const startX = 16;
      const startY = 166;
      const colGap = 12;
      const rowGap = 10;
      const cardW = (this.width - startX * 2 - colGap) / 2;
      const cardH = 118;
      this.levels.forEach((lvl, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = startX + col * (cardW + colGap);
        const y = startY + row * (cardH + rowGap);
        const save = this.saves[lvl.meta.id];
        const isBoss = idx === this.levels.length - 1;
        const isNewBrainhole = lvl.meta.id >= 6 && lvl.meta.id <= 9;
        drawCard(g, x, y, cardW, cardH, 15, isBoss ? "#2B193D" : "#FFFFFF", 4, 2.8);
        roundRectPath(g, x + 7, y + 32, 46, 52, 11);
        g.fillStyle = lvl.meta.bgTint;
        g.fill();
        drawCard(g, x + 7, y + 7, 52, 20, 8, lvl.meta.accentColor, 1.5, 2);
        g.fillStyle = "#FFFFFF";
        g.font = '900 10px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(isBoss ? "REMIX" : `\u7B2C ${lvl.meta.id} \u5173`, x + 33, y + 17);
        if (isNewBrainhole && !(save == null ? void 0 : save.bestRank)) {
          drawCard(g, x + 63, y + 7, 38, 19, 7, "#FF2A55", 1, 1.8);
          g.fillStyle = "#FFFFFF";
          g.font = "900 9px sans-serif";
          g.fillText("NEW!", x + 82, y + 17);
        }
        if (save == null ? void 0 : save.bestRank) {
          const rankColor = save.bestRank === "S" ? "#FFB703" : save.bestRank === "A" ? "#06D6A0" : "#4CC9F0";
          drawCard(g, x + cardW - 31, y + 7, 24, 21, 7, rankColor, 1.5, 2);
          drawOutlinedText(g, save.bestRank, x + cardW - 19, y + 18, "900 13px sans-serif", "#FFF", 2.5);
        } else {
          g.fillStyle = isBoss ? "#C084FC" : "#94A3B8";
          g.font = "bold 10px sans-serif";
          g.textAlign = "right";
          g.fillText(`\u266A${lvl.meta.bpm}`, x + cardW - 9, y + 18);
        }
        g.font = "26px sans-serif";
        g.textAlign = "center";
        g.fillText(lvl.meta.icon, x + 30, y + 59);
        g.fillStyle = isBoss ? "#FFFFFF" : INK;
        g.font = '900 14px "PingFang SC", "Microsoft YaHei", sans-serif';
        g.textAlign = "left";
        g.fillText(lvl.meta.title, x + 59, y + 48);
        g.fillStyle = isBoss ? "#FDE047" : "#64748B";
        g.font = 'bold 10.5px "PingFang SC", sans-serif';
        g.fillText(lvl.meta.archetype, x + 59, y + 69);
        drawCard(g, x + 10, y + 90, cardW - 20, 21, 8, lvl.meta.accentColor, 1.5, 2);
        g.fillStyle = "#FFFFFF";
        g.font = '900 11px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText(`\u266A \u53E3\u4EE4\uFF1A${lvl.meta.promptText}`, x + cardW / 2, y + 100.5);
        this.activeButtons.push({ id: `level_${idx}`, x, y, w: cardW, h: cardH });
      });
      g.fillStyle = "#64748B";
      g.font = '11.5px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText("\u{1F4A1} \u7B2C6\u5173\u300A\u593A\u547D\u6253\u5361\u949F\u300B\u81F4\u656C\u65CB\u8F6C\u65F6\u949F \xB7 \u516810\u5173\u5747\u6309\u97F3\u4E50\u8282\u62CD\u5361\u70B9", this.width / 2, 820);
    }
    renderHud(g, lvl) {
      drawCard(g, 12, 12, 68, 30, 14, "rgba(255,255,255,0.94)", 2, 2.5);
      g.fillStyle = INK;
      g.font = 'bold 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\u2190 \u9009\u5173", 46, 27);
      this.activeButtons.push({ id: "back_menu", x: 12, y: 12, w: 68, h: 30 });
      drawCard(g, 86, 12, 34, 30, 14, "rgba(255,255,255,0.94)", 2, 2.5);
      g.font = "14px sans-serif";
      g.fillText(this.audio.muted ? "\u{1F507}" : "\u{1F50A}", 103, 28);
      this.activeButtons.push({ id: "toggle_mute", x: 86, y: 12, w: 34, h: 30 });
      drawCard(
        g,
        126,
        12,
        106,
        30,
        14,
        this.isSlowMo ? "#7209B7" : "rgba(255,255,255,0.94)",
        2,
        2.5
      );
      g.fillStyle = this.isSlowMo ? "#FFFFFF" : INK;
      g.font = 'bold 11px "PingFang SC", sans-serif';
      g.fillText(this.isSlowMo ? "\u26A10.7x\u6162\u62CD\u4E2D" : "\u26A10.7x\u6162\u62CD", 179, 27);
      this.activeButtons.push({ id: "toggle_slowmo", x: 126, y: 12, w: 106, h: 30 });
      const barX = 14;
      const barY = 50;
      const barW = 246;
      const barH = 18;
      drawCard(g, barX, barY, barW, barH, 9, "#FFFFFF", 2, 2.5);
      const fillW = Math.max(0, (barW - 6) * this.progress);
      if (fillW > 2) {
        roundRectPath(g, barX + 3, barY + 3, fillW, barH - 6, 6);
        g.fillStyle = "#06D6A0";
        g.fill();
      }
      g.fillStyle = INK;
      g.font = '900 10px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(
        `${lvl.meta.title} \xB7 ${Math.round(this.progress * 100)}%`,
        barX + barW / 2,
        barY + barH / 2 + 0.5
      );
      const maxHearts = lvl.meta.maxMistakes;
      const heartsLeft = Math.max(0, maxHearts - this.mistakes);
      g.font = "16px sans-serif";
      g.textAlign = "right";
      let heartStr = "";
      for (let i = 0; i < maxHearts; i++) {
        heartStr += i < heartsLeft ? "\u2764\uFE0F" : "\u{1F5A4}";
      }
      g.fillText(heartStr, this.width - 14, barY + 10);
      const metX = 14;
      const metY = 75;
      drawCard(g, metX, metY, 176, 22, 11, "rgba(30, 30, 44, 0.88)", 0, 0);
      g.fillStyle = "#FFD166";
      g.font = "900 10px sans-serif";
      g.textAlign = "left";
      g.fillText(`\u266A ${this.beat.bpm} BPM`, metX + 10, metY + 11.5);
      const activeBeat = this.beat.beatInBar;
      const pulse = this.beat.pulse;
      for (let b = 0; b < 4; b++) {
        const dotX = metX + 86 + b * 22;
        const dotY = metY + 11;
        const isCur = b === activeBeat && this.scene === "PLAYING";
        const r = isCur ? 5.5 + pulse * 2.5 : 4;
        g.beginPath();
        g.arc(dotX, dotY, r, 0, Math.PI * 2);
        g.fillStyle = isCur ? b === 3 ? "#FF2A55" : "#06D6A0" : "rgba(255,255,255,0.28)";
        g.fill();
      }
      if (this.combo >= 2) {
        const bounce = 1 + pulse * 0.1;
        g.save();
        g.translate(this.width - 56, 86);
        g.scale(bounce, bounce);
        drawCard(g, -44, -12, 88, 24, 12, "#FFBE0B", 2, 2.5);
        drawOutlinedText(g, `\u{1F3B5} x${this.combo} \u8FDE\u51FB`, 0, 0.5, '900 12px "PingFang SC", sans-serif', "#FFF", 3);
        g.restore();
      }
    }
    renderIntroOverlay(g, lvl) {
      g.save();
      g.fillStyle = "rgba(20, 21, 34, 0.62)";
      g.fillRect(0, 0, this.width, this.height);
      const t = Math.min(1, this.sceneTimer / 0.22);
      const scale = t < 1 ? 1.85 - 0.85 * t : 1 + Math.sin((this.sceneTimer - 0.22) * 14) * 0.04;
      g.translate(this.width / 2, this.height * 0.44);
      g.scale(scale, scale);
      drawCard(g, -158, -78, 316, 156, 26, lvl.meta.accentColor, 7, 4);
      g.fillStyle = "rgba(255,255,255,0.92)";
      g.font = 'bold 13px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(`\u7B2C ${lvl.meta.id} \u5173 \xB7 ${lvl.meta.title} (\u266A ${lvl.meta.bpm} BPM)`, 0, -46);
      drawOutlinedText(
        g,
        lvl.meta.promptText,
        0,
        2,
        '900 44px "PingFang SC", "Microsoft YaHei", sans-serif',
        "#FFBE0B",
        8
      );
      g.fillStyle = "#FFFFFF";
      g.font = 'bold 12.5px "PingFang SC", sans-serif';
      this.drawWrappedText(g, lvl.meta.controlHint, 0, 40, 276, 18);
      g.restore();
    }
    renderFlashCommand(g) {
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
    renderResultModal(g) {
      g.save();
      g.fillStyle = "rgba(18, 19, 32, 0.74)";
      g.fillRect(0, 0, this.width, this.height);
      const isWin = this.scene === "WIN";
      const cardX = 26;
      const cardY = 175;
      const cardW = this.width - 52;
      const cardH = isWin ? 465 : 495;
      drawCard(g, cardX, cardY, cardW, cardH, 26, "#FFFDF7", 8, 4);
      drawCard(
        g,
        cardX + 18,
        cardY - 24,
        cardW - 36,
        50,
        18,
        isWin ? "#06D6A0" : "#FF2A55",
        4,
        3.5
      );
      drawOutlinedText(
        g,
        isWin ? "\u{1F3B5} \u5F8B\u52A8\u5B8C\u7F8E\uFF01\u8FC7\u5173\uFF01" : "\u{1F4A5} \u62A2\u62CD\u6F0F\u62CD\uFF01\u793E\u6B7B\uFF01",
        this.width / 2,
        cardY + 1,
        '900 22px "PingFang SC", sans-serif',
        "#FFFFFF",
        5
      );
      if (isWin) {
        const rankColors = {
          S: "#FFB703",
          A: "#06D6A0",
          B: "#4CC9F0"
        };
        drawCard(g, this.width / 2 - 44, cardY + 46, 88, 88, 24, rankColors[this.earnedRank], 5, 3.5);
        drawOutlinedText(g, this.earnedRank, this.width / 2, cardY + 92, "900 56px sans-serif", "#FFFFFF", 7);
        g.fillStyle = "#64748B";
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText("\u83B7\u5F97\u8282\u594F\u79F0\u53F7", this.width / 2, cardY + 158);
        drawCard(g, cardX + 22, cardY + 174, cardW - 44, 44, 14, "#FEF3C7", 2, 2.5);
        g.fillStyle = "#B45309";
        g.font = '900 17px "PingFang SC", sans-serif';
        g.fillText(`\u300C${this.winBadge}\u300D`, this.width / 2, cardY + 197);
        g.fillStyle = "#334155";
        g.font = 'bold 13px "PingFang SC", sans-serif';
        this.drawWrappedText(g, this.winSummary, this.width / 2, cardY + 245, cardW - 48, 20);
        g.fillStyle = "#64748B";
        g.font = '12px "PingFang SC", sans-serif';
        g.fillText(`\u6700\u9AD8\u8FDE\u51FB\uFF1Ax${this.maxCombo}   \u5931\u8BEF\u6B21\u6570\uFF1A${this.mistakes}`, this.width / 2, cardY + 292);
        const nextY = cardY + 320;
        drawCard(g, cardX + 22, nextY, cardW - 44, 56, 18, "#06D6A0", 5, 3);
        drawOutlinedText(
          g,
          this.currentIndex < this.levels.length - 1 ? "\u4E0B\u4E00\u5173 \u25B6 (\u7A7A\u683C)" : "\u{1F525} \u518D\u6218\u7EC8\u6781 REMIX",
          this.width / 2,
          nextY + 28,
          '900 19px "PingFang SC", sans-serif',
          "#FFFFFF",
          4
        );
        this.activeButtons.push({ id: "next_level", x: cardX + 22, y: nextY, w: cardW - 44, h: 56 });
        const subY = cardY + 392;
        const halfW = (cardW - 56) / 2;
        drawCard(g, cardX + 22, subY, halfW, 44, 14, "#FFBE0B", 3, 2.5);
        g.fillStyle = INK;
        g.font = '900 14px "PingFang SC", sans-serif';
        g.fillText("\u{1F504} \u91CD\u5237 S \u8BC4", cardX + 22 + halfW / 2, subY + 22);
        this.activeButtons.push({ id: "retry_normal", x: cardX + 22, y: subY, w: halfW, h: 44 });
        drawCard(g, cardX + 34 + halfW, subY, halfW, 44, 14, "#E2E8F0", 3, 2.5);
        g.fillStyle = INK;
        g.fillText("\u{1F4CB} \u8FD4\u56DE\u9009\u5173", cardX + 34 + halfW + halfW / 2, subY + 22);
        this.activeButtons.push({ id: "back_menu", x: cardX + 34 + halfW, y: subY, w: halfW, h: 44 });
      } else {
        g.font = "52px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText("\u{1F691}", this.width / 2, cardY + 76);
        drawCard(g, cardX + 20, cardY + 118, cardW - 40, 88, 16, "#FFF1F2", 2, 2.5);
        g.fillStyle = "#BE123C";
        g.font = '900 15px "PingFang SC", sans-serif';
        this.drawWrappedText(g, this.failReason, this.width / 2, cardY + 150, cardW - 64, 22);
        g.fillStyle = "#64748B";
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.fillText(
          `\u65AD\u5728 ${Math.round(this.progress * 100)}% \u8FDB\u5EA6 \xB7 \u8DDF\u7740\u9F13\u70B9\u518D\u6765\u4E00\u6B21\uFF01`,
          this.width / 2,
          cardY + 230
        );
        const retryY = cardY + 256;
        drawCard(g, cardX + 20, retryY, cardW - 40, 58, 18, "#FFBE0B", 5, 3.5);
        drawOutlinedText(
          g,
          "\u{1F525} \u8DDF\u51C6\u8282\u62CD\uFF010\u79D2\u91CD\u5F00 (\u7A7A\u683C)",
          this.width / 2,
          retryY + 29,
          '900 18px "PingFang SC", sans-serif',
          "#FFFFFF",
          4.5
        );
        this.activeButtons.push({ id: "retry_normal", x: cardX + 20, y: retryY, w: cardW - 40, h: 58 });
        const adY = cardY + 332;
        drawCard(g, cardX + 20, adY, cardW - 40, 48, 15, "#7209B7", 4, 3);
        g.fillStyle = "#FFFFFF";
        g.font = '900 14px "PingFang SC", sans-serif';
        g.fillText("\u{1F3AC} \u5F00\u542F 0.7x \u6162\u62CD\u8F85\u52A9\u91CD\u73A9 (\u514D\u5E7F\u544A\u4F53\u9A8C)", this.width / 2, adY + 24);
        this.activeButtons.push({ id: "retry_slowmo", x: cardX + 20, y: adY, w: cardW - 40, h: 48 });
        const subY = cardY + 398;
        const halfW = (cardW - 52) / 2;
        drawCard(g, cardX + 20, subY, halfW, 44, 14, "#E0F2FE", 3, 2.5);
        g.fillStyle = INK;
        g.font = '900 13px "PingFang SC", sans-serif';
        g.fillText("\u23ED \u8DF3\u8FC7\u672C\u5173", cardX + 20 + halfW / 2, subY + 22);
        this.activeButtons.push({ id: "next_level", x: cardX + 20, y: subY, w: halfW, h: 44 });
        drawCard(g, cardX + 32 + halfW, subY, halfW, 44, 14, "#E2E8F0", 3, 2.5);
        g.fillStyle = INK;
        g.fillText("\u{1F4CB} \u8FD4\u56DE\u9009\u5173", cardX + 32 + halfW + halfW / 2, subY + 22);
        this.activeButtons.push({ id: "back_menu", x: cardX + 32 + halfW, y: subY, w: halfW, h: 44 });
      }
      g.restore();
    }
    drawWrappedText(g, text, cx, startY, maxWidth, lineHeight) {
      const chars = Array.from(text);
      let line = "";
      const lines = [];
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
  };

  // src/levels/Level1BladeCatch.ts
  var PHRASE_ORDER = [
    "STANDARD_4",
    "STANDARD_4",
    "FEINT_4",
    "QUICK_2",
    "STANDARD_4",
    "FEINT_4"
  ];
  var Level1BladeCatch = class {
    constructor() {
      this.meta = {
        id: 1,
        title: "\u7A7A\u624B\u63A5\u767D\u5203",
        subtitle: "\u542C\u592A\u9F13\u53E3\u4EE4\uFF0C\u7B2C4\u62CD\u5200\u843D\u77AC\u95F4\u5361\u62CD\u5939\u4F4F",
        promptText: "\u5361\u62CD\u5939\u5200\uFF01",
        controlHint: "\u542C\u53E3\u4EE4 1-2-3-\u30104!\u3011\u6B63\u62CD\u70B9\u51FB\u5939\u4F4F\u5927\u5200",
        archetype: "\u592A\u9F13\u56DB\u62CD\u5361\u70B9",
        bpm: 118,
        groove: "taiko",
        accentColor: "#EF476F",
        bgTint: "#FFE5EC",
        icon: "\u2694\uFE0F",
        maxMistakes: 3
      };
      this.targetCatches = 6;
      this.catches = 0;
      this.phraseCounter = 0;
      this.bladeY = 185;
      this.clapTimer = 0;
      this.numbCooldown = 0;
    }
    onEnter(ctx) {
      this.catches = 0;
      this.phraseCounter = 0;
      this.bladeY = 185;
      this.clapTimer = 0;
      this.numbCooldown = 0;
      ctx.setProgress(0);
      const firstStart = Math.ceil(ctx.beat.beat);
      this.schedulePhrase(firstStart, "STANDARD_4");
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        if (!this.phrase || this.phrase.resolved) return;
        const rel = b - this.phrase.startBeat;
        if (this.phrase.kind === "STANDARD_4") {
          if (rel === 0) ctx.audio.playCuePip(523.25, 0.2);
          else if (rel === 1) ctx.audio.playCuePip(659.25, 0.2);
          else if (rel === 2) ctx.audio.playCuePip(783.99, 0.24);
        } else if (this.phrase.kind === "FEINT_4") {
          if (rel === 0) ctx.audio.playCuePip(523.25, 0.2);
          else if (rel === 1) ctx.audio.playCuePip(311.13, 0.25);
          else if (rel === 2) ctx.audio.playCuePip(783.99, 0.24);
        } else if (this.phrase.kind === "QUICK_2") {
          if (rel === 0) ctx.audio.playKiKiCue(false);
          else if (rel === 0.5) ctx.audio.playKiKiCue(true);
          else if (rel === 1) ctx.audio.playCuePip(880, 0.22);
        }
      });
    }
    schedulePhrase(startBeat, kind) {
      const strikeOffset = kind === "QUICK_2" ? 2 : 3;
      this.phrase = {
        kind,
        startBeat,
        strikeBeat: startBeat + strikeOffset,
        resolved: false,
        caught: false,
        bonked: false
      };
    }
    nextPhrase(currentBeat) {
      const nextStart = Math.max(Math.ceil(currentBeat + 0.6), this.phrase.strikeBeat + 1);
      const aligned = nextStart % 2 === 0 ? nextStart : nextStart + 1;
      const kind = PHRASE_ORDER[this.phraseCounter % PHRASE_ORDER.length];
      this.schedulePhrase(aligned, kind);
    }
    onPointerDown(ctx) {
      if (this.numbCooldown > 0) {
        ctx.juice.popup(ctx.width / 2, 520, "\u62A2\u62CD\u624B\u9EBB\u4E2D\uFF01\u542C\u51C6\u7B2C4\u62CD\uFF01", "#94A3B8", 0.9);
        return;
      }
      if (this.phrase.resolved) return;
      this.clapTimer = 0.28;
      ctx.audio.playSlap(false);
      const { result, deltaBeats } = ctx.beat.judge(this.phrase.strikeBeat, 0.28, 0.45);
      if (result !== "MISS") {
        this.phrase.resolved = true;
        this.phrase.caught = true;
        this.bladeY = 505;
        this.catches += 1;
        this.phraseCounter += 1;
        const isPerfect = result === "PERFECT";
        ctx.audio.playBladeClang(ctx.combo + 1);
        ctx.juice.hitstop(isPerfect ? 0.065 : 0.04);
        ctx.juice.shake(isPerfect ? 10 : 6);
        ctx.juice.flash("#FFF8DC", 0.32);
        ctx.juice.burst(ctx.width / 2, 502, "#FFD166", 18, 280, "star");
        ctx.addCombo(
          isPerfect ? "\u{1F3B5} PERFECT \u8E29\u62CD\u5939\u5200!!" : deltaBeats < 0 ? "\u{1F44F} \u7565\u65E9 GOOD!" : "\u{1F44F} \u7565\u665A GOOD!",
          ctx.width / 2,
          415,
          isPerfect ? "#FFBE0B" : "#06D6A0"
        );
        ctx.setProgress(Math.min(1, this.catches / this.targetCatches));
        return;
      }
      if (ctx.beat.beat < this.phrase.strikeBeat - 0.45) {
        this.numbCooldown = 0.42;
        ctx.resetCombo();
        const tricked = this.phrase.kind === "FEINT_4" && Math.abs(ctx.beat.beat - (this.phrase.startBeat + 1)) < 0.55;
        ctx.juice.popup(
          ctx.width / 2,
          455,
          tricked ? "\u{1F923} \u7B2C2\u62CD\u662F\u865A\u6643\uFF01\u7B2C4\u62CD\u624D\u5288\uFF01" : "\u62A2\u62CD\u592A\u65E9\uFF01\u8DDF\u4F4F\u9F13\u70B9\uFF01",
          "#F72585",
          0.95
        );
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.clapTimer > 0) this.clapTimer = Math.max(0, this.clapTimer - dt);
      if (this.numbCooldown > 0) this.numbCooldown = Math.max(0, this.numbCooldown - dt);
      const b = ctx.beat.beat;
      const p = this.phrase;
      if (!p.resolved) {
        const rel = b - p.startBeat;
        const strikeOffset = p.strikeBeat - p.startBeat;
        if (rel < 0) {
          this.bladeY = 185;
        } else if (rel < strikeOffset - 0.55) {
          if (p.kind === "FEINT_4" && rel >= 1 && rel < 1.65) {
            this.bladeY = 278;
          } else {
            this.bladeY = 185 - Math.min(1, rel / strikeOffset) * 34;
          }
        } else {
          const slashT = (rel - (strikeOffset - 0.55)) / 0.55;
          this.bladeY = 160 + slashT * (505 - 160);
        }
        if (b > p.strikeBeat + 0.45) {
          p.resolved = true;
          p.bonked = true;
          this.bladeY = 580;
          this.phraseCounter += 1;
          const dead = ctx.damage(
            "\u6F0F\u6389\u4E86\u7B2C4\u62CD\u91CD\u9F13\u70B9\uFF0C\u5927\u4FA0\u5361\u7740\u8282\u62CD\u4E00\u5200\u628A\u4F60\u5218\u6D77\u524A\u5E73\u4E86\uFF01",
            "\u{1F4A5} \u6F0F\u62CD\u6328\u5288!! -1\u2764\uFE0F",
            ctx.width / 2,
            500
          );
          if (dead) return;
        }
      } else {
        if (b >= p.strikeBeat + 0.85) {
          if (this.catches >= this.targetCatches) {
            ctx.win("\u592A\u9F13\u8FBE\u4EBA\xB7\u7A7A\u624B\u63A5\u5203\u5B97\u5E08", "\u95ED\u7740\u773C\u775B\u542C\u592A\u9F13 1-2-3-4 \u90FD\u80FD\u5200\u5200\u7CBE\u51C6\u5939\u4F4F\uFF01");
            return;
          }
          this.nextPhrase(b);
        }
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const grad = g.createLinearGradient(0, 0, 0, ctx.height);
      grad.addColorStop(0, "#FFF0F3");
      grad.addColorStop(1, "#FFE5D9");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      drawActionLines(g, cx, 500, ctx.beat.beat * 0.5, "rgba(239, 71, 111, 0.06)");
      const p = this.phrase;
      const relBeat = Math.floor(ctx.beat.beat - p.startBeat);
      const labels = p.kind === "QUICK_2" ? ["1\xB7\u6025\u6025!", "2\xB7\u84C4\u52BF!", "3\xB7\u5FEB\u5939!!"] : p.kind === "FEINT_4" ? ["1\xB7\u563F", "2\xB7\u865A\u6643!", "3\xB7\u54BB", "4\xB7\u5939\u5200!"] : ["1\xB7\u563F", "2\xB7\u54C8", "3\xB7\u54BB", "4\xB7\u5939\u5200!"];
      const activeIdx = Math.max(-1, Math.min(labels.length - 1, relBeat));
      drawBeatCueBar(g, cx, 122, labels, activeIdx, pulse, labels.length - 1);
      this.drawSwordsman(g, cx, 192 + pulse * 4, p);
      const distToBeat = Math.abs(ctx.beat.beat - p.strikeBeat);
      const inSweet = !p.resolved && distToBeat <= 0.38;
      g.save();
      roundRectPath(g, 56, 462, ctx.width - 112, 86, 22);
      g.fillStyle = inSweet ? "rgba(255, 190, 11, 0.36)" : "rgba(255, 190, 11, 0.12)";
      g.fill();
      g.setLineDash([8, 6]);
      g.lineWidth = inSweet ? 4 : 2.5;
      g.strokeStyle = inSweet ? "#FF2A55" : "#F59E0B";
      g.stroke();
      g.restore();
      g.fillStyle = inSweet ? "#E11D48" : "rgba(180, 83, 9, 0.65)";
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(inSweet ? "\u{1F3B5} \u6B63\u62CD\u5230\u4E86\uFF01\u5939\uFF01\uFF01" : "--- \u6B63\u62CD\u9EC4\u91D1\u5939\u5200\u7EBF ---", cx, 505);
      this.drawGiantBlade(g, cx, this.bladeY, p.caught);
      const mood = p.bonked ? "ko" : p.caught ? "cool" : this.numbCooldown > 0 || distToBeat < 0.6 ? "panic" : "normal";
      drawWorkerAvatar(g, cx, 650, 1.22, mood, pulse);
      const isClapped = p.caught || this.clapTimer > 0.08;
      const spread = isClapped ? 16 : this.numbCooldown > 0 ? 52 : 96 - pulse * 6;
      this.drawPalm(g, cx - spread, 505, -1, this.numbCooldown > 0);
      this.drawPalm(g, cx + spread, 505, 1, this.numbCooldown > 0);
      for (let i = 0; i < this.targetCatches; i++) {
        const bx = cx - (this.targetCatches - 1) * 32 / 2 + i * 32;
        const by = 774;
        g.beginPath();
        g.arc(bx, by, 10, 0, Math.PI * 2);
        g.fillStyle = i < this.catches ? "#06D6A0" : "#FFFFFF";
        g.fill();
        g.lineWidth = 2.5;
        g.strokeStyle = INK;
        g.stroke();
      }
    }
    drawSwordsman(g, cx, cy, p) {
      g.save();
      g.translate(cx, cy);
      g.beginPath();
      g.arc(0, 0, 25, 0, Math.PI * 2);
      g.fillStyle = "#FFD6A5";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = p.kind === "QUICK_2" ? "#7209B7" : "#EF476F";
      g.fillRect(-25, -15, 50, 9);
      g.strokeRect(-25, -15, 50, 9);
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(-15, -4);
      g.lineTo(-4, 1);
      g.moveTo(15, -4);
      g.lineTo(4, 1);
      g.stroke();
      g.beginPath();
      g.moveTo(0, 9);
      g.quadraticCurveTo(-12, 6, -16, 15);
      g.moveTo(0, 9);
      g.quadraticCurveTo(12, 6, 16, 15);
      g.stroke();
      g.restore();
    }
    drawGiantBlade(g, cx, tipY, caught) {
      const topY = 200;
      const bladeLen = Math.max(65, tipY - topY);
      g.save();
      if (caught) {
        g.translate(Math.sin(performance.now() * 0.08) * 2.5, 0);
      }
      drawCard(g, cx - 8, topY - 32, 16, 30, 4, "#7F1D1D", 0, 2.5);
      drawCard(g, cx - 22, topY - 6, 44, 10, 4, "#F59E0B", 0, 2.5);
      g.beginPath();
      g.moveTo(cx - 15, topY + 4);
      g.lineTo(cx + 15, topY + 4);
      g.lineTo(cx + 19, topY + bladeLen - 26);
      g.lineTo(cx, tipY);
      g.lineTo(cx - 19, topY + bladeLen - 26);
      g.closePath();
      const bladeGrad = g.createLinearGradient(cx - 18, 0, cx + 18, 0);
      bladeGrad.addColorStop(0, "#E2E8F0");
      bladeGrad.addColorStop(0.5, "#FFFFFF");
      bladeGrad.addColorStop(1, "#94A3B8");
      g.fillStyle = bladeGrad;
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }
    drawPalm(g, x, y, dir, numb) {
      g.save();
      g.translate(x, y);
      roundRectPath(g, -13, -34, 26, 68, 12);
      g.fillStyle = numb ? "#FCA5A5" : "#FFD6A5";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(dir * 12, -8, 8, 0, Math.PI * 2);
      g.fillStyle = numb ? "#FCA5A5" : "#FFD6A5";
      g.fill();
      g.stroke();
      g.restore();
    }
  };

  // src/levels/Level2PanParry.ts
  var PAN_LABELS = ["\u7EBF\u4E0A\u5D29\u4E86", "\u5468\u4E94\u6539\u9700\u6C42", "\u80CC\u9505\u6307\u6807", "\u5386\u53F2\u5C4E\u5C71", "\u7532\u65B9\u6025\u4EF6"];
  var BONUS_LABELS = ["\xA58888\u7EA2\u5305", "\u9738\u738B\u51B0\u7F8E\u5F0F", "\u5E26\u85AA\u5E74\u5047\u5355", "\u53CC\u500D\u5E74\u7EC8\u5956"];
  var Level2PanParry = class {
    constructor() {
      this.meta = {
        id: 2,
        title: "\u7529\u9505\u5927\u4F5C\u6218",
        subtitle: "\u542C\u8282\u594F\u4E52\u4E53\u53D1\u7403\uFF1A\u7B2C3\u62CD\u6247\u9ED1\u9505\u3001\u63A5\u7EA2\u5305",
        promptText: "\u8E29\u62CD\u6247\u9505\uFF01",
        controlHint: "1(\u53D1)-2(\u98DE)-\u30103\xB7\u62CD!\u3011\u6247\u9ED1\u9505\uFF0C\u6E05\u8106\u98CE\u94C3\u7EA2\u5305\u5FCD\u4F4F\u522B\u70B9",
        archetype: "\u8282\u594F\u4E52\u4E53\u5F39\u53CD",
        bpm: 122,
        groove: "funk",
        accentColor: "#F72585",
        bgTint: "#FCE7F3",
        icon: "\u{1F373}",
        maxMistakes: 3
      };
      this.bossY = 205;
      this.parryY = 560;
      this.targetScore = 8;
      this.score = 0;
      this.serveIndex = 0;
      this.slapAnim = 0;
      this.bossStun = 0;
    }
    onEnter(ctx) {
      this.score = 0;
      this.serveIndex = 0;
      this.slapAnim = 0;
      this.bossStun = 0;
      ctx.setProgress(0);
      const startBeat = Math.ceil(ctx.beat.beat);
      this.scheduleServe(startBeat);
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        if (!this.proj || this.proj.state === "DONE") return;
        if (this.proj.state === "FLYING" && this.proj.rallyStage === 0) {
          const rel = b - this.proj.launchBeat;
          if (this.proj.kind === "BONUS_GIFT") {
            if (rel === 0) ctx.audio.playCuePip(1046.5, 0.2);
            else if (rel === 1) ctx.audio.playCuePip(1318.5, 0.22);
          } else {
            if (rel === 0) ctx.audio.playCuePip(293.66, 0.24);
            else if (rel === 1) ctx.audio.playCuePip(440, 0.22);
          }
        } else if (this.proj.state === "BOUNCING_TO_BOSS" && b === this.proj.launchBeat) {
          ctx.audio.playKiKiCue(true);
        }
      });
    }
    scheduleServe(launchBeat) {
      const seq = [
        "PAN_NORMAL",
        "PAN_NORMAL",
        "BONUS_GIFT",
        "PAN_RALLY",
        "PAN_NORMAL",
        "BONUS_GIFT",
        "PAN_RALLY",
        "PAN_NORMAL"
      ];
      const kind = seq[this.serveIndex % seq.length];
      const label = kind === "BONUS_GIFT" ? BONUS_LABELS[this.serveIndex % BONUS_LABELS.length] : PAN_LABELS[this.serveIndex % PAN_LABELS.length];
      this.proj = {
        kind,
        label,
        launchBeat,
        hitBeat: launchBeat + 2,
        // 1(发) -> 2(飞) -> 3(正拍命中!)
        rallyStage: 0,
        state: "FLYING",
        smashX: 195,
        smashY: this.parryY,
        vx: 0,
        vy: 0
      };
    }
    advanceNextServe(currentBeat) {
      this.serveIndex += 1;
      const rawNext = Math.ceil(currentBeat + 0.8);
      const aligned = rawNext % 2 === 0 ? rawNext : rawNext + 1;
      this.scheduleServe(aligned);
    }
    onPointerDown(ctx) {
      this.slapAnim = 1;
      ctx.audio.playSlap(false);
      if (!this.proj || this.proj.state !== "FLYING") return;
      const { result } = ctx.beat.judge(this.proj.hitBeat, 0.28, 0.45);
      if (result === "MISS") {
        if (ctx.beat.beat < this.proj.hitBeat - 0.45) {
          ctx.juice.popup(ctx.width / 2, 485, "\u6325\u65E9\u5566\uFF01\u6570 1-2-\u30103\u3011\u518D\u62CD\uFF01", "#94A3B8", 0.9);
        }
        return;
      }
      if (this.proj.kind === "BONUS_GIFT") {
        const lost = this.proj.label;
        this.proj.state = "SMASHED_AWAY";
        this.proj.smashX = ctx.width / 2;
        this.proj.smashY = this.parryY;
        this.proj.vx = 460;
        this.proj.vy = -600;
        ctx.damage(
          `\u542C\u89C1\u98CE\u94C3\u58F0\u5C45\u7136\u6CA1\u6536\u624B\uFF0C\u5361\u7740\u8282\u62CD\u4E00\u5DF4\u638C\u628A\u3010${lost}\u3011\u6247\u98DE\u51FA\u4E86\u7A97\u5916\uFF01`,
          `\u{1F4B8} \u6247\u98DE\u4E86${lost}!!`,
          ctx.width / 2,
          465
        );
        return;
      }
      const isPerfect = result === "PERFECT";
      ctx.juice.hitstop(0.055);
      ctx.juice.shake(8);
      ctx.juice.burst(ctx.width / 2, this.parryY, "#FFBE0B", 16, 250, "star");
      if (this.proj.kind === "PAN_RALLY" && this.proj.rallyStage === 0) {
        this.proj.state = "BOUNCING_TO_BOSS";
        this.proj.rallyStage = 1;
        const bounceBeat = Math.round(this.proj.hitBeat) + 1;
        this.proj.launchBeat = bounceBeat;
        this.proj.hitBeat = bounceBeat + 1;
        ctx.addCombo("\u{1F3D3} \u5FEB\u7403\u5BF9\u62BD! \u4E0B\u4E00\u62CD\u518D\u63A5!", ctx.width / 2, 455, "#3A86FF");
      } else {
        this.proj.state = "SMASHED_AWAY";
        this.proj.smashX = ctx.width / 2;
        this.proj.smashY = this.parryY;
        this.proj.vx = (this.serveIndex % 2 === 0 ? 1 : -1) * 350;
        this.proj.vy = -760;
        this.bossStun = 0.5;
        this.score += 1;
        ctx.addCombo(
          isPerfect ? "\u{1F3B5} PERFECT \u8E29\u62CD\u7529\u9505!!" : "\u{1F373} GOOD \u6F02\u4EAE\u7529\u9505!",
          ctx.width / 2,
          455,
          isPerfect ? "#FFBE0B" : "#06D6A0"
        );
        ctx.setProgress(Math.min(1, this.score / this.targetScore));
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.slapAnim > 0) this.slapAnim = Math.max(0, this.slapAnim - dt * 5);
      if (this.bossStun > 0) this.bossStun = Math.max(0, this.bossStun - dt);
      const b = ctx.beat.beat;
      const p = this.proj;
      if (p.state === "BOUNCING_TO_BOSS") {
        if (b >= p.launchBeat) {
          p.state = "FLYING";
          this.bossStun = 0.2;
        }
        return;
      }
      if (p.state === "FLYING") {
        if (b > p.hitBeat + 0.44) {
          if (p.kind === "BONUS_GIFT") {
            this.score += 1;
            ctx.audio.playCoin();
            ctx.juice.burst(ctx.width / 2, 620, "#06D6A0", 16, 220, "circle");
            ctx.addCombo(`\u{1F9E7} \u5361\u62CD\u7A33\u63A5${p.label}!`, ctx.width / 2, 475, "#06D6A0");
            ctx.setProgress(Math.min(1, this.score / this.targetScore));
            p.state = "DONE";
          } else {
            const panName = p.label;
            p.state = "DONE";
            const dead = ctx.damage(
              `\u6F0F\u6389\u4E86\u7B2C3\u62CD\u5F39\u53CD\u70B9\uFF0C\u3010${panName}\u3011\u5927\u9ED1\u9505\u5361\u7740\u91CD\u62CD\u6263\u5728\u4E86\u4F60\u5934\u4E0A\uFF01`,
              `\u{1F373} \u6F0F\u62CD\u80CC\u9505! -1\u2764\uFE0F`,
              ctx.width / 2,
              510
            );
            if (dead) return;
          }
        }
      } else if (p.state === "SMASHED_AWAY") {
        p.smashX += p.vx * dt;
        p.smashY += p.vy * dt;
        if (p.smashY < -60 || Math.abs(p.smashX - ctx.width / 2) > 260) {
          p.state = "DONE";
        }
      } else if (p.state === "DONE") {
        if (this.score >= this.targetScore) {
          ctx.win("\u8282\u594F\u4E52\u4E53\u7529\u9505\u5B97\u5E08", "\u4E00\u62CD\u63A5\u4E00\u62CD\u7684\u5F8B\u52A8\u5BF9\u62BD\u6EF4\u6C34\u4E0D\u6F0F\uFF0C\u9ED1\u9505\u5168\u98DE\u3001\u7EA2\u5305\u5168\u6536\uFF01");
          return;
        }
        this.advanceNextServe(b);
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const p = this.proj;
      const grad = g.createLinearGradient(0, 0, 0, ctx.height);
      grad.addColorStop(0, "#F3E8FF");
      grad.addColorStop(1, "#E0F2FE");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      drawActionLines(g, cx, 390, b * 0.4, "rgba(114, 9, 183, 0.045)");
      const cueLabels = p.rallyStage === 1 ? ["\u53CD\u62BD!", "\u3010\u5FEB\u62CD!!\u3011"] : p.kind === "BONUS_GIFT" ? ["1\xB7\u53EE~", "2\xB7\u53EE~", "3\xB7\u522B\u70B9\u63A5\u4F4F!"] : ["1\xB7\u54D0(\u53D1)", "2\xB7\u54D2(\u98DE)", "3\xB7\u556A(\u6247)!"];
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
      g.save();
      g.beginPath();
      g.moveTo(cx - 58, 232);
      g.lineTo(cx + 58, 232);
      g.lineTo(cx + 145, 650);
      g.lineTo(cx - 145, 650);
      g.closePath();
      g.fillStyle = "rgba(255, 255, 255, 0.58)";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = "rgba(30, 30, 44, 0.2)";
      g.stroke();
      g.restore();
      this.drawThrowingBoss(g, cx, this.bossY + pulse * 4, this.bossStun > 0);
      const nearBeat = p.state === "FLYING" && Math.abs(b - p.hitBeat) <= 0.38;
      const isBonus = p.kind === "BONUS_GIFT";
      g.save();
      g.beginPath();
      g.arc(cx, this.parryY, 60 + pulse * 5, 0, Math.PI * 2);
      g.fillStyle = nearBeat && isBonus ? "rgba(6, 214, 160, 0.28)" : nearBeat ? "rgba(247, 37, 133, 0.3)" : "rgba(255, 255, 255, 0.45)";
      g.fill();
      g.lineWidth = nearBeat ? 4.5 : 3;
      g.setLineDash([10, 6]);
      g.strokeStyle = isBonus && nearBeat ? "#059669" : nearBeat ? "#F72585" : "#64748B";
      g.stroke();
      g.restore();
      if (p.state === "FLYING" && b >= p.launchBeat - 0.15) {
        const duration = Math.max(0.5, p.hitBeat - p.launchBeat);
        const t = Math.max(0, (b - p.launchBeat) / duration);
        const y = this.bossY + 25 + t * (this.parryY - (this.bossY + 25));
        const arcHop = Math.sin(Math.min(1, t) * Math.PI) * 32;
        const x = cx + Math.sin(t * Math.PI) * (this.serveIndex % 2 === 0 ? 22 : -22);
        if (p.kind === "BONUS_GIFT") {
          this.drawRedEnvelope(g, x, y - arcHop * 0.4, Math.sin(b * 6) * 0.14, p.label);
        } else {
          this.drawBlackPan(g, x, y - arcHop * 0.4, b * 5, p.label);
        }
      } else if (p.state === "BOUNCING_TO_BOSS") {
        const t = Math.max(0, Math.min(1, 1 - (p.launchBeat - b)));
        const y = this.parryY - t * (this.parryY - (this.bossY + 25));
        this.drawBlackPan(g, cx, y, -b * 9, "\u53CD\u62BD\u4E2D!");
      } else if (p.state === "SMASHED_AWAY") {
        if (p.kind === "BONUS_GIFT") {
          this.drawRedEnvelope(g, p.smashX, p.smashY, 0.5, p.label);
        } else {
          this.drawBlackPan(g, p.smashX, p.smashY, b * 12, p.label);
        }
      }
      drawWorkerAvatar(g, cx, 712, 1.12, this.slapAnim > 0.2 ? "cool" : "normal", pulse);
      if (this.slapAnim > 0) {
        g.save();
        g.translate(cx + 58, this.parryY + 22);
        g.rotate(-0.6 + (1 - this.slapAnim) * 1.1);
        drawCard(g, -24, -36, 48, 56, 22, "#FFBE0B", 3, 3);
        drawOutlinedText(g, "\u556A!", 0, -8, "900 18px sans-serif", "#FFF", 4);
        g.restore();
      }
    }
    drawThrowingBoss(g, cx, cy, stunned) {
      g.save();
      g.translate(cx, cy);
      drawCard(g, -44, 12, 88, 40, 14, "#334155", 3, 3);
      g.beginPath();
      g.arc(0, -6, 25, 0, Math.PI * 2);
      g.fillStyle = "#FDE68A";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      if (stunned) {
        drawOutlinedText(g, "\u{1F4AB}", 0, -26, "20px sans-serif", "#FFF", 0);
        g.font = "bold 15px sans-serif";
        g.fillStyle = INK;
        g.textAlign = "center";
        g.fillText(">@<", 0, -2);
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
    drawBlackPan(g, x, y, rot, label) {
      g.save();
      g.translate(x, y);
      g.save();
      g.rotate(rot);
      drawCard(g, 24, -7, 30, 14, 6, "#475569", 0, 3);
      g.beginPath();
      g.arc(0, 0, 35, 0, Math.PI * 2);
      g.fillStyle = "#1E293B";
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
      drawCard(g, -42, -13, 84, 26, 8, "#FEF08A", 2, 2);
      g.fillStyle = "#991B1B";
      g.font = '900 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(`\u{1F4A3}${label}`, 0, 0);
      g.restore();
    }
    drawRedEnvelope(g, x, y, tilt, label) {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      drawCard(g, -28, -36, 56, 72, 12, "#EF4444", 4, 3);
      g.beginPath();
      g.arc(0, -2, 12, 0, Math.PI * 2);
      g.fillStyle = "#FACC15";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = "#991B1B";
      g.font = '900 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\u8CDE", 0, -1);
      drawCard(g, -44, 23, 88, 21, 8, "#ECFDF5", 2, 2);
      g.fillStyle = "#047857";
      g.font = '900 11px "PingFang SC", sans-serif';
      g.fillText(`\u2728${label}`, 0, 33.5);
      g.restore();
    }
  };

  // src/levels/Level3BossMosquito.ts
  var Level3BossMosquito = class {
    constructor() {
      this.meta = {
        id: 3,
        title: "\u8001\u677F\u5934\u4E0A\u6709\u868A\u5B50",
        subtitle: "\u7B2C2\u62CD\u6309\u4F4F\u84C4\u529B\uFF0C\u7B2C4\u62CD\u51C6\u70B9\u677E\u624B\u706D\u868A",
        promptText: "\u6309\u62CD\u84C4\u529B\uFF01",
        controlHint: "1(\u868A\u843D) - 2(\u6309\u4F4F) - 3(\u84C4\u6EE1) - \u30104\xB7\u677E\u624B\u62CD!\u3011",
        archetype: "\u56DB\u62CD\u84C4\u529B\u677E\u624B",
        bpm: 116,
        groove: "clock",
        accentColor: "#FB5607",
        bgTint: "#FFEDD5",
        icon: "\u{1F99F}",
        maxMistakes: 3
      };
      this.headX = 195;
      this.headY = 550;
      this.headRx = 110;
      this.headRy = 94;
      this.targetKills = 5;
      this.kills = 0;
      this.barStartBeat = 0;
      this.roundResolved = false;
      this.charging = false;
      this.chargeStartBeat = 0;
      this.mosquitoX = 195;
      this.mosquitoY = 485;
      this.landOffsetX = 0;
      this.bossAngryTimer = 0;
      this.handprintAlpha = 0;
      this.slapAnim = 0;
    }
    onEnter(ctx) {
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
          ctx.audio.playCuePip(440, 0.22);
        } else if (rel === 1) {
          ctx.audio.playCuePip(587.33, 0.2);
        } else if (rel === 2) {
          ctx.audio.playCuePip(783.99, 0.24);
        }
      });
    }
    setupBar(startBeat) {
      this.barStartBeat = startBeat;
      this.roundResolved = false;
      this.charging = false;
      this.landOffsetX = (this.kills % 3 - 1) * 38;
    }
    onPointerDown(ctx) {
      if (this.roundResolved || this.bossAngryTimer > 0) return;
      this.charging = true;
      this.chargeStartBeat = ctx.beat.beat;
      ctx.audio.playTap(0.95);
    }
    onPointerUp(ctx) {
      if (!this.charging || this.roundResolved) return;
      this.charging = false;
      this.slapAnim = 0.35;
      const releaseTarget = this.barStartBeat + 3;
      const heldBeats = ctx.beat.beat - this.chargeStartBeat;
      const { result } = ctx.beat.judge(releaseTarget, 0.3, 0.48);
      if (ctx.beat.beat < releaseTarget - 0.48 || heldBeats < 0.75) {
        ctx.audio.playTap(1.4);
        ctx.resetCombo();
        ctx.juice.popup(
          this.headX,
          395,
          "\u{1F99F} \u677E\u592A\u65E9\u529B\u6C14\u4E0D\u591F\uFF01\u6570\u5230\u3010\u7B2C4\u62CD\u3011\u518D\u677E\u624B\uFF01",
          "#F59E0B",
          0.92
        );
        return;
      }
      if (result !== "MISS") {
        this.roundResolved = true;
        this.kills += 1;
        ctx.audio.playSlap(false);
        ctx.juice.hitstop(0.06);
        ctx.juice.shake(7);
        ctx.juice.burst(this.mosquitoX, this.mosquitoY, "#EF4444", 18, 230, "star");
        ctx.addCombo(
          result === "PERFECT" ? "\u{1F3B5} \u7B2C4\u62CD\u5B8C\u7F8E\u5BF8\u52B2\u706D\u868A!!" : "\u{1F44F} \u8E29\u62CD\u706D\u868A\u6210\u529F!",
          this.headX,
          375,
          result === "PERFECT" ? "#FFBE0B" : "#06D6A0"
        );
        ctx.setProgress(Math.min(1, this.kills / this.targetKills));
        return;
      }
    }
    onUpdate(ctx, dt) {
      if (this.slapAnim > 0) this.slapAnim = Math.max(0, this.slapAnim - dt);
      if (this.bossAngryTimer > 0) this.bossAngryTimer = Math.max(0, this.bossAngryTimer - dt);
      if (this.handprintAlpha > 0) this.handprintAlpha = Math.max(0, this.handprintAlpha - dt * 0.65);
      const b = ctx.beat.beat;
      const rel = b - this.barStartBeat;
      if (rel < 0) {
        this.mosquitoX = this.headX + Math.sin(b * 6) * 85;
        this.mosquitoY = 350 - rel * 40;
      } else {
        this.mosquitoX = this.headX + this.landOffsetX;
        this.mosquitoY = this.headY - 52;
      }
      if (!this.roundResolved) {
        if (this.charging && rel > 3.48) {
          this.charging = false;
          this.roundResolved = true;
          this.bossAngryTimer = 0.9;
          this.handprintAlpha = 1;
          this.slapAnim = 0.35;
          ctx.audio.playSlap(true);
          const dead = ctx.damage(
            "\u618B\u8FC7\u4E86\u7B2C4\u62CD\u8FD8\u6CA1\u677E\u624B\uFF0C\u84C4\u529B\u7206\u8868\u4E00\u5DF4\u638C\u5728\u8001\u677F\u5149\u5934\u4E0A\u6247\u51FA\u4E94\u6307\u5C71\u7EA2\u624B\u5370\uFF01",
            "\u{1F590}\uFE0F \u665A\u677E\u624B\u84C4\u7206\u5566!! \u6247\u9192\u8001\u677F!",
            this.headX,
            395
          );
          if (dead) return;
        } else if (!this.charging && rel > 3.65) {
          this.roundResolved = true;
          ctx.resetCombo();
          ctx.juice.popup(this.headX, 395, "\u{1F99F} \u6F0F\u62CD\u5566\uFF01\u7B2C2\u62CD\u6309\u4F4F\u3001\u7B2C4\u62CD\u677E\u624B\uFF01", "#64748B", 0.92);
        }
      } else if (rel >= 4) {
        if (this.kills >= this.targetKills) {
          ctx.win("\u7235\u58EB\u5BF8\u52B2\u62A4\u5934\u5B97\u5E08", "1\u843D-2\u6309-3\u84C4-4\u62CD\uFF0C\u8E29\u7740\u949F\u6446\u8282\u62CD\u8FDE\u706D\u4E94\u53EA\u82B1\u868A\u5B50\uFF01");
          return;
        }
        this.setupBar(Math.ceil(b));
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const rel = b - this.barStartBeat;
      const grad = g.createLinearGradient(0, 0, 0, ctx.height);
      grad.addColorStop(0, "#FFF7ED");
      grad.addColorStop(1, "#FFEDD5");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      const activeBeat = Math.max(-1, Math.min(3, Math.floor(rel)));
      drawBeatCueBar(
        g,
        cx,
        122,
        ["1\xB7\u868A\u843D", "2\xB7\u6309\u4F4F!", "3\xB7\u84C4\u529B~", "4\xB7\u677E\u624B\u62CD!"],
        activeBeat,
        pulse,
        3
      );
      this.renderBeatChargeMeter(ctx, g, rel);
      this.renderBossBaldHead(g, pulse);
      if (!this.roundResolved || this.bossAngryTimer > 0) {
        this.renderMosquito(g, rel >= 0, pulse);
      }
      const heldBeats = this.charging ? Math.max(0, b - this.chargeStartBeat) : 0;
      const hx = ctx.width - 66;
      const hy = this.slapAnim > 0.15 ? 475 : 378 - Math.min(2.5, heldBeats) * 16;
      g.save();
      g.translate(hx, hy);
      const s = 1 + Math.min(0.4, heldBeats * 0.16);
      g.scale(s, s);
      g.font = "62px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\u{1F91A}", 0, 0);
      g.restore();
      g.fillStyle = "#7C2D12";
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(`\u5DF2\u8E29\u62CD\u706D\u868A\uFF1A${this.kills} / ${this.targetKills} \u53EA`, cx, 795);
    }
    renderBeatChargeMeter(ctx, g, relBeat) {
      const gx = 34;
      const gy = 166;
      const gw = ctx.width - 68;
      const gh = 34;
      drawCard(g, gx - 6, gy - 8, gw + 12, 66, 16, "#FFFFFF", 3, 2.8);
      const ratio = this.charging ? Math.min(1, Math.max(0, (relBeat - 0.8) / 2.7)) : 0;
      roundRectPath(g, gx, gy, gw, gh, 10);
      g.save();
      g.clip();
      g.fillStyle = "#93C5FD";
      g.fillRect(gx, gy, gw * 0.52, gh);
      g.fillStyle = "#10B981";
      g.fillRect(gx + gw * 0.52, gy, gw * 0.34, gh);
      g.fillStyle = "#EF4444";
      g.fillRect(gx + gw * 0.86, gy, gw * 0.14, gh);
      g.restore();
      roundRectPath(g, gx, gy, gw, gh, 10);
      g.lineWidth = 2.8;
      g.strokeStyle = INK;
      g.stroke();
      g.font = '900 11px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillStyle = "#1E3A8A";
      g.fillText("\u7B2C2~3\u62CD\u84C4\u529B\u4E2D", gx + gw * 0.26, gy + gh / 2 + 1);
      g.fillStyle = "#FFFFFF";
      g.fillText("\u2728\u7B2C4\u62CD\u677E\u624B!", gx + gw * 0.69, gy + gh / 2 + 1);
      g.fillText("\u{1F480}\u7206", gx + gw * 0.93, gy + gh / 2 + 1);
      const px = gx + gw * ratio;
      drawCard(g, px - 6, gy - 5, 12, gh + 10, 5, "#FFBE0B", 2, 2.5);
      g.fillStyle = "#475569";
      g.font = 'bold 11.5px "PingFang SC", sans-serif';
      g.fillText(
        this.charging ? "\u{1F3B5} \u7A33\u4F4F\u522B\u6025\u2026 \u7B49\u7B2C 4 \u62CD\u4EAE\u8D77\u77AC\u95F4\u677E\u624B\uFF01" : "\u{1F449} \u7B2C 2 \u62CD\u3010\u6309\u4F4F\u5C4F\u5E55\u3011\u5F00\u59CB\u8DDF\u62CD\u84C4\u529B",
        ctx.width / 2,
        gy + gh + 15
      );
    }
    renderBossBaldHead(g, pulse) {
      const angry = this.bossAngryTimer > 0;
      g.save();
      g.translate(this.headX, this.headY + (angry ? 0 : pulse * 3));
      drawCard(g, -140, 72, 280, 105, 36, "#1E293B", 0, 3.5);
      [-this.headRx + 4, this.headRx - 4].forEach((ex) => {
        g.beginPath();
        g.ellipse(ex, 16, 15, 25, 0, 0, Math.PI * 2);
        g.fillStyle = angry ? "#FCA5A5" : "#FED7AA";
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = INK;
        g.stroke();
      });
      g.beginPath();
      g.ellipse(0, 0, this.headRx, this.headRy, 0, 0, Math.PI * 2);
      g.fillStyle = angry ? "#FCA5A5" : "#FED7AA";
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = INK;
      g.stroke();
      g.fillStyle = "rgba(255, 255, 255, 0.8)";
      g.beginPath();
      g.ellipse(-36, -48, 25, 11, -0.45, 0, Math.PI * 2);
      g.fill();
      if (this.handprintAlpha > 0.02) {
        g.save();
        g.globalAlpha = this.handprintAlpha * 0.85;
        g.font = "66px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.rotate(-0.25);
        g.fillText("\u{1F590}\uFE0F", 10, -36);
        g.restore();
      }
      if (angry) {
        drawOutlinedText(g, "\u{1F4A2}", 56, -56, "28px sans-serif", "#EF4444", 0);
        [-36, 36].forEach((ex) => {
          g.beginPath();
          g.arc(ex, 16, 17, 0, Math.PI * 2);
          g.fillStyle = "#FFF";
          g.fill();
          g.lineWidth = 3;
          g.stroke();
          g.beginPath();
          g.arc(ex, 16, 6, 0, Math.PI * 2);
          g.fillStyle = "#DC2626";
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
        g.fillStyle = "rgba(186, 230, 253, 0.75)";
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "#0284C7";
        g.stroke();
      }
      g.restore();
    }
    renderMosquito(g, landed, pulse) {
      g.save();
      g.translate(this.mosquitoX, this.mosquitoY - pulse * 2);
      if (landed) {
        g.beginPath();
        g.arc(0, 0, 24 + pulse * 5, 0, Math.PI * 2);
        g.strokeStyle = "#10B981";
        g.lineWidth = 3;
        g.setLineDash([6, 4]);
        g.stroke();
        g.setLineDash([]);
      }
      g.beginPath();
      g.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
      g.fillStyle = landed ? "#DC2626" : "#334155";
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }
  };

  // src/levels/Level4SlackMaster.ts
  var MEASURE_PLAN = [
    "SAFE",
    "DANGER_PEEK",
    "SAFE",
    "FAKE_CALL",
    "DANGER_PEEK",
    "DANGER_PEEK"
  ];
  var Level4SlackMaster = class {
    constructor() {
      this.meta = {
        id: 4,
        title: "\u6781\u9650\u6478\u9C7C\u738B",
        subtitle: "\u8E29\u62CD\u957F\u6309\u5237\u624B\u673A\uFF0C\u542C\u4E09\u58F0\u811A\u6B65\u7B2C4\u62CD\u5B9A\u683C\u88C5\u5FD9",
        promptText: "\u8DDF\u62CD\u6478\u9C7C\uFF01",
        controlHint: "\u957F\u6309\u8DDF\u62CD\u6512\u8FDB\u5EA6\uFF0C\u542C 1(\u8E0F)-2(\u8E0F)-3(\u8E0F) \u5728\u3010\u7B2C4\u62CD\u3011\u524D\u677E\u624B\uFF01",
        archetype: "\u56DB\u62CD\u6F5C\u884C\u5B9A\u683C",
        bpm: 122,
        groove: "stealth",
        accentColor: "#06D6A0",
        bgTint: "#D1FAE5",
        icon: "\u{1F4F1}",
        maxMistakes: 3
      };
      this.slackValue = 0;
      // 0 ~ 100
      this.measureIndex = 0;
      this.barStartBeat = 0;
      this.currentType = "SAFE";
      this.caughtInThisBar = false;
      this.holdComboBeats = 0;
    }
    onEnter(ctx) {
      this.slackValue = 0;
      this.measureIndex = 0;
      this.caughtInThisBar = false;
      this.holdComboBeats = 0;
      ctx.setProgress(0);
      this.barStartBeat = Math.ceil(ctx.beat.beat);
      this.currentType = MEASURE_PLAN[0];
      ctx.beat.onHalfBeat((hb) => {
        if (hb % 2 !== 0) return;
        const b = hb / 2;
        const rel = b - this.barStartBeat;
        if (ctx.isPointerHeld && !this.isBossGlaring(b)) {
          this.holdComboBeats += 1;
          this.slackValue = Math.min(100, this.slackValue + 2.8);
          ctx.juice.popup(
            ctx.width / 2 + (b % 2 === 0 ? -1 : 1) * 45,
            395,
            "\u266A +\u6478\u9C7C",
            "#FFBE0B",
            0.85
          );
        }
        if (this.currentType === "DANGER_PEEK") {
          if (rel === 0 || rel === 1 || rel === 2) {
            ctx.audio.playCuePip(rel === 2 ? 987.77 : 740, 0.22);
          } else if (rel === 3) {
            ctx.audio.playWarning();
          }
        } else if (this.currentType === "FAKE_CALL") {
          if (rel === 0) {
            ctx.audio.playCuePip(740, 0.2);
          } else if (rel === 1) {
            ctx.audio.playCoin();
            if (ctx.isPointerHeld) {
              ctx.addCombo("\u{1F60E} \u542C\u97F3\u8BC6\u7834\u5047\u56DE\u5934!", ctx.width / 2, 340, "#06D6A0");
            }
          }
        }
      });
    }
    isBossGlaring(beat) {
      if (this.currentType !== "DANGER_PEEK" || this.caughtInThisBar) return false;
      const rel = beat - this.barStartBeat;
      return rel >= 3.16 && rel <= 3.95;
    }
    onPointerDown(ctx) {
      ctx.audio.playTap(1.15);
    }
    onPointerUp(ctx) {
      this.holdComboBeats = 0;
      const rel = ctx.beat.beat - this.barStartBeat;
      if (this.currentType === "DANGER_PEEK" && rel >= 1.8 && rel <= 3.18) {
        ctx.audio.playTap(0.85);
        ctx.addCombo("\u{1F4BB} \u5361\u62CD\u79D2\u5207 Excel!", ctx.width / 2, 435, "#059669");
      }
    }
    onUpdate(ctx, dt) {
      const b = ctx.beat.beat;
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
            "\u90FD\u5DF2\u7ECF\u54CD\u4E86\u4E09\u62CD\u811A\u6B65\u58F0\u4E86\uFF0C\u7B2C4\u62CD\u8001\u677F\u51C6\u70B9\u63A2\u5934\u6293\u5230\u4F60\u5728\u5237\u70ED\u821E\u89C6\u9891\uFF01",
            "\u{1F6A8} \u7B2C4\u62CD\u6CA1\u677E\u624B\u88AB\u6293!!",
            ctx.width / 2,
            355
          );
          if (dead) return;
        } else {
          const speed = this.currentType === "FAKE_CALL" ? 18 : 13.5;
          this.slackValue = Math.min(100, this.slackValue + speed * dt);
          ctx.setProgress(this.slackValue / 100);
          if (this.slackValue >= 100) {
            ctx.win("\u8E29\u70B9\u6478\u9C7C\u4EA4\u54CD\u4E50\u5927\u5E08", "\u8E29\u7740\u8D1D\u65AF\u9F13\u70B9\u5E26\u85AA\u5237\u7206\u77ED\u89C6\u9891\uFF0C\u8001\u677F\u6BCF\u6B21\u7B2C4\u62CD\u63A2\u5934\u90FD\u53EA\u770B\u5230\u6EE1\u5C4FExcel\uFF01");
            return;
          }
        }
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const rel = b - this.barStartBeat;
      const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
      const slacking = ctx.isPointerHeld && !this.caughtInThisBar;
      g.fillStyle = this.currentType === "DANGER_PEEK" && activeBeat === 3 ? "#FFE4E6" : this.currentType === "DANGER_PEEK" ? "#FEF3C7" : "#ECFDF5";
      g.fillRect(0, 0, ctx.width, ctx.height);
      const cueLabels = this.currentType === "DANGER_PEEK" ? ["1\xB7\u8E0F!", "2\xB7\u8E0F!", "3\xB7\u5FEB\u677E\u624B!", "4\xB7\u8001\u677F\u77AA!"] : this.currentType === "FAKE_CALL" ? ["1\xB7\u8E0F?", "2\xB7\u63A5\u7535\u8BDD~", "3\xB7\u653E\u5FC3\u6478\u266A", "4\xB7\u53CC\u500D\u6478\u266A"] : ["1\xB7\u6478\u9C7C\u266A", "2\xB7\u6478\u9C7C\u266A", "3\xB7\u6478\u9C7C\u266A", "4\xB7\u6478\u9C7C\u266A"];
      drawBeatCueBar(
        g,
        cx,
        122,
        cueLabels,
        activeBeat,
        pulse,
        this.currentType === "DANGER_PEEK" ? 3 : -1
      );
      this.renderCubicleWindow(ctx, g, activeBeat, pulse);
      this.renderMonitor(ctx, g, slacking, pulse);
      drawWorkerAvatar(
        g,
        cx,
        680,
        1.14,
        this.caughtInThisBar ? "ko" : slacking ? "cool" : "normal",
        slacking ? pulse * 1.4 : pulse * 0.4
      );
      const isGlareBeat = this.currentType === "DANGER_PEEK" && activeBeat === 3;
      drawCard(
        g,
        36,
        760,
        ctx.width - 72,
        46,
        15,
        isGlareBeat ? "#E11D48" : slacking ? "#059669" : "#334155",
        4,
        3
      );
      g.fillStyle = "#FFFFFF";
      g.font = '900 14.5px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(
        isGlareBeat ? "\u{1F440} \u7B2C 4 \u62CD\u8001\u677F\u51DD\u89C6\u4E2D\uFF01\u5343\u4E07\u522B\u6309\uFF01\uFF01" : slacking ? "\u{1F3B5} \u6B63\u5728\u8DDF\u62CD\u5FEB\u4E50\u6478\u9C7C\u4E2D~ (\u6CE8\u610F\u542C\u4E09\u58F0\u811A\u6B65!)" : "\u{1F449} \u3010\u957F\u6309\u5C4F\u5E55\u4E0D\u653E\u3011\u8DDF\u7740\u8D1D\u65AF\u8282\u62CD\u6478\u9C7C\uFF01",
        cx,
        783
      );
    }
    renderCubicleWindow(ctx, g, activeBeat, pulse) {
      const wx = 34;
      const wy = 152;
      const ww = ctx.width - 68;
      const wh = 162;
      const cx = ctx.width / 2;
      drawCard(g, wx, wy, ww, wh, 18, "#CBD5E1", 4, 3.2);
      roundRectPath(g, wx + 10, wy + 10, ww - 20, wh - 20, 12);
      g.fillStyle = "#F8FAFC";
      g.fill();
      if (this.currentType === "SAFE") {
        g.fillStyle = "#94A3B8";
        g.font = 'bold 14px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText("\u{1F375} \u5B89\u5168\u5C0F\u8282\uFF1A\u653E\u8086\u6309\u4F4F\u6478\u9C7C\uFF01", cx, wy + wh / 2);
      } else if (this.currentType === "FAKE_CALL") {
        g.fillStyle = activeBeat === 0 ? "#D97706" : "#059669";
        g.font = '900 15px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText(
          activeBeat === 0 ? "\u{1F442} \u7B2C 1 \u62CD\u811A\u6B65\u58F0\u2026\uFF1F" : "\u{1F923} \u53EE\u549A\uFF01\u8001\u677F\u63A5\u7535\u8BDD\u8D70\u5F00\u5566\uFF0C\u7EE7\u7EED\u6309\u4F4F\uFF01",
          cx,
          wy + wh / 2
        );
      } else {
        if (activeBeat < 3) {
          const stepScale = activeBeat + 1;
          g.save();
          g.globalAlpha = 0.32 + stepScale * 0.2;
          g.fillStyle = "#1E293B";
          g.beginPath();
          g.arc(cx, wy + 92, 18 + stepScale * 10 + pulse * 4, 0, Math.PI * 2);
          g.fill();
          g.fillRect(cx - 32 - stepScale * 10, wy + 108, 64 + stepScale * 20, 44);
          g.restore();
          drawOutlinedText(
            g,
            `\u{1F463} \u811A\u6B65\u5012\u6570\uFF1A${3 - activeBeat} \u62CD\u540E\u63A2\u5934\uFF01`,
            cx,
            wy + 40,
            '900 19px "PingFang SC", sans-serif',
            "#F59E0B",
            4.5
          );
        } else {
          g.save();
          g.translate(cx, wy + 102 + pulse * 4);
          g.beginPath();
          g.arc(0, 0, 45, 0, Math.PI * 2);
          g.fillStyle = "#FCA5A5";
          g.fill();
          g.lineWidth = 3.5;
          g.strokeStyle = INK;
          g.stroke();
          drawCard(g, -36, -15, 30, 20, 6, "#FEF08A", 0, 3);
          drawCard(g, 6, -15, 30, 20, 6, "#FEF08A", 0, 3);
          drawOutlinedText(g, "\u{1F441}\uFE0F \u7B2C4\u62CD\u67E5\u5C97!!", 0, -60, '900 20px "PingFang SC", sans-serif', "#EF4444", 5);
          g.restore();
        }
      }
    }
    renderMonitor(ctx, g, slacking, pulse) {
      const mx = 42;
      const my = 340;
      const mw = ctx.width - 84;
      const mh = 215;
      drawCard(g, ctx.width / 2 - 26, my + mh - 4, 52, 30, 6, "#64748B", 0, 3);
      drawCard(g, ctx.width / 2 - 60, my + mh + 22, 120, 13, 6, "#475569", 2, 3);
      drawCard(g, mx, my, mw, mh, 18, "#1E293B", 5, 3.5);
      roundRectPath(g, mx + 12, my + 12, mw - 24, mh - 30, 10);
      g.save();
      g.clip();
      if (slacking) {
        g.fillStyle = "#2E1065";
        g.fillRect(mx + 12, my + 12, mw - 24, mh - 30);
        g.font = "50px sans-serif";
        g.textAlign = "center";
        g.fillText("\u{1F483}\u{1F3B5}\u{1F35C}", ctx.width / 2, my + 100 - pulse * 14);
        drawOutlinedText(
          g,
          `\u8DDF\u62CD\u72C2\u5237\u4E2D~ ${Math.floor(this.slackValue)}%`,
          ctx.width / 2,
          my + 154,
          '900 16px "PingFang SC", sans-serif',
          "#FFBE0B",
          4
        );
      } else {
        g.fillStyle = "#FFFFFF";
        g.fillRect(mx + 12, my + 12, mw - 24, mh - 30);
        g.fillStyle = "#15803D";
        g.fillRect(mx + 12, my + 12, mw - 24, 28);
        g.fillStyle = "#FFFFFF";
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.textAlign = "left";
        g.fillText("\u{1F4CA} Q4\u90E8\u95E8\u6838\u5FC3KPI\u594B\u6597\u62A5\u8868.xlsx", mx + 20, my + 29);
        g.fillStyle = "#166534";
        g.font = '900 14px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText("\u{1F607} \u5B9A\u683C\u88C5\u5FD9\u4E2D\uFF0C\u6EF4\u6C34\u4E0D\u6F0F", ctx.width / 2, my + 115);
      }
      g.restore();
    }
  };

  // src/levels/Level5PptRush.ts
  var PPT_SLIDES = [
    "\u7B2C\u4E00\u4E50\u7AE0\uFF1A\u8D4B\u80FD\u6293\u624B\u4E0E\u5E95\u5C42\u8282\u62CD",
    "\u7B2C\u4E8C\u4E50\u7AE0\uFF1A\u6253\u901A\u751F\u6001\u95ED\u73AF\u77E9\u9635",
    "\u7B2C\u4E09\u4E50\u7AE0\uFF1A\u9897\u7C92\u5EA6\u5BF9\u9F50\u516B\u5206\u97F3\u7B26",
    "\u7EC8\u6781\u4E50\u7AE0\uFF1A\u51C6\u70B9\u4E0B\u73ED\u4EA4\u54CD\u66F2_v99"
  ];
  var Level5PptRush = class {
    constructor() {
      this.meta = {
        id: 5,
        title: "\u751F\u6B7B\u4E0B\u73EDPPT",
        subtitle: "\u8E29\u62CD\u731B\u6572PPT\uFF0C\u9047\u5230\u4E09\u62CD\u4F11\u6B62\u7B26\u8F6C\u5708\u7ACB\u523B\u505C\u624B",
        promptText: "\u8E29\u62CD\u6025\u505C\uFF01",
        controlHint: "\u8DDF\u9F13\u70B9\u8E29\u62CD\u6572\u5B57\uFF0C\u542C\u4E24\u58F0\u8B66\u62A5\u540E\u3010\u4F11\u6B623\u62CD\u3011\u522B\u78B0\u5C4F\u5E55\uFF01",
        archetype: "\u8E29\u62CD\u8FDE\u6253+\u4F11\u6B62\u7B26",
        bpm: 126,
        groove: "march",
        accentColor: "#3A86FF",
        bgTint: "#DBEAFE",
        icon: "\u{1F4BB}",
        maxMistakes: 2
      };
      this.pptProgress = 0;
      // 0 ~ 100
      this.baseBeat = 0;
      this.bsodTimer = 0;
      this.keyBounce = 0;
    }
    onEnter(ctx) {
      this.pptProgress = 0;
      this.bsodTimer = 0;
      this.keyBounce = 0;
      ctx.setProgress(0);
      ctx.beat.suppressGroove = false;
      this.baseBeat = Math.ceil(ctx.beat.beat);
      ctx.beat.onHalfBeat((hb) => {
        if (hb % 2 !== 0) return;
        const b = hb / 2;
        const cycleBeat = ((b - this.baseBeat) % 12 + 12) % 12;
        if (cycleBeat === 6 || cycleBeat === 7) {
          ctx.audio.playWarning();
        } else if (cycleBeat >= 8 && cycleBeat <= 10) {
          ctx.beat.suppressGroove = true;
          ctx.audio.playCuePip(392, 0.12);
        } else if (cycleBeat === 11) {
          ctx.beat.suppressGroove = false;
          ctx.audio.playCoin();
        } else {
          ctx.beat.suppressGroove = false;
        }
      });
    }
    /** 判断当前拍是否处于第3小节的 3 拍休止符死锁期 (cycleFloat: 8.18 ~ 10.92) */
    getCycleFloat(ctx) {
      const rel = ctx.beat.beat - this.baseBeat;
      if (rel < 0) return 0;
      return rel % 12;
    }
    onPointerDown(ctx, x, y) {
      this.keyBounce = 1;
      if (this.bsodTimer > 0) return;
      const cf = this.getCycleFloat(ctx);
      const isFrozenRest = cf >= 8.18 && cf <= 10.9;
      if (isFrozenRest) {
        this.bsodTimer = 0.85;
        this.pptProgress = Math.max(0, this.pptProgress - 8);
        ctx.setProgress(this.pptProgress / 100);
        ctx.damage(
          "\u97F3\u4E50\u90FD\u505C\u4E0B\u6765\u8FDB 3 \u62CD\u4F11\u6B62\u7B26\u8F6C\u5708\u4E86\uFF0C\u4F60\u8FD8\u6CA1\u5239\u4F4F\u624B\u591A\u6572\u4E86\u4E00\u4E0B\uFF0CPPT\u5F53\u573A\u84DD\u5C4F\uFF01",
          "\u{1F480} \u4F11\u6B62\u7B26\u624B\u8D31\u84DD\u5C4F!!",
          ctx.width / 2,
          355
        );
        return;
      }
      const nearestHalf = Math.round(ctx.beat.beat * 2) / 2;
      const onBeat = Math.abs(ctx.beat.beat - nearestHalf) <= 0.17;
      const gain = onBeat ? 4.8 : 2.8;
      this.pptProgress = Math.min(100, this.pptProgress + gain);
      ctx.setProgress(this.pptProgress / 100);
      ctx.audio.playTap(onBeat ? 1.25 : 0.95);
      ctx.juice.burst(x, Math.min(620, Math.max(480, y)), onBeat ? "#FFBE0B" : "#60A5FA", 6, 150, "rect");
      if (onBeat) {
        ctx.addCombo("\u{1F3B5} \u8E29\u62CD\u76F2\u6253!", ctx.width / 2, 468, "#3A86FF");
      }
      if (this.pptProgress >= 100) {
        ctx.beat.suppressGroove = false;
        ctx.win("\u5F8B\u52A8\u673A\u68B0\u952E\u76D8\u6F14\u594F\u5BB6", "\u6B63\u62CD\u731B\u6572\u3001\u4F11\u6B62\u7B26\u6025\u5239\uFF0C\u628A\u8D76\u4E0B\u73EDPPT\u786C\u751F\u751F\u6572\u6210\u4E86\u94A2\u7434\u534F\u594F\u66F2\uFF01");
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.keyBounce > 0) this.keyBounce = Math.max(0, this.keyBounce - dt * 7);
      if (this.bsodTimer > 0) this.bsodTimer = Math.max(0, this.bsodTimer - dt);
      const elapsedBeats = ctx.beat.beat - this.baseBeat;
      if (elapsedBeats > 48) {
        ctx.beat.suppressGroove = false;
        ctx.fail("\u8FC7\u4E86 48 \u62CD\u672B\u73ED\u8F66\u53D1\u8F66\u65F6\u95F4\uFF0CPPT \u8FD8\u6CA1\u6572\u6EE1 100%\uFF0C\u88AB\u8FEB\u7559\u4E0B\u6765\u52A0\u73ED\uFF01");
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const cf = this.getCycleFloat(ctx);
      const isPreWarn = cf >= 6 && cf < 8;
      const isFrozen = cf >= 8 && cf < 11;
      g.fillStyle = isFrozen ? "#FEE2E2" : "#EFF6FF";
      g.fillRect(0, 0, ctx.width, ctx.height);
      const beatInBar = Math.floor(cf) % 4;
      const labels = isFrozen ? ["1\xB7\u{1F92B}\u505C\u624B!", "2\xB7\u{1F92B}\u505C\u624B!", "3\xB7\u{1F92B}\u505C\u624B!", "4\xB7\u53EE!\u6062\u590D"] : isPreWarn ? ["1\xB7\u6572\u266A", "2\xB7\u6572\u266A", "3\xB7\u26A0\uFE0F\u9884\u8B66!", "4\xB7\u26A0\uFE0F\u6025\u5239!"] : ["1\xB7\u8E29\u62CD\u6572\u266A", "2\xB7\u8E29\u62CD\u6572\u266A", "3\xB7\u8E29\u62CD\u6572\u266A", "4\xB7\u8E29\u62CD\u6572\u266A"];
      drawBeatCueBar(g, cx, 122, labels, beatInBar, pulse, isFrozen ? beatInBar : -1);
      const beatsLeft = Math.max(0, 48 - Math.max(0, ctx.beat.beat - this.baseBeat));
      drawCard(g, 64, 154, ctx.width - 128, 32, 12, beatsLeft < 12 ? "#EF4444" : "#1E293B", 2, 2.5);
      g.fillStyle = "#FFFFFF";
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(`\u23F0 \u8DDD\u4E0B\u73ED\u6253\u5361\u8FD8\u5269 ${Math.ceil(beatsLeft)} \u62CD`, cx, 170);
      this.renderLaptopScreen(ctx, g, isPreWarn, isFrozen, cf);
      this.renderKeyboard(ctx, g, isFrozen, pulse);
    }
    renderLaptopScreen(ctx, g, isPreWarn, isFrozen, cf) {
      const sx = 28;
      const sy = 200;
      const sw = ctx.width - 56;
      const sh = 262;
      const cx = ctx.width / 2;
      drawCard(g, sx, sy, sw, sh, 18, "#0F172A", 6, 3.5);
      roundRectPath(g, sx + 10, sy + 10, sw - 20, sh - 24, 12);
      g.save();
      g.clip();
      if (this.bsodTimer > 0) {
        g.fillStyle = "#0078D7";
        g.fillRect(sx, sy, sw, sh);
        g.fillStyle = "#FFFFFF";
        g.font = "900 52px sans-serif";
        g.textAlign = "left";
        g.fillText(":(", sx + 30, sy + 85);
        g.font = 'bold 15px "PingFang SC", sans-serif';
        g.fillText("\u4F11\u6B62\u7B26\u671F\u95F4\u624B\u8D31\u6572\u51FB\uFF0CPPT \u5D29\u4E86\uFF01", sx + 30, sy + 135);
      } else {
        g.fillStyle = isPreWarn ? "#FEF08A" : "#FFFFFF";
        g.fillRect(sx, sy, sw, sh);
        g.fillStyle = isFrozen ? "#E11D48" : "#EA580C";
        g.fillRect(sx, sy, sw, 34);
        g.fillStyle = "#FFFFFF";
        g.font = 'bold 12px "PingFang SC", sans-serif';
        g.textAlign = "left";
        g.fillText(
          isFrozen ? "\u{1F92B} \u4F11\u6B62\u7B26 3 \u62CD (\u672A\u54CD\u5E94) - \u522B\u78B0\u5C4F\u5E55\uFF01" : "\u{1F4CA} \u7EC8\u7248_\u8E29\u70B9\u4EA4\u54CD\u7248_v99.pptx",
          sx + 18,
          sy + 24
        );
        const slideIdx = Math.min(
          PPT_SLIDES.length - 1,
          Math.floor(this.pptProgress / 100 * PPT_SLIDES.length)
        );
        g.fillStyle = INK;
        g.font = '900 15px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.fillText(PPT_SLIDES[slideIdx], cx, sy + 72);
        drawOutlinedText(
          g,
          `\u5DF2\u5B8C\u6210 ${Math.floor(this.pptProgress)}%`,
          cx,
          sy + 122,
          '900 32px "PingFang SC", sans-serif',
          "#3A86FF",
          5
        );
        if (isPreWarn) {
          drawCard(g, sx + 22, sy + 162, sw - 44, 54, 14, "#F59E0B", 3, 3);
          drawOutlinedText(
            g,
            `\u26A0\uFE0F \u561F\u2014\u561F\u2014\uFF01\u8FD8\u6709 ${Math.ceil(8 - cf)} \u62CD\u8FDB\u5165\u4F11\u6B62\u7B26\uFF01`,
            cx,
            sy + 189,
            '900 14.5px "PingFang SC", sans-serif',
            "#FFFFFF",
            4
          );
        }
        if (isFrozen) {
          g.fillStyle = "rgba(255, 255, 255, 0.88)";
          g.fillRect(sx, sy + 34, sw, sh - 34);
          drawCard(g, sx + 24, sy + 64, sw - 48, 145, 16, "#FFF1F2", 4, 3.5);
          g.save();
          g.translate(cx, sy + 108);
          g.rotate(cf * 5);
          g.beginPath();
          g.arc(0, 0, 20, 0, Math.PI * 1.45);
          g.lineWidth = 5.5;
          g.strokeStyle = "#0284C7";
          g.lineCap = "round";
          g.stroke();
          g.restore();
          drawOutlinedText(
            g,
            `\u{1F92B} \u4F11\u6B62\u7B26\uFF01\u9ED8\u6570 ${Math.max(1, Math.ceil(11 - cf))} \u62CD\u522B\u70B9\uFF01`,
            cx,
            sy + 160,
            '900 17px "PingFang SC", sans-serif',
            "#E11D48",
            4.5
          );
        }
      }
      g.restore();
    }
    renderKeyboard(ctx, g, isFrozen, pulse) {
      const kx = 30;
      const ky = 492 + this.keyBounce * 6 - pulse * 3;
      const kw = ctx.width - 60;
      const kh = 242;
      const cx = ctx.width / 2;
      drawCard(g, kx, ky, kw, kh, 24, isFrozen ? "#FECDD3" : "#DBEAFE", 6, 3.5);
      const labels = ["\u549A", "\u54D2", "\u549A", "\u54D2", "\u95ED\u73AF", "\u6293\u624B"];
      labels.forEach((txt, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const bx = kx + 20 + col * 102;
        const by = ky + 22 + row * 68;
        drawCard(g, bx, by, 86, 52, 12, "#FFFFFF", 4, 2.5);
        g.fillStyle = INK;
        g.font = '900 15px "PingFang SC", sans-serif';
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(txt, bx + 43, by + 26);
      });
      drawCard(g, kx + 24, ky + 166, kw - 48, 54, 16, isFrozen ? "#E11D48" : "#3A86FF", 4, 3);
      drawOutlinedText(
        g,
        isFrozen ? "\u{1F6AB} \u4F11\u6B62\u7B26\u9759\u97F3\u4E2D\uFF01\u4E25\u7981\u6309\u952E\uFF01" : "\u{1F3B5} \u8E29\u7740\u8FDB\u884C\u66F2\u9F13\u70B9\u8FDE\u6572\u5C4F\u5E55 / \u7A7A\u683C\uFF01",
        cx,
        ky + 193,
        '900 14.5px "PingFang SC", sans-serif',
        "#FFFFFF",
        4
      );
    }
  };

  // src/levels/Level6MonkeyClock.ts
  var Level6MonkeyClock = class {
    constructor() {
      this.meta = {
        id: 6,
        title: "\u593A\u547D\u6253\u5361\u949F",
        subtitle: "\u81F4\u656C\u65CB\u8F6C\u65F6\u949F\uFF1A\u4E24\u62CD\u4E00\u6253\u5361\uFF0C\u542C\u201C\u6025\u6025\u201D\u6253\u53CD\u62CD\u53CC\u8FDE\uFF01",
        promptText: "\u8DDF\u949F\u6253\u5361\uFF01",
        controlHint: "\u5E38\u89C4\uFF1A\u6EF4-\u3010\u556A!\u3011\u4E24\u62CD\u4E00\u6B21\uFF1B\u542C\u201C\u6025-\u6025!\u201D\u7ACB\u523B\u6253\u3010\u556A-\u556A!\u3011\u53CC\u8FDE",
        archetype: "\u65CB\u8F6C\u65F6\u949F\u53CD\u62CD",
        bpm: 120,
        groove: "clock",
        accentColor: "#8B5CF6",
        bgTint: "#EDE9FE",
        icon: "\u23F0",
        maxMistakes: 3
      };
      this.targets = [];
      this.baseBeat = 0;
      this.hitCount = 0;
      this.totalRequired = 12;
      this.cameraRot = 0;
      this.slapFlash = 0;
    }
    onEnter(ctx) {
      this.hitCount = 0;
      this.cameraRot = 0;
      this.slapFlash = 0;
      ctx.setProgress(0);
      const raw = Math.ceil(ctx.beat.beat);
      this.baseBeat = raw % 2 === 0 ? raw : raw + 1;
      this.buildClockChart(this.baseBeat);
      this.totalRequired = this.targets.length;
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        for (const t of this.targets) {
          if (t.kind === "OFFBEAT_1") {
            if (b === t.beat - 1) {
              ctx.audio.playKiKiCue(false);
              ctx.juice.popup(ctx.width / 2, 200, "\u26A1 \u6025-\u6025\uFF01(\u51C6\u5907\u53CC\u8FDE\u62CD!)", "#D946EF", 1.05);
            } else if (b === t.beat - 0.5) {
              ctx.audio.playKiKiCue(true);
            }
          }
        }
      });
    }
    /**
     * 编排一段原汁原味的《猴子时钟》谱面：
     * 滴 - 啪(2) - 滴 - 啪(4) - 滴 - 啪(6) - [奇-奇!] - 啪(8)-啪(8.5) - 滴 - 啪(10) ...
     */
    buildClockChart(base) {
      this.targets = [];
      const doubleBeats = /* @__PURE__ */ new Set([8, 14, 20]);
      let slotCursor = 1;
      for (let offset = 2; offset <= 22; offset += 2) {
        const b = base + offset;
        if (doubleBeats.has(offset)) {
          this.targets.push({
            beat: b,
            slotStep: slotCursor,
            kind: "OFFBEAT_1",
            state: "PENDING"
          });
          this.targets.push({
            beat: b + 0.5,
            slotStep: slotCursor + 0.5,
            kind: "OFFBEAT_2",
            state: "PENDING"
          });
        } else {
          this.targets.push({
            beat: b,
            slotStep: slotCursor,
            kind: "NORMAL",
            state: "PENDING"
          });
        }
        slotCursor += 1;
      }
    }
    onPointerDown(ctx) {
      this.slapFlash = 0.22;
      ctx.audio.playTap(1.15);
      let bestTarget = null;
      let bestAbs = Infinity;
      for (const t of this.targets) {
        if (t.state !== "PENDING") continue;
        const diff = Math.abs(ctx.beat.beat - t.beat);
        if (diff < bestAbs) {
          bestAbs = diff;
          bestTarget = t;
        }
      }
      if (!bestTarget) return;
      const { result } = ctx.beat.judge(bestTarget.beat, 0.24, 0.37);
      if (result !== "MISS") {
        bestTarget.state = "HIT";
        this.hitCount += 1;
        const isOffbeat = bestTarget.kind !== "NORMAL";
        const isPerfect = result === "PERFECT";
        ctx.audio.playSlap(false);
        ctx.juice.hitstop(isOffbeat ? 0.03 : 0.045);
        ctx.juice.shake(isPerfect ? 7 : 4);
        const pos = this.getSlotScreenPos(ctx, bestTarget.slotStep);
        ctx.juice.burst(
          pos.x,
          pos.y,
          isOffbeat ? "#E879F9" : "#FFBE0B",
          14,
          220,
          "star"
        );
        ctx.addCombo(
          isOffbeat ? bestTarget.kind === "OFFBEAT_2" ? "\u26A1 \u53CD\u62CD\u53CC\u8FDE PERFECT!!" : "\u26A1 \u6025\u4EF6\u8FDE\u51FB!" : isPerfect ? "\u23F0 \u51C6\u70B9\u6253\u5361!!" : "\u{1F44F} \u8E29\u70B9\u6253\u5361!",
          ctx.width / 2,
          235,
          isOffbeat ? "#D946EF" : "#FFBE0B"
        );
        ctx.setProgress(Math.min(1, this.hitCount / this.totalRequired));
      } else if (ctx.beat.beat < bestTarget.beat - 0.37) {
        ctx.resetCombo();
        ctx.juice.popup(ctx.width / 2, 240, "\u62A2\u62CD\u5566\uFF01\u7B49\u6307\u9488\u6307\u5230\u5934\u9876\uFF01", "#94A3B8", 0.9);
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.slapFlash > 0) this.slapFlash = Math.max(0, this.slapFlash - dt);
      const b = ctx.beat.beat;
      const relBeat = Math.max(0, b - this.baseBeat);
      if (relBeat > 7) {
        const targetRot = Math.sin((relBeat - 7) * 0.35) * 0.58 - (relBeat - 7) * 0.06;
        this.cameraRot += (targetRot - this.cameraRot) * Math.min(1, dt * 3.5);
      }
      for (const t of this.targets) {
        if (t.state === "PENDING" && b > t.beat + 0.38) {
          t.state = "MISSED";
          const dead = ctx.damage(
            t.kind === "NORMAL" ? "\u79D2\u9488\u6307\u5230\u5DE5\u4F4D\u6CA1\u6309\u6253\u5361\uFF0C09:00:01 \u8FDF\u5230\u4E00\u79D2\u5168\u52E4\u5956\u98DE\u4E86\uFF01" : "\u7D2B\u7C89\u6025\u4EF6\u5C0F\u4EBA\u558A\u4E86\u201C\u6025-\u6025\uFF01\u201D\u6CA1\u8DDF\u4E0A\u53CD\u62CD\u53CC\u8FDE\u51FB\uFF0C\u8003\u52E4\u673A\u5192\u70DF\u4E86\uFF01",
            t.kind === "NORMAL" ? "\u23F0 \u6F0F\u62CD\u8FDF\u5230! -1\u2764\uFE0F" : "\u26A1 \u6F0F\u4E86\u53CD\u62CD\u53CC\u8FDE!",
            ctx.width / 2,
            245
          );
          if (dead) return;
        }
      }
      const lastTarget = this.targets[this.targets.length - 1];
      if (lastTarget && b > lastTarget.beat + 1) {
        ctx.win("\u4EBA\u4F53\u539F\u5B50\u949F\xB7\u8E29\u70B9\u6253\u5361\u738B", "\u54EA\u6015\u8868\u76D8\u5929\u65CB\u5730\u8F6C\u3001\u53CD\u62CD\u6025\u4EF6\u4E71\u5165\uFF0C\u4F60\u4E5F\u80FD\u95ED\u773C\u5361\u51C6\u6BCF\u4E00\u79D2\uFF01");
      }
    }
    getHandAngle(beat) {
      const steps = (beat - this.baseBeat) / 2;
      return -Math.PI / 2 + steps * (Math.PI * 2 / 12);
    }
    getSlotScreenPos(ctx, slotStep) {
      const cx = ctx.width / 2;
      const cy = 485;
      const r = 136;
      const angle = -Math.PI / 2 + slotStep * (Math.PI * 2 / 12) + this.cameraRot;
      return {
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r
      };
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const cy = 485;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const grad = g.createRadialGradient(cx, cy, 30, cx, cy, 440);
      grad.addColorStop(0, "#FAF5FF");
      grad.addColorStop(1, "#DDD6FE");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      for (let ring = 1; ring <= 3; ring++) {
        g.beginPath();
        g.arc(cx, cy, 90 * ring + pulse * 10, 0, Math.PI * 2);
        g.strokeStyle = "rgba(139, 92, 246, 0.12)";
        g.lineWidth = 3;
        g.stroke();
      }
      const nextPending = this.targets.find((t) => t.state === "PENDING");
      const isNextOffbeat = nextPending && nextPending.kind !== "NORMAL";
      drawCard(
        g,
        28,
        114,
        ctx.width - 56,
        54,
        16,
        isNextOffbeat ? "#FAE8FF" : "#FFFFFF",
        3,
        2.8
      );
      g.fillStyle = isNextOffbeat ? "#A21CAF" : INK;
      g.font = '900 14px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(
        isNextOffbeat ? "\u26A1 \u7D2B\u7C89\u6025\u4EF6\u51FA\u73B0\uFF01\u542C\u201C\u6025-\u6025\u201D\u6253\u3010\u556A-\u556A\u3011\u53CD\u62CD\u53CC\u8FDE\uFF01" : "\u23F0 \u8DDF\u7740\u949F\u6446\uFF1A\u6EF4(\u9884\u5907) \u2014 \u3010\u556A!(\u6B63\u62CD\u51FB\u638C\u6253\u5361)\u3011",
        cx,
        141
      );
      g.save();
      const zoom = (Math.abs(this.cameraRot) > 0.08 ? 1.05 : 1) + pulse * 0.025;
      g.translate(cx, cy);
      g.scale(zoom, zoom);
      g.rotate(this.cameraRot);
      g.beginPath();
      g.arc(0, 6, 166, 0, Math.PI * 2);
      g.fillStyle = INK;
      g.fill();
      g.beginPath();
      g.arc(0, 0, 166, 0, Math.PI * 2);
      g.fillStyle = "#FFBE0B";
      g.fill();
      g.lineWidth = 4;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 148, 0, Math.PI * 2);
      g.fillStyle = "#FFFDF7";
      g.fill();
      g.lineWidth = 3;
      g.stroke();
      drawCard(g, -54, -56, 108, 30, 10, "#1E1E2C", 0, 0);
      g.fillStyle = "#06D6A0";
      g.font = "900 14px monospace";
      g.textAlign = "center";
      g.fillText("08:59:59", 0, -40);
      for (let s = 0; s < 12; s++) {
        const ang = -Math.PI / 2 + s * Math.PI * 2 / 12;
        const sx = Math.cos(ang) * 124;
        const sy = Math.sin(ang) * 124;
        g.beginPath();
        g.arc(sx, sy, 9, 0, Math.PI * 2);
        g.fillStyle = "#E2E8F0";
        g.fill();
        g.lineWidth = 2;
        g.strokeStyle = "#94A3B8";
        g.stroke();
      }
      for (const t of this.targets) {
        if (t.beat < b - 2.2 || t.beat > b + 6.5) continue;
        const ang = -Math.PI / 2 + t.slotStep * Math.PI * 2 / 12;
        const r = t.kind === "OFFBEAT_2" ? 124 : 124;
        const mx = Math.cos(ang) * r;
        const my = Math.sin(ang) * r;
        this.drawClockWorkerNode(g, mx, my, t, b, pulse);
      }
      const handAngle = this.getHandAngle(b);
      g.save();
      g.rotate(handAngle);
      drawCard(g, -28, -7, 28, 14, 6, "#EF476F", 0, 2.5);
      drawCard(g, 0, -6, 114, 12, 6, this.slapFlash > 0 ? "#06D6A0" : "#EF476F", 0, 2.8);
      g.beginPath();
      g.arc(124, 0, this.slapFlash > 0 ? 22 : 17, 0, Math.PI * 2);
      g.fillStyle = this.slapFlash > 0 ? "rgba(6, 214, 160, 0.45)" : "rgba(255, 190, 11, 0.28)";
      g.fill();
      g.lineWidth = 3.5;
      g.strokeStyle = this.slapFlash > 0 ? "#059669" : "#FB5607";
      g.stroke();
      g.restore();
      g.beginPath();
      g.arc(0, 0, 15, 0, Math.PI * 2);
      g.fillStyle = "#7209B7";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
      drawCard(g, 44, 756, ctx.width - 88, 46, 15, "#2B193D", 4, 3);
      g.fillStyle = "#FFD166";
      g.font = '900 14px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(`\u{1F3B5} \u5DF2\u51C6\u70B9\u6253\u5361\uFF1A${this.hitCount} / ${this.totalRequired} \u4EBA`, cx, 779);
    }
    drawClockWorkerNode(g, x, y, t, currentBeat, pulse) {
      const isOff = t.kind !== "NORMAL";
      const isReady = t.state === "PENDING" && Math.abs(currentBeat - t.beat) < 0.45;
      g.save();
      g.translate(x, y);
      g.rotate(-this.cameraRot);
      const popScale = t.state === "HIT" ? 1.18 : isReady ? 1.12 + pulse * 0.12 : 0.96 + pulse * 0.05;
      g.scale(popScale, popScale);
      const radius = isOff ? 17 : 20;
      g.beginPath();
      g.arc(0, 0, radius, 0, Math.PI * 2);
      g.fillStyle = t.state === "HIT" ? "#06D6A0" : t.state === "MISSED" ? "#94A3B8" : isOff ? "#D946EF" : "#3A86FF";
      g.fill();
      g.lineWidth = 2.8;
      g.strokeStyle = INK;
      g.stroke();
      g.font = isOff ? "14px sans-serif" : "16px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      const icon = t.state === "HIT" ? "\u{1F64C}" : t.state === "MISSED" ? "\u{1F62D}" : isOff ? "\u26A1" : "\u{1F64B}";
      g.fillText(icon, 0, 1);
      g.restore();
    }
  };

  // src/levels/Level7CanteenAuntie.ts
  var Level7CanteenAuntie = class {
    constructor() {
      this.meta = {
        id: 7,
        title: "\u98DF\u5802\u6296\u52FA\u59E8",
        subtitle: "\u542C\u5927\u5988\u6296\u52FA\u8282\u594F\uFF0C\u590D\u523B\u5361\u62CD\u628A\u6296\u6389\u7684\u7EA2\u70E7\u8089\u5168\u63A5\u4F4F",
        promptText: "\u542C\u97F3\u63A5\u8089\uFF01",
        controlHint: "\u5355\u8089\uFF1A\u6765(1)-\u54AF(2)-\u3010\u63A5!(3)\u3011\uFF1B\u4E09\u8FDE\u6296\u52FA\uFF1A\u542C\u6296-\u6296-\u6296\u8DDF\u6253\u3010\u556A-\u556A-\u556A\u3011",
        archetype: "\u542C\u97F3\u547C\u5E94\u63A5\u7269",
        bpm: 118,
        groove: "funk",
        accentColor: "#EA580C",
        bgTint: "#FFEDD5",
        icon: "\u{1F356}",
        maxMistakes: 3
      };
      this.phraseList = [
        "SINGLE_MEAT",
        "SINGLE_MEAT",
        "TRIPLE_SHAKE",
        "SINGLE_MEAT",
        "TRIPLE_SHAKE",
        "TRIPLE_SHAKE"
      ];
      this.phraseIdx = 0;
      this.phraseStartBeat = 0;
      this.currentPattern = "SINGLE_MEAT";
      this.meats = [];
      this.caughtTotal = 0;
      this.requiredTotal = 12;
      // 3个单肉(3) + 3组三连(9) = 12块肉！
      this.plateAnim = 0;
      this.spoonShake = 0;
    }
    onEnter(ctx) {
      this.phraseIdx = 0;
      this.caughtTotal = 0;
      this.plateAnim = 0;
      this.spoonShake = 0;
      ctx.setProgress(0);
      const start = Math.ceil(ctx.beat.beat);
      this.setupPhrase(start, this.phraseList[0]);
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        const rel = b - this.phraseStartBeat;
        if (this.currentPattern === "SINGLE_MEAT") {
          if (rel === 0) {
            ctx.audio.playCuePip(523.25, 0.22);
            this.spoonShake = 0.2;
          } else if (rel === 1) {
            ctx.audio.playCuePip(659.25, 0.24);
            this.spoonShake = 0.35;
          }
        } else {
          if (rel === 0 || rel === 0.5 || rel === 1) {
            ctx.audio.playKiKiCue(rel > 0);
            this.spoonShake = 0.3;
          }
        }
      });
    }
    setupPhrase(startBeat, pattern) {
      this.phraseStartBeat = startBeat;
      this.currentPattern = pattern;
      if (pattern === "SINGLE_MEAT") {
        this.meats = [
          {
            launchBeat: startBeat + 1,
            catchBeat: startBeat + 2,
            label: "\u{1F969}\u5927\u5757\u7EA2\u70E7\u8089",
            state: "PENDING"
          }
        ];
      } else {
        this.meats = [
          { launchBeat: startBeat + 0, catchBeat: startBeat + 2, label: "\u{1F9C6}\u4E381", state: "PENDING" },
          { launchBeat: startBeat + 0.5, catchBeat: startBeat + 2.5, label: "\u{1F9C6}\u4E382", state: "PENDING" },
          { launchBeat: startBeat + 1, catchBeat: startBeat + 3, label: "\u{1F9C6}\u4E383", state: "PENDING" }
        ];
      }
    }
    onPointerDown(ctx) {
      this.plateAnim = 0.25;
      ctx.audio.playTap(1.1);
      let best = null;
      let bestDiff = Infinity;
      for (const m of this.meats) {
        if (m.state !== "PENDING") continue;
        const d = Math.abs(ctx.beat.beat - m.catchBeat);
        if (d < bestDiff) {
          bestDiff = d;
          best = m;
        }
      }
      if (!best) return;
      const { result } = ctx.beat.judge(best.catchBeat, 0.24, 0.38);
      if (result !== "MISS") {
        best.state = "CAUGHT";
        this.caughtTotal += 1;
        ctx.audio.playCoin();
        ctx.juice.hitstop(0.035);
        ctx.juice.shake(5);
        ctx.juice.burst(ctx.width / 2, 595, "#F59E0B", 12, 200, "star");
        ctx.addCombo(
          this.currentPattern === "TRIPLE_SHAKE" ? "\u{1F9C6} \u53CD\u6296\u52FA\u795E\u63A5!!" : result === "PERFECT" ? "\u{1F969} \u7A33\u63A5\u5927\u5757\u7EA2\u70E7\u8089!" : "\u{1F35B} \u63A5\u8FDB\u76D8\u91CC!",
          ctx.width / 2,
          510,
          "#EA580C"
        );
        ctx.setProgress(Math.min(1, this.caughtTotal / this.requiredTotal));
      } else if (ctx.beat.beat < best.catchBeat - 0.38) {
        ctx.juice.popup(ctx.width / 2, 520, "\u7AEF\u76D8\u592A\u65E9\uFF01\u542C\u51C6\u8282\u594F\u518D\u4F38\u76D8\uFF01", "#94A3B8", 0.9);
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.plateAnim > 0) this.plateAnim = Math.max(0, this.plateAnim - dt);
      if (this.spoonShake > 0) this.spoonShake = Math.max(0, this.spoonShake - dt);
      const b = ctx.beat.beat;
      for (const m of this.meats) {
        if (m.state === "PENDING" && b > m.catchBeat + 0.39) {
          m.state = "DROPPED";
          const dead = ctx.damage(
            "\u6CA1\u8E29\u51C6\u5927\u5988\u6296\u52FA\u7684\u8282\u62CD\uFF0C\u5230\u5634\u7684\u5927\u5757\u7EA2\u70E7\u8089\u556A\u53FD\u6389\u56DE\u83DC\u76C6\u91CC\u4E86\uFF0C\u7897\u91CC\u53EA\u5269\u4E24\u6839\u9752\u83DC\uFF01",
            "\u{1F62D} \u8089\u88AB\u5927\u5988\u6296\u6389\u5566! -1\u2764\uFE0F",
            ctx.width / 2,
            535
          );
          if (dead) return;
        }
      }
      if (b >= this.phraseStartBeat + 4) {
        this.phraseIdx += 1;
        if (this.phraseIdx >= this.phraseList.length || this.caughtTotal >= this.requiredTotal) {
          ctx.win("\u98DF\u5802\u9B3C\u89C1\u6101\xB7\u63A5\u8089\u4ED9\u4EBA", "\u4EFB\u51ED\u5927\u5988\u5E15\u91D1\u68EE\u516B\u500D\u6296\u52FA\uFF0C\u8FDE\u4E00\u6EF4\u7EA2\u70E7\u8089\u6C64\u6C41\u90FD\u6CA1\u6F0F\u51FA\u4F60\u7684\u9910\u76D8\uFF01");
          return;
        }
        this.setupPhrase(this.phraseStartBeat + 4, this.phraseList[this.phraseIdx]);
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const rel = b - this.phraseStartBeat;
      const grad = g.createLinearGradient(0, 0, 0, ctx.height);
      grad.addColorStop(0, "#FFFBEB");
      grad.addColorStop(1, "#FED7AA");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
      const labels = this.currentPattern === "TRIPLE_SHAKE" ? ["1\xB7\u6296-\u6296!", "2\xB7\u6296!(\u98DE)", "3\xB7\u556A-\u556A!", "4\xB7\u556A!(\u4E09\u8FDE)"] : ["1\xB7\u6765\u2014", "2\xB7\u54AF\u2014(\u629B)", "3\xB7\u3010\u63A5\u8089!\u3011", "4\xB7\u771F\u9999~"];
      drawBeatCueBar(
        g,
        cx,
        122,
        labels,
        activeBeat,
        pulse,
        this.currentPattern === "TRIPLE_SHAKE" ? 2 : 2
      );
      this.renderAuntieWindow(ctx, g, pulse);
      for (let i = 0; i < this.meats.length; i++) {
        const m = this.meats[i];
        if (m.state !== "PENDING") continue;
        if (b < m.launchBeat) continue;
        const dur = Math.max(0.5, m.catchBeat - m.launchBeat);
        const t = (b - m.launchBeat) / dur;
        const startX = cx + 38;
        const startY = 278;
        const targetX = cx + (i - (this.meats.length - 1) / 2) * 32;
        const targetY = 595;
        const x = startX + (targetX - startX) * t;
        const y = startY + (targetY - startY) * t - Math.sin(Math.min(1.1, t) * Math.PI) * 75;
        g.save();
        g.translate(x, y);
        g.rotate(t * 4);
        g.font = "38px sans-serif";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(this.currentPattern === "TRIPLE_SHAKE" ? "\u{1F9C6}" : "\u{1F969}", 0, 0);
        g.restore();
      }
      this.renderLunchTray(ctx, g, pulse);
      g.fillStyle = "#7C2D12";
      g.font = '900 13.5px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(`\u{1F35B} \u9910\u76D8\u5DF2\u62A2\u6551\u7EA2\u70E7\u8089\uFF1A${this.caughtTotal} / ${this.requiredTotal} \u5757`, cx, 792);
    }
    renderAuntieWindow(ctx, g, pulse) {
      const cx = ctx.width / 2;
      drawCard(g, 28, 162, ctx.width - 56, 175, 20, "#FFFFFF", 5, 3.2);
      drawCard(g, 42, 172, ctx.width - 84, 30, 10, "#EA580C", 0, 0);
      g.fillStyle = "#FFFFFF";
      g.font = '900 13px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("\u{1F3EA} \u5E15\u91D1\u68EE\u91D1\u724C\u6253\u996D\u7A97\u53E3 \xB7 \u674E\u963F\u59E8", cx, 187);
      g.save();
      g.translate(cx - 32, 265 + pulse * 4);
      g.beginPath();
      g.arc(0, -26, 24, Math.PI, 0);
      g.fillStyle = "#F8FAFC";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.beginPath();
      g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fillStyle = "#FED7AA";
      g.fill();
      g.stroke();
      drawCard(g, -20, 2, 40, 20, 8, "#FFFFFF", 0, 2.5);
      g.restore();
      g.save();
      const jitter = this.spoonShake > 0 ? Math.sin(performance.now() * 0.12) * 10 : 0;
      g.translate(cx + 42 + jitter, 276 - jitter * 0.5);
      g.rotate(-0.2 + (this.spoonShake > 0 ? 0.25 : 0));
      drawCard(g, -46, -6, 52, 12, 5, "#94A3B8", 0, 2.8);
      g.beginPath();
      g.arc(16, 0, 24, 0, Math.PI);
      g.fillStyle = "#64748B";
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = INK;
      g.stroke();
      g.restore();
    }
    renderLunchTray(ctx, g, pulse) {
      const cx = ctx.width / 2;
      const ty = 610 - (this.plateAnim > 0 ? 14 : 0) + pulse * 3;
      g.beginPath();
      g.ellipse(cx, ty - 14, 96, 30, 0, 0, Math.PI * 2);
      g.fillStyle = this.plateAnim > 0 ? "rgba(6, 214, 160, 0.35)" : "rgba(245, 158, 11, 0.18)";
      g.fill();
      g.setLineDash([8, 5]);
      g.lineWidth = 3;
      g.strokeStyle = this.plateAnim > 0 ? "#059669" : "#D97706";
      g.stroke();
      g.setLineDash([]);
      drawCard(g, cx - 115, ty, 230, 82, 20, "#E2E8F0", 6, 3.5);
      drawCard(g, cx - 102, ty + 10, 204, 62, 14, "#CBD5E1", 0, 2.5);
      const visibleMeats = Math.min(8, this.caughtTotal);
      g.font = "24px sans-serif";
      g.textAlign = "center";
      for (let i = 0; i < visibleMeats; i++) {
        const mx = cx - 72 + i % 4 * 48;
        const my = ty + 32 + Math.floor(i / 4) * 20;
        g.fillText(i % 2 === 0 ? "\u{1F969}" : "\u{1F9C6}", mx, my);
      }
      drawOutlinedText(
        g,
        "\u{1F446} \u5361\u62CD\u70B9\u5C4F\u5E55\u4E3E\u76D8\u63A5\u8089\uFF01",
        cx,
        ty + 112,
        '900 15px "PingFang SC", sans-serif',
        "#EA580C",
        4
      );
    }
  };

  // src/levels/Level8RooftopLaundry.ts
  var Level8RooftopLaundry = class {
    constructor() {
      this.meta = {
        id: 8,
        title: "\u5929\u53F0\u667E\u8863\u5939",
        subtitle: "\u7B2C4\u62CD\u5939\u4F4F\u5439\u6765\u7684\u8863\u670D\uFF0C\u98DE\u6765\u8001\u677F\u5047\u53D1\u6309\u4F4F\u62A4\u5934",
        promptText: "\u8E29\u62CD\u667E\u8863\uFF01",
        controlHint: "\u8863\u670D\u7B2C\u30104\u3011\u62CD\u70B9\u5939\u5B50\uFF1B\u53CC\u889C\u6253\u53CC\u8FDE\uFF1B\u8001\u677F\u5047\u53D1\u3010\u957F\u6309\u6342\u5934\u3011\uFF01",
        archetype: "\u6D41\u6C34\u7EBF+\u957F\u6309\u5206\u6D41",
        bpm: 120,
        groove: "stealth",
        accentColor: "#0284C7",
        bgTint: "#E0F2FE",
        icon: "\u{1F455}",
        maxMistakes: 3
      };
      this.plan = [
        "SHIRT_SINGLE",
        "SHIRT_SINGLE",
        "SOCKS_DOUBLE",
        "BOSS_WIG_HOLD",
        "SHIRT_SINGLE",
        "SOCKS_DOUBLE",
        "BOSS_WIG_HOLD"
      ];
      this.waveIdx = 0;
      this.clearedWaves = 0;
      this.clipSnapAnim = 0;
    }
    onEnter(ctx) {
      this.waveIdx = 0;
      this.clearedWaves = 0;
      this.clipSnapAnim = 0;
      ctx.setProgress(0);
      const start = Math.ceil(ctx.beat.beat);
      this.setupWave(start, this.plan[0]);
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        const rel = b - this.wave.startBeat;
        if (this.wave.kind === "SHIRT_SINGLE") {
          if (rel === 0 || rel === 1 || rel === 2) {
            ctx.audio.playCuePip(587.33 + rel * 110, 0.18);
          }
        } else if (this.wave.kind === "SOCKS_DOUBLE") {
          if (rel === 1.5) ctx.audio.playKiKiCue(false);
          else if (rel === 2) ctx.audio.playKiKiCue(true);
        } else if (this.wave.kind === "BOSS_WIG_HOLD") {
          if (rel === 1 || rel === 2) {
            ctx.audio.playWarning();
          }
        }
      });
    }
    setupWave(startBeat, kind) {
      if (kind === "SHIRT_SINGLE") {
        this.wave = {
          kind,
          startBeat,
          targets: [{ beat: startBeat + 3, done: false }],
          holdChecked: false
        };
      } else if (kind === "SOCKS_DOUBLE") {
        this.wave = {
          kind,
          startBeat,
          targets: [
            { beat: startBeat + 2.5, done: false },
            { beat: startBeat + 3, done: false }
          ],
          holdChecked: false
        };
      } else {
        this.wave = {
          kind,
          startBeat,
          targets: [],
          holdChecked: false
        };
      }
    }
    onPointerDown(ctx) {
      if (this.wave.kind === "BOSS_WIG_HOLD") {
        ctx.audio.playTap(0.9);
        return;
      }
      this.clipSnapAnim = 0.25;
      ctx.audio.playTap(1.3);
      const pending = this.wave.targets.find((t) => !t.done);
      if (!pending) return;
      const { result } = ctx.beat.judge(pending.beat, 0.25, 0.39);
      if (result !== "MISS") {
        pending.done = true;
        ctx.juice.hitstop(0.035);
        ctx.juice.shake(6);
        ctx.juice.burst(ctx.width / 2, 395, "#38BDF8", 14, 210, "star");
        ctx.addCombo(
          this.wave.kind === "SOCKS_DOUBLE" ? "\u{1F9E6} \u53CC\u889C\u8FDE\u5939!!" : "\u{1F455} \u5494\u5693\u5939\u7A33!",
          ctx.width / 2,
          320,
          "#0284C7"
        );
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.clipSnapAnim > 0) this.clipSnapAnim = Math.max(0, this.clipSnapAnim - dt);
      const b = ctx.beat.beat;
      const rel = b - this.wave.startBeat;
      if (this.wave.kind === "BOSS_WIG_HOLD") {
        if (!this.wave.holdChecked && rel >= 3.05) {
          this.wave.holdChecked = true;
          if (ctx.isPointerHeld) {
            ctx.audio.playCoin();
            ctx.juice.burst(ctx.width / 2, 560, "#10B981", 16, 220, "circle");
            ctx.addCombo("\u{1F3A9} \u6210\u529F\u6309\u4F4F\u62A4\u4F4F\u8001\u677F\u5047\u53D1!", ctx.width / 2, 470, "#059669");
          } else {
            const dead = ctx.damage(
              "\u72C2\u98CE\u5439\u6765\u8001\u677F\u4E24\u4E07\u5757\u5B9A\u5236\u7684\u5047\u53D1\uFF0C\u4F60\u6CA1\u6309\u4F4F\u62A4\u5934\uFF0C\u5047\u53D1\u76F4\u63A5\u98DE\u8FDB\u9694\u58C1\u5E7F\u573A\u821E\u5927\u7237\u5934\u4E0A\uFF01",
              "\u{1F3A9} \u5047\u53D1\u98DE\u8D70\u5566! -1\u2764\uFE0F",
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
              "\u6F0F\u62CD\u6CA1\u5939\u4F4F\uFF0C\u521A\u6D17\u597D\u7684\u82B1\u88E4\u8869\u968F\u98CE\u98D8\u843D\u5230\u4E86\u516C\u53F8\u5927\u697C\u6B63\u95E8\u65D7\u6746\u4E0A\uFF01",
              "\u{1FA72} \u8863\u670D\u5439\u98DE\u793E\u6B7B! -1\u2764\uFE0F",
              ctx.width / 2,
              340
            );
            if (dead) return;
          }
        }
      }
      if (rel >= 4) {
        this.clearedWaves += 1;
        ctx.setProgress(Math.min(1, this.clearedWaves / this.plan.length));
        if (this.clearedWaves >= this.plan.length) {
          ctx.win("\u5929\u53F0\u5FA1\u98CE\u667E\u8863\u638C\u95E8", "\u516B\u7EA7\u72C2\u98CE\u5929\u53F0\u4E4B\u4E0A\uFF0C\u886C\u886B\u9E33\u9E2F\u889C\u4EF6\u4EF6\u5361\u62CD\u5165\u5939\uFF0C\u8001\u677F\u5047\u53D1\u7A33\u5982\u6CF0\u5C71\uFF01");
          return;
        }
        this.waveIdx += 1;
        this.setupWave(this.wave.startBeat + 4, this.plan[this.waveIdx]);
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const rel = b - this.wave.startBeat;
      const grad = g.createLinearGradient(0, 0, 0, ctx.height);
      grad.addColorStop(0, "#BAE6FD");
      grad.addColorStop(1, "#F0F9FF");
      g.fillStyle = grad;
      g.fillRect(0, 0, ctx.width, ctx.height);
      const activeBeat = Math.max(0, Math.min(3, Math.floor(rel)));
      const labels = this.wave.kind === "BOSS_WIG_HOLD" ? ["1\xB7\u5047\u53D1\u6765", "2\xB7\u26A0\uFE0F\u8B66\u62A5", "3\xB7\u3010\u6309\u4F4F!\u3011", "4\xB7\u3010\u6342\u7A33!\u3011"] : this.wave.kind === "SOCKS_DOUBLE" ? ["1\xB7\u98CE\u8D77", "2\xB7\u55D6-\u55D6!", "3\xB7\u51C6\u5907", "3.5&4\xB7\u53CC\u5939!"] : ["1\xB7\u5439\u6765", "2\xB7\u5439\u8FD1", "3\xB7\u51C6\u5907", "4\xB7\u3010\u5939\u4F4F!\u3011"];
      drawBeatCueBar(g, cx, 122, labels, activeBeat, pulse, 3);
      g.beginPath();
      g.moveTo(0, 340);
      g.lineTo(ctx.width, 340);
      g.lineWidth = 4;
      g.strokeStyle = "#475569";
      g.stroke();
      const clipY = 322 + (this.clipSnapAnim > 0 ? 12 : 0);
      drawCard(g, cx - 18, clipY - 38, 36, 58, 10, "#F59E0B", 3, 3);
      g.beginPath();
      g.arc(cx, 395, 48 + pulse * 4, 0, Math.PI * 2);
      g.strokeStyle = this.wave.kind === "BOSS_WIG_HOLD" ? "#10B981" : "#0284C7";
      g.lineWidth = 3.5;
      g.setLineDash([8, 6]);
      g.stroke();
      g.setLineDash([]);
      if (this.wave.kind === "BOSS_WIG_HOLD") {
        const wx = 30 + rel / 3 * (cx - 30);
        const wy = 490 + Math.sin(b * 6) * 14;
        g.save();
        g.translate(Math.min(ctx.width + 50, wx), wy);
        drawCard(g, -46, -28, 92, 56, 22, "#1E1E2C", 3, 3);
        drawOutlinedText(g, "\u{1F3A9}\u8001\u677F\u5047\u53D1", 0, 2, '900 13px "PingFang SC", sans-serif', "#FFD166", 3);
        g.restore();
      } else {
        this.wave.targets.forEach((t, idx) => {
          const progressToCenter = 1 - (t.beat - b) / 3;
          const gx = t.done ? cx + idx * 14 : -40 + progressToCenter * (cx + 40);
          const gy = t.done ? 395 : 395 + Math.sin(b * 8 + idx) * 12;
          g.save();
          g.translate(gx, gy);
          g.rotate(t.done ? 0 : -0.25);
          g.font = this.wave.kind === "SOCKS_DOUBLE" ? "48px sans-serif" : "64px sans-serif";
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(this.wave.kind === "SOCKS_DOUBLE" ? "\u{1F9E6}" : "\u{1F455}", 0, 0);
          g.restore();
        });
      }
      drawCard(
        g,
        36,
        746,
        ctx.width - 72,
        54,
        16,
        this.wave.kind === "BOSS_WIG_HOLD" ? ctx.isPointerHeld ? "#059669" : "#E11D48" : "#0284C7",
        4,
        3
      );
      g.fillStyle = "#FFFFFF";
      g.font = '900 14.5px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(
        this.wave.kind === "BOSS_WIG_HOLD" ? ctx.isPointerHeld ? "\u{1F932} \u5DF2\u6309\u4F4F\u6B7B\u6B7B\u62A4\u4F4F\u5047\u53D1\uFF01\u7A33\u4F4F\u5230\u7B2C4\u62CD\u7ED3\u675F\uFF01" : "\u{1F6A8} \u5047\u53D1\u6765\u4E86\uFF01\u5FEB\u3010\u957F\u6309\u5C4F\u5E55\u4E0D\u653E\u3011\u62A4\u4F4F\u5934\u9876\uFF01" : this.wave.kind === "SOCKS_DOUBLE" ? "\u{1F9E6} \u53CC\u8FDE\u889C\u5B50\uFF01\u7B2C 3.5 \u62CD & \u7B2C 4 \u62CD\u8FDE\u70B9\u4E24\u4E0B\uFF01" : "\u{1F455} \u8863\u7269\u8FDB\u5708\u7B2C 4 \u62CD\u51C6\u70B9\u70B9\u51FB\u5939\u4F4F\uFF01",
        cx,
        773
      );
    }
  };

  // src/levels/Level9ElevatorHero.ts
  var Level9ElevatorHero = class {
    constructor() {
      this.meta = {
        id: 9,
        title: "\u7535\u68AF\u5361\u70B9\u4FA0",
        subtitle: "\u542C\u6765\u4EBA\u5FEB\u6162\u811A\u6B65\uFF0C\u51B2\u5230\u95E8\u7F1D\u90A3\u4E00\u62CD\u51C6\u70B9\u6309\u5F00\u95E8",
        promptText: "\u5361\u62CD\u6321\u95E8\uFF01",
        controlHint: "\u540C\u4E8B\u7B2C\u30104\u3011\u62CD\u5230\uFF1B\u53CC\u5587\u53ED\u5916\u5356\u7B2C\u30102\u3011\u62CD\u95EA\u5230\uFF1B\u6162\u603B\u76D1\u8DE8\u62CD\u30105\u3011\u5230\uFF01",
        archetype: "\u591A\u901F\u542C\u97F3\u9884\u5224",
        bpm: 122,
        groove: "march",
        accentColor: "#10B981",
        bgTint: "#D1FAE5",
        icon: "\u{1F6AA}",
        maxMistakes: 3
      };
      this.schedulePlan = [
        "NORMAL_4",
        "NORMAL_4",
        "EXPRESS_2",
        "NORMAL_4",
        "SLOW_BOSS_5",
        "EXPRESS_2",
        "SLOW_BOSS_5"
      ];
      this.idx = 0;
      this.savedCount = 0;
      this.doorOpenAnim = 0;
    }
    onEnter(ctx) {
      this.idx = 0;
      this.savedCount = 0;
      this.doorOpenAnim = 0;
      ctx.setProgress(0);
      const start = Math.ceil(ctx.beat.beat);
      this.spawnRunner(start, this.schedulePlan[0]);
      ctx.beat.onHalfBeat((hb) => {
        const b = hb / 2;
        if (!this.runner || this.runner.resolved) return;
        const rel = b - this.runner.spawnBeat;
        if (this.runner.kind === "NORMAL_4") {
          if (rel === 0 || rel === 1 || rel === 2) {
            ctx.audio.playCuePip(659.25, 0.2);
          }
        } else if (this.runner.kind === "EXPRESS_2") {
          if (rel === 0) ctx.audio.playKiKiCue(false);
          else if (rel === 0.5) ctx.audio.playKiKiCue(true);
        } else if (this.runner.kind === "SLOW_BOSS_5") {
          if (rel === 0) ctx.audio.playCuePip(261.63, 0.25);
          else if (rel === 2) ctx.audio.playCuePip(329.63, 0.25);
          else if (rel === 3) ctx.audio.playCuePip(392, 0.22);
        }
      });
    }
    spawnRunner(startBeat, kind) {
      if (kind === "NORMAL_4") {
        this.runner = {
          kind,
          spawnBeat: startBeat,
          arriveBeat: startBeat + 3,
          // 1, 2, 3, 【4!】
          icon: "\u{1F3C3}\u200D\u2642\uFE0F",
          name: "\u72C2\u5954\u540C\u4E8B(\u7B2C4\u62CD\u5230)",
          saved: false,
          resolved: false
        };
      } else if (kind === "EXPRESS_2") {
        this.runner = {
          kind,
          spawnBeat: startBeat,
          arriveBeat: startBeat + 1,
          // 1(哔哔!), 【2!】
          icon: "\u{1F6F5}",
          name: "\u95EA\u7535\u5916\u5356\u738B(\u7B2C2\u62CD\u79D2\u5230!)",
          saved: false,
          resolved: false
        };
      } else {
        this.runner = {
          kind,
          spawnBeat: startBeat,
          arriveBeat: startBeat + 4,
          // 1, 2, 3, 4, 【5!跨小节重拍】
          icon: "\u2615",
          name: "\u592A\u7A7A\u6B65\u603B\u76D1(\u6162\u8D70\u7B2C5\u62CD\u5230!)",
          saved: false,
          resolved: false
        };
      }
    }
    onPointerDown(ctx) {
      if (this.runner.resolved) return;
      this.doorOpenAnim = 0.45;
      ctx.audio.playTap(1.2);
      const { result } = ctx.beat.judge(this.runner.arriveBeat, 0.27, 0.44);
      if (result !== "MISS") {
        this.runner.resolved = true;
        this.runner.saved = true;
        this.savedCount += 1;
        ctx.audio.playCoin();
        ctx.juice.hitstop(0.05);
        ctx.juice.shake(6);
        ctx.juice.burst(ctx.width / 2, 430, "#10B981", 18, 240, "star");
        ctx.addCombo(
          result === "PERFECT" ? "\u{1F6AA} \u795E\u7EA7\u5361\u70B9\u5F00\u95E8!!" : "\u{1F44D} \u597D\u4EBA\u4E00\u751F\u5E73\u5B89!",
          ctx.width / 2,
          310,
          "#059669"
        );
        ctx.setProgress(Math.min(1, this.savedCount / this.schedulePlan.length));
        return;
      }
      if (ctx.beat.beat < this.runner.arriveBeat - 0.44) {
        this.runner.resolved = true;
        ctx.damage(
          this.runner.kind === "SLOW_BOSS_5" ? "\u603B\u76D1\u7AEF\u7740\u70ED\u7F8E\u5F0F\u592A\u7A7A\u6B65\u8FD8\u6CA1\u8D70\u5230\u5462\uFF0C\u4F60\u63D0\u524D\u6309\u5B8C\u5F00\u95E8\u952E\u7535\u68AF\u95E8\u6B63\u597D\u5408\u4E0A\u5939\u4E86\u603B\u76D1\u4E00\u8138\u5496\u5561\uFF01" : "\u5F00\u95E8\u952E\u6309\u65E9\u4E86\u4E00\u62CD\uFF0C\u7535\u68AF\u95E8\u4E8C\u6B21\u56DE\u5F39\u628A\u540C\u4E8B\u8111\u888B\u5939\u6210\u4E86\u6241\u5E73\u8DB3\uFF01",
          "\u{1F6AA} \u62A2\u62CD\u5173\u95E8\u5939\u4EBA\u5566!!",
          ctx.width / 2,
          330
        );
      }
    }
    onPointerUp() {
    }
    onUpdate(ctx, dt) {
      if (this.doorOpenAnim > 0) this.doorOpenAnim = Math.max(0, this.doorOpenAnim - dt);
      const b = ctx.beat.beat;
      const r = this.runner;
      if (!r.resolved && b > r.arriveBeat + 0.44) {
        r.resolved = true;
        const dead = ctx.damage(
          `${r.name}\u90FD\u51B2\u5230\u7535\u68AF\u95E8\u4E0A\u4E86\u4F60\u8FD8\u6CA1\u6309\u5F00\u95E8\uFF0C\u7830\u7684\u4E00\u58F0\u5728\u4E0D\u9508\u94A2\u95E8\u4E0A\u649E\u51FA\u4E86\u4EBA\u5F62\u62D3\u5370\uFF01`,
          "\u{1F4A5} \u665A\u62CD\u649E\u95E8\u4E0A\u5566! -1\u2764\uFE0F",
          ctx.width / 2,
          340
        );
        if (dead) return;
      }
      if (r.resolved && b >= r.arriveBeat + 1) {
        this.idx += 1;
        if (this.idx >= this.schedulePlan.length) {
          ctx.win("\u5199\u5B57\u697C\u91D1\u724C\u7535\u68AF\u95E8\u795E", "\u4E0D\u7BA1\u662F\u98D9\u8F66\u5916\u5356\u5C0F\u54E5\u8FD8\u662F\u592A\u7A7A\u6B65\u7AEF\u5496\u5561\u603B\u76D1\uFF0C\u5168\u88AB\u4F60\u5361\u62CD\u8FCE\u8FDB\u7535\u68AF\uFF01");
          return;
        }
        const nextBeat = Math.ceil(b + 0.4);
        const aligned = nextBeat % 2 === 0 ? nextBeat : nextBeat + 1;
        this.spawnRunner(aligned, this.schedulePlan[this.idx]);
      }
    }
    onRender(ctx, g) {
      const cx = ctx.width / 2;
      const pulse = ctx.beat.pulse;
      const b = ctx.beat.beat;
      const r = this.runner;
      const rel = b - r.spawnBeat;
      g.fillStyle = "#F1F5F9";
      g.fillRect(0, 0, ctx.width, ctx.height);
      const cueLabels = r.kind === "EXPRESS_2" ? ["1\xB7\u54D4-\u54D4!", "2\xB7\u3010\u79D2\u5F00!!\u3011"] : r.kind === "SLOW_BOSS_5" ? ["1\xB7\u6162\u6B65~", "2\xB7\u7AEF\u7A33", "3\xB7\u6162\u6B65~", "4\xB7\u7B49\u4E00\u7B49", "5\xB7\u3010\u5F00\u95E8!\u3011"] : ["1\xB7\u54D2", "2\xB7\u54D2", "3\xB7\u54D2", "4\xB7\u3010\u5F00\u95E8!\u3011"];
      const activeStep = Math.max(0, Math.min(cueLabels.length - 1, Math.floor(rel)));
      drawBeatCueBar(g, cx, 122, cueLabels, activeStep, pulse, cueLabels.length - 1);
      this.renderElevatorFrame(ctx, g, b, pulse);
      const nearArrive = !r.resolved && Math.abs(b - r.arriveBeat) <= 0.36;
      drawCard(
        g,
        82,
        625,
        ctx.width - 164,
        128,
        28,
        this.doorOpenAnim > 0 ? "#06D6A0" : nearArrive ? "#FFBE0B" : "#FFFFFF",
        6,
        3.5
      );
      drawOutlinedText(
        g,
        "\u25C4 | \u25BA",
        cx,
        674,
        "900 38px sans-serif",
        this.doorOpenAnim > 0 ? "#FFFFFF" : "#059669",
        5
      );
      g.fillStyle = INK;
      g.font = '900 14px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText("\u5361\u62CD\u70B9\u51FB\u3010\u5F00\u95E8\u6321\u95E8\u3011", cx, 725);
    }
    renderElevatorFrame(ctx, g, b, pulse) {
      const cx = ctx.width / 2;
      const ex = 44;
      const ey = 178;
      const ew = ctx.width - 88;
      const eh = 385;
      const r = this.runner;
      drawCard(g, ex, ey, ew, eh, 18, "#334155", 6, 3.5);
      roundRectPath(g, ex + 14, ey + 38, ew - 28, eh - 52, 10);
      g.save();
      g.clip();
      g.fillStyle = "#FFFBEB";
      g.fillRect(ex + 14, ey + 38, ew - 28, eh - 52);
      g.fillStyle = "#FDE68A";
      g.beginPath();
      g.moveTo(cx - 45, ey + 170);
      g.lineTo(cx + 45, ey + 170);
      g.lineTo(ex + ew, ey + eh);
      g.lineTo(ex, ey + eh);
      g.closePath();
      g.fill();
      const totalBeats = Math.max(1, r.arriveBeat - r.spawnBeat);
      const t = Math.max(0, Math.min(1.15, (b - r.spawnBeat) / totalBeats));
      const scale = 0.38 + t * 1.15;
      const ry = ey + 185 + t * 145 - pulse * 8;
      g.save();
      g.translate(cx, ry);
      g.scale(scale, scale);
      g.font = "68px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(r.icon, 0, 0);
      g.restore();
      drawCard(g, cx - 96, ey + 52, 192, 28, 10, "#1E293B", 0, 0);
      g.fillStyle = "#FFD166";
      g.font = '900 12px "PingFang SC", sans-serif';
      g.textAlign = "center";
      g.fillText(r.name, cx, ey + 66);
      const doorHalfW = (ew - 28) / 2;
      let gapHalf = 95;
      if (this.doorOpenAnim > 0 || r.saved) {
        gapHalf = 118;
      } else {
        gapHalf = Math.max(14, 108 - t * 82);
      }
      const innerLeft = ex + 14;
      const innerRight = ex + ew - 14;
      const leftDoorW = Math.max(8, cx - gapHalf - innerLeft);
      const rightDoorW = Math.max(8, innerRight - (cx + gapHalf));
      g.fillStyle = "#94A3B8";
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.fillRect(innerLeft, ey + 38, leftDoorW, eh - 52);
      g.strokeRect(innerLeft, ey + 38, leftDoorW, eh - 52);
      g.fillRect(innerRight - rightDoorW, ey + 38, rightDoorW, eh - 52);
      g.strokeRect(innerRight - rightDoorW, ey + 38, rightDoorW, eh - 52);
      g.restore();
      g.fillStyle = "#EF4444";
      g.font = "900 14px monospace";
      g.textAlign = "center";
      g.fillText("\u25BC 18F \xB7 \u65E9\u9AD8\u5CF0\u6EE1\u8F7D\u9884\u8B66", cx, ey + 21);
    }
  };

  // src/levels/Level10FridayRemix.ts
  var Level10FridayRemix = class {
    constructor() {
      this.meta = {
        id: 10,
        title: "\u6E21\u52AB\u7EFC\u5408Remix",
        subtitle: "\u81F4\u656C\u8282\u594F\u5929\u56FD\u7EC8\u6781\u6DF7\u97F3\uFF1A\u9F13\u70B9\u4E0D\u65AD\u3001\u4E5D\u79CD\u73A9\u6CD5\u65E0\u7F1D\u5207\uFF01",
        promptText: "\u7EC8\u6781\u6DF7\u97F3\uFF01",
        controlHint: "\u5168\u7A0B126BPM\u4E0D\u65AD\u7535\uFF0C\u6BCF12\u62CD\u5361\u7740\u8FC7\u95E8\u9F13\u82B1\u65E0\u7F1D\u5207\u6362\u73A9\u6CD5\uFF01",
        archetype: "\u4E5D\u5408\u4E00\u7EC8\u6781\u6DF7\u97F3",
        bpm: 126,
        groove: "remix",
        accentColor: "#7209B7",
        bgTint: "#F3E8FF",
        icon: "\u{1F451}",
        maxMistakes: 3
      };
      this.sequence = [];
      this.stageIdx = 0;
      this.totalStages = 6;
      this.beatsPerStage = 12;
      this.nextSwitchBeat = 12;
      this.startBeat = 0;
    }
    onEnter(ctx) {
      const others = [
        new Level1BladeCatch(),
        new Level2PanParry(),
        new Level3BossMosquito(),
        new Level4SlackMaster(),
        new Level5PptRush(),
        new Level7CanteenAuntie(),
        new Level8RooftopLaundry(),
        new Level9ElevatorHero()
      ].sort(() => Math.random() - 0.5);
      this.sequence = [new Level6MonkeyClock(), ...others.slice(0, 5)];
      this.stageIdx = 0;
      this.startBeat = Math.ceil(ctx.beat.beat);
      this.nextSwitchBeat = this.startBeat + this.beatsPerStage;
      ctx.setProgress(0);
      this.enterCurrentStage(ctx, true);
    }
    currentSub() {
      return this.sequence[Math.min(this.stageIdx, this.sequence.length - 1)];
    }
    enterCurrentStage(ctx, isFirst) {
      ctx.beat.clearListeners();
      ctx.beat.suppressGroove = false;
      const sub = this.currentSub();
      ctx.beat.grooveStyle = isFirst ? sub.meta.groove : sub.meta.groove;
      if (!isFirst) {
        ctx.audio.playDrumFill();
        ctx.juice.flash("#FFFFFF", 0.38);
      }
      sub.onEnter(this.wrapContext(ctx));
      ctx.flashCommand(
        `REMIX ${this.stageIdx + 1}/${this.totalStages}\uFF1A${sub.meta.promptText}`,
        "#FFBE0B",
        0.88
      );
    }
    wrapContext(ctx) {
      return {
        get width() {
          return ctx.width;
        },
        get height() {
          return ctx.height;
        },
        get audio() {
          return ctx.audio;
        },
        get juice() {
          return ctx.juice;
        },
        get beat() {
          return ctx.beat;
        },
        get isSlowMo() {
          return ctx.isSlowMo;
        },
        get combo() {
          return ctx.combo;
        },
        get maxCombo() {
          return ctx.maxCombo;
        },
        get mistakes() {
          return ctx.mistakes;
        },
        get maxMistakes() {
          return ctx.maxMistakes;
        },
        get progress() {
          return ctx.progress;
        },
        get isPointerHeld() {
          return ctx.isPointerHeld;
        },
        setProgress: () => {
        },
        addCombo: (popupText, x, y, color) => ctx.addCombo(popupText, x, y, color),
        resetCombo: () => ctx.resetCombo(),
        damage: (reason, popupText, x, y) => ctx.damage(reason, popupText, x, y),
        flashCommand: (text, color, dur) => ctx.flashCommand(text, color, dur),
        win: () => {
          ctx.addCombo("\u26A1 \u63D0\u524D\u6EE1\u8D2F!", ctx.width / 2, 240, "#FFBE0B");
          this.advanceStage(ctx);
        },
        fail: (reason) => {
          ctx.damage(reason, "\u{1F4A5} \u6DF7\u97F3\u5931\u8BEF!", ctx.width / 2, 340);
        }
      };
    }
    advanceStage(ctx) {
      this.stageIdx += 1;
      if (this.stageIdx >= this.totalStages) {
        ctx.beat.clearListeners();
        ctx.beat.suppressGroove = false;
        ctx.setProgress(1);
        ctx.win(
          "\u8282\u594F\u5929\u56FD\xB7\u4EBA\u95F4\u8282\u62CD\u5668\u771F\u795E",
          "126 BPM \u516D\u6BB5\u6DF7\u97F3\u65E0\u7F1D\u5207\u6362\u5168\u90E8\u8E29\u5728\u70B9\u4E0A\uFF0C\u4F60\u7684\u624B\u6307\u5DF2\u7ECF\u957F\u51FA\u4E86\u72EC\u7ACB\u4E50\u611F\uFF01"
        );
        return;
      }
      const alignedNext = Math.ceil(ctx.beat.beat);
      this.nextSwitchBeat = alignedNext + this.beatsPerStage;
      this.enterCurrentStage(ctx, false);
    }
    onPointerDown(ctx, x, y) {
      this.currentSub().onPointerDown(this.wrapContext(ctx), x, y);
    }
    onPointerUp(ctx, x, y) {
      this.currentSub().onPointerUp(this.wrapContext(ctx), x, y);
    }
    onUpdate(ctx, dt) {
      const b = ctx.beat.beat;
      const totalBeats = this.totalStages * this.beatsPerStage;
      const elapsed = Math.max(0, b - this.startBeat);
      ctx.setProgress(Math.min(1, elapsed / totalBeats));
      if (b >= this.nextSwitchBeat) {
        ctx.addCombo("\u{1F3B5} \u8FC7\u95E8\u6362\u5173!", ctx.width / 2, 235, "#06D6A0");
        this.advanceStage(ctx);
        return;
      }
      this.currentSub().onUpdate(this.wrapContext(ctx), dt);
    }
    onRender(ctx, g) {
      const sub = this.currentSub();
      sub.onRender(this.wrapContext(ctx), g);
      const beatsLeft = Math.max(0, Math.ceil(this.nextSwitchBeat - ctx.beat.beat));
      drawCard(g, 58, 806, ctx.width - 116, 28, 13, "#2B193D", 3, 2.5);
      drawOutlinedText(
        g,
        `\u{1F451} REMIX ${this.stageIdx + 1}/${this.totalStages} \xB7 ${sub.meta.title} (\u5269 ${beatsLeft} \u62CD\u6362\u5173)`,
        ctx.width / 2,
        820,
        '900 11.5px "PingFang SC", sans-serif',
        "#FFD166",
        3
      );
    }
  };

  // src/main.ts
  function bootstrap() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("#game-canvas element not found");
    }
    const levels = [
      new Level1BladeCatch(),
      new Level2PanParry(),
      new Level3BossMosquito(),
      new Level4SlackMaster(),
      new Level5PptRush(),
      new Level6MonkeyClock(),
      new Level7CanteenAuntie(),
      new Level8RooftopLaundry(),
      new Level9ElevatorHero(),
      new Level10FridayRemix()
    ];
    const shell = new GameShell(canvas, levels);
    const unlockAudio = () => shell.audio.unlock();
    window.addEventListener("touchstart", unlockAudio, { passive: true });
    window.addEventListener("touchend", unlockAudio, { passive: true });
    window.addEventListener("mousedown", unlockAudio, { passive: true });
    document.addEventListener("WeixinJSBridgeReady", unlockAudio, false);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        shell.audio.unlock();
      }
    });
    shell.start();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap);
  } else {
    bootstrap();
  }
})();
