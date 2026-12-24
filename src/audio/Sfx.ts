// Tiny synthesized sound effects (WebAudio, no asset files). Press M to mute.

class SfxPlayer {
  private ctx: AudioContext | null = null;
  muted = false;

  /** Must be called from a user gesture (key press / click) once. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private tone(freq: number, dur: number, type: OscillatorType = "sine", vol = 0.12, delay = 0, slideTo?: number) {
    if (this.muted || !this.ctx || this.ctx.state !== "running") return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  click() {
    this.tone(660, 0.06, "square", 0.05);
  }
  step() {
    this.tone(420 + Math.random() * 40, 0.07, "triangle", 0.1);
  }
  roll() {
    for (let i = 0; i < 8; i++) this.tone(300 + Math.random() * 300, 0.05, "square", 0.04, i * 0.07);
  }
  land() {
    this.tone(520, 0.12, "sine", 0.12);
  }
  detour() {
    this.tone(300, 0.35, "sawtooth", 0.07, 0, 900);
  }
  /** Sad little "bwomp": you miss a turn. */
  wait() {
    this.tone(330, 0.5, "triangle", 0.1, 0, 180);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, "triangle", 0.14, i * 0.14));
    this.tone(1047, 0.7, "triangle", 0.12, 0.6);
  }
}

export const Sfx = new SfxPlayer();
