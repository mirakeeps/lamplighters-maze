// player.js — the lamplighter: grid position, smooth cell-to-cell gliding,
// and keyboard input. Movement answers at once: a held or freshly pressed
// direction starts a glide immediately when the way is open, and a step is
// counted the moment a new cell is entered.

import { canMove, cellKey } from './maze.js';

const KEY_TO_DIR = {
  ArrowUp: 'n',
  KeyW: 'n',
  ArrowDown: 's',
  KeyS: 's',
  ArrowLeft: 'w',
  KeyA: 'w',
  ArrowRight: 'e',
  KeyD: 'e',
};

const DIR_DELTA = {
  n: { dx: 0, dy: -1 },
  e: { dx: 1, dy: 0 },
  s: { dx: 0, dy: 1 },
  w: { dx: -1, dy: 0 },
};

export class Player {
  constructor(sound) {
    this.sound = sound;
    this.cellX = 0;
    this.cellY = 0;
    this.px = 0;
    this.py = 0;
    this.moving = false;
    this.moveDir = null;
    this.moveFrom = { x: 0, y: 0 };
    this.moveTo = { x: 0, y: 0 };
    this.moveT = 0;
    this.moveDuration = 0.145;
    this.facing = 's';
    this.keysHeld = [];
    this.queuedDir = null;
    this.bumpCooldown = 0;
  }

  reset(start) {
    this.cellX = start.x;
    this.cellY = start.y;
    this.px = start.x;
    this.py = start.y;
    this.moving = false;
    this.moveDir = null;
    this.queuedDir = null;
    this.facing = 's';
  }

  attachInput(target, onAnyKey) {
    target.addEventListener('keydown', (ev) => {
      const dir = KEY_TO_DIR[ev.code];
      if (dir) {
        ev.preventDefault();
        this.sound.ensureContext();
        if (!this.keysHeld.includes(dir)) this.keysHeld.push(dir);
        if (onAnyKey) onAnyKey(ev.code);
      }
    });
    target.addEventListener('keyup', (ev) => {
      const dir = KEY_TO_DIR[ev.code];
      if (dir) {
        this.keysHeld = this.keysHeld.filter((d) => d !== dir);
      }
    });
  }

  desiredDirection() {
    if (this.queuedDir) return this.queuedDir;
    if (this.keysHeld.length > 0) return this.keysHeld[this.keysHeld.length - 1];
    return null;
  }

  queueDirection(dir) {
    this.queuedDir = dir;
  }

  tryStartMove(maze, events) {
    const dir = this.desiredDirection();
    if (!dir) return;
    this.facing = dir;
    if (!canMove(maze, this.cellX, this.cellY, dir)) {
      if (this.bumpCooldown <= 0) {
        this.sound.playBump();
        this.bumpCooldown = 0.22;
      }
      if (this.queuedDir === dir) this.queuedDir = null;
      return;
    }
    const delta = DIR_DELTA[dir];
    this.moving = true;
    this.moveDir = dir;
    this.moveFrom = { x: this.cellX, y: this.cellY };
    this.moveTo = { x: this.cellX + delta.dx, y: this.cellY + delta.dy };
    this.moveT = 0;
    if (this.queuedDir === dir) this.queuedDir = null;
    events.push({ type: 'step-start', dir });
  }

  update(dt, maze, events) {
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;
    if (!this.moving) {
      this.tryStartMove(maze, events);
      if (!this.moving) return;
    }
    this.moveT += dt / this.moveDuration;
    if (this.moveT >= 1) {
      this.cellX = this.moveTo.x;
      this.cellY = this.moveTo.y;
      this.px = this.cellX;
      this.py = this.cellY;
      this.moving = false;
      maze.visited.add(cellKey(this.cellX, this.cellY));
      this.sound.playStep();
      events.push({ type: 'enter-cell', x: this.cellX, y: this.cellY });
      this.tryStartMove(maze, events);
    } else {
      const t = this.moveT;
      const eased = t * t * (3 - 2 * t);
      this.px = this.moveFrom.x + (this.moveTo.x - this.moveFrom.x) * eased;
      this.py = this.moveFrom.y + (this.moveTo.y - this.moveFrom.y) * eased;
    }
  }
}

export function directionFromDelta(dx, dy) {
  if (dx === 1 && dy === 0) return 'e';
  if (dx === -1 && dy === 0) return 'w';
  if (dx === 0 && dy === 1) return 's';
  if (dx === 0 && dy === -1) return 'n';
  return null;
}
