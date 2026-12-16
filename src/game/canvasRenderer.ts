import type { MazeMap } from '../../shared/gameLogic.ts';
import {
  ARCADE_ZONE_COLORS,
  type AirplaneSimState,
  type ArcadeCanvasPalette,
  type BalloonEntity,
  type ContinuousMazeState,
  type FloatingPopupPool,
  type ParticlePool,
} from './arcadeEngine.ts';

export function syncCanvasHiDpi(
  canvas: HTMLCanvasElement,
  logicalWidth: number,
  logicalHeight: number,
): CanvasRenderingContext2D | null {
  const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  const targetW = Math.round(logicalWidth * dpr);
  const targetH = Math.round(logicalHeight * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function drawWrappedCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  maxWidth: number,
  isAr: boolean,
  color: string,
  baseFontSize = 15,
  maxLines = 3,
): void {
  const clean = text.trim();
  if (!clean) return;

  ctx.save();
  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;

  let fontSize = baseFontSize;
  let lines: string[] = [];

  for (let attempt = 0; attempt < 3; attempt++) {
    ctx.font = `700 ${fontSize}px 'Alexandria', 'Inter', system-ui, sans-serif`;
    const words = clean.split(/\s+/);
    lines = [];
    let current = '';

    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);

    if (lines.length <= maxLines) break;
    fontSize = Math.max(11, fontSize - 1.5);
  }

  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    const last = lines[maxLines - 1];
    lines[maxLines - 1] = last.length > 3 ? `${last.slice(0, last.length - 2)}…` : last;
  }

  const lineHeight = fontSize * 1.25;
  const startY = cy - ((lines.length - 1) * lineHeight) / 2;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], cx, startY + i * lineHeight, maxWidth + 6);
  }
  ctx.restore();
}

export function drawSkyBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArcadeCanvasPalette,
  scrollX: number,
  elapsed: number,
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(1, palette.skyBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (palette.stars) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 28; i++) {
      const sx = ((i * 97 - scrollX * (0.2 + (i % 3) * 0.12)) % width + width) % width;
      const sy = ((i * 53) % (height - 40)) + 16;
      const twinkle = 1 + Math.sin(elapsed * 3 + i) * 0.55;
      ctx.beginPath();
      ctx.arc(sx, sy, twinkle, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (palette.bubbles) {
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.35)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const bx = (i * 63 + Math.sin(elapsed + i) * 12) % width;
      const by = height - (((elapsed * (22 + (i % 4) * 9) + i * 48) % (height + 30)) - 15);
      ctx.beginPath();
      ctx.arc(bx, by, 4 + (i % 4) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Parallax drifting clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    for (let i = 0; i < 6; i++) {
      const cx = (((i * 185 - scrollX * (0.25 + (i % 2) * 0.15)) % (width + 160)) + (width + 160)) % (width + 160) - 80;
      const cy = 46 + (i % 3) * 98;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.arc(cx + 22, cy - 8, 28, 0, Math.PI * 2);
      ctx.arc(cx + 48, cy, 22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawParticlesAndPopups(
  ctx: CanvasRenderingContext2D,
  particles: ParticlePool,
  popups: FloatingPopupPool,
  isAr: boolean,
): void {
  for (let i = 0; i < particles.slots.length; i++) {
    const p = particles.slots[i];
    if (!p.active) continue;
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    if (p.shape === 'rect') {
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 8);
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.65);
    } else if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size + p.life * 45, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + p.alpha * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (let i = 0; i < popups.slots.length; i++) {
    const f = popups.slots[i];
    if (!f.active) continue;
    const progress = f.life / f.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress * progress);
    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.font = `800 18px 'Alexandria', 'Inter', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

export function drawBalloonsScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArcadeCanvasPalette,
  balloons: BalloonEntity[],
  particles: ParticlePool,
  popups: FloatingPopupPool,
  elapsed: number,
  isAr: boolean,
  hoveredOptIdx: number | null,
): void {
  drawSkyBackdrop(ctx, width, height, palette, elapsed * 24, elapsed);

  for (let i = 0; i < balloons.length; i++) {
    const b = balloons[i];
    if (b.popped) continue;
    const isHovered = hoveredOptIdx === b.optionIndex;
    const scale = b.scale * (isHovered ? 1.07 : 1);

    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(scale, scale);

    // Swaying curved string
    const sway = Math.sin(elapsed * 3.1 + b.phase) * 9 - b.vx * 0.14;
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, b.ry + 6);
    ctx.quadraticCurveTo(sway * 0.5, b.ry + 36, sway, b.ry + 72);
    ctx.stroke();

    // Soft drop shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.beginPath();
    ctx.ellipse(3, 7, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Balloon body gradient
    const bGrad = ctx.createRadialGradient(-b.rx * 0.3, -b.ry * 0.32, 6, 0, 0, b.ry * 1.1);
    bGrad.addColorStop(0, '#FFFFFF');
    bGrad.addColorStop(0.18, b.color);
    bGrad.addColorStop(1, b.color);

    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, b.rx, b.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.lineWidth = isHovered ? 3.5 : 2.5;
    ctx.strokeStyle = isHovered ? '#FFFFFF' : 'rgba(255, 255, 255, 0.85)';
    ctx.stroke();

    // Balloon knot
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.moveTo(-6, b.ry + 7);
    ctx.lineTo(6, b.ry + 7);
    ctx.lineTo(0, b.ry - 1);
    ctx.closePath();
    ctx.fill();

    // Glossy specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    ctx.beginPath();
    ctx.ellipse(-b.rx * 0.42, -b.ry * 0.36, 9, 18, -0.45, 0, Math.PI * 2);
    ctx.fill();

    // Number tag
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.beginPath();
    ctx.arc(0, -b.ry + 18, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 11px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(b.optionIndex + 1), 0, -b.ry + 18);

    // Answer label
    drawWrappedCanvasText(ctx, b.label, 0, 4, b.rx * 1.55, isAr, '#FFFFFF', 14.5, 3);

    ctx.restore();
  }

  drawParticlesAndPopups(ctx, particles, popups, isAr);
}

export function drawAirplaneScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  palette: ArcadeCanvasPalette,
  sim: AirplaneSimState,
  particles: ParticlePool,
  popups: FloatingPopupPool,
  elapsed: number,
  isAr: boolean,
  shakeOffset: { x: number; y: number },
): void {
  ctx.save();
  ctx.translate(shakeOffset.x, shakeOffset.y);
  drawSkyBackdrop(ctx, width, height, palette, sim.scrollX, elapsed);

  // Subtle horizontal speed wind streaks
  ctx.strokeStyle = palette.stars || palette.bubbles ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const lx = width - (((sim.scrollX * 1.8 + i * 165) % (width + 120)) - 60);
    const ly = 32 + i * 52;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(lx + 42, ly);
    ctx.stroke();
  }

  // Incoming stylized answer cloud banners
  for (let i = 0; i < sim.clouds.length; i++) {
    const c = sim.clouds[i];
    if (c.collected) continue;
    const cy = c.y + Math.sin(elapsed * 2 + c.bobPhase) * 6;
    const aligned = Math.abs(sim.planeY - cy) < c.height * 0.55;

    ctx.save();
    ctx.translate(c.x, cy);

    // Cloud puffs + pill banner
    const r = c.height / 2;
    const x0 = -c.width / 2;
    const y0 = -c.height / 2;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.beginPath();
    ctx.roundRect(x0 + 3, y0 + 5, c.width, c.height, r);
    ctx.fill();

    ctx.fillStyle = palette.cloudFill;
    ctx.strokeStyle = aligned ? ARCADE_ZONE_COLORS[c.optionIndex % ARCADE_ZONE_COLORS.length] : palette.cloudBorder;
    ctx.lineWidth = aligned ? 3.5 : 2;
    ctx.beginPath();
    ctx.roundRect(x0, y0, c.width, c.height, r);
    ctx.fill();
    ctx.stroke();

    // Option index badge on left edge of cloud
    const badgeColor = ARCADE_ZONE_COLORS[c.optionIndex % ARCADE_ZONE_COLORS.length];
    ctx.fillStyle = badgeColor;
    ctx.beginPath();
    ctx.arc(x0 + 24, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 13px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(c.optionIndex + 1), x0 + 24, 0);

    drawWrappedCanvasText(
      ctx,
      c.label,
      14,
      0,
      c.width - 66,
      isAr,
      palette.cloudText,
      14,
      2,
    );

    ctx.restore();
  }

  // Player Airplane with banking tilt + spinning propeller + contrail
  ctx.save();
  ctx.translate(sim.planeX, sim.planeY);
  ctx.rotate(sim.tilt);

  // Engine contrail ribbon
  ctx.strokeStyle = sim.boostTimer > 0 ? '#FBBF24' : 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = sim.boostTimer > 0 ? 5 : 3;
  ctx.beginPath();
  ctx.moveTo(-36, 2);
  ctx.lineTo(-92, 2 + Math.sin(elapsed * 18) * 3);
  ctx.stroke();

  // Tail fin
  ctx.fillStyle = '#4F46E5';
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-42, -20);
  ctx.lineTo(-22, -18);
  ctx.lineTo(-10, -2);
  ctx.closePath();
  ctx.fill();

  // Fuselage
  ctx.fillStyle = '#6657E8';
  ctx.beginPath();
  ctx.ellipse(2, 0, 34, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cockpit canopy
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.ellipse(10, -7, 13, 7, 0.1, Math.PI, 0);
  ctx.fill();

  // Wings
  ctx.fillStyle = '#23B99A';
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.lineTo(14, 2);
  ctx.lineTo(4, 20);
  ctx.lineTo(-12, 18);
  ctx.closePath();
  ctx.fill();

  // Spinning nose propeller
  const propHalf = 4 + Math.abs(Math.sin(sim.propPhase)) * 16;
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(37, -propHalf);
  ctx.lineTo(37, propHalf);
  ctx.stroke();
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath();
  ctx.arc(36, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  drawParticlesAndPopups(ctx, particles, popups, isAr);
  ctx.restore();
}

export function drawMazeScene(
  ctx: CanvasRenderingContext2D,
  maze: MazeMap,
  state: ContinuousMazeState,
  palette: ArcadeCanvasPalette,
  particles: ParticlePool,
  popups: FloatingPopupPool,
  elapsed: number,
  roundIndex: number,
  isAr: boolean,
): void {
  const cell = 38;
  const width = maze.cols * cell;
  const height = maze.rows * cell;

  const shakeMag = state.trauma * state.trauma * 8;
  const sx = (Math.random() - 0.5) * 2 * shakeMag;
  const sy = (Math.random() - 0.5) * 2 * shakeMag;

  ctx.save();
  ctx.clearRect(0, 0, width, height);
  ctx.translate(sx, sy);

  // Tiles & beveled 3D-feel maze walls
  for (let r = 0; r < maze.rows; r++) {
    for (let c = 0; c < maze.cols; c++) {
      const x = c * cell;
      const y = r * cell;
      if (maze.grid[r][c] === 1) {
        ctx.fillStyle = palette.mazeWallSide;
        ctx.fillRect(x, y, cell, cell);
        ctx.fillStyle = palette.mazeWallTop;
        ctx.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 6);
        ctx.strokeStyle = palette.mazeWallBorder;
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      } else {
        ctx.fillStyle = (r + c) % 2 === 0 ? palette.mazeFloorA : palette.mazeFloorB;
        ctx.fillRect(x, y, cell, cell);
      }
    }
  }

  // Answer corner portals with gentle pulsing aura
  for (const z of maze.zones) {
    const cx = (z.c + 0.5) * cell;
    const cy = (z.r + 0.5) * cell;
    const color = ARCADE_ZONE_COLORS[z.optionIndex % ARCADE_ZONE_COLORS.length];
    const pulse = 1 + Math.sin(elapsed * 4.5 + z.optionIndex) * 0.08;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = `${color}33`;
    ctx.beginPath();
    ctx.arc(0, 0, cell * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-cell * 0.36, -cell * 0.36, cell * 0.72, cell * 0.72, 9);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = `800 15px ui-monospace, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(z.optionIndex + 1), 0, 1);
    ctx.restore();
  }

  // Helper to draw expressive chaser sprite
  const drawChaser = (xTile: number, yTile: number, bodyColor: string, angerOffset: number) => {
    const cx = xTile * cell;
    const cy = yTile * cell + Math.sin(elapsed * 7 + angerOffset) * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 11, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(0, -1, 12.5, Math.PI, 0);
    ctx.lineTo(12.5, 11);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 11);
    ctx.lineTo(-6, 7);
    ctx.lineTo(-12.5, 11);
    ctx.closePath();
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4.5, -2, 3.5, 0, Math.PI * 2);
    ctx.arc(4.5, -2, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-4.5, -2, 1.6, 0, Math.PI * 2);
    ctx.arc(4.5, -2, 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawChaser(state.enemyX, state.enemyY, '#E11D48', 0);
  if (roundIndex >= 1) {
    drawChaser(state.enemy2X, state.enemy2Y, '#EA580C', 2.1);
  }

  // Player explorer character (blinks softly during spawn grace / hit invulnerability)
  const blinkVisible = state.invulnTimer <= 0 || Math.floor(state.invulnTimer * 14) % 2 === 0;
  if (blinkVisible) {
    const px = state.playerX * cell;
    const py = state.playerY * cell + Math.sin(state.walkPhase) * 1.8;
    ctx.save();
    ctx.translate(px, py);

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 11, 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = '#6657E8';
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Directional eyes looking in movement angle
    const lookX = Math.cos(state.playerAngle) * 3;
    const lookY = Math.sin(state.playerAngle) * 3;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-4 + lookX * 0.4, -2 + lookY * 0.4, 3.3, 0, Math.PI * 2);
    ctx.arc(4 + lookX * 0.4, -2 + lookY * 0.4, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(-4 + lookX * 0.85, -2 + lookY * 0.85, 1.5, 0, Math.PI * 2);
    ctx.arc(4 + lookX * 0.85, -2 + lookY * 0.85, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawParticlesAndPopups(ctx, particles, popups, isAr);
  ctx.restore();
}
