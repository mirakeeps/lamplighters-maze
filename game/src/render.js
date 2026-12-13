// render.js — canvas drawing for Lamplighter's Maze: the maze itself,
// lantern light and fog of memory, the rotating lighthouse beam, the
// lamp-oil flasks, the gold lighthouse door, the lamplighter, the
// exploring minimap, and the title / level-clear / win overlays.
// Palette (Mira's): deep purple ground, lavender walls, sage, coral,
// cream and gold — the exit is always gold so it stays findable.

import { cellKey, getCell } from './maze.js';

export const PALETTE = {
  ground: '#2A1A4A',
  groundDeep: '#1B1033',
  purple: '#5B3E99',
  lavender: '#C9B8F0',
  mist: '#EDE7FA',
  sage: '#9CAF88',
  coral: '#F2A08C',
  cream: '#FAF6EF',
  gold: '#C6A15B',
  goldBright: '#F0CD7E',
};

// How far the lantern's light reaches, in maze cells: near enough that
// the fog matters, far enough that a corridor junction can be read whole.
const LIGHT_RADIUS = 3.4;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width;
    this.height = canvas.height;
  }

  layout(maze) {
    const margin = 26;
    const cell = Math.floor(
      Math.min((this.width - margin * 2) / maze.width, (this.height - margin * 2) / maze.height)
    );
    const w = cell * maze.width;
    const h = cell * maze.height;
    return {
      cell,
      ox: Math.floor((this.width - w) / 2),
      oy: Math.floor((this.height - h) / 2),
      w,
      h,
    };
  }

  visibility(maze, player, beamReveal, x, y) {
    const dx = x - player.px;
    const dy = y - player.py;
    const dist = Math.sqrt(dx * dx + dy * dy);
    let v = 0;
    if (dist < LIGHT_RADIUS) v = 1 - (dist / LIGHT_RADIUS) * 0.45;
    if (maze.visited.has(cellKey(x, y))) v = Math.max(v, 0.42);
    if (beamReveal > 0) v = Math.max(v, beamReveal * 0.6);
    return Math.min(1, v);
  }

  drawScene(state) {
    const { ctx } = this;
    const { maze, player } = state;
    const lay = this.layout(maze);
    state.layout = lay;
    ctx.fillStyle = PALETTE.groundDeep;
    ctx.fillRect(0, 0, this.width, this.height);
    this.drawMazeFloor(state, lay);
    this.drawFlasks(state, lay);
    this.drawExit(state, lay);
    this.drawMazeWalls(state, lay);
    this.drawBeam(state, lay);
    this.drawDarkness(state, lay);
    this.drawPlayer(state, lay);
    this.drawVignette(state);
    this.drawMinimap(state);
    if (state.screen === 'title') this.drawTitle(state);
    if (state.screen === 'levelclear') this.drawLevelClear(state);
    if (state.screen === 'win') this.drawWin(state);
  }

  // A faint radial vignette over the play field: the centre stays clear,
  // the corners sink a little deeper into the night, which pushes the eye
  // toward the lantern and makes the lit maze read as a pool of light.
  drawVignette(state) {
    const { ctx } = this;
    const cx = this.width / 2;
    const cy = this.height / 2;
    const inner = Math.min(this.width, this.height) * 0.42;
    const outer = Math.max(this.width, this.height) * 0.72;
    const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    grad.addColorStop(0, 'rgba(10,5,24,0)');
    grad.addColorStop(1, 'rgba(10,5,24,0.30)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawMazeFloor(state, lay) {
    const { ctx } = this;
    const { maze, player, beamReveal } = state;
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        const v = this.visibility(maze, player, beamReveal, x, y);
        const px = lay.ox + x * lay.cell;
        const py = lay.oy + y * lay.cell;
        if (v <= 0.02) {
          ctx.fillStyle = '#150B28';
        } else {
          const visited = maze.visited.has(cellKey(x, y));
          ctx.fillStyle = visited || v > 0.5 ? PALETTE.ground : '#241543';
          ctx.globalAlpha = 0.35 + v * 0.65;
          ctx.fillRect(px, py, lay.cell, lay.cell);
          ctx.globalAlpha = 1;
          continue;
        }
        ctx.fillRect(px, py, lay.cell, lay.cell);
      }
    }
    // Start shore marker.
    const s = maze.start;
    ctx.fillStyle = PALETTE.sage;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.arc(lay.ox + (s.x + 0.5) * lay.cell, lay.oy + (s.y + 0.5) * lay.cell, lay.cell * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  drawMazeWalls(state, lay) {
    const { ctx } = this;
    const { maze, player, beamReveal } = state;
    const t = Math.max(3, Math.floor(lay.cell * 0.16));
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        const cell = getCell(maze, x, y);
        const v = this.visibility(maze, player, beamReveal, x, y);
        if (v <= 0.03) continue;
        const px = lay.ox + x * lay.cell;
        const py = lay.oy + y * lay.cell;
        ctx.fillStyle = v > 0.6 ? PALETTE.lavender : PALETTE.purple;
        ctx.globalAlpha = 0.25 + v * 0.75;
        if (cell.walls.n) ctx.fillRect(px - t / 2, py - t / 2, lay.cell + t, t);
        if (cell.walls.w) ctx.fillRect(px - t / 2, py - t / 2, t, lay.cell + t);
        if (y === maze.height - 1 && cell.walls.s) {
          ctx.fillRect(px - t / 2, py + lay.cell - t / 2, lay.cell + t, t);
        }
        if (x === maze.width - 1 && cell.walls.e) {
          ctx.fillRect(px + lay.cell - t / 2, py - t / 2, t, lay.cell + t);
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  drawFlasks(state, lay) {
    const { ctx } = this;
    const { maze, player, beamReveal } = state;
    for (const flask of maze.flasks) {
      if (flask.collected) continue;
      const v = this.visibility(maze, player, beamReveal, flask.x, flask.y);
      if (v <= 0.05) continue;
      const cx = lay.ox + (flask.x + 0.5) * lay.cell;
      const cy = lay.oy + (flask.y + 0.5) * lay.cell;
      const r = lay.cell * 0.2;
      ctx.globalAlpha = 0.3 + v * 0.7;
      const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
      glow.addColorStop(0, 'rgba(242,160,140,0.55)');
      glow.addColorStop(1, 'rgba(242,160,140,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - r * 2.4, cy - r * 2.4, r * 4.8, r * 4.8);
      ctx.fillStyle = PALETTE.coral;
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.45, cy - r * 0.4);
      ctx.lineTo(cx + r * 0.7, cy + r * 0.75);
      ctx.quadraticCurveTo(cx, cy + r * 1.05, cx - r * 0.7, cy + r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(cx - r * 0.22, cy - r * 0.85, r * 0.44, r * 0.5);
      ctx.fillStyle = PALETTE.cream;
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.25, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  drawExit(state, lay) {
    const { ctx } = this;
    const { maze, player, beamReveal, elapsed } = state;
    const ex = maze.exit.x;
    const ey = maze.exit.y;
    const v = Math.max(this.visibility(maze, player, beamReveal, ex, ey), 0.3);
    const cx = lay.ox + (ex + 0.5) * lay.cell;
    const cy = lay.oy + (ey + 0.5) * lay.cell;
    const cell = lay.cell;
    const unlocked = state.flasksCollected >= state.flasksTotal;
    const pulse = 0.75 + 0.25 * Math.sin(elapsed * 3.2);
    ctx.globalAlpha = v;
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cell * 1.15);
    glow.addColorStop(0, unlocked ? 'rgba(240,205,126,0.8)' : 'rgba(198,161,91,0.45)');
    glow.addColorStop(1, 'rgba(198,161,91,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - cell * 1.15, cy - cell * 1.15, cell * 2.3, cell * 2.3);
    // Lighthouse tower on the exit cell.
    const tw = cell * 0.52;
    const th = cell * 0.92;
    const tx = cx - tw / 2;
    const ty = cy - th / 2;
    ctx.fillStyle = PALETTE.cream;
    ctx.fillRect(tx, ty + th * 0.22, tw, th * 0.78);
    ctx.fillStyle = PALETTE.purple;
    ctx.fillRect(tx, ty + th * 0.42, tw, th * 0.16);
    ctx.fillRect(tx, ty + th * 0.68, tw, th * 0.16);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(tx - tw * 0.12, ty + th * 0.1, tw * 1.24, th * 0.13);
    ctx.fillStyle = unlocked ? PALETTE.goldBright : PALETTE.mist;
    ctx.globalAlpha = v * pulse;
    ctx.beginPath();
    ctx.arc(cx, ty + th * 0.05, cell * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = v;
    // The gold door.
    ctx.fillStyle = unlocked ? PALETTE.goldBright : PALETTE.gold;
    const dw = tw * 0.44;
    const dh = th * 0.3;
    ctx.fillRect(cx - dw / 2, ty + th - dh, dw, dh);
    ctx.fillStyle = PALETTE.groundDeep;
    ctx.beginPath();
    ctx.arc(cx, ty + th - dh / 2, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (!unlocked) {
      ctx.strokeStyle = PALETTE.groundDeep;
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - dw / 2, ty + th - dh, dw, dh);
    }
    ctx.globalAlpha = 1;
  }

  drawBeam(state, lay) {
    const { ctx } = this;
    if (state.beamReveal <= 0) return;
    const { maze } = state;
    const cx = lay.ox + (maze.exit.x + 0.5) * lay.cell;
    const cy = lay.oy + (maze.exit.y + 0.5) * lay.cell;
    const angle = state.beamAngle;
    const len = Math.max(this.width, this.height);
    // Soft-edged beam: the wedge is a clip, and inside it a radial gradient
    // falls off with distance from the lamp, while a second, narrower core
    // wedge keeps the beam's heart bright. Layering three passes with
    // widening spread and dropping alpha feathers the angular edges too,
    // so the sweep reads as light through mist, not a hard triangle.
    const passes = [
      { spread: 0.52, alpha: 0.05 },
      { spread: 0.42, alpha: 0.07 },
      { spread: 0.26, alpha: 0.09 },
    ];
    ctx.save();
    for (const pass of passes) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, len, angle - pass.spread, angle + pass.spread);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, len);
      grad.addColorStop(0, 'rgba(240,205,126,' + (state.beamReveal * pass.alpha * 2.2).toFixed(3) + ')');
      grad.addColorStop(0.45, 'rgba(240,205,126,' + (state.beamReveal * pass.alpha).toFixed(3) + ')');
      grad.addColorStop(1, 'rgba(240,205,126,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(cx - len, cy - len, len * 2, len * 2);
      ctx.restore();
    }
    ctx.restore();
  }

  drawDarkness(state, lay) {
    const { ctx } = this;
    const { player, beamReveal } = state;
    const cx = lay.ox + (player.px + 0.5) * lay.cell;
    const cy = lay.oy + (player.py + 0.5) * lay.cell;
    const lightPx = lay.cell * LIGHT_RADIUS;
    // Warm lantern glow.
    const warm = ctx.createRadialGradient(cx, cy, 0, cx, cy, lightPx);
    warm.addColorStop(0, 'rgba(255,196,96,0.20)');
    warm.addColorStop(1, 'rgba(255,196,96,0)');
    ctx.fillStyle = warm;
    ctx.fillRect(cx - lightPx, cy - lightPx, lightPx * 2, lightPx * 2);
    // Fog beyond the lantern: visited corridors stay dimly remembered.
    const dark = Math.max(0.35, 0.9 - beamReveal * 0.55);
    const fog = ctx.createRadialGradient(cx, cy, lightPx * 0.55, cx, cy, lightPx * 1.75);
    fog.addColorStop(0, 'rgba(13,7,28,0)');
    fog.addColorStop(1, 'rgba(13,7,28,' + dark.toFixed(3) + ')');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, this.width, this.height);
  }

  drawPlayer(state, lay) {
    const { ctx } = this;
    const { player } = state;
    const cx = lay.ox + (player.px + 0.5) * lay.cell;
    const cy = lay.oy + (player.py + 0.5) * lay.cell;
    const r = lay.cell * 0.3;
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.purple;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.32, r * 0.52, Math.PI, Math.PI * 2);
    ctx.fill();
    // Lantern held toward the facing direction.
    const off = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[player.facing] || [0, 1];
    const lx = cx + off[0] * r * 1.05;
    const ly = cy + off[1] * r * 1.05;
    ctx.fillStyle = PALETTE.goldBright;
    ctx.beginPath();
    ctx.arc(lx, ly, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  drawMinimap(state) {
    const { ctx } = this;
    const { maze, player } = state;
    const scale = Math.min(176 / maze.width, 132 / maze.height);
    const mw = Math.ceil(maze.width * scale);
    const mh = Math.ceil(maze.height * scale);
    const mx = this.width - mw - 14;
    const my = 14;
    ctx.fillStyle = 'rgba(16,9,34,0.88)';
    ctx.fillRect(mx - 6, my - 6, mw + 12, mh + 24);
    ctx.strokeStyle = PALETTE.lavender;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(mx - 6, my - 6, mw + 12, mh + 24);
    ctx.fillStyle = PALETTE.mist;
    ctx.font = 'bold 11px Georgia, serif';
    ctx.fillText('CHART', mx, my + mh + 15);
    for (let y = 0; y < maze.height; y++) {
      for (let x = 0; x < maze.width; x++) {
        const key = cellKey(x, y);
        if (!maze.visited.has(key)) continue;
        ctx.fillStyle = PALETTE.sage;
        ctx.fillRect(mx + x * scale, my + y * scale, Math.max(1.6, scale - 0.6), Math.max(1.6, scale - 0.6));
      }
    }
    for (const flask of maze.flasks) {
      if (flask.collected) continue;
      if (!maze.visited.has(cellKey(flask.x, flask.y))) continue;
      ctx.fillStyle = PALETTE.coral;
      ctx.beginPath();
      ctx.arc(mx + (flask.x + 0.5) * scale, my + (flask.y + 0.5) * scale, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    const exitKnown =
      maze.visited.has(cellKey(maze.exit.x, maze.exit.y)) ||
      state.flasksCollected >= state.flasksTotal;
    if (exitKnown) {
      ctx.fillStyle = PALETTE.goldBright;
      ctx.fillRect(mx + maze.exit.x * scale - 1, my + maze.exit.y * scale - 1, scale + 2, scale + 2);
    }
    ctx.fillStyle = PALETTE.cream;
    ctx.beginPath();
    ctx.arc(mx + (player.px + 0.5) * scale, my + (player.py + 0.5) * scale, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  overlayPanel(state, title, lines, accent) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(20,11,42,0.88)';
    ctx.fillRect(0, 0, this.width, this.height);
    const pw = 620;
    const ph = 300;
    const px = (this.width - pw) / 2;
    const py = (this.height - ph) / 2;
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = accent || PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = PALETTE.cream;
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, this.width / 2, py + 68);
    ctx.font = '19px Georgia, serif';
    ctx.fillStyle = PALETTE.mist;
    lines.forEach((line, i) => {
      ctx.fillText(line, this.width / 2, py + 122 + i * 32);
    });
    ctx.textAlign = 'left';
  }

  drawTitle(state) {
    this.overlayPanel(state, "Lamplighter's Maze", [
      'Carry your lantern through the dark to the lighthouse door.',
      'Gather 3 lamp-oil flasks on each shore — the gold door stays',
      'locked until the lamp can burn. Wrong turns cost steps and time.',
      'Move: Arrow keys or WASD (hold to keep walking) · Click a next',
      'cell to step there · M mutes · The beam reveals the maze, briefly.',
      'Press Enter or click Start to light the lamp.',
    ], PALETTE.gold);
  }

  drawLevelClear(state) {
    this.overlayPanel(state, state.levelName + ' — Lit!', [
      'The lighthouse lamp catches and burns bright.',
      'Time ' + state.timeText + ' · Steps ' + state.totalSteps,
      'The next shore is darker, and larger…',
    ], PALETTE.sage);
  }

  drawWin(state) {
    this.overlayPanel(state, 'The Light Is Lit', [
      'All three shores crossed. The harbour is safe tonight.',
      'Total time ' + state.timeText,
      'Total steps ' + state.totalSteps,
      state.rating,
      'Press Enter or click Play Again to relight the lamp.',
    ], PALETTE.goldBright);
  }
}
