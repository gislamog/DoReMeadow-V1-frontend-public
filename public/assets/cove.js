import {
  WORLD,
  START,
  SPEED,
  ARRIVE,
  depthScale,
  loadOverlayFloor,
  ellipseFloor
} from './cove-floor.js';
import { createCovePogo } from './cove-pogo.js?v=3';

const OVERLAY_URL = new URL('./cove/cove-overlay.png', import.meta.url).href;

let running = false;
let raf = 0;
let pogo3d = null;
let onVis = null;
let onResize = null;
let onPointer = null;

export function teardown() {
  running = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (onVis) document.removeEventListener('visibilitychange', onVis);
  if (onResize) window.removeEventListener('resize', onResize);
  const stage = document.getElementById('cove-stage');
  if (stage && onPointer) stage.removeEventListener('pointerdown', onPointer);
  onVis = onResize = onPointer = null;
  if (pogo3d) pogo3d.dispose();
  pogo3d = null;
}

export async function boot() {
  const stage = document.getElementById('cove-stage');
  const canvas = document.getElementById('cove-3d');
  const fallback = document.getElementById('cove-fallback');
  const marker = document.getElementById('cove-marker');
  if (!stage || running) return;
  running = true;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let floor = ellipseFloor();
  try {
    floor = await loadOverlayFloor(OVERLAY_URL);
  } catch (err) {
    floor = ellipseFloor();
  }

  let x = START.x;
  let y = START.y;
  if (!floor.isFloor(x, y)) {
    const snapped = floor.clamp(x, y);
    x = snapped.x;
    y = snapped.y;
  }
  let heading = 0;
  let target = null;
  let lastTs = 0;

  pogo3d = await createCovePogo(canvas);
  const use3d = pogo3d && pogo3d.ok;

  function poseScale() {
    return depthScale(y, floor.top, floor.bottom);
  }

  function placeFallback() {
    if (!fallback) return;
    const scale = poseScale();
    fallback.style.left = `${(x / WORLD.w) * 100}%`;
    fallback.style.top = `${(y / WORLD.h) * 100}%`;
    fallback.style.setProperty('--cove-scale', String(scale));
    fallback.style.transform = `translate(-50%, -100%) scale(${scale})`;
    fallback.classList.toggle('is-idle', !target && !reduceMotion);
  }

  function placeMarker() {
    if (!marker) return;
    if (!target) {
      marker.hidden = true;
      return;
    }
    marker.hidden = false;
    marker.style.left = `${(target.x / WORLD.w) * 100}%`;
    marker.style.top = `${(target.y / WORLD.h) * 100}%`;
  }

  function render() {
    const scale = poseScale();
    if (use3d) {
      pogo3d.setPose({
        x,
        y,
        headingRad: heading,
        moving: !!target,
        bob: !target && !reduceMotion,
        scale
      });
    }
    placeFallback();
    placeMarker();
  }

  function clientToWorld(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * WORLD.w,
      y: ((clientY - r.top) / r.height) * WORLD.h
    };
  }

  function goTo(clientX, clientY) {
    const world = clientToWorld(clientX, clientY);
    const dest = floor.clamp(world.x, world.y);
    if (!dest) return;
    if (reduceMotion) {
      const dx = dest.x - x;
      const dy = dest.y - y;
      if (dx !== 0 || dy !== 0) heading = Math.atan2(dx, dy);
      x = dest.x;
      y = dest.y;
      target = null;
      render();
      return;
    }
    target = dest;
  }

  function step(ts) {
    if (!running) return;
    if (document.hidden) {
      lastTs = 0;
      raf = requestAnimationFrame(step);
      return;
    }
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    if (target && !reduceMotion) {
      const dx = target.x - x;
      const dy = target.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist <= ARRIVE) {
        x = target.x;
        y = target.y;
        target = null;
      } else {
        heading = Math.atan2(dx, dy);
        const stepLen = Math.min(dist, SPEED * dt);
        x += (dx / dist) * stepLen;
        y += (dy / dist) * stepLen;
      }
    }

    render();
    raf = requestAnimationFrame(step);
  }

  onPointer = (event) => {
    event.preventDefault();
    goTo(event.clientX, event.clientY);
  };
  stage.addEventListener('pointerdown', onPointer);

  onResize = () => {
    if (pogo3d && pogo3d.ok) pogo3d.resize();
    render();
  };
  window.addEventListener('resize', onResize);

  onVis = () => {
    if (!document.hidden) lastTs = 0;
  };
  document.addEventListener('visibilitychange', onVis);

  render();
  raf = requestAnimationFrame(step);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('cove-stage')) boot();
  });
} else if (document.getElementById('cove-stage')) {
  boot();
}
