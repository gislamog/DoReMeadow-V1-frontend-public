export const WORLD = { w: 1448, h: 1086 };
export const ELLIPSE = { cx: 724, cy: 668, rx: 430, ry: 208 };
export const START = { x: 724, y: 704 };
export const SPEED = 170;
export const ARRIVE = 5;

export function isFloorColor(r, g, b) {
  return r > 220 && g > 90 && g < 180 && b < 90;
}

export function headingRad(dx, dy) {
  if (dx === 0 && dy === 0) return 0;
  return Math.atan2(dx, dy);
}

export function depthScale(y, top, bottom) {
  const t = (y - top) / Math.max(1, bottom - top);
  return 0.76 + Math.min(1, Math.max(0, t)) * 0.32;
}

export function clampEllipse(px, py) {
  const dx = (px - ELLIPSE.cx) / ELLIPSE.rx;
  const dy = (py - ELLIPSE.cy) / ELLIPSE.ry;
  const len = Math.hypot(dx, dy);
  if (len <= 1) return { x: px, y: py };
  return {
    x: ELLIPSE.cx + (dx / len) * ELLIPSE.rx,
    y: ELLIPSE.cy + (dy / len) * ELLIPSE.ry
  };
}

function inBounds(x, y, w, h) {
  return x >= 0 && y >= 0 && x < w && y < h;
}

export function createFloorFromRgba(data, w, h) {
  const walk = new Uint8Array(w * h);
  let top = h;
  let bottom = 0;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      if (isFloorColor(data[i], data[i + 1], data[i + 2])) {
        walk[y * w + x] = 1;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }
  }
  if (top > bottom) {
    top = ELLIPSE.cy - ELLIPSE.ry;
    bottom = ELLIPSE.cy + ELLIPSE.ry;
  }

  function isFloor(px, py) {
    const x = Math.round(px);
    const y = Math.round(py);
    if (!inBounds(x, y, w, h)) return false;
    return walk[y * w + x] === 1;
  }

  function nearestFloor(px, py) {
    const ox = Math.round(px);
    const oy = Math.round(py);
    if (isFloor(ox, oy)) return { x: ox, y: oy };
    const maxR = Math.max(w, h);
    for (let radius = 1; radius <= maxR; radius += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        if (isFloor(ox + dx, oy - radius)) return { x: ox + dx, y: oy - radius };
        if (isFloor(ox + dx, oy + radius)) return { x: ox + dx, y: oy + radius };
      }
      for (let dy = -radius + 1; dy <= radius - 1; dy += 1) {
        if (isFloor(ox - radius, oy + dy)) return { x: ox - radius, y: oy + dy };
        if (isFloor(ox + radius, oy + dy)) return { x: ox + radius, y: oy + dy };
      }
    }
    return clampEllipse(px, py);
  }

  return {
    top,
    bottom,
    isFloor,
    clamp: nearestFloor
  };
}

export function ellipseFloor() {
  const top = ELLIPSE.cy - ELLIPSE.ry;
  const bottom = ELLIPSE.cy + ELLIPSE.ry;
  return {
    top,
    bottom,
    isFloor(px, py) {
      const dx = (px - ELLIPSE.cx) / ELLIPSE.rx;
      const dy = (py - ELLIPSE.cy) / ELLIPSE.ry;
      return Math.hypot(dx, dy) <= 1;
    },
    clamp: clampEllipse
  };
}

export function loadOverlayFloor(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      try {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        resolve(createFloorFromRgba(imageData.data, canvas.width, canvas.height));
      } catch (err) {
        resolve(ellipseFloor());
      }
    };
    img.onerror = () => resolve(ellipseFloor());
    img.src = url;
  });
}
