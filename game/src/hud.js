// hud.js — the heads-up display: level name, timer counting up, step
// counter, lamp-oil flask count, and a one-line message feed. DOM only;
// the canvas renderer never touches these elements.

export function formatTime(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

export class Hud {
  constructor(doc) {
    this.levelEl = doc.getElementById('hud-level');
    this.timeEl = doc.getElementById('hud-time');
    this.stepsEl = doc.getElementById('hud-steps');
    this.flasksEl = doc.getElementById('hud-flasks');
    this.messageEl = doc.getElementById('hud-message');
    this.soundEl = doc.getElementById('hud-sound');
    this.last = {};
    this.messageTimer = 0;
  }

  set(key, el, value) {
    if (this.last[key] !== value) {
      this.last[key] = value;
      if (el) el.textContent = value;
    }
  }

  update(state) {
    this.set('level', this.levelEl, state.levelName);
    this.set('time', this.timeEl, 'Time ' + formatTime(state.elapsed));
    this.set('steps', this.stepsEl, 'Steps ' + state.totalSteps);
    this.set(
      'flasks',
      this.flasksEl,
      'Lamp oil ' + state.flasksCollected + ' / ' + state.flasksTotal
    );
    this.set('sound', this.soundEl, state.muted ? 'Sound: off (M)' : 'Sound: on (M)');
  }

  showMessage(text, seconds) {
    if (this.messageEl) this.messageEl.textContent = text;
    this.messageTimer = seconds || 3.2;
  }

  tick(dt) {
    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0 && this.messageEl) {
        this.messageEl.textContent = '';
      }
    }
  }
}

export function ratingForRun(totalSeconds, totalSteps) {
  if (totalSeconds <= 240 && totalSteps <= 420) {
    return 'Legendary Keeper — the light never wavered.';
  }
  if (totalSeconds <= 450 && totalSteps <= 750) {
    return 'Steady Keeper — a calm hand on a dark shore.';
  }
  return 'Patient Keeper — every wrong turn still led home.';
}
