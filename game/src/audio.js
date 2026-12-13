// audio.js — tiny WebAudio tones generated in code, no audio files.
// A soft tick for each step, a chime for a lamp-oil flask, an unlocking
// arpeggio at the lighthouse door, and a warm win phrase. M toggles mute.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, startOffset, duration, type, volume) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(volume || 0.08, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.05);
  }

  playStep() {
    this.tone(520, 0, 0.07, 'triangle', 0.035);
  }

  playBump() {
    this.tone(140, 0, 0.09, 'sine', 0.06);
  }

  playFlask() {
    this.tone(784, 0, 0.16, 'sine', 0.09);
    this.tone(1175, 0.09, 0.22, 'sine', 0.08);
  }

  playUnlock() {
    this.tone(523, 0, 0.16, 'triangle', 0.09);
    this.tone(659, 0.1, 0.16, 'triangle', 0.09);
    this.tone(784, 0.2, 0.28, 'triangle', 0.1);
  }

  playLocked() {
    this.tone(220, 0, 0.14, 'square', 0.04);
    this.tone(196, 0.12, 0.18, 'square', 0.04);
  }

  playLevelClear() {
    this.tone(659, 0, 0.14, 'triangle', 0.09);
    this.tone(880, 0.11, 0.22, 'triangle', 0.09);
  }

  playWin() {
    const notes = [523, 659, 784, 1047, 784, 1047, 1319];
    notes.forEach((n, i) => this.tone(n, i * 0.13, 0.3, 'triangle', 0.09));
  }
}
