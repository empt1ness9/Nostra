// @ts-nocheck -- imported 3D landing scene, written without strict index checks
import * as THREE from 'three';
import { fbm, lerp, ridgedNoise, seededRandom, smoothstep } from './math';

function createCanvasTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createDataCanvasTexture(canvas: HTMLCanvasElement, anisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function heightFieldToNormalMap(
  heights: Float32Array,
  width: number,
  height: number,
  strength: number,
  anisotropy: number,
): THREE.DataTexture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const yPrev = Math.max(0, y - 1);
    const yNext = Math.min(height - 1, y + 1);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const xPrev = (x - 1 + width) % width;
      const xNext = (x + 1) % width;
      const hL = heights[row + xPrev];
      const hR = heights[row + xNext];
      const hU = heights[yPrev * width + x];
      const hD = heights[yNext * width + x];
      const dx = (hL - hR) * strength;
      const dy = (hU - hD) * strength;
      const dz = 1;
      const invLen = 1 / Math.hypot(dx, dy, dz);
      const idx = (row + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

interface CraterSpec {
  x: number;
  y: number;
  z: number;
  cosR: number;
  invSpan: number;
  depth: number;
}

function generateCraterList(count: number, seed: number, minRad: number, maxRad: number): CraterSpec[] {
  const rng = seededRandom(seed);
  const craters: CraterSpec[] = [];
  for (let i = 0; i < count; i++) {
    const lon = rng() * Math.PI * 2;
    const z = rng() * 2 - 1;
    const r = Math.sqrt(Math.max(0, 1 - z * z));
    const rad = minRad + Math.pow(rng(), 2.4) * (maxRad - minRad);
    const cosR = Math.cos(rad);
    craters.push({
      x: r * Math.cos(lon),
      y: z,
      z: r * Math.sin(lon),
      cosR,
      invSpan: 1 / Math.max(1 - cosR, 1e-5),
      depth: 0.14 + rad * 0.9,
    });
  }
  return craters;
}

function sampleCraters(nx: number, ny: number, nz: number, craters: CraterSpec[]): number {
  let offset = 0;
  for (let i = 0; i < craters.length; i++) {
    const c = craters[i];
    const dot = nx * c.x + ny * c.y + nz * c.z;
    if (dot > c.cosR) {
      const t = (dot - c.cosR) * c.invSpan;
      const rim = Math.exp(-Math.pow((t - 0.16) / 0.11, 2)) * 0.36;
      const bowl = smoothstep(0.2, 0.92, t);
      offset += (rim - bowl) * c.depth;
    }
  }
  return offset;
}

function paintCanvasCraters(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  count: number,
  seed: number,
  drawRays = false,
  rimColor = 'rgba(225,225,232,0.14)',
): void {
  const rng = seededRandom(seed);
  for (let i = 0; i < count; i++) {
    const x = rng() * width;
    const y = 10 + rng() * (height - 20);
    const radius = (Math.pow(rng(), 2.8) * 14 + 1.5) * (width / 512);
    if (drawRays && i < 4 && radius > 7) {
      ctx.save();
      ctx.translate(x, y);
      for (let j = 0; j < 12; j++) {
        ctx.rotate((Math.PI * 2) / 12 + (rng() - 0.5) * 0.25);
        const grad = ctx.createLinearGradient(0, 0, radius * 3.6, 0);
        grad.addColorStop(0, 'rgba(235,236,242,0.16)');
        grad.addColorStop(1, 'rgba(235,236,242,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -0.8, radius * 3.6, 1.6);
      }
      ctx.restore();
    }
    const grad = ctx.createRadialGradient(x, y, radius * 0.18, x, y, radius);
    grad.addColorStop(0, 'rgba(20,18,24,0.24)');
    grad.addColorStop(0.74, 'rgba(20,18,24,0.12)');
    grad.addColorStop(0.91, rimColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createMetalNormalMap(anisotropy: number): THREE.DataTexture {
  const heights = new Float32Array(128 * 128);
  for (let y = 0; y < 128; y++) {
    for (let x = 0; x < 128; x++) {
      const u = x / 128;
      const v = y / 128;
      const r = ridgedNoise(Math.cos(u * 6.283) * 3.2, Math.sin(u * 6.283) * 3.2, v * 6.4, 3);
      const f = fbm(u * 14, v * 14, 2.5, 3);
      heights[y * 128 + x] = r * 0.65 + f * 0.35;
    }
  }
  return heightFieldToNormalMap(heights, 128, 128, 3.2, anisotropy);
}

export function createBokehTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.42)');
  grad.addColorStop(0.75, 'rgba(255,255,255,0.16)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(230,240,255,0.72)');
  grad.addColorStop(0.65, 'rgba(160,190,255,0.16)');
  grad.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStarSpikeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.06, 'rgba(240,246,255,0.92)');
  grad.addColorStop(0.22, 'rgba(180,210,255,0.28)');
  grad.addColorStop(1, 'rgba(120,160,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  [0, Math.PI / 2].forEach((angle) => {
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(angle);
    const spikeGrad = ctx.createLinearGradient(-128, 0, 128, 0);
    spikeGrad.addColorStop(0, 'rgba(255,255,255,0)');
    spikeGrad.addColorStop(0.5, 'rgba(255,255,255,0.88)');
    spikeGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = spikeGrad;
    ctx.fillRect(-128, -1.2, 256, 2.4);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNebulaTexture(hue: number, seed: number): THREE.CanvasTexture {
  const rng = seededRandom(seed);
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  for (let i = 0; i < 24; i++) {
    const x = 52 + rng() * 152;
    const y = 52 + rng() * 152;
    const r = 34 + rng() * 64;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const h = hue + (rng() - 0.5) * 24;
    const l = 16 + rng() * 14;
    const a = 0.08 + rng() * 0.12;
    grad.addColorStop(0, `hsla(${h}, 72%, ${l}%, ${a})`);
    grad.addColorStop(1, `hsla(${h}, 75%, 24%, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAsteroidTextures(anisotropy: number) {
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = 512;
  albedoCanvas.height = roughCanvas.height = 512;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(512, 512);
  const roughImg = roughCtx.createImageData(512, 512);
  const heights = new Float32Array(512 * 512);
  const craters = generateCraterList(140, 6612, 0.03, 0.16);

  for (let y = 0; y < 512; y++) {
    const lat = (y / 512 - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < 512; x++) {
      const lon = (x / 512) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * 512 + x) * 4;
      const ridge = ridgedNoise(nx * 4.5 + 3.2, sinLat * 4.5 + 7.1, nz * 4.5 + 1.8, 5);
      const rock = fbm(nx * 9.5 + 11, sinLat * 9.5 + 4, nz * 9.5 + 8, 4);
      const grit = fbm(nx * 22 + 1, sinLat * 22 + 5, nz * 22 + 9, 2);
      const crater = sampleCraters(nx, sinLat, nz, craters);
      heights[y * 512 + x] = ridge * 0.55 + rock * 0.25 + grit * 0.12 + crater * 1.15;

      const sheen = smoothstep(0.68, 0.88, ridge);
      let lum = lerp(46, 118, rock * 0.65 + ridge * 0.35) + crater * 38;
      lum = lerp(lum, 142, sheen * 0.45) + (grit - 0.5) * 22;
      lum = Math.max(20, Math.min(185, lum));
      const rough = Math.round(lerp(242, 128, sheen * 0.72));

      albedoImg.data[idx] = lum * 1.02;
      albedoImg.data[idx + 1] = lum * 0.99;
      albedoImg.data[idx + 2] = lum * 0.96;
      albedoImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  return {
    map: createCanvasTexture(albedoCanvas, anisotropy),
    normalMap: heightFieldToNormalMap(heights, 512, 512, 14, anisotropy),
    roughnessMap: createDataCanvasTexture(roughCanvas, anisotropy),
  };
}

export function createEarthTextures(width: number, anisotropy: number) {
  const height = width >> 1;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  const nightCanvas = document.createElement('canvas');
  const cloudCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = nightCanvas.width = cloudCanvas.width = width;
  albedoCanvas.height = roughCanvas.height = nightCanvas.height = cloudCanvas.height = height;

  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const nightCtx = nightCanvas.getContext('2d')!;
  const cloudCtx = cloudCanvas.getContext('2d')!;

  const albedoImg = albedoCtx.createImageData(width, height);
  const roughImg = roughCtx.createImageData(width, height);
  const nightImg = nightCtx.createImageData(width, height);
  const cloudImg = cloudCtx.createImageData(width, height);
  const heights = new Float32Array(width * height);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const absLat = Math.abs(lat);

    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;

      const warp = fbm(nx * 1.4 + 2.1, sinLat * 1.4 + 5.7, nz * 1.4 + 3.9, 3) * 0.35;
      const continent = fbm(nx * 1.85 + 7.2 + warp, sinLat * 1.85 + 2.8 - warp, nz * 1.85 + 1.4, 5);
      const coast = fbm(nx * 8.2 + 2.1, sinLat * 8.2 + 8.7, nz * 8.2 + 4.3, 4) - 0.48;
      const mountainRidge = ridgedNoise(nx * 6 + 14, sinLat * 6 + 3.2, nz * 6 + 9.5, 4);
      const elevation = continent + coast * 0.17;

      let r = 0;
      let g = 0;
      let b = 0;
      let rough = 225;
      let elevVal = 0.2;
      let cityLum = 0;

      if (elevation < 0.502) {
        const depth = Math.min((0.502 - elevation) * 8, 1);
        const shelf = smoothstep(0.16, 0, depth);
        const oceanVar = fbm(nx * 6 + 1, sinLat * 6 + 3, nz * 6 + 5, 2) * 0.15;
        r = lerp(14, 3, depth) + shelf * 14;
        g = lerp(84, 18, depth) + shelf * 48;
        b = lerp(156, 62, depth) + shelf * 36 + oceanVar * 12;
        rough = 38;
        elevVal = 0.16;
      } else {
        const landHeight = elevation - 0.502 + Math.max(0, mountainRidge - 0.42) * 0.32;
        const moisture = fbm(nx * 3.4 + 11.4, sinLat * 3.4 + 5.1, nz * 3.4 + 8.2, 4);
        const desertBelt = Math.exp(-Math.pow((absLat - 0.42) / 0.22, 2)) * (1 - moisture * 0.95);
        const forestFactor = smoothstep(0.3, 0.72, moisture);
        r = lerp(64, 24, forestFactor);
        g = lerp(92, 72, forestFactor);
        b = lerp(42, 30, forestFactor);
        rough = 222;

        if (desertBelt > 0.33 && absLat < 0.92) {
          const sand = smoothstep(0.33, 0.62, desertBelt) * 0.88;
          const dune = Math.min(landHeight * 4.5, 1);
          r = lerp(r, lerp(164, 134, dune), sand);
          g = lerp(g, lerp(132, 102, dune), sand);
          b = lerp(b, lerp(90, 72, dune), sand);
          rough = 236;
        }
        if (landHeight > 0.12) {
          const rock = Math.min((landHeight - 0.12) * 6.8, 1);
          r = lerp(r, 118, rock);
          g = lerp(g, 110, rock);
          b = lerp(b, 104, rock);
          rough = 244;
        }
        if (absLat > 1.12 || landHeight > 0.23) {
          const snow = Math.min(
            Math.max((absLat - 1.12) * 5.5, landHeight > 0.23 ? (landHeight - 0.23) * 8.5 : 0),
            1,
          );
          r = lerp(r, 226, snow);
          g = lerp(g, 234, snow);
          b = lerp(b, 244, snow);
          rough = Math.floor(lerp(rough, 148, snow));
        }
        elevVal = 0.24 + landHeight * 2.35;
        if (absLat < 1.05 && landHeight < 0.12) {
          const urban = fbm(nx * 18 + 3.7, sinLat * 18 + 1.9, nz * 18 + 6.4, 3);
          const coastalBonus = landHeight < 0.035 ? 0.13 : 0;
          if (urban + coastalBonus > 0.65) {
            cityLum = Math.min(255, Math.floor(((urban + coastalBonus - 0.65) / 0.24) * 255));
          }
        }
      }

      const iceCapLat = 1.29 + (fbm(nx * 5, sinLat * 5, nz * 5, 3) - 0.5) * 0.24;
      if (absLat > iceCapLat) {
        r = 224;
        g = 232;
        b = 242;
        rough = 142;
        elevVal = 0.36;
        cityLum = 0;
      }

      heights[y * width + x] = elevVal;
      albedoImg.data[idx] = r;
      albedoImg.data[idx + 1] = g;
      albedoImg.data[idx + 2] = b;
      albedoImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;

      nightImg.data[idx] = cityLum;
      nightImg.data[idx + 1] = Math.floor(cityLum * 0.78);
      nightImg.data[idx + 2] = Math.floor(cityLum * 0.42);
      nightImg.data[idx + 3] = 255;

      const swirl = Math.sin(lat * 4.5 + fbm(nx * 2.4, sinLat * 2.4, nz * 2.4, 3) * 4.2) * 0.42;
      const cloudBase = fbm(nx * 3.4 + 21 + swirl, sinLat * 4.2 + 13, nz * 3.4 + 5 - swirl, 5);
      const cloudDetail = fbm(nx * 9.5 + swirl * 2.1, sinLat * 11 + 7, nz * 9.5 - swirl * 2.1, 3);
      const cloudVal = cloudBase * 0.72 + cloudDetail * 0.28;
      const cloudAlpha = Math.min(Math.max((cloudVal - 0.5) * 3.6, 0), 1) * 235;
      cloudImg.data[idx] = 238;
      cloudImg.data[idx + 1] = 244;
      cloudImg.data[idx + 2] = 252;
      cloudImg.data[idx + 3] = cloudAlpha;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  nightCtx.putImageData(nightImg, 0, 0);
  cloudCtx.putImageData(cloudImg, 0, 0);

  return {
    map: createCanvasTexture(albedoCanvas, anisotropy),
    normalMap: heightFieldToNormalMap(heights, width, height, 8.5, anisotropy),
    roughnessMap: createDataCanvasTexture(roughCanvas, anisotropy),
    nightMap: createCanvasTexture(nightCanvas, anisotropy),
    cloudsMap: createCanvasTexture(cloudCanvas, anisotropy),
  };
}

export function createMoonTextures(width: number, anisotropy: number) {
  const height = width >> 1;
  const albedoCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = roughCanvas.width = width;
  albedoCanvas.height = roughCanvas.height = height;
  const albedoCtx = albedoCanvas.getContext('2d')!;
  const roughCtx = roughCanvas.getContext('2d')!;
  const albedoImg = albedoCtx.createImageData(width, height);
  const roughImg = roughCtx.createImageData(width, height);
  const heights = new Float32Array(width * height);
  const craters = generateCraterList(175, 1969, 0.025, 0.24);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;

      const highland = fbm(nx * 5.2 + 31, sinLat * 5.2 + 17, nz * 5.2 + 9, 5);
      const micro = fbm(nx * 19 + 4, sinLat * 19 + 8, nz * 19 + 13, 3);
      const ridge = ridgedNoise(nx * 8.5 + 4, sinLat * 8.5 + 11, nz * 8.5 + 3, 4);
      const mareNoise = fbm(nx * 1.9 + 3, sinLat * 1.9 + 44, nz * 1.9 + 12, 4);
      const crater = sampleCraters(nx, sinLat, nz, craters);
      const isMare = mareNoise > 0.515;
      const mareBlend = smoothstep(0.49, 0.55, mareNoise);

      const hVal =
        highland * (1 - mareBlend * 0.45) * 0.34 +
        ridge * (1 - mareBlend * 0.5) * 0.16 +
        micro * 0.08 +
        crater * 1.25;
      heights[y * width + x] = hVal;

      let lum = 112 + highland * 84 + crater * 72 + (micro - 0.5) * 20;
      let rough = 240;
      if (isMare) {
        lum *= lerp(1, 0.48 + (mareNoise - 0.515) * 0.55, mareBlend);
        rough = 212;
      }
      lum = Math.max(22, Math.min(228, lum));

      albedoImg.data[idx] = lum;
      albedoImg.data[idx + 1] = lum * 0.985;
      albedoImg.data[idx + 2] = lum * 0.965;
      albedoImg.data[idx + 3] = 255;

      roughImg.data[idx] = rough;
      roughImg.data[idx + 1] = rough;
      roughImg.data[idx + 2] = rough;
      roughImg.data[idx + 3] = 255;
    }
  }

  albedoCtx.putImageData(albedoImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);
  paintCanvasCraters(albedoCtx, width, height, 85, 1971, true, 'rgba(220,224,234,0.14)');

  return {
    map: createCanvasTexture(albedoCanvas, anisotropy),
    normalMap: heightFieldToNormalMap(heights, width, height, 15, anisotropy),
    roughnessMap: createDataCanvasTexture(roughCanvas, anisotropy),
  };
}

export function createMercuryTextures(width: number, anisotropy: number) {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const heights = new Float32Array(width * height);
  const craters = generateCraterList(110, 2011, 0.03, 0.2);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const surface = fbm(nx * 6 + 9, sinLat * 6 + 14, nz * 6 + 22, 5);
      const basin = fbm(nx * 2.1 + 5, sinLat * 2.1 + 1, nz * 2.1 + 8, 3);
      const crater = sampleCraters(nx, sinLat, nz, craters);
      heights[y * width + x] = surface * 0.3 + crater;

      const lum = Math.max(
        24,
        Math.min(205, lerp(72, 138, surface) * (basin > 0.56 ? 0.72 : 1) + crater * 52),
      );
      img.data[idx] = Math.min(255, lum * 1.18);
      img.data[idx + 1] = Math.min(255, lum * 0.9);
      img.data[idx + 2] = Math.min(255, lum * 0.7);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: createCanvasTexture(canvas, anisotropy),
    normalMap: heightFieldToNormalMap(heights, width, height, 11, anisotropy),
  };
}

export function createVenusTexture(width: number, anisotropy: number): THREE.CanvasTexture {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const chevron = Math.cos(lat * 2.2) * 0.95;
      const n1 = fbm(nx * 3 + chevron, sinLat * 5.8 + 4, nz * 3 + chevron, 5);
      const n2 = fbm(nx * 8 - chevron, sinLat * 12 + 1, nz * 8 + chevron, 3);
      const band = (Math.sin(lat * 9.5 + n1 * 4.8 + n2 * 1.1) * 0.5 + 0.5) * 0.6 + n1 * 0.28 + n2 * 0.12;
      img.data[idx] = lerp(172, 232, band);
      img.data[idx + 1] = lerp(128, 198, band);
      img.data[idx + 2] = lerp(84, 148, band);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createCanvasTexture(canvas, anisotropy);
}

export function createMarsTextures(width: number, anisotropy: number) {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);
  const heights = new Float32Array(width * height);
  const craters = generateCraterList(50, 1976, 0.03, 0.14);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const absLat = Math.abs(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const base = fbm(nx * 2.4 + 4.1, sinLat * 2.4 + 7.5, nz * 2.4 + 2.3, 5);
      const albedoVar = fbm(nx * 3.8 + 12, sinLat * 3.8 + 3, nz * 3.8 + 9, 4);
      const ridge = ridgedNoise(nx * 5 + 1.5, sinLat * 5 + 8, nz * 5 + 4, 4);
      const crater = sampleCraters(nx, sinLat, nz, craters);

      const canyonLon = lon - 1.9;
      const canyon =
        Math.exp(-Math.pow((lat + 0.14 + Math.sin(lon * 3) * 0.04) / 0.055, 2)) *
        smoothstep(0.65, 0, Math.abs(canyonLon));

      let r = lerp(178, 218, base);
      let g = lerp(84, 126, base);
      let b = lerp(52, 78, base);
      if (albedoVar > 0.54) {
        const dark = Math.min((albedoVar - 0.54) * 4.2, 0.72);
        r = lerp(r, 98, dark);
        g = lerp(g, 56, dark);
        b = lerp(b, 48, dark);
      }
      r = lerp(r, 76, canyon * 0.85) + crater * 28;
      g = lerp(g, 38, canyon * 0.85) + crater * 18;
      b = lerp(b, 32, canyon * 0.85) + crater * 14;

      let elev = base * 0.45 + ridge * 0.25 + crater * 0.85 - canyon * 0.75;
      const capThreshold = 1.32 + (base - 0.5) * 0.15;
      if (absLat > capThreshold) {
        const cap = smoothstep(capThreshold, capThreshold + 0.08, absLat);
        r = lerp(r, 244, cap);
        g = lerp(g, 240, cap);
        b = lerp(b, 238, cap);
        elev = lerp(elev, 0.72, cap);
      }

      heights[y * width + x] = elev;
      img.data[idx] = Math.max(0, Math.min(255, r));
      img.data[idx + 1] = Math.max(0, Math.min(255, g));
      img.data[idx + 2] = Math.max(0, Math.min(255, b));
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return {
    map: createCanvasTexture(canvas, anisotropy),
    normalMap: heightFieldToNormalMap(heights, width, height, 8.5, anisotropy),
  };
}

export function createJupiterTexture(width: number, anisotropy: number): THREE.CanvasTexture {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const absLat = Math.abs(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const turb = fbm(nx * 3.2 + 5, sinLat * 2.2 + 2, nz * 3.2 + 7, 4);
      const eddy = fbm(nx * 10 + turb * 2, sinLat * 6.5, nz * 10 + turb * 2, 3);
      const belt = Math.sin(lat * 17 + turb * 4.2 + eddy * 1.1) * 0.5 + 0.5;
      const fineBelt = Math.cos(lat * 31 + turb * 3.1) * 0.5 + 0.5;

      let r = lerp(176, 236, belt);
      let g = lerp(122, 214, belt);
      let b = lerp(86, 184, belt);
      r = lerp(r, 198, fineBelt * 0.24);
      g = lerp(g, 152, fineBelt * 0.24);
      b = lerp(b, 120, fineBelt * 0.24);

      if (absLat > 0.95) {
        const polar = smoothstep(0.95, 1.45, absLat);
        r = lerp(r, 118, polar * 0.72);
        g = lerp(g, 128, polar * 0.62);
        b = lerp(b, 158, polar * 0.55);
      }

      const spotLat = 0.36;
      const dLon = ((lon - 2.4 + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const dLat = lat - spotLat;
      const spotDist = Math.hypot(dLon / 0.26, dLat / 0.135);
      if (spotDist < 1.25) {
        const swirl = Math.atan2(dLat, dLon) + (1.25 - spotDist) * 3.4;
        const spiral = Math.sin(swirl * 3 + eddy * 4) * 0.5 + 0.5;
        const mask = smoothstep(1.25, 0.28, spotDist);
        r = lerp(r, lerp(202, 232, spiral), mask);
        g = lerp(g, lerp(86, 118, spiral), mask);
        b = lerp(b, lerp(62, 84, spiral), mask);
      }

      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createCanvasTexture(canvas, anisotropy);
}

export function createSaturnTexture(width: number, anisotropy: number): THREE.CanvasTexture {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    const absLat = Math.abs(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const turb = fbm(nx * 2.4 + 8, sinLat * 3.8 + 1, nz * 2.4 + 4, 4);
      const b1 = Math.sin(lat * 22 + turb * 2.1) * 0.5 + 0.5;
      const b2 = Math.cos(lat * 48 + turb * 1.3) * 0.5 + 0.5;
      const mix = b1 * 0.72 + b2 * 0.28;
      let r = lerp(158, 218, mix);
      let g = lerp(126, 184, mix);
      let b = lerp(84, 132, mix);
      const eq = Math.exp(-Math.pow((lat - 0.08) / 0.22, 2));
      r = lerp(r, 142, eq * 0.28);
      g = lerp(g, 112, eq * 0.28);
      b = lerp(b, 74, eq * 0.28);
      if (absLat > 1.05) {
        const polar = smoothstep(1.05, 1.48, absLat);
        r = lerp(r, 112, polar * 0.65);
        g = lerp(g, 138, polar * 0.58);
        b = lerp(b, 158, polar * 0.48);
      }
      img.data[idx] = r;
      img.data[idx + 1] = g;
      img.data[idx + 2] = b;
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createCanvasTexture(canvas, anisotropy);
}

export function createSaturnRingTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 4;
  const ctx = canvas.getContext('2d')!;
  for (let x = 0; x < 1024; x++) {
    const t = x / 1024;
    let alpha = 0;
    let r = 205;
    let g = 212;
    let b = 226;
    const ripple = 0.84 + 0.16 * Math.sin(t * 230) * Math.cos(t * 85);

    if (t >= 0.02 && t < 0.22) {
      alpha = (0.12 + 0.09 * Math.sin(t * 90)) * ripple;
      r = 152;
      g = 160;
      b = 190;
    } else if (t >= 0.22 && t < 0.62) {
      const fadeIn = smoothstep(0.22, 0.25, t);
      const fadeOut = smoothstep(0.62, 0.6, t);
      alpha = (0.76 + 0.18 * Math.sin(t * 145)) * fadeIn * fadeOut * ripple;
      const shimmer = Math.sin(t * 60) * 0.5 + 0.5;
      r = lerp(194, 228, shimmer);
      g = lerp(202, 234, shimmer);
      b = lerp(218, 246, shimmer);
    } else if (t >= 0.62 && t < 0.69) {
      alpha = 0.03;
    } else if (t >= 0.69 && t < 0.93) {
      const encke = Math.abs(t - 0.865) < 0.012 ? 0.06 : 1;
      const edge = smoothstep(0.69, 0.71, t) * smoothstep(0.93, 0.91, t);
      alpha = (0.54 + 0.16 * Math.cos(t * 165)) * edge * encke * ripple;
      r = 188;
      g = 198;
      b = 220;
    } else if (t >= 0.96 && t <= 0.98) {
      alpha = 0.3;
      r = 200;
      g = 212;
      b = 238;
    }

    ctx.fillStyle = `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createMinorMoonTexture(
  kind: 'io' | 'europa' | 'titan',
  width: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const height = width >> 1;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(width, height);

  for (let y = 0; y < height; y++) {
    const lat = (y / height - 0.5) * Math.PI;
    const cosLat = Math.cos(lat);
    const sinLat = Math.sin(lat);
    for (let x = 0; x < width; x++) {
      const lon = (x / width) * Math.PI * 2;
      const nx = cosLat * Math.cos(lon);
      const nz = cosLat * Math.sin(lon);
      const idx = (y * width + x) * 4;
      const base = fbm(nx * 4 + 2, sinLat * 4 + 5, nz * 4 + 9, 4);

      if (kind === 'io') {
        const sulfur = ridgedNoise(nx * 7, sinLat * 7, nz * 7, 3);
        img.data[idx] = lerp(228, 178, sulfur > 0.74 ? 0.8 : base * 0.5);
        img.data[idx + 1] = lerp(198, 92, sulfur > 0.74 ? 0.9 : base * 0.6);
        img.data[idx + 2] = lerp(74, 38, base);
      } else if (kind === 'europa') {
        const crackNoise = ridgedNoise(nx * 6 + 3, sinLat * 6 + 7, nz * 6 + 1, 3);
        const crack = smoothstep(0.68, 0.88, crackNoise);
        img.data[idx] = lerp(226, 152, crack * 0.75);
        img.data[idx + 1] = lerp(228, 112, crack * 0.8);
        img.data[idx + 2] = lerp(234, 96, crack * 0.85);
      } else {
        const haze = Math.sin(lat * 6 + base * 2.5) * 0.5 + 0.5;
        img.data[idx] = lerp(204, 232, haze);
        img.data[idx + 1] = lerp(142, 178, haze);
        img.data[idx + 2] = lerp(72, 102, haze);
      }
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return createCanvasTexture(canvas, anisotropy);
}

export function createSolarPanelTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0e1d44';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = 'rgba(130, 185, 255, 0.45)';
  ctx.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  for (let y = 0; y <= 128; y += 16) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(215, 175, 85, 0.38)';
  for (let x = 14; x < 256; x += 32) {
    ctx.fillRect(x, 0, 3, 128);
  }
  return createCanvasTexture(canvas, anisotropy);
}
