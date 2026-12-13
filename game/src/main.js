// main.js — boot, game loop and level flow for Lamplighter's Maze.
// Three shores (levels) of growing mazes. Collect the lamp-oil flasks to
// unlock the gold lighthouse door; the timer and step counter run across
// the whole run; a lighthouse beam sweeps every few seconds and briefly
// reveals the maze; the chart (minimap) fills in as you explore.

import { generateMaze, cellKey } from './maze.js';
import { Player, directionFromDelta } from './player.js';
import { Renderer } from './render.js';
import { SoundKit } from './audio.js';
import { Hud, formatTime, ratingForRun } from './hud.js';

export const LEVELS = [
  { name: 'Level 1 · First Light', width: 15, height: 11, flasks: 3, seed: 1201 },
  { name: 'Level 2 · The Long Shore', width: 21, height: 15, flasks: 3, seed: 2702 },
  { name: 'Level 3 · The Keeper\u2019s Maze', width: 27, height: 19, flasks: 3, seed: 3903 },
];

const BEAM_PERIOD = 7.5;
const BEAM_DURATION = 1.9;

export class Game {
  constructor(doc) {
    this.canvas = doc.getElementById('game');
    this.renderer = new Renderer(this.canvas);
    this.sound = new SoundKit();
    this.hud = new Hud(doc);
    this.player = new Player(this.sound);
    this.screen = 'title';
    this.levelIndex = 0;
    this.maze = null;
    this.elapsed = 0;
    this.totalSteps = 0;
    this.levelSteps = 0;
    this.flasksCollected = 0;
    this.beamClock = 3.2;
    this.beamReveal = 0;
    this.beamAngle = 0;
    this.clearTimer = 0;
    this.lockedNoticeAt = -10;
    this.rating = '';
    this.lastTs = 0;
    this.loadLevel(0, true);
    this.player.attachInput(window, (code) => this.onAnyKey(code));
    window.addEventListener('keydown', (ev) => this.onGlobalKey(ev));
    this.canvas.addEventListener('click', (ev) => this.onCanvasClick(ev));
    const startBtn = doc.getElementById('btn-start');
    if (startBtn) startBtn.addEventListener('click', () => this.startOrRestart());
    const muteBtn = doc.getElementById('btn-mute');
    if (muteBtn) muteBtn.addEventListener('click', () => this.toggleMute());
  }

  loadLevel(index, keepTotals) {
    const def = LEVELS[index];
    this.levelIndex = index;
    this.maze = generateMaze(def.width, def.height, def.flasks, def.seed + index * 17);
    this.player.reset(this.maze.start);
    this.flasksCollected = 0;
    this.levelSteps = 0;
    this.beamClock = 3.2;
    this.beamReveal = 0;
    if (!keepTotals) {
      // totals keep running across levels; nothing to reset here
    }
  }

  startRun() {
    this.elapsed = 0;
    this.totalSteps = 0;
    this.loadLevel(0, true);
    this.screen = 'playing';
    this.hud.showMessage('Find 3 lamp-oil flasks, then reach the gold lighthouse door.', 4.5);
  }

  startOrRestart() {
    this.sound.ensureContext();
    if (this.screen === 'title' || this.screen === 'win') this.startRun();
  }

  onAnyKey(code) {
    if ((this.screen === 'title' || this.screen === 'win') && code === 'Enter') {
      this.startRun();
    }
  }

  onGlobalKey(ev) {
    if (ev.code === 'Enter' && (this.screen === 'title' || this.screen === 'win')) {
      this.startRun();
    }
    if (ev.code === 'KeyR' && this.screen === 'win') this.startRun();
    if (ev.code === 'KeyM') this.toggleMute();
  }

  toggleMute() {
    this.sound.toggleMute();
  }

  onCanvasClick(ev) {
    this.sound.ensureContext();
    if (this.screen === 'title' || this.screen === 'win') {
      this.startRun();
      return;
    }
    if (this.screen !== 'playing' || !this.state || !this.state.layout) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = (ev.clientX - rect.left) * (this.canvas.width / rect.width);
    const sy = (ev.clientY - rect.top) * (this.canvas.height / rect.height);
    const lay = this.state.layout;
    const cellX = Math.floor((sx - lay.ox) / lay.cell);
    const cellY = Math.floor((sy - lay.oy) / lay.cell);
    const dir = directionFromDelta(cellX - this.player.cellX, cellY - this.player.cellY);
    if (dir) this.player.queueDirection(dir);
  }

  collectFlaskAt(x, y) {
    for (const flask of this.maze.flasks) {
      if (!flask.collected && flask.x === x && flask.y === y) {
        flask.collected = true;
        this.flasksCollected++;
        this.sound.playFlask();
        if (this.flasksCollected >= this.maze.flasks.length) {
          this.hud.showMessage('Lamp full — the gold lighthouse door is unlocked!', 3.6);
          this.sound.playUnlock();
        } else {
          this.hud.showMessage(
            'Lamp oil gathered (' + this.flasksCollected + ' / ' + this.maze.flasks.length + ')',
            2.4
          );
        }
      }
    }
  }

  checkExitAt(x, y) {
    if (x !== this.maze.exit.x || y !== this.maze.exit.y) return;
    if (this.flasksCollected >= this.maze.flasks.length) {
      this.sound.playLevelClear();
      if (this.levelIndex >= LEVELS.length - 1) {
        this.screen = 'win';
        this.rating = ratingForRun(this.elapsed, this.totalSteps);
        this.sound.playWin();
      } else {
        this.screen = 'levelclear';
        this.clearTimer = 2.4;
      }
    } else if (this.elapsed - this.lockedNoticeAt > 2.5) {
      this.lockedNoticeAt = this.elapsed;
      this.sound.playLocked();
      this.hud.showMessage(
        'The lighthouse door is locked — it needs lamp oil (' +
          this.flasksCollected + ' / ' + this.maze.flasks.length + ').',
        3
      );
    }
  }

  handlePlayerEvents(events) {
    for (const ev of events) {
      if (ev.type === 'enter-cell') {
        this.totalSteps++;
        this.levelSteps++;
        this.collectFlaskAt(ev.x, ev.y);
        this.checkExitAt(ev.x, ev.y);
      }
    }
  }

  update(dt) {
    this.hud.tick(dt);
    if (this.screen === 'levelclear') {
      this.clearTimer -= dt;
      if (this.clearTimer <= 0) {
        this.loadLevel(this.levelIndex + 1, true);
        this.screen = 'playing';
        this.hud.showMessage(LEVELS[this.levelIndex].name + ' — a darker shore.', 3);
      }
      return;
    }
    if (this.screen !== 'playing') return;
    this.elapsed += dt;
    this.beamClock += dt;
    if (this.beamClock >= BEAM_PERIOD) {
      this.beamClock = 0;
    }
    if (this.beamClock < BEAM_DURATION) {
      const p = this.beamClock / BEAM_DURATION;
      this.beamReveal = Math.sin(p * Math.PI);
      this.beamAngle = p * Math.PI * 2 - 0.6;
    } else {
      this.beamReveal = 0;
    }
    const events = [];
    this.player.update(dt, this.maze, events);
    this.handlePlayerEvents(events);
  }

  currentState() {
    const def = LEVELS[this.levelIndex];
    return {
      screen: this.screen,
      maze: this.maze,
      player: this.player,
      elapsed: this.elapsed,
      timeText: formatTime(this.elapsed),
      totalSteps: this.totalSteps,
      levelName: def.name,
      flasksCollected: this.flasksCollected,
      flasksTotal: this.maze.flasks.length,
      beamReveal: this.beamReveal,
      beamAngle: this.beamAngle,
      rating: this.rating,
      muted: this.sound.muted,
      layout: this.state ? this.state.layout : null,
    };
  }

  frame(ts) {
    // Hidden-tab guard: browsers throttle requestAnimationFrame in a
    // background tab, then hand back one huge timestamp jump on return.
    // The dt clamp below already stops a teleport, but the run clock is
    // paused outright while the tab is hidden, so time spent away gifts
    // neither timer progress nor free lighthouse-beam cycles — the beam
    // clock only ever advances by real, visible play time.
    if (typeof document !== 'undefined' && document.hidden) {
      this.lastTs = ts;
      requestAnimationFrame((t) => this.frame(t));
      return;
    }
    const dt = this.lastTs ? Math.min(0.05, (ts - this.lastTs) / 1000) : 0.016;
    this.lastTs = ts;
    this.update(dt);
    this.state = this.currentState();
    this.renderer.drawScene(this.state);
    this.hud.update(this.state);
    requestAnimationFrame((t) => this.frame(t));
  }

  start() {
    requestAnimationFrame((t) => this.frame(t));
  }
}

const game = new Game(document);
game.start();
