import * as THREE from 'three';
import { StaticTimeOfDay } from './types';

export interface ProceduralTextures {
  roadAlbedoTwoWay: THREE.CanvasTexture;
  roadAlbedoOneWay: THREE.CanvasTexture;
  intersectionAlbedo: THREE.CanvasTexture;
  roadRoughness: THREE.CanvasTexture;
  roadNormal: THREE.CanvasTexture;
  sidewalkAlbedo: THREE.CanvasTexture;
  sidewalkNormal: THREE.CanvasTexture;
  sandAlbedo: THREE.CanvasTexture;
  hillGrassAlbedo: THREE.CanvasTexture;
  desertGroundAlbedo: THREE.CanvasTexture;
  travertinePlazaAlbedo: THREE.CanvasTexture;
  runwayAlbedo: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  rampAlbedo: THREE.CanvasTexture;
  repairBayAlbedo: THREE.CanvasTexture;
  awningStriped: THREE.CanvasTexture;
  concreteWeathered: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  buildingNormal: THREE.CanvasTexture;
  buildingRoughness: THREE.CanvasTexture;
  highwaySigns: THREE.CanvasTexture[];
  billboards: THREE.CanvasTexture[];
  licensePlate: THREE.CanvasTexture;
  carClearcoatNormal: THREE.CanvasTexture;
  carPanelNormal: THREE.CanvasTexture;
  carGrille: THREE.CanvasTexture;
  brakeRotor: THREE.CanvasTexture;
  tireSidewall: THREE.CanvasTexture;
  plaidFabric: THREE.CanvasTexture;
  cargoFabric: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  lampPool: THREE.CanvasTexture;
  smokePuff: THREE.CanvasTexture;
  tireTread: THREE.CanvasTexture;
  skies: Record<StaticTimeOfDay, THREE.CanvasTexture>;
  dispose: () => void;
}

function configureColorTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawManholeCover(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 12, 14, 0.78)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#383431';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#57524c';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.66, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#24211f';
  ctx.stroke();

  // Radial cast-iron ribs
  ctx.strokeStyle = 'rgba(20, 18, 17, 0.72)';
  ctx.lineWidth = 2;
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * (radius * 0.25), cy + Math.sin(ang) * (radius * 0.25));
    ctx.lineTo(cx + Math.cos(ang) * (radius * 0.92), cy + Math.sin(ang) * (radius * 0.92));
    ctx.stroke();
  }
  ctx.restore();
}

function drawPedXingStencil(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  yPos: number,
  flip = false,
) {
  ctx.save();
  ctx.translate(centerX, yPos);
  if (flip) ctx.rotate(Math.PI);
  ctx.fillStyle = 'rgba(232, 230, 224, 0.78)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px sans-serif';
  ctx.scale(1.25, 2.1);
  ctx.fillText('PED', 0, -24);
  ctx.fillText('XING', 0, 22);
  ctx.restore();
}

function createRoadAlbedo(
  maxAnisotropy: number,
  twoWay: boolean,
): THREE.CanvasTexture {
  const w = 2048;
  const h = 2048;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#222429';
  ctx.fillRect(0, 0, w, h);

  // Dense golden-hour asphalt stone aggregate grain (catches low-angle sunset glare)
  for (let i = 0; i < 125000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const sparkle = Math.random() < 0.08;
    const v = sparkle ? 68 + Math.floor(Math.random() * 48) : 20 + Math.floor(Math.random() * 44);
    const warm = sparkle ? 8 : Math.random() < 0.35 ? 3 : 0;
    ctx.fillStyle = `rgb(${v + warm},${v + 2},${v})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle asphalt patching & weathered surface variation
  for (let i = 0; i < 22; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const rx = 68 + Math.random() * 140;
    const ry = 110 + Math.random() * 240;
    const patchGrad = ctx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry));
    patchGrad.addColorStop(0, 'rgba(14, 15, 18, 0.42)');
    patchGrad.addColorStop(1, 'rgba(14, 15, 18, 0)');
    ctx.fillStyle = patchGrad;
    ctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);
  }

  // Tar crack-seal veins
  ctx.strokeStyle = 'rgba(10, 11, 14, 0.78)';
  ctx.lineWidth = 3.5;
  for (let c = 0; c < 12; c++) {
    ctx.beginPath();
    let cx = Math.random() * w;
    let cy = Math.random() * h;
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 6; s++) {
      cx += (Math.random() - 0.5) * 140;
      cy += 48 + Math.random() * 110;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Transverse tar expansion seams
  ctx.fillStyle = 'rgba(10, 11, 14, 0.58)';
  for (const sy of [512, 1024, 1536]) {
    ctx.fillRect(0, sy, w, 4);
  }

  // Tire-wear polishing tracks per lane
  const laneCenters = [0.125, 0.375, 0.625, 0.875];
  laneCenters.forEach((lc) => {
    const cx = lc * w;
    const grad = ctx.createLinearGradient(cx - 128, 0, cx + 128, 0);
    grad.addColorStop(0, 'rgba(12, 13, 16, 0)');
    grad.addColorStop(0.28, 'rgba(12, 13, 16, 0.38)');
    grad.addColorStop(0.5, 'rgba(12, 13, 16, 0.12)');
    grad.addColorStop(0.72, 'rgba(12, 13, 16, 0.38)');
    grad.addColorStop(1, 'rgba(12, 13, 16, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(cx - 128, 0, 256, h);
  });

  // Crisp concrete-edge white shoulder lines
  ctx.fillStyle = '#d6d3cb';
  ctx.fillRect(28, 0, 14, h);
  ctx.fillRect(w - 42, 0, 14, h);

  // Center lane divider (double yellow in two-way streets)
  if (twoWay) {
    ctx.fillStyle = '#e6a817';
    ctx.fillRect(w / 2 - 22, 0, 14, h);
    ctx.fillRect(w / 2 + 8, 0, 14, h);
    // Subtle weathering gaps along paint
    ctx.fillStyle = 'rgba(28, 28, 32, 0.14)';
    for (let y = 0; y < h; y += 44) {
      if ((y / 44) % 5 === 0) {
        ctx.fillRect(w / 2 - 22, y, 44, 6);
      }
    }
  } else {
    ctx.fillStyle = '#e4e4e7';
    const dashCount = 6;
    const seg = h / dashCount;
    for (let i = 0; i < dashCount; i++) {
      ctx.fillRect(w / 2 - 7, i * seg + 54, 14, seg * 0.5);
    }
  }

  // Dashed lane dividers at 25% and 75%
  ctx.fillStyle = 'rgba(228, 226, 220, 0.88)';
  const dashCount = 6;
  const segment = h / dashCount;
  for (let i = 0; i < dashCount; i++) {
    const y = i * segment + 54;
    const dashH = segment * 0.5;
    ctx.fillRect(w * 0.25 - 6, y, 12, dashH);
    ctx.fillRect(w * 0.75 - 6, y, 12, dashH);
  }

  // GTA V "PED XING" painted lane stencils
  drawPedXingStencil(ctx, w * 0.635, h * 0.28, false);
  drawPedXingStencil(ctx, w * 0.365, h * 0.72, twoWay);

  // Cast-iron utility manhole covers in curb lanes
  drawManholeCover(ctx, w * 0.82, h * 0.84, 42);
  drawManholeCover(ctx, w * 0.18, h * 0.18, 38);

  return configureColorTexture(canvas, maxAnisotropy, 1, 3);
}

function createIntersectionAlbedo(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 1536;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#222429';
  ctx.fillRect(0, 0, s, s);

  // Asphalt aggregate speckle
  for (let i = 0; i < 65000; i++) {
    const v = 22 + Math.floor(Math.random() * 42);
    ctx.fillStyle = `rgb(${v + 2},${v + 1},${v})`;
    ctx.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }

  // Dark tire drift arcs through center of intersection
  ctx.strokeStyle = 'rgba(10, 11, 14, 0.32)';
  ctx.lineWidth = 18;
  for (const [cx, cy, sa, ea] of [
    [0, 0, 0.1, 1.45],
    [s, 0, 1.65, 3.0],
    [s, s, 3.25, 4.6],
    [0, s, 4.8, 6.15],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, s * 0.62, sa, ea);
    ctx.stroke();
  }

  // Painted zebra crosswalks along all 4 edges
  ctx.fillStyle = 'rgba(232, 230, 224, 0.85)';
  const stripeCount = 9;
  const stripeSpan = s - 180;
  const step = stripeSpan / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const pos = 100 + i * step;
    ctx.fillRect(pos, 38, step * 0.52, 134);
    ctx.fillRect(pos, s - 172, step * 0.52, 134);
    ctx.fillRect(38, pos, 134, step * 0.52);
    ctx.fillRect(s - 172, pos, 134, step * 0.52);
  }

  // White stop lines
  ctx.fillRect(204, 198, s - 408, 14);
  ctx.fillRect(204, s - 212, s - 408, 14);
  ctx.fillRect(198, 204, 14, s - 408);
  ctx.fillRect(s - 212, 204, 14, s - 408);

  drawManholeCover(ctx, s * 0.68, s * 0.72, 34);

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createRoadRoughnessAndNormal(maxAnisotropy: number) {
  const size = 1024;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  rCtx.fillStyle = '#929292';
  rCtx.fillRect(0, 0, size, size);
  for (let i = 0; i < 42000; i++) {
    const g = 74 + Math.floor(Math.random() * 116);
    rCtx.fillStyle = `rgb(${g},${g},${g})`;
    rCtx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Sun-polished tire-wear lanes + slight damp sheen streaks for golden-hour glare
  for (let i = 0; i < 16; i++) {
    const px = 64 + Math.random() * (size - 128);
    const py = Math.random() * size;
    const rad = 42 + Math.random() * 96;
    const pGrad = rCtx.createRadialGradient(px, py, 4, px, py, rad);
    pGrad.addColorStop(0, 'rgba(38, 38, 38, 0.78)');
    pGrad.addColorStop(1, 'rgba(38, 38, 38, 0)');
    rCtx.fillStyle = pGrad;
    rCtx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  const laneCenters = [0.125, 0.375, 0.625, 0.875];
  laneCenters.forEach((lc) => {
    const cx = lc * size;
    rCtx.fillStyle = 'rgba(46, 46, 46, 0.56)';
    rCtx.fillRect(cx - 52, 0, 32, size);
    rCtx.fillRect(cx + 20, 0, 32, size);
  });

  const roadRoughness = configureDataTexture(roughCanvas, maxAnisotropy, 1, 3);

  const normSize = 512;
  const normCanvas = document.createElement('canvas');
  normCanvas.width = normSize;
  normCanvas.height = normSize;
  const nCtx = normCanvas.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, normSize, normSize);

  for (let i = 0; i < 38000; i++) {
    const nx = 98 + Math.floor(Math.random() * 60);
    const ny = 98 + Math.floor(Math.random() * 60);
    nCtx.fillStyle = `rgb(${nx}, ${ny}, 242)`;
    nCtx.fillRect(Math.random() * normSize, Math.random() * normSize, 2, 2);
  }
  nCtx.fillStyle = 'rgb(128, 86, 232)';
  nCtx.fillRect(0, 254, normSize, 2);
  nCtx.fillStyle = 'rgb(128, 170, 232)';
  nCtx.fillRect(0, 256, normSize, 2);

  const roadNormal = configureDataTexture(normCanvas, maxAnisotropy, 2, 6);

  return { roadRoughness, roadNormal };
}

function createSidewalkTextures(maxAnisotropy: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#5c6270';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4500; i++) {
    const v = 72 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Subtle grime patches
  for (let i = 0; i < 6; i++) {
    const gx = Math.random() * size;
    const gy = Math.random() * size;
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 32);
    grad.addColorStop(0, 'rgba(30, 32, 38, 0.25)');
    grad.addColorStop(1, 'rgba(30, 32, 38, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 32, gy - 32, 64, 64);
  }

  ctx.strokeStyle = 'rgba(18, 20, 26, 0.65)';
  ctx.lineWidth = 3;
  for (let p = 0; p <= size; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  // Normal map for tile grooves
  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const nx = 118 + Math.floor(Math.random() * 20);
    const ny = 118 + Math.floor(Math.random() * 20);
    nCtx.fillStyle = `rgb(${nx},${ny},250)`;
    nCtx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  for (let p = 64; p < size; p += 64) {
    nCtx.fillStyle = 'rgb(96, 128, 236)';
    nCtx.fillRect(p - 2, 0, 2, size);
    nCtx.fillStyle = 'rgb(160, 128, 236)';
    nCtx.fillRect(p, 0, 2, size);

    nCtx.fillStyle = 'rgb(128, 96, 236)';
    nCtx.fillRect(0, p - 2, size, 2);
    nCtx.fillStyle = 'rgb(128, 160, 236)';
    nCtx.fillRect(0, p, size, 2);
  }

  return {
    sidewalkAlbedo: configureColorTexture(canvas, maxAnisotropy, 4, 4),
    sidewalkNormal: configureDataTexture(nCanvas, maxAnisotropy, 4, 4),
  };
}

function createSandTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d6b685';
  ctx.fillRect(0, 0, size, size);

  // Wind ripples
  for (let y = 0; y < size; y += 10) {
    ctx.fillStyle = y % 20 === 0 ? 'rgba(245, 224, 182, 0.24)' : 'rgba(164, 130, 82, 0.2)';
    ctx.fillRect(0, y, size, 5);
  }

  for (let i = 0; i < 14000; i++) {
    const shade = 165 + Math.floor(Math.random() * 58);
    ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.85)}, ${Math.floor(shade * 0.62)})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 12, 24);
}

function createHillGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b4a2b';
  ctx.fillRect(0, 0, size, size);

  // California chaparral dirt + dry brush mottling
  for (let i = 0; i < 18; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 40 + Math.random() * 75;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, rad);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(104, 86, 56, 0.4)' : 'rgba(42, 62, 32, 0.45)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 12000; i++) {
    const r = 46 + Math.floor(Math.random() * 44);
    const g = 58 + Math.floor(Math.random() * 48);
    const b = 30 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 16, 16);
}

function createDesertGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c8a66e';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 20; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 36 + Math.random() * 88;
    const grad = ctx.createRadialGradient(px, py, 6, px, py, rad);
    grad.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(176, 134, 78, 0.44)' : 'rgba(222, 194, 140, 0.36)',
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 12000; i++) {
    const r = 165 + Math.floor(Math.random() * 56);
    const g = 132 + Math.floor(Math.random() * 48);
    const b = 80 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  return configureColorTexture(canvas, maxAnisotropy, 10, 10);
}

function createTravertinePlazaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b7357';
  ctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const x = tx * step;
      const y = ty * step;
      const shade = ((tx * 7 + ty * 13) % 5) * 6;
      ctx.fillStyle = `rgb(${144 + shade}, ${121 + shade}, ${95 + shade})`;
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);

      // Marble travertine veins
      ctx.strokeStyle = 'rgba(224, 206, 180, 0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 6, y + step * (0.25 + ((tx + ty) % 3) * 0.2));
      ctx.bezierCurveTo(
        x + step * 0.35,
        y + step * 0.45,
        x + step * 0.65,
        y + step * 0.3,
        x + step - 6,
        y + step * 0.62,
      );
      ctx.stroke();
    }
  }

  // Crisp stone grout lines
  ctx.strokeStyle = 'rgba(48, 38, 28, 0.76)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= tiles; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 6, 6);
}

function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#24272d';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 24000; i++) {
    const v = 26 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Side shoulder stripes
  ctx.fillStyle = '#facc15';
  ctx.fillRect(16, 0, 8, h);
  ctx.fillRect(w - 24, 0, 8, h);

  // Threshold piano keys at ends
  ctx.fillStyle = '#f4f4f5';
  for (let tx = 48; tx <= w - 76; tx += 44) {
    ctx.fillRect(tx, 26, 24, 96);
    ctx.fillRect(tx, h - 122, 24, 96);
  }

  // Centerline dashes
  for (let y = 156; y < h - 156; y += 92) {
    ctx.fillRect(w / 2 - 7, y, 14, 52);
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 2);
}

function createWaterNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * Math.PI * 2;
      const v = (y / size) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.4 +
        Math.cos(u * 7 - v * 5) * 0.25 +
        Math.sin(u * 11 + v * 3) * 0.15;
      const dy =
        Math.sin(v * 5 + u * 2) * 0.4 +
        Math.sin(v * 9 - u * 4) * 0.25 +
        Math.cos(v * 13 + u * 6) * 0.15;
      const idx = (y * size + x) * 4;
      img.data[idx] = Math.round((dx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((dy * 0.5 + 0.5) * 255);
      img.data[idx + 2] = 242;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  return configureDataTexture(canvas, maxAnisotropy, 24, 36);
}

function createRampTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3f3f46';
  ctx.fillRect(0, 0, w, h);

  // Yellow & dark hazard border stripes
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#f59e0b' : '#18181b';
    ctx.fillRect(0, y, 22, 32);
    ctx.fillRect(w - 22, y, 22, 32);
  }

  // Painted launch chevron arrows
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 14;
  for (let y = 90; y < h - 40; y += 110) {
    ctx.beginPath();
    ctx.moveTo(56, y + 48);
    ctx.lineTo(w / 2, y);
    ctx.lineTo(w - 56, y + 48);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createRepairBayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e242c';
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 18;
  ctx.strokeRect(24, 24, s - 48, s - 48);

  ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(54, 54, s - 108, s - 108);

  ctx.fillStyle = '#34d399';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('LS CUSTOMS', s / 2, s / 2 - 20);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('REPAIR & NITRO', s / 2, s / 2 + 38);

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createBuildingFacadeTexture(
  palette: {
    wall: string;
    mullion: string;
    litA: string;
    litB: string;
    darkWin: string;
    storeLabel?: string;
    storeAccent?: string;
  },
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = palette.wall;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural stone / metal panel grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 3, 2);
  }

  const cols = 8;
  const rows = 12;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    ctx.fillStyle = palette.mullion;
    ctx.fillRect(0, r * cellH, w, 5);

    // Ground floor neon storefront signage if configured
    if (r === rows - 1 && palette.storeLabel && palette.storeAccent) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(8, r * cellH + 6, w - 16, cellH - 8);
      ctx.fillStyle = palette.storeAccent;
      ctx.fillRect(8, r * cellH + 6, w - 16, 7);
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(palette.storeLabel, w / 2, r * cellH + 34);
      continue;
    }

    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 7;
      const wy = r * cellH + 8;
      const ww = cellW - 14;
      const wh = cellH - 14;

      const roll = Math.random();
      if (roll < 0.36) {
        ctx.fillStyle = palette.litA;
      } else if (roll < 0.56) {
        ctx.fillStyle = palette.litB;
      } else {
        ctx.fillStyle = palette.darkWin;
      }
      ctx.fillRect(wx, wy, ww, wh);

      // Window reflection highlight & blind shadow
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(wx, wy, ww, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(wx, wy + wh * 0.58, ww, wh * 0.42);
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 2);
}

function createBuildingPBRMaps(maxAnisotropy: number) {
  const w = 512;
  const h = 512;
  const cols = 8;
  const rows = 12;
  const cellW = w / cols;
  const cellH = h / rows;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#d4d4d4'; // Rough concrete/stone mullions
  rCtx.fillRect(0, 0, w, h);

  const nCanvas = document.createElement('canvas');
  nCanvas.width = w;
  nCanvas.height = h;
  const nCtx = nCanvas.getContext('2d')!;
  nCtx.fillStyle = 'rgb(128, 128, 255)';
  nCtx.fillRect(0, 0, w, h);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = c * cellW + 7;
      const wy = r * cellH + 8;
      const ww = cellW - 14;
      const wh = cellH - 14;

      // Mirror-glossy glass windows
      rCtx.fillStyle = '#242424';
      rCtx.fillRect(wx, wy, ww, wh);

      // Recessed bezel normal edges
      nCtx.fillStyle = 'rgb(128, 72, 232)';
      nCtx.fillRect(wx, wy, ww, 3);
      nCtx.fillStyle = 'rgb(128, 184, 232)';
      nCtx.fillRect(wx, wy + wh - 3, ww, 3);
      nCtx.fillStyle = 'rgb(72, 128, 232)';
      nCtx.fillRect(wx, wy, 3, wh);
      nCtx.fillStyle = 'rgb(184, 128, 232)';
      nCtx.fillRect(wx + ww - 3, wy, 3, wh);
    }
  }

  return {
    buildingRoughness: configureDataTexture(rCanvas, maxAnisotropy, 1, 2),
    buildingNormal: configureDataTexture(nCanvas, maxAnisotropy, 1, 2),
  };
}

function createHighwaySignTexture(
  route: string,
  destination: string,
  subtext: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#065f46';
  ctx.fillRect(0, 0, 1024, 192);

  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 172);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(36, 36, 130, 120);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(route, 101, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(destination, 200, 92);

  ctx.fillStyle = '#fcd34d';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(subtext, 200, 146);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createBillboardTexture(
  bgStart: string,
  bgEnd: string,
  headline: string,
  tagline: string,
  accent: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, bgStart);
  grad.addColorStop(1, bgEnd);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  ctx.fillStyle = accent;
  ctx.fillRect(28, 36, 14, 184);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(headline, 62, 118);

  ctx.fillStyle = accent;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(tagline, 62, 174);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createLicensePlateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f4f4f5';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 256, 14);
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('81EYZ348', 128, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createCarClearcoatNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i++) {
    const nx = 122 + Math.floor(Math.random() * 12);
    const ny = 122 + Math.floor(Math.random() * 12);
    ctx.fillStyle = `rgb(${nx},${ny},253)`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1, 1);
  }
  return configureDataTexture(canvas, maxAnisotropy, 6, 6);
}

function createCarPanelNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, w, h);

  // Subtle metallic micro-flake variation
  for (let i = 0; i < 5000; i++) {
    const nx = 124 + Math.floor(Math.random() * 8);
    const ny = 124 + Math.floor(Math.random() * 8);
    ctx.fillStyle = `rgb(${nx},${ny},254)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
  }

  // Longitudinal hood & trunk shutlines (u = 0.0..1.0 along X, v = 0.0..1.0 around cross-section)
  // Door vertical shutlines at u ~ 0.34 (front fender/door), 0.62 (door/rear quarter), 0.16 (hood edge)
  const drawVerticalSeam = (ux: number, y0: number, y1: number) => {
    const px = Math.round(ux * w);
    ctx.fillStyle = 'rgb(76, 128, 232)';
    ctx.fillRect(px - 2, y0 * h, 2, (y1 - y0) * h);
    ctx.fillStyle = 'rgb(180, 128, 232)';
    ctx.fillRect(px, y0 * h, 2, (y1 - y0) * h);
  };
  drawVerticalSeam(0.18, 0.32, 0.68);
  drawVerticalSeam(0.35, 0.14, 0.86);
  drawVerticalSeam(0.61, 0.14, 0.86);
  drawVerticalSeam(0.84, 0.3, 0.7);

  // Horizontal character crease & rocker seam along flanks
  for (const vy of [0.22, 0.35, 0.65, 0.78]) {
    const py = Math.round(vy * h);
    ctx.fillStyle = 'rgb(128, 92, 238)';
    ctx.fillRect(Math.round(0.18 * w), py - 1, Math.round(0.66 * w), 2);
    ctx.fillStyle = 'rgb(128, 164, 238)';
    ctx.fillRect(Math.round(0.18 * w), py + 1, Math.round(0.66 * w), 2);
  }

  return configureDataTexture(canvas, maxAnisotropy, 1, 1);
}

function createCarGrilleTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090a0d';
  ctx.fillRect(0, 0, size, size);

  // Honeycomb / sport mesh slats
  ctx.strokeStyle = '#262932';
  ctx.lineWidth = 3;
  const step = 16;
  for (let y = -size; y < size * 2; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + size * 0.5);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(size, y);
    ctx.lineTo(0, y + size * 0.5);
    ctx.stroke();
  }

  // Horizontal structural ribs
  ctx.fillStyle = '#181a20';
  for (let y = 0; y < size; y += 32) {
    ctx.fillRect(0, y, size, 5);
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 1);
}

function createBrakeRotorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#27272a';
  ctx.fillRect(0, 0, size, size);

  // Machined brushed steel disc ring
  const grad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.48);
  grad.addColorStop(0, '#3f3f46');
  grad.addColorStop(0.35, '#a1a1aa');
  grad.addColorStop(0.7, '#71717a');
  grad.addColorStop(0.95, '#d4d4d8');
  grad.addColorStop(1, '#27272a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Concentric lathe score lines
  ctx.strokeStyle = 'rgba(24, 24, 27, 0.25)';
  ctx.lineWidth = 1.5;
  for (let r = size * 0.22; r < size * 0.46; r += 6) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes & cooling slots
  ctx.fillStyle = '#18181b';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    for (const rr of [0.28, 0.35, 0.42]) {
      const hx = cx + Math.cos(a + rr * 0.6) * (size * rr);
      const hy = cy + Math.sin(a + rr * 0.6) * (size * rr);
      ctx.beginPath();
      ctx.arc(hx, hy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createTireSidewallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#141519';
  ctx.fillRect(0, 0, size, size);

  // Subtle rubber sidewall rings
  ctx.strokeStyle = '#23252c';
  ctx.lineWidth = 2;
  for (const r of [0.46, 0.42, 0.37]) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Radial shoulder ribs
  ctx.strokeStyle = 'rgba(42, 44, 52, 0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (size * 0.43), cy + Math.sin(a) * (size * 0.43));
    ctx.lineTo(cx + Math.cos(a) * (size * 0.49), cy + Math.sin(a) * (size * 0.49));
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createConcreteWeatheredTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8b8882';
  ctx.fillRect(0, 0, size, size);

  // Sun-bleached plaster / concrete mottling
  for (let i = 0; i < 24; i++) {
    const px = Math.random() * size;
    const py = Math.random() * size;
    const rad = 35 + Math.random() * 85;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, rad);
    grad.addColorStop(
      0,
      i % 2 === 0 ? 'rgba(205, 198, 186, 0.28)' : 'rgba(62, 60, 56, 0.28)',
    );
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
  }

  // Fine mineral grain
  for (let i = 0; i < 15000; i++) {
    const v = 95 + Math.floor(Math.random() * 75);
    ctx.fillStyle = `rgb(${v + 2}, ${v}, ${v - 3})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Vertical rain-wash streaks & form-tie seams
  ctx.fillStyle = 'rgba(42, 40, 38, 0.14)';
  for (let x = 32; x < size; x += 128) {
    ctx.fillRect(x, 0, 3, size);
  }
  for (let i = 0; i < 18; i++) {
    const sx = Math.random() * size;
    const sh = 90 + Math.random() * 240;
    const g = ctx.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, 'rgba(35, 34, 32, 0.25)');
    g.addColorStop(1, 'rgba(35, 34, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, 8 + Math.random() * 14, sh);
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 1);
}

function createPlaidFabricTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Classic warm terracotta/red/teal-sage flannel plaid inspired by reference
  ctx.fillStyle = '#993428';
  ctx.fillRect(0, 0, size, size);

  const bands = [
    { pos: 0, w: 22, color: 'rgba(214, 194, 166, 0.5)' },
    { pos: 40, w: 14, color: 'rgba(54, 82, 78, 0.58)' },
    { pos: 72, w: 8, color: 'rgba(224, 210, 186, 0.45)' },
    { pos: 128, w: 22, color: 'rgba(214, 194, 166, 0.5)' },
    { pos: 168, w: 14, color: 'rgba(54, 82, 78, 0.58)' },
    { pos: 200, w: 8, color: 'rgba(224, 210, 186, 0.45)' },
  ];

  for (const b of bands) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.pos, 0, b.w, size);
    ctx.fillRect(0, b.pos, size, b.w);
  }

  // Subtle cotton weave
  ctx.fillStyle = 'rgba(0, 0, 0, 0.08)';
  for (let i = 0; i < size; i += 4) {
    ctx.fillRect(i, 0, 1, size);
    ctx.fillRect(0, i, size, 1);
  }

  return configureColorTexture(canvas, maxAnisotropy, 2, 2);
}

function createCargoFabricTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4d0c5';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6500; i++) {
    const v = 185 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v - 2},${v - 8})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Subtle fabric creases
  ctx.strokeStyle = 'rgba(90, 86, 78, 0.16)';
  ctx.lineWidth = 2;
  for (let y = 36; y < size; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(size * 0.5, y + 8, size, y - 4);
    ctx.stroke();
  }

  return configureColorTexture(canvas, maxAnisotropy, 1, 1);
}

function createRadialGlowTexture(innerRgba: string, outerRgba: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.49,
  );
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.5, outerRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#121317';
  ctx.fillRect(0, 0, 256, 256);

  // Realistic V-groove directional performance tire tread
  ctx.fillStyle = '#25272e';
  for (let y = 0; y < 256; y += 24) {
    // Center rib
    ctx.fillRect(118, y + 2, 20, 18);
    // Angled shoulder blocks
    ctx.beginPath();
    ctx.moveTo(14, y + 2);
    ctx.lineTo(106, y + 10);
    ctx.lineTo(106, y + 20);
    ctx.lineTo(14, y + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(242, y + 2);
    ctx.lineTo(150, y + 10);
    ctx.lineTo(150, y + 20);
    ctx.lineTo(242, y + 12);
    ctx.closePath();
    ctx.fill();
  }
  return configureColorTexture(canvas, maxAnisotropy, 1, 6);
}

function createAwningTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const stripeW = 32;
  for (let x = 0; x < size; x += stripeW) {
    ctx.fillStyle = (x / stripeW) % 2 === 0 ? '#1e5b68' : '#0f2833';
    ctx.fillRect(x, 0, stripeW, size);
  }
  // Subtle fabric crease shading
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fillRect(0, 0, size, 18);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.fillRect(0, size - 24, size, 24);

  return configureColorTexture(canvas, maxAnisotropy, 2, 1);
}

function createSkyTexture(tod: StaticTimeOfDay): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  if (tod === 'dusk') {
    // Crisp luminous azure-to-golden-afternoon sky matching high-clarity California & Islamabad daylight showcase
    grad.addColorStop(0, '#1f64b0');
    grad.addColorStop(0.24, '#4e96d8');
    grad.addColorStop(0.45, '#9ed0f0');
    grad.addColorStop(0.58, '#f4dfb8');
    grad.addColorStop(0.7, '#d9bf9c');
    grad.addColorStop(1, '#4c463f');
  } else if (tod === 'night') {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.44, '#0b162c');
    grad.addColorStop(0.66, '#1e294b');
    grad.addColorStop(0.74, '#0f172a');
    grad.addColorStop(1, '#050811');
  } else {
    // Ultra-crisp radiant blue California sky
    grad.addColorStop(0, '#1b5eb0');
    grad.addColorStop(0.3, '#58a3e5');
    grad.addColorStop(0.55, '#c2e3fa');
    grad.addColorStop(0.7, '#dcd9d0');
    grad.addColorStop(1, '#58554f');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const sunX = tod === 'dusk' ? w * 0.45 : w * 0.51;
  const sunY = tod === 'day' ? h * 0.28 : tod === 'dusk' ? h * 0.47 : h * 0.57;
  const sunRadius = tod === 'night' ? 95 : tod === 'dusk' ? 300 : 240;
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, sunRadius);
  if (tod === 'dusk') {
    sunGrad.addColorStop(0, 'rgba(255, 253, 245, 1)');
    sunGrad.addColorStop(0.2, 'rgba(255, 232, 182, 0.78)');
    sunGrad.addColorStop(0.55, 'rgba(246, 200, 140, 0.28)');
    sunGrad.addColorStop(1, 'rgba(235, 178, 120, 0)');
  } else if (tod === 'night') {
    sunGrad.addColorStop(0, 'rgba(226, 232, 240, 0.9)');
    sunGrad.addColorStop(0.25, 'rgba(148, 163, 184, 0.3)');
    sunGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  } else {
    sunGrad.addColorStop(0, 'rgba(255, 255, 248, 0.98)');
    sunGrad.addColorStop(0.32, 'rgba(254, 249, 215, 0.52)');
    sunGrad.addColorStop(1, 'rgba(254, 249, 215, 0)');
  }
  ctx.fillStyle = sunGrad;
  ctx.fillRect(0, 0, w, h);

  if (tod !== 'night') {
    for (let i = 0; i < 32; i++) {
      const cx = Math.random() * w;
      const cy = h * (0.2 + Math.random() * 0.28);
      const cw = 80 + Math.random() * 145;
      const ch = 10 + Math.random() * 14;
      ctx.fillStyle =
        tod === 'dusk' ? 'rgba(255, 252, 245, 0.34)' : 'rgba(255, 255, 255, 0.38)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 220; i++) {
      const sx = Math.random() * w;
      const sy = Math.random() * (h * 0.44);
      ctx.fillStyle = `rgba(255,255,255,${0.75 * Math.random()})`;
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextures {
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const roadAlbedoTwoWay = createRoadAlbedo(maxAnisotropy, true);
  const roadAlbedoOneWay = createRoadAlbedo(maxAnisotropy, false);
  const intersectionAlbedo = createIntersectionAlbedo(maxAnisotropy);
  const { roadRoughness, roadNormal } = createRoadRoughnessAndNormal(maxAnisotropy);
  const { sidewalkAlbedo, sidewalkNormal } = createSidewalkTextures(maxAnisotropy);
  const sandAlbedo = createSandTexture(maxAnisotropy);
  const hillGrassAlbedo = createHillGrassTexture(maxAnisotropy);
  const desertGroundAlbedo = createDesertGroundTexture(maxAnisotropy);
  const travertinePlazaAlbedo = createTravertinePlazaTexture(maxAnisotropy);
  const runwayAlbedo = createRunwayTexture(maxAnisotropy);
  const waterNormal = createWaterNormalTexture(maxAnisotropy);
  const rampAlbedo = createRampTexture(maxAnisotropy);
  const repairBayAlbedo = createRepairBayTexture(maxAnisotropy);
  const awningStriped = createAwningTexture(maxAnisotropy);
  const concreteWeathered = createConcreteWeatheredTexture(maxAnisotropy);
  const { buildingNormal, buildingRoughness } = createBuildingPBRMaps(maxAnisotropy);

  const buildingFacades = [
    createBuildingFacadeTexture(
      {
        wall: '#3a424d',
        mullion: '#20262e',
        litA: '#f4d58d',
        litB: '#a5c4d4',
        darkWin: '#1b222c',
        storeLabel: 'MAZE TOWER PLAZA',
        storeAccent: '#ef4444',
      },
      maxAnisotropy,
    ),
    createBuildingFacadeTexture(
      {
        wall: '#6e6457',
        mullion: '#474038',
        litA: '#fde68a',
        litB: '#93c5fd',
        darkWin: '#282724',
        storeLabel: 'GENTRY MARKET',
        storeAccent: '#22c55e',
      },
      maxAnisotropy,
    ),
    createBuildingFacadeTexture(
      {
        wall: '#6b4d3e',
        mullion: '#443027',
        litA: '#fed7aa',
        litB: '#d1d5db',
        darkWin: '#29221f',
        storeLabel: 'LS CUSTOMS',
        storeAccent: '#f59e0b',
      },
      maxAnisotropy,
    ),
    createBuildingFacadeTexture(
      {
        wall: '#485258',
        mullion: '#2a3136',
        litA: '#bae6fd',
        litB: '#fef08a',
        darkWin: '#1d2428',
        storeLabel: 'WEST VINEWOOD',
        storeAccent: '#22d3ee',
      },
      maxAnisotropy,
    ),
    createBuildingFacadeTexture(
      {
        wall: '#787166',
        mullion: '#4f4a43',
        litA: '#fef3c7',
        litB: '#cbd5e1',
        darkWin: '#2c2a27',
      },
      maxAnisotropy,
    ),
  ];

  const highwaySigns = [
    createHighwaySignTexture('M-1', 'DOWNTOWN LS', 'EXIT 4  ·  VINEWOOD BLVD', maxAnisotropy),
    createHighwaySignTexture('I-5', 'PACIFIC HIGHWAY', 'VESPUCCI BEACH  ·  WEST', maxAnisotropy),
    createHighwaySignTexture('E-4', 'DEL PERRO FWY', 'MAZE DISTRICT AHEAD', maxAnisotropy),
  ];

  const billboards = [
    createBillboardTexture('#14532d', '#052e16', 'SPRUNK', 'OBEY YOUR THIRST · VINEWOOD', '#4ade80', maxAnisotropy),
    createBillboardTexture('#1e1b4b', '#312e81', 'LS CUSTOMS', 'TURBO & BODY MODS · DOWNTOWN', '#f59e0b', maxAnisotropy),
    createBillboardTexture('#0f172a', '#164e63', 'PACIFIC NIGHTS', 'DEL PERRO PIER · LIVE', '#22d3ee', maxAnisotropy),
    createBillboardTexture('#450a0a', '#7f1d1d', 'MAZE BANK', 'LOS SANTOS FINANCIAL', '#fde047', maxAnisotropy),
  ];

  const licensePlate = createLicensePlateTexture(maxAnisotropy);
  const carClearcoatNormal = createCarClearcoatNormal(maxAnisotropy);
  const carPanelNormal = createCarPanelNormal(maxAnisotropy);
  const carGrille = createCarGrilleTexture(maxAnisotropy);
  const brakeRotor = createBrakeRotorTexture(maxAnisotropy);
  const tireSidewall = createTireSidewallTexture(maxAnisotropy);
  const plaidFabric = createPlaidFabricTexture(maxAnisotropy);
  const cargoFabric = createCargoFabricTexture(maxAnisotropy);

  const contactShadow = createRadialGlowTexture(
    'rgba(0, 0, 0, 0.9)',
    'rgba(0, 0, 0, 0.45)',
  );

  const lampPool = createRadialGlowTexture(
    'rgba(253, 224, 150, 0.24)',
    'rgba(251, 191, 36, 0.08)',
  );

  const smokePuff = createRadialGlowTexture(
    'rgba(228, 228, 231, 0.58)',
    'rgba(161, 161, 170, 0.2)',
  );

  const tireTread = createTireTreadTexture(maxAnisotropy);

  const skies: Record<StaticTimeOfDay, THREE.CanvasTexture> = {
    dusk: createSkyTexture('dusk'),
    night: createSkyTexture('night'),
    day: createSkyTexture('day'),
  };

  return {
    roadAlbedoTwoWay,
    roadAlbedoOneWay,
    intersectionAlbedo,
    roadRoughness,
    roadNormal,
    sidewalkAlbedo,
    sidewalkNormal,
    sandAlbedo,
    hillGrassAlbedo,
    desertGroundAlbedo,
    travertinePlazaAlbedo,
    runwayAlbedo,
    waterNormal,
    rampAlbedo,
    repairBayAlbedo,
    awningStriped,
    concreteWeathered,
    buildingFacades,
    buildingNormal,
    buildingRoughness,
    highwaySigns,
    billboards,
    licensePlate,
    carClearcoatNormal,
    carPanelNormal,
    carGrille,
    brakeRotor,
    tireSidewall,
    plaidFabric,
    cargoFabric,
    contactShadow,
    lampPool,
    smokePuff,
    tireTread,
    skies,
    dispose: () => {
      roadAlbedoTwoWay.dispose();
      roadAlbedoOneWay.dispose();
      intersectionAlbedo.dispose();
      roadRoughness.dispose();
      roadNormal.dispose();
      sidewalkAlbedo.dispose();
      sidewalkNormal.dispose();
      sandAlbedo.dispose();
      hillGrassAlbedo.dispose();
      desertGroundAlbedo.dispose();
      travertinePlazaAlbedo.dispose();
      runwayAlbedo.dispose();
      waterNormal.dispose();
      rampAlbedo.dispose();
      repairBayAlbedo.dispose();
      awningStriped.dispose();
      concreteWeathered.dispose();
      buildingFacades.forEach((t) => t.dispose());
      buildingNormal.dispose();
      buildingRoughness.dispose();
      highwaySigns.forEach((t) => t.dispose());
      billboards.forEach((t) => t.dispose());
      licensePlate.dispose();
      carClearcoatNormal.dispose();
      carPanelNormal.dispose();
      carGrille.dispose();
      brakeRotor.dispose();
      tireSidewall.dispose();
      plaidFabric.dispose();
      cargoFabric.dispose();
      contactShadow.dispose();
      lampPool.dispose();
      smokePuff.dispose();
      tireTread.dispose();
      Object.values(skies).forEach((t) => t.dispose());
    },
  };
}
