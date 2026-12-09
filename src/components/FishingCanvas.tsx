import { useEffect, useRef, useState } from 'react';
import {
  BAITS_BY_ID,
  FISH_BY_ID,
  LINES_BY_ID,
  LOCATIONS_BY_ID,
  RODS_BY_ID,
} from '../data/gameData';
import { useGameStore } from '../store/useGameStore';
import type { CaughtFish, Fish, FloatState, Location, LocationId } from '../types/game';

const HORIZON_RATIO = 0.46;
const SHORE_RATIO = 0.88;
const CAST_DURATION = 0.55;
const CAUGHT_DURATION = 1.7;

interface Vec {
  x: number;
  y: number;
}

interface Cloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  alpha: number;
}

interface Ripple {
  x: number;
  y: number;
  age: number;
  life: number;
  radius: number;
}

interface HookedFish {
  fish: Fish;
  weight: number;
  resistance: number;
  tension: number;
  progress: number;
  seed: number;
}

interface Toast {
  text: string;
  kind: 'good' | 'warn';
  until: number;
}

interface CaughtAnimation {
  fish: Fish;
  age: number;
}

interface Scene {
  phase: FloatState;
  time: number;
  locationId: LocationId;
  dims: { w: number; h: number };
  horizon: number;
  shoreTop: number;
  rodTip: Vec;
  float: Vec;
  castFrom: Vec;
  castTarget: Vec;
  castT: number;
  waitLeft: number;
  biteLeft: number;
  biteWindow: number;
  pending: { fish: Fish; weight: number } | null;
  hook: HookedFish | null;
  holdPoint: Vec;
  caught: CaughtAnimation | null;
  caughtTimer: number;
  holding: boolean;
  ripples: Ripple[];
  clouds: Cloud[];
  splashTimer: number;
  toast: Toast | null;
}

interface UiState {
  phase: FloatState;
  tension: number;
  progress: number;
  holding: boolean;
  toast: { text: string; kind: 'good' | 'warn' } | null;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const lerpVec = (a: Vec, b: Vec, t: number): Vec => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

const randomBetween = (min: number, max: number) => min + Math.random() * (max - min);

function createClouds(): Cloud[] {
  return Array.from({ length: 7 }, () => ({
    x: Math.random() * 1.2 - 0.1,
    y: 0.08 + Math.random() * 0.26,
    scale: 0.55 + Math.random() * 0.9,
    speed: 0.004 + Math.random() * 0.008,
    alpha: 0.35 + Math.random() * 0.35,
  }));
}

function createScene(): Scene {
  return {
    phase: 'idle',
    time: 0,
    locationId: useGameStore.getState().currentLocation,
    dims: { w: 0, h: 0 },
    horizon: 0,
    shoreTop: 0,
    rodTip: { x: 0, y: 0 },
    float: { x: 0, y: 0 },
    castFrom: { x: 0, y: 0 },
    castTarget: { x: 0, y: 0 },
    castT: 0,
    waitLeft: 0,
    biteLeft: 0,
    biteWindow: 0,
    pending: null,
    hook: null,
    holdPoint: { x: 0, y: 0 },
    caught: null,
    caughtTimer: 0,
    holding: false,
    ripples: [],
    clouds: createClouds(),
    splashTimer: 0,
    toast: null,
  };
}

function spawnRipple(scene: Scene, position: Vec, radius: number, life: number) {
  scene.ripples.push({ x: position.x, y: position.y, age: 0, life, radius });
  if (scene.ripples.length > 60) {
    scene.ripples.splice(0, scene.ripples.length - 60);
  }
}

function resetFloat(scene: Scene) {
  scene.phase = 'idle';
  scene.pending = null;
  scene.hook = null;
  scene.caught = null;
  scene.caughtTimer = 0;
  scene.holding = false;
}

function showToast(scene: Scene, text: string, kind: 'good' | 'warn', duration = 2.6) {
  scene.toast = { text, kind, until: scene.time + duration };
}

function pickFish(): { fish: Fish; weight: number } | null {
  const state = useGameStore.getState();
  const location = LOCATIONS_BY_ID[state.currentLocation];
  const bait = BAITS_BY_ID[state.equipment.baitId];
  const pool = location.fishPool.map((id) => FISH_BY_ID[id]);
  if (pool.length === 0) {
    return null;
  }
  const weights = pool.map((fish) =>
    fish.favoriteBait === bait.id ? 3 + bait.biteBonus * 6 : 0.6 + bait.biteBonus * 0.4,
  );
  const total = weights.reduce((sum, value) => sum + value, 0);
  let roll = Math.random() * total;
  let chosen = pool[0];
  for (let index = 0; index < pool.length; index += 1) {
    roll -= weights[index];
    if (roll <= 0) {
      chosen = pool[index];
      break;
    }
  }
  const rollWeight = Math.pow(Math.random(), 1.7);
  const rawWeight = chosen.minWeight + (chosen.maxWeight - chosen.minWeight) * rollWeight;
  const weight = Math.max(0.05, Math.round(rawWeight * 100) / 100);
  return { fish: chosen, weight };
}

function gearPower(): number {
  const { equipment } = useGameStore.getState();
  const rod = RODS_BY_ID[equipment.rodId];
  const line = LINES_BY_ID[equipment.lineId];
  return Math.max(0.85, (rod.maxLoad + line.strength) / 80);
}

function hookFish(scene: Scene) {
  if (scene.phase !== 'biting' || !scene.pending) {
    return;
  }
  scene.hook = {
    fish: scene.pending.fish,
    weight: scene.pending.weight,
    resistance: scene.pending.fish.resistance,
    tension: 24,
    progress: 0.32,
    seed: Math.random() * 10,
  };
  scene.holdPoint = { ...scene.float };
  scene.pending = null;
  scene.phase = 'reeling';
  scene.holding = true;
  spawnRipple(scene, scene.float, 72, 0.8);
}

function landFish(scene: Scene, hook: HookedFish) {
  const store = useGameStore.getState();
  const price = Math.max(1, Math.round(hook.weight * hook.fish.pricePerKg));
  const caught: CaughtFish = {
    id: `catch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    fishId: hook.fish.id,
    name: hook.fish.name,
    weight: hook.weight,
    price,
    caughtAt: Date.now(),
    locationId: store.currentLocation,
  };
  store.addCatch(caught);
  scene.pending = null;
  scene.hook = null;
  scene.holding = false;
  scene.caught = { fish: hook.fish, age: 0 };
  scene.caughtTimer = CAUGHT_DURATION;
  scene.phase = 'caught';
  scene.toast = null;
  spawnRipple(scene, scene.float, 90, 1.1);
}

function bobberPosition(scene: Scene): Vec {
  if (scene.phase === 'reeling' && scene.hook) {
    const pull = easeOutCubic(Math.min(scene.hook.progress, 1)) * 0.62;
    const near = { x: scene.dims.w * 0.72, y: scene.dims.h * 0.8 };
    return lerpVec(scene.holdPoint, near, pull);
  }
  return scene.float;
}

function update(scene: Scene, dt: number) {
  scene.time += dt;

  const storeLocation = useGameStore.getState().currentLocation;
  if (storeLocation !== scene.locationId) {
    scene.locationId = storeLocation;
    resetFloat(scene);
  }

  for (const cloud of scene.clouds) {
    cloud.x += cloud.speed * dt;
    if (cloud.x > 1.18) {
      cloud.x = -0.18;
    }
  }

  for (const ripple of scene.ripples) {
    ripple.age += dt;
  }
  if (scene.ripples.length > 0) {
    scene.ripples = scene.ripples.filter((ripple) => ripple.age < ripple.life);
  }

  const { w, h } = scene.dims;
  scene.horizon = h * HORIZON_RATIO;
  scene.shoreTop = h * SHORE_RATIO;
  scene.rodTip = { x: w * 0.82, y: h * 0.52 };

  if (scene.phase === 'reeling' && scene.hook) {
    const bend = Math.min(scene.hook.tension / 100, 1);
    scene.rodTip = { x: w * 0.82 - 30 * bend, y: h * 0.52 + 40 * bend };
  }

  if (scene.toast && scene.time >= scene.toast.until) {
    scene.toast = null;
  }

  switch (scene.phase) {
    case 'idle':
      break;

    case 'casting': {
      scene.castT += dt / CAST_DURATION;
      const progress = Math.min(scene.castT, 1);
      const base = lerpVec(scene.castFrom, scene.castTarget, easeOutCubic(progress));
      scene.float = { x: base.x, y: base.y - Math.sin(Math.PI * progress) * 110 };
      if (progress >= 1) {
        scene.float = { ...scene.castTarget };
        scene.phase = 'waiting';
        scene.waitLeft = randomBetween(3, 8);
        scene.splashTimer = 1.2;
        spawnRipple(scene, scene.float, 60, 0.9);
      }
      break;
    }

    case 'waiting': {
      scene.waitLeft -= dt;
      scene.splashTimer -= dt;
      if (scene.splashTimer <= 0) {
        spawnRipple(scene, scene.float, randomBetween(22, 34), 0.9);
        scene.splashTimer = randomBetween(0.9, 1.8);
      }
      if (scene.waitLeft <= 0) {
        const pending = pickFish();
        if (!pending) {
          resetFloat(scene);
          showToast(scene, 'Здесь сегодня не клюёт — смените наживку.', 'warn');
        } else {
          scene.pending = pending;
          scene.phase = 'biting';
          scene.biteWindow = randomBetween(2, 2.8);
          scene.biteLeft = scene.biteWindow;
          scene.splashTimer = 0.2;
          spawnRipple(scene, scene.float, 48, 0.6);
        }
      }
      break;
    }

    case 'biting': {
      scene.biteLeft -= dt;
      scene.splashTimer -= dt;
      if (scene.splashTimer <= 0) {
        spawnRipple(scene, scene.float, randomBetween(30, 46), 0.5);
        scene.splashTimer = 0.16;
      }
      if (scene.biteLeft <= 0) {
        scene.pending = null;
        scene.phase = 'idle';
        showToast(scene, 'Поклёвка сорвалась — рыба ушла.', 'warn');
      }
      break;
    }

    case 'reeling': {
      const hooked = scene.hook;
      if (!hooked) {
        resetFloat(scene);
        break;
      }
      const power = gearPower();
      if (scene.holding) {
        const wobble = 1 + Math.sin(scene.time * 5.4 + hooked.seed) * 0.22;
        hooked.tension += (dt * (46 + hooked.resistance * 30) * wobble) / power;
        hooked.progress += dt * (0.24 / hooked.resistance) * (0.72 + 0.28 * Math.min(power, 2.2));
      } else {
        hooked.tension -= dt * 46;
        hooked.progress -= dt * (0.055 + hooked.resistance * 0.03);
      }
      hooked.tension = clamp(hooked.tension, 0, 100);

      if (scene.holding && Math.random() < dt * 6) {
        spawnRipple(scene, bobberPosition(scene), randomBetween(18, 34), 0.55);
      }

      if (hooked.tension >= 100) {
        resetFloat(scene);
        showToast(scene, 'Леска не выдержала — обрыв! Рыба ушла.', 'warn', 3);
      } else if (hooked.progress <= 0) {
        resetFloat(scene);
        showToast(scene, 'Рыба сошла с крючка — попробуйте ещё раз.', 'warn', 3);
      } else if (hooked.progress >= 1) {
        landFish(scene, hooked);
      }
      break;
    }

    case 'caught': {
      if (scene.caught) {
        scene.caught.age += dt;
      }
      scene.caughtTimer -= dt;
      if (scene.caughtTimer <= 0) {
        resetFloat(scene);
      }
      break;
    }

    default:
      break;
  }
}

function drawScene(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { w, h } = scene.dims;
  if (w === 0 || h === 0) {
    return;
  }
  const location = LOCATIONS_BY_ID[scene.locationId];
  ctx.clearRect(0, 0, w, h);
  drawSky(ctx, scene, location);
  drawHills(ctx, scene, location);
  drawWater(ctx, scene, location);
  drawShore(ctx, scene, location);
  drawRod(ctx, scene);
  drawLine(ctx, scene);
  drawUnderwaterFish(ctx, scene);
  drawFloat(ctx, scene);
  drawCaughtFish(ctx, scene);
}

function drawCloud(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  alpha: number,
) {
  ctx.save();
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * scale, 20 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 34 * scale, y + 6 * scale, 28 * scale, 14 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 32 * scale, y + 7 * scale, 24 * scale, 13 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 8 * scale, y - 12 * scale, 24 * scale, 15 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const gradient = ctx.createLinearGradient(0, 0, 0, scene.horizon);
  gradient.addColorStop(0, location.palette.skyTop);
  gradient.addColorStop(1, location.palette.skyBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, scene.horizon + 2);

  const sunX = w * 0.76;
  const sunY = h * 0.16;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 170);
  glow.addColorStop(0, 'rgba(255, 247, 214, 0.95)');
  glow.addColorStop(0.3, 'rgba(255, 238, 178, 0.4)');
  glow.addColorStop(1, 'rgba(255, 238, 178, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 250, 224, 0.98)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 30, 0, Math.PI * 2);
  ctx.fill();

  for (const cloud of scene.clouds) {
    drawCloud(ctx, cloud.x * w, cloud.y * h, cloud.scale, cloud.alpha);
  }

  ctx.strokeStyle = 'rgba(50, 75, 90, 0.35)';
  ctx.lineWidth = 1.4;
  for (let index = 0; index < 3; index += 1) {
    const birdX = ((scene.time * (9 + index * 3) + index * 340) % (w + 240)) - 120;
    const birdY = h * (0.12 + index * 0.04) + Math.sin(scene.time * 1.3 + index) * 8;
    const wing = 5 + index;
    ctx.beginPath();
    ctx.moveTo(birdX - wing, birdY);
    ctx.quadraticCurveTo(birdX - wing / 2, birdY - wing * 0.7, birdX, birdY);
    ctx.quadraticCurveTo(birdX + wing / 2, birdY - wing * 0.7, birdX + wing, birdY);
    ctx.stroke();
  }
}

function drawHills(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w } = scene.dims;
  const horizon = scene.horizon;
  const hillHeight = scene.dims.h * 0.09;

  ctx.fillStyle = location.palette.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.18, horizon - hillHeight * 1.1, w * 0.4, horizon - hillHeight * 0.2);
  ctx.quadraticCurveTo(w * 0.58, horizon - hillHeight * 1.3, w * 0.78, horizon - hillHeight * 0.35);
  ctx.quadraticCurveTo(w * 0.9, horizon - hillHeight * 0.8, w, horizon - hillHeight * 0.15);
  ctx.lineTo(w, horizon);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = location.palette.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.quadraticCurveTo(w * 0.22, horizon - hillHeight * 0.55, w * 0.46, horizon - hillHeight * 0.1);
  ctx.quadraticCurveTo(w * 0.68, horizon - hillHeight * 0.5, w * 0.86, horizon - hillHeight * 0.08);
  ctx.quadraticCurveTo(w * 0.94, horizon - hillHeight * 0.3, w, horizon);
  ctx.closePath();
  ctx.fill();
}

function drawWater(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const horizon = scene.horizon;
  const waterHeight = h - horizon;
  const gradient = ctx.createLinearGradient(0, horizon, 0, h);
  gradient.addColorStop(0, location.palette.waterTop);
  gradient.addColorStop(1, location.palette.waterBottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, horizon, w, waterHeight);

  const sunX = w * 0.76;
  for (let index = 0; index < 26; index += 1) {
    const p = index / 25;
    const y = horizon + Math.pow(p, 1.35) * waterHeight * 0.7;
    const shimmer = 0.55 + 0.45 * Math.sin(scene.time * 2.1 + index * 1.9);
    const width = (10 + p * 62) * shimmer;
    ctx.fillStyle = `rgba(255, 244, 198, ${0.16 * (1 - p * 0.55)})`;
    const offsetX = Math.sin(scene.time * 1.3 + index * 2.2) * 16 * p;
    ctx.fillRect(sunX - width / 2 + offsetX, y, width, 1.6 + p * 2.2);
  }

  for (let index = 0; index < 15; index += 1) {
    const p = index / 14;
    const y = horizon + Math.pow(p, 1.7) * waterHeight;
    const amplitude = 0.8 + p * 4.5;
    const alpha = 0.05 + p * 0.1;
    ctx.strokeStyle = `rgba(236, 252, 255, ${alpha})`;
    ctx.lineWidth = 0.7 + p * 1.5;
    ctx.beginPath();
    let first = true;
    for (let x = -10; x <= w + 10; x += 16) {
      const wave = Math.sin(x * 0.012 + scene.time * (0.8 + p * 0.9) + index * 1.7) * amplitude;
      if (first) {
        ctx.moveTo(x, y + wave);
        first = false;
      } else {
        ctx.lineTo(x, y + wave);
      }
    }
    ctx.stroke();
  }

  for (const ripple of scene.ripples) {
    const progress = clamp(ripple.age / ripple.life, 0, 1);
    const radius = 3 + ripple.radius * easeOutCubic(progress);
    ctx.strokeStyle = `rgba(244, 255, 255, ${0.45 * (1 - progress)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ripple.x, ripple.y, radius, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShore(ctx: CanvasRenderingContext2D, scene: Scene, location: Location) {
  const { w, h } = scene.dims;
  const top = scene.shoreTop;
  const edge = (x: number) => top + Math.sin(x * 0.009) * 9 + Math.sin(x * 0.026 + 1.4) * 6;

  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, edge(0));
  for (let x = 0; x <= w; x += 18) {
    ctx.lineTo(x, edge(x));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  const gradient = ctx.createLinearGradient(0, top, 0, h);
  gradient.addColorStop(0, location.palette.shore);
  gradient.addColorStop(1, location.palette.shoreDark);
  ctx.fillStyle = gradient;
  ctx.fill();

  ctx.strokeStyle = 'rgba(240, 255, 250, 0.28)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let x = 0; x <= w; x += 18) {
    if (x === 0) {
      ctx.moveTo(x, edge(x));
    } else {
      ctx.lineTo(x, edge(x));
    }
  }
  ctx.stroke();

  for (let x = 6; x < w; x += 11) {
    const baseY = edge(x) + 3;
    const height = 7 + ((x * 7) % 15);
    const sway = Math.sin(scene.time * 1.7 + x * 0.06) * 2.4;
    ctx.strokeStyle = 'rgba(56, 110, 58, 0.55)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.5, baseY - height * 0.6, x + sway, baseY - height);
    ctx.stroke();
  }

  for (let x = 40; x < w; x += 97) {
    const y = edge(x) + 16 + ((x * 13) % 10);
    ctx.fillStyle = 'rgba(255, 245, 240, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawReeds(ctx, scene, w * 0.045, 1);
  drawReeds(ctx, scene, w * 0.955, -1);
}

function drawReeds(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  baseX: number,
  direction: number,
) {
  const { h } = scene.dims;
  const baseY = h * 1.01;

  for (let index = 0; index < 8; index += 1) {
    const offset = index * 13 * direction;
    const height = 110 + ((index * 37) % 70);
    const sway = Math.sin(scene.time * 1.1 + index * 1.6 + direction) * (7 + index);
    const startX = baseX + offset;
    const tipX = startX + direction * 10 + sway;
    const tipY = baseY - height;

    ctx.strokeStyle = index % 2 === 0 ? '#3c6b3d' : '#4d7d45';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(startX, baseY);
    ctx.quadraticCurveTo(
      startX + direction * 4 + sway * 0.4,
      baseY - height * 0.55,
      tipX,
      tipY,
    );
    ctx.stroke();

    if (index % 3 === 0) {
      ctx.save();
      ctx.translate(tipX, tipY + 8);
      ctx.rotate(direction * 0.16 + sway * 0.01);
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath();
      ctx.ellipse(0, 0, 5, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawRod(ctx: CanvasRenderingContext2D, scene: Scene) {
  const { w, h } = scene.dims;
  const base = { x: w * 1.06, y: h * 1.04 };
  const tip = scene.rodTip;

  ctx.save();
  ctx.lineCap = 'round';
  const gradient = ctx.createLinearGradient(base.x, base.y, tip.x, tip.y);
  gradient.addColorStop(0, '#4e3521');
  gradient.addColorStop(0.35, '#8a6238');
  gradient.addColorStop(1, '#e3cca4');
  ctx.strokeStyle = gradient;
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.quadraticCurveTo((base.x + tip.x) / 2 + 14, (base.y + tip.y) / 2 + 6, tip.x, tip.y);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 238, 202, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  const midX = base.x * 0.5 + tip.x * 0.5;
  const midY = base.y * 0.5 + tip.y * 0.5;
  ctx.moveTo(midX, midY);
  ctx.quadraticCurveTo((midX + tip.x) / 2 + 6, (midY + tip.y) / 2, tip.x, tip.y);
  ctx.stroke();

  const reelX = base.x * 0.6 + tip.x * 0.4;
  const reelY = base.y * 0.6 + tip.y * 0.4;
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(reelX, reelY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(reelX, reelY, 4.5, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.arc(tip.x, tip.y, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLine(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase === 'idle') {
    return;
  }
  const start = scene.rodTip;
  const end = bobberPosition(scene);
  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  let sag = Math.min(72, 16 + distance * 0.1);
  if (scene.phase === 'reeling') {
    sag *= scene.holding ? 0.22 : 0.5;
  }
  if (scene.phase === 'casting') {
    sag = 6;
  }
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2 + sag;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(22, 50, 60, 0.24)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(start.x + 1, start.y + 2);
  ctx.quadraticCurveTo(midX, midY + 2, end.x, end.y - 5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(midX, midY, end.x, end.y - 7);
  ctx.stroke();
  ctx.restore();
}

function drawFishShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  rotation: number,
  scale: number,
  wiggle: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation + Math.sin(wiggle) * 0.14);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;

  ctx.beginPath();
  ctx.moveTo(-8, 0);
  ctx.lineTo(-18, -8);
  ctx.lineTo(-18, 8);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-3, -5);
  ctx.lineTo(3, -11);
  ctx.lineTo(7, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.arc(6, -1.6, 1.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawUnderwaterFish(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase !== 'reeling' || !scene.hook) {
    return;
  }
  const bobber = bobberPosition(scene);
  const dirX = scene.holdPoint.x - scene.rodTip.x;
  const dirY = scene.holdPoint.y - scene.rodTip.y;
  const length = Math.hypot(dirX, dirY) || 1;
  const distance = 20 + (1 - scene.hook.progress) * 78;
  const fishX = bobber.x + (dirX / length) * distance;
  const fishY = Math.max(scene.horizon + 18, bobber.y + (dirY / length) * distance);
  const angle = Math.atan2(dirY, dirX);

  ctx.save();
  ctx.globalAlpha = 0.42;
  drawFishShape(ctx, fishX, fishY, scene.hook.fish.color, angle, 1.05, scene.time * 9);
  ctx.restore();
}

function drawFloat(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase === 'idle') {
    return;
  }
  const base = bobberPosition(scene);
  let dip = 0;
  let sway = 0;

  if (scene.phase === 'waiting') {
    dip = Math.sin(scene.time * 2.1) * 1.6;
    sway = Math.sin(scene.time * 1.3) * 1.2;
  } else if (scene.phase === 'biting') {
    const biteProgress = 1 - scene.biteLeft / scene.biteWindow;
    dip = biteProgress * 11 + Math.sin(scene.time * 22) * 2.6 * (0.4 + biteProgress);
    sway = Math.sin(scene.time * 17) * 2;
  } else if (scene.phase === 'reeling') {
    dip = scene.holding ? Math.sin(scene.time * 24) * 1.8 : Math.sin(scene.time * 3);
    sway = scene.holding ? Math.sin(scene.time * 21) * 2.4 : 0;
  }

  const x = base.x + sway;
  const y = base.y + dip;

  ctx.save();
  ctx.fillStyle = 'rgba(8, 40, 50, 0.18)';
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 5, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ff4d3d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y - 17);
  ctx.lineTo(x, y - 4);
  ctx.stroke();

  ctx.fillStyle = '#ff5a4a';
  ctx.beginPath();
  ctx.arc(x, y, 7, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8f4e9';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(90, 40, 30, 0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x - 2.4, y - 2.6, 1.7, 0, Math.PI * 2);
  ctx.fill();

  if (scene.phase === 'biting') {
    const bubbleY = y - 36 - Math.sin(scene.time * 9) * 3;
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(x, bubbleY, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c2d12';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', x, bubbleY + 1);
  }
  ctx.restore();
}

function drawCaughtFish(ctx: CanvasRenderingContext2D, scene: Scene) {
  if (scene.phase !== 'caught' || !scene.caught) {
    return;
  }
  const progress = clamp(scene.caught.age / CAUGHT_DURATION, 0, 1);
  const bobber = bobberPosition(scene);
  const x = bobber.x + progress * 46;
  const y = bobber.y - Math.sin(Math.PI * Math.min(progress * 1.15, 1)) * 96;

  ctx.save();
  ctx.globalAlpha = progress > 0.85 ? Math.max(0, (1 - progress) / 0.15) : 1;
  drawFishShape(ctx, x, y, scene.caught.fish.color, -0.55 + progress * 0.3, 1.7, scene.time * 12);
  ctx.restore();
}

export default function FishingCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ui, setUi] = useState<UiState>({
    phase: 'idle',
    tension: 0,
    progress: 0,
    holding: false,
    toast: null,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }

    const scene = createScene();
    let raf = 0;
    let lastFrame = performance.now();
    let lastEmit = 0;
    let lastKey = '';
    let lastPhaseKey = '';

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = window.innerWidth;
      const height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene.dims = { w: width, h: height };
      scene.horizon = height * HORIZON_RATIO;
      scene.shoreTop = height * SHORE_RATIO;
      scene.rodTip = { x: width * 0.82, y: height * 0.52 };
      resetFloat(scene);
    };

    const emitUi = () => {
      const toast = scene.toast;
      const tension = Math.round(scene.hook?.tension ?? 0);
      const progress = Math.round((scene.hook?.progress ?? 0) * 100);
      const key = `${scene.phase}|${scene.holding}|${tension}|${progress}|${toast?.text ?? ''}|${toast?.kind ?? ''}`;
      if (key === lastKey) {
        return;
      }
      lastKey = key;
      setUi({
        phase: scene.phase,
        tension,
        progress,
        holding: scene.holding,
        toast: toast ? { text: toast.text, kind: toast.kind } : null,
      });
    };

    const frame = (now: number) => {
      const dt = Math.min((now - lastFrame) / 1000, 0.05);
      lastFrame = now;
      update(scene, dt);
      drawScene(context, scene);

      const phaseKey = `${scene.phase}|${scene.holding}|${scene.toast?.text ?? ''}|${scene.toast?.kind ?? ''}`;
      if (phaseKey !== lastPhaseKey) {
        lastPhaseKey = phaseKey;
        lastEmit = scene.time;
        emitUi();
      } else if (scene.time - lastEmit > 0.06) {
        lastEmit = scene.time;
        emitUi();
      }

      raf = requestAnimationFrame(frame);
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      if (scene.phase === 'biting') {
        hookFish(scene);
        return;
      }
      if (scene.phase === 'reeling') {
        scene.holding = true;
        return;
      }
      if (scene.phase !== 'idle') {
        return;
      }

      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const waterTop = scene.horizon + 10;
      if (y < waterTop) {
        return;
      }

      const target = {
        x: clamp(x, 50, scene.dims.w - 50),
        y: clamp(y, waterTop + 26, scene.shoreTop - 30),
      };
      scene.castFrom = { ...scene.rodTip };
      scene.castTarget = target;
      scene.float = { ...scene.rodTip };
      scene.castT = 0;
      scene.pending = null;
      scene.hook = null;
      scene.caught = null;
      scene.toast = null;
      scene.phase = 'casting';
    };

    const onPointerUp = () => {
      scene.holding = false;
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== 'Space') {
        return;
      }
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      event.preventDefault();
      if (event.repeat) {
        return;
      }
      if (scene.phase === 'biting') {
        hookFish(scene);
      } else if (scene.phase === 'reeling') {
        scene.holding = true;
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') {
        scene.holding = false;
      }
    };

    resize();
    window.addEventListener('resize', resize);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const tensionColor =
    ui.tension >= 85 ? 'bg-red-500' : ui.tension >= 65 ? 'bg-amber-400' : 'bg-emerald-400';
  const tensionText =
    ui.tension >= 85 ? 'text-red-400' : ui.tension >= 65 ? 'text-amber-300' : 'text-emerald-300';

  return (
    <section className="absolute inset-0 overflow-hidden bg-slate-900">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />

      {ui.phase === 'biting' ? (
        <div className="pointer-events-none absolute inset-x-0 top-[24%] z-10 flex justify-center">
          <div className="animate-bite rounded-2xl border border-amber-200/60 bg-amber-400/95 px-6 py-3 text-center shadow-2xl shadow-amber-500/40">
            <p className="text-2xl font-black tracking-wide text-amber-950 drop-shadow-sm">
              Подсекай!
            </p>
            <p className="text-xs font-semibold text-amber-900/80">клик по воде или пробел</p>
          </div>
        </div>
      ) : null}

      {ui.phase === 'reeling' ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-950/60 px-5 py-4 text-white shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Натяжение лески</span>
              <span className={`tabular-nums ${tensionText}`}>{ui.tension}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={`h-full rounded-full transition-[width] duration-75 ${tensionColor}`}
                style={{ width: `${ui.tension}%` }}
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-white/55">
              <span>Вываживание</span>
              <span className="tabular-nums text-sky-300">{ui.progress}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-sky-400 transition-[width] duration-75"
                style={{ width: `${ui.progress}%` }}
              />
            </div>
            <p className="mt-3 text-center text-[11px] text-white/55">
              {ui.holding
                ? 'Тяните, но не порвите леску!'
                : 'Удерживайте ЛКМ или пробел, чтобы тянуть'}
            </p>
          </div>
        </div>
      ) : null}

      {(ui.phase === 'idle' || ui.phase === 'waiting') && !ui.toast ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-6 z-10 flex justify-center px-4">
          <div className="rounded-full border border-white/10 bg-slate-950/45 px-5 py-2 text-sm text-white/80 backdrop-blur-md">
            {ui.phase === 'idle'
              ? 'Кликните по воде, чтобы забросить поплавок'
              : 'Ждём поклёвку…'}
          </div>
        </div>
      ) : null}

      {ui.toast ? (
        <div className="pointer-events-none absolute inset-x-0 top-20 z-10 flex justify-center px-4">
          <div
            className={`animate-pop-in rounded-xl border px-4 py-2 text-sm font-medium shadow-lg backdrop-blur-md ${
              ui.toast.kind === 'good'
                ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                : 'border-amber-300/40 bg-amber-500/20 text-amber-100'
            }`}
          >
            {ui.toast.text}
          </div>
        </div>
      ) : null}
    </section>
  );
}
