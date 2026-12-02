// @ts-nocheck -- imported 3D landing scene, written without strict index checks
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface CameraWaypoint {
  id: string;
  camPos: Point3;
  lookAt: Point3;
}

export const SOLAR_WAYPOINTS: readonly CameraWaypoint[] = [
  {
    id: 'hero',
    camPos: { x: 0, y: 16, z: 140 },
    lookAt: { x: 0, y: 6, z: -120 },
  },
  {
    id: 'about',
    camPos: { x: 76, y: 16, z: -32 },
    lookAt: { x: 82, y: 12, z: -135 },
  },
  {
    id: 'showcase',
    camPos: { x: 24, y: 4, z: -330 },
    lookAt: { x: 4, y: -2, z: -480 },
  },
  {
    id: 'trial',
    camPos: { x: 26, y: 12, z: -612 },
    lookAt: { x: 34, y: 14, z: -695 },
  },
  {
    id: 'pricing',
    camPos: { x: -28, y: 6, z: -915 },
    lookAt: { x: -36, y: 4, z: -1080 },
  },
  {
    id: 'soon',
    camPos: { x: 18, y: 24, z: -1460 },
    lookAt: { x: 26, y: 12, z: -1680 },
  },
  {
    id: 'faq',
    camPos: { x: -20, y: 14, z: -2090 },
    lookAt: { x: 14, y: 14, z: -2365 },
  },
];

export function clamp01(value: number): number {
  return Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;
}

function catmullRomScalar(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

function evaluateWaypointField(
  t: number,
  field: 'camPos' | 'lookAt',
  out: Point3 = { x: 0, y: 0, z: 0 },
): Point3 {
  const count = SOLAR_WAYPOINTS.length;
  const scaled = clamp01(t) * (count - 1);
  const idx = Math.min(Math.floor(scaled), count - 2);
  const u = scaled - idx;

  const p0 = SOLAR_WAYPOINTS[Math.max(0, idx - 1)][field];
  const p1 = SOLAR_WAYPOINTS[idx][field];
  const p2 = SOLAR_WAYPOINTS[idx + 1][field];
  const p3 = SOLAR_WAYPOINTS[Math.min(count - 1, idx + 2)][field];

  out.x = catmullRomScalar(p0.x, p1.x, p2.x, p3.x, u);
  out.y = catmullRomScalar(p0.y, p1.y, p2.y, p3.y, u);
  out.z = catmullRomScalar(p0.z, p1.z, p2.z, p3.z, u);
  return out;
}

export function cameraPositionAt(t: number, out: Point3 = { x: 0, y: 0, z: 0 }): Point3 {
  return evaluateWaypointField(t, 'camPos', out);
}

export function cameraLookAt(t: number, out: Point3 = { x: 0, y: 0, z: 0 }): Point3 {
  return evaluateWaypointField(t, 'lookAt', out);
}

export type SpatialSlideSide = 'full' | 'left' | 'right';

export interface SpatialCardPose {
  tx: number;
  ty: number;
  scale: number;
  rotY: number;
  rotX: number;
  opacity: number;
  visible: boolean;
  interactive: boolean;
}

export function computeSpatialCardPose(
  stepDelta: number,
  side: SpatialSlideSide,
  viewportWidth: number,
  mouseX = 0,
  mouseY = 0,
  reducedMotion = false,
): SpatialCardPose {
  const absDelta = Math.abs(stepDelta);
  if (absDelta >= 0.48) {
    return {
      tx: 0,
      ty: 0,
      scale: stepDelta < 0 ? 0.52 : 1.48,
      rotY: 0,
      rotX: 0,
      opacity: 0,
      visible: false,
      interactive: false,
    };
  }

  const plateau = 0.14;
  const fadeEnd = 0.48;
  const u = absDelta <= plateau ? 0 : (absDelta - plateau) / (fadeEnd - plateau);
  const opacity = u === 0 ? 1 : 1 - smoothstep(0, 1, u);
  const interactive = opacity > 0.35;

  if (reducedMotion) {
    return {
      tx: 0,
      ty: 0,
      scale: 1,
      rotY: 0,
      rotX: 0,
      opacity,
      visible: opacity > 0.01,
      interactive,
    };
  }

  const isDesktop = viewportWidth >= 960;
  const sideSign = side === 'left' ? -1 : side === 'right' ? 1 : 0;

  let scale = 1;
  let radialShift = 0;
  let driftY = 0;
  const restingRotY = isDesktop && sideSign !== 0 ? -sideSign * 4.2 : 0;
  let tiltY = restingRotY;
  let tiltX = 0;

  if (u > 0) {
    if (stepDelta < 0) {
      scale = lerp(1, 0.46, Math.pow(u, 1.06));
      radialShift = isDesktop ? -sideSign * viewportWidth * 0.17 * u : 0;
      driftY = isDesktop ? 26 * u : 104 * u;
      tiltY = restingRotY + (isDesktop ? sideSign * 17 * u : 0);
      tiltX = -5.5 * u;
    } else {
      scale = lerp(1, 1.54, Math.pow(u, 1.15));
      radialShift = isDesktop ? sideSign * viewportWidth * 0.23 * u : 0;
      driftY = isDesktop ? -28 * u : -104 * u;
      tiltY = restingRotY + (isDesktop ? -sideSign * 17 * u : 0);
      tiltX = 5.5 * u;
    }
  }

  const parallaxX = side === 'full' ? -mouseX * 2.2 : -mouseX * 4.0;
  const parallaxY = side === 'full' ? -mouseY * 1.5 : -mouseY * 2.8;

  const tx = radialShift + parallaxX;
  const ty = driftY + parallaxY;
  const rotY = tiltY + mouseX * 1.1;
  const rotX = tiltX - mouseY * 0.8;

  return {
    tx,
    ty,
    scale,
    rotY,
    rotX,
    opacity,
    visible: opacity > 0.01,
    interactive,
  };
}

export function scrollToWaypointProgress(scrollY: number, sectionAnchors: readonly number[]): number {
  const count = sectionAnchors.length;
  if (count < 2 || !Number.isFinite(scrollY)) {
    return 0;
  }
  if (scrollY <= sectionAnchors[0]) {
    return 0;
  }
  if (scrollY >= sectionAnchors[count - 1]) {
    return 1;
  }
  for (let i = 0; i < count - 1; i++) {
    const start = sectionAnchors[i];
    const end = sectionAnchors[i + 1];
    if (scrollY <= end) {
      const span = Math.max(1, end - start);
      const local = clamp01((scrollY - start) / span);
      const smooth = local * local * (3 - 2 * local);
      const eased = local + (smooth - local) * 0.55;
      return (i + eased) / (count - 1);
    }
  }
  return 1;
}

export function damp(
  current: number,
  target: number,
  dt: number,
  smoothFactor: number,
  reducedMotion = false,
): number {
  if (reducedMotion || dt <= 0) {
    return target;
  }
  const alpha = 1 - Math.pow(smoothFactor, Math.min(dt, 0.25));
  return current + (target - current) * alpha;
}

export function orbitPosition(
  center: Point3,
  radius: number,
  angle: number,
  inclination = 0.25,
  out: Point3 = { x: 0, y: 0, z: 0 },
): Point3 {
  const cosA = Math.cos(angle);
  const sinA = Math.sin(angle);
  out.x = center.x + cosA * radius;
  out.y = center.y + sinA * radius * inclination;
  out.z = center.z + sinA * radius;
  return out;
}

export function scrollProgress(scrollY: number, scrollHeight: number, innerHeight: number): number {
  const scrollable = scrollHeight - innerHeight;
  return scrollable <= 0 ? 0 : clamp01(scrollY / scrollable);
}

export function sunProximity(x: number, y: number, z: number, sunCenter: Point3): number {
  const dist = Math.hypot(x - sunCenter.x, y - sunCenter.y, z - sunCenter.z);
  return clamp01(1 - (dist - 120) / 420);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1);
  return t * t * (3 - 2 * t);
}

function hash3(x: number, y: number, z: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise3D(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;

  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const uz = fz * fz * (3 - 2 * fz);

  const c000 = hash3(ix, iy, iz);
  const c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz);
  const c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1);
  const c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1);
  const c111 = hash3(ix + 1, iy + 1, iz + 1);

  const x00 = lerp(c000, c100, ux);
  const x10 = lerp(c010, c110, ux);
  const x01 = lerp(c001, c101, ux);
  const x11 = lerp(c011, c111, ux);

  return lerp(lerp(x00, x10, uy), lerp(x01, x11, uy), uz);
}

export function fbm(x: number, y: number, z: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise3D(x * freq, y * freq, z * freq);
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export function ridgedNoise(x: number, y: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    const ridge = 1 - Math.abs(valueNoise3D(x * freq, y * freq, z * freq) * 2 - 1);
    sum += amp * ridge * ridge;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

export function seededRandom(seed: number): () => number {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
