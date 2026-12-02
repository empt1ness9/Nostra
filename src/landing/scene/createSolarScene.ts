// @ts-nocheck -- imported 3D landing scene, written without strict index checks
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  SOLAR_WAYPOINTS,
  cameraLookAt,
  cameraPositionAt,
  clamp01,
  damp,
  orbitPosition,
  scrollProgress,
  scrollToWaypointProgress,
  seededRandom,
  sunProximity,
} from './math';
import {
  createAsteroidTextures,
  createBokehTexture,
  createEarthTextures,
  createJupiterTexture,
  createMarsTextures,
  createMercuryTextures,
  createMetalNormalMap,
  createMinorMoonTexture,
  createMoonTextures,
  createNebulaTexture,
  createSaturnRingTexture,
  createSaturnTexture,
  createSoftGlowTexture,
  createSolarPanelTexture,
  createStarSpikeTexture,
  createVenusTexture,
} from './textures';
import {
  createAsteroidGeometry,
  createAtmosphere,
  createProbe,
  createRocket,
  createShuttle,
  createStation,
} from './models';

export interface SolarSceneOptions {
  barFillEl?: HTMLElement | null;
  onContextLost?: (lost: boolean) => void;
  onFrameProgress?: (progress: number, mouseX: number, mouseY: number, reducedMotion: boolean) => void;
}

export interface SolarSceneController {
  setProgressTarget: (target: number) => void;
  dispose: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const param = dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const rendererStr = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function createSolarScene(
  container: HTMLElement,
  options: SolarSceneOptions = {},
): SolarSceneController {
  const isSoftwareGl = detectSoftwareWebGL();
  const isSmallScreen = window.innerWidth < 700;
  const useLiteScene = isSmallScreen || isSoftwareGl;
  const planetTexWidth = useLiteScene ? 320 : 512;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isSmallScreen,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isSmallScreen ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.setClearColor(0x02030a, 1);

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  canvas.style.pointerEvents = 'auto';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);

  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x02030a, 5e-4);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.5, 4500);
  const updateCameraAspect = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = camera.aspect < 1 ? 76 : 60;
    camera.updateProjectionMatrix();
  };
  updateCameraAspect();

  const disposables: { dispose: () => void }[] = [envTex];
  const track = <T extends { dispose: () => void }>(res: T): T => {
    disposables.push(res);
    return res;
  };
  const trackObject = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        if (child.geometry) disposables.push(child.geometry);
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => disposables.push(m));
        } else if (child.material) {
          disposables.push(child.material);
        }
      }
    });
  };

  let composer: EffectComposer | null = null;
  let bloomPass: UnrealBloomPass | null = null;
  if (!isSoftwareGl) {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.36,
      0.6,
      0.72,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    disposables.push(bloomPass, composer);
  }

  const softGlowTex = track(createSoftGlowTexture());
  const starSpikeTex = track(createStarSpikeTexture());
  const bokehTex = track(createBokehTexture());
  const sunPos = new THREE.Vector3(-230, 108, -240);

  // 1. Deep Starfield
  const bgStarRng = seededRandom(4201);
  const bgStarCount = useLiteScene ? 3400 : 6400;
  const bgPos = new Float32Array(bgStarCount * 3);
  const bgCol = new Float32Array(bgStarCount * 3);
  const bgSize = new Float32Array(bgStarCount);
  const bgPhase = new Float32Array(bgStarCount);
  const tempColor = new THREE.Color();

  for (let i = 0; i < bgStarCount; i++) {
    bgPos[i * 3] = (bgStarRng() - 0.5) * 1650;
    bgPos[i * 3 + 1] = (bgStarRng() - 0.5) * 1120;
    bgPos[i * 3 + 2] = 350 - bgStarRng() * 2750;
    const hueRoll = bgStarRng();
    if (hueRoll > 0.84) {
      tempColor.setHSL(0.09 + bgStarRng() * 0.05, 0.55, 0.84);
    } else if (hueRoll > 0.62) {
      tempColor.setHSL(0.72 + bgStarRng() * 0.08, 0.45, 0.78);
    } else {
      tempColor.setHSL(0.57 + bgStarRng() * 0.12, 0.25 + bgStarRng() * 0.45, 0.68 + bgStarRng() * 0.28);
    }
    bgCol[i * 3] = tempColor.r;
    bgCol[i * 3 + 1] = tempColor.g;
    bgCol[i * 3 + 2] = tempColor.b;
    const sizeRoll = bgStarRng();
    bgSize[i] = sizeRoll > 0.975 ? 14 + bgStarRng() * 8 : sizeRoll > 0.88 ? 6 + bgStarRng() * 4 : 2 + bgStarRng() * 2.5;
    bgPhase[i] = bgStarRng() * Math.PI * 2;
  }

  const bgGeo = track(new THREE.BufferGeometry());
  bgGeo.setAttribute('position', new THREE.BufferAttribute(bgPos, 3));
  bgGeo.setAttribute('color', new THREE.BufferAttribute(bgCol, 3));
  bgGeo.setAttribute('aSize', new THREE.BufferAttribute(bgSize, 1));
  bgGeo.setAttribute('aPh', new THREE.BufferAttribute(bgPhase, 1));

  const bgMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uT: { value: 0 },
        uPR: { value: renderer.getPixelRatio() },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPh;
        attribute vec3 color;
        uniform float uT;
        uniform float uPR;
        varying vec3 vC;
        varying float vS;
        varying float vB;
        void main() {
          vC = color;
          vS = aSize;
          vB = 0.78 + 0.22 * sin(uT * (0.7 + aPh * 0.14) + aPh * 6.0);
          gl_PointSize = aSize * uPR;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vC;
        varying float vS;
        varying float vB;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float core = exp(-r * r * 68.0) + 0.36 * exp(-r * r * 14.0);
          float spikes = (exp(-abs(d.y) * 110.0) * exp(-abs(d.x) * 9.0) +
                          exp(-abs(d.x) * 110.0) * exp(-abs(d.y) * 9.0)) *
                          smoothstep(5.0, 12.0, vS) * 0.9;
          float a = (core + spikes) * vB;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vC * a * 1.15, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const bgStars = new THREE.Points(bgGeo, bgMat);
  scene.add(bgStars);

  // 2. Nebulae Sprites
  const coolNebulae = [232, 252, 266, 218].map((h, i) => track(createNebulaTexture(h, 500 + i * 71)));
  const warmNebulae = [34, 42].map((h, i) => track(createNebulaTexture(h, 910 + i * 43)));
  const nebulaSprites: THREE.Sprite[] = [];
  const nebRng = seededRandom(7331);
  const nebAnchor = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    cameraPositionAt(t, nebAnchor);
    const zPos = nebAnchor.z - 60;
    const xPos = nebAnchor.x + (i % 2 ? 1 : -1) * (155 + nebRng() * 210);
    const yPos = nebAnchor.y + (nebRng() - 0.5) * 260;
    const isWarm = sunProximity(xPos, yPos, zPos, sunPos) > 0.35 && i % 3 !== 0;
    const map = isWarm ? warmNebulae[i % warmNebulae.length] : coolNebulae[i % coolNebulae.length];
    const mat = track(
      new THREE.SpriteMaterial({
        map,
        transparent: true,
        opacity: isWarm ? 0.14 + nebRng() * 0.08 : 0.19 + nebRng() * 0.09,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    mat.rotation = nebRng() * Math.PI * 2;
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(xPos, yPos, zPos);
    const sc = 520 + nebRng() * 360;
    sprite.scale.set(sc, sc, 1);
    scene.add(sprite);
    nebulaSprites.push(sprite);
  }

  // 3. Corridor Dust Stars
  const dustCount = useLiteScene ? 3200 : 6400;
  const dustRng = seededRandom(8110);
  const dustPos = new Float32Array(dustCount * 3);
  const dustCol = new Float32Array(dustCount * 3);
  const dustSize = new Float32Array(dustCount);
  const dustPhase = new Float32Array(dustCount);
  const sunTint = new THREE.Color(0xfcd3ad);
  const workColor = new THREE.Color();
  const dustAnchor = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < dustCount; i++) {
    cameraPositionAt(Math.pow(dustRng(), 0.72) * 1.08, dustAnchor);
    const rad = 18 + dustRng() * (i % 4 === 0 ? 270 : 145);
    const theta = dustRng() * Math.PI * 2;
    const phi = Math.acos(dustRng() * 2 - 1);
    const x = dustAnchor.x + rad * Math.sin(phi) * Math.cos(theta);
    const y = dustAnchor.y + rad * Math.sin(phi) * Math.sin(theta);
    const z = dustAnchor.z + rad * Math.cos(phi) * 2.2;
    dustPos[i * 3] = x;
    dustPos[i * 3 + 1] = y;
    dustPos[i * 3 + 2] = z;

    const prox = sunProximity(x, y, z, sunPos);
    if (dustRng() > 0.72) {
      workColor.setHSL(0.74 + dustRng() * 0.08, 0.62, 0.78);
    } else if (dustRng() > 0.35) {
      workColor.setHSL(0.62 + dustRng() * 0.08, 0.48, 0.8);
    } else {
      workColor.setHSL(0.6, 0.12, 0.94);
    }
    workColor.lerp(sunTint, prox * 0.88);
    dustCol[i * 3] = workColor.r;
    dustCol[i * 3 + 1] = workColor.g;
    dustCol[i * 3 + 2] = workColor.b;
    const roll = dustRng();
    dustSize[i] = roll > 0.9 ? 4.2 + dustRng() * 2.8 : 1.4 + dustRng() * 2.4;
    dustPhase[i] = dustRng() * Math.PI * 2;
  }

  const dustGeo = track(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustCol, 3));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSize, 1));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhase, 1));

  const dustMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPR: { value: renderer.getPixelRatio() },
        uMouse: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 color;
        uniform float uTime;
        uniform float uPR;
        uniform vec2 uMouse;
        varying vec3 vColor;
        varying float vAlpha;
        varying vec2 vNdc;

        void main() {
          vColor = color;
          vec3 p = position;
          p.x += sin(uTime * 0.35 + aPhase) * 2.2 + uMouse.x * 3.5;
          p.y += cos(uTime * 0.28 + aPhase * 1.3) * 2.2 - uMouse.y * 2.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float twinkle = 0.55 + 0.45 * sin(uTime * (1.2 + aPhase * 0.25) + aPhase * 5.0);
          float distFade = smoothstep(420.0, 22.0, -mv.z);
          vAlpha = twinkle * (0.28 + 0.46 * distFade);
          vec4 clip = projectionMatrix * mv;
          vNdc = clip.xy / max(abs(clip.w), 0.0001);
          gl_PointSize = clamp(aSize * uPR * (110.0 / max(-mv.z, 18.0)), 1.5, 11.0);
          gl_Position = clip;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying vec2 vNdc;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d);
          float soft = exp(-r * r * 14.0);
          float centerClearance = mix(0.24, 1.0, smoothstep(0.18, 0.72, length(vNdc)));
          float a = soft * vAlpha * centerClearance;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(new THREE.Points(dustGeo, dustMat));

  // 4. Foreground Bokeh Dust
  const bokehCount = useLiteScene ? 200 : 360;
  const bokehRng = seededRandom(9124);
  const bokehPos = new Float32Array(bokehCount * 3);
  const bokehCol = new Float32Array(bokehCount * 3);
  const bokehSize = new Float32Array(bokehCount);
  const bokehPhase = new Float32Array(bokehCount);
  const bokehAnchor = { x: 0, y: 0, z: 0 };

  for (let i = 0; i < bokehCount; i++) {
    cameraPositionAt(bokehRng() * 1.06, bokehAnchor);
    const angle = bokehRng() * Math.PI * 2;
    const rad = 28 + bokehRng() * 92;
    const x = bokehAnchor.x + Math.cos(angle) * rad;
    const y = bokehAnchor.y + Math.sin(angle) * rad * 0.72;
    const z = bokehAnchor.z + (bokehRng() - 0.5) * 140;
    bokehPos[i * 3] = x;
    bokehPos[i * 3 + 1] = y;
    bokehPos[i * 3 + 2] = z;

    const prox = sunProximity(x, y, z, sunPos);
    tempColor.setHSL(0.73 + bokehRng() * 0.08, 0.55, 0.72);
    tempColor.lerp(sunTint, prox * 0.85);
    bokehCol[i * 3] = tempColor.r;
    bokehCol[i * 3 + 1] = tempColor.g;
    bokehCol[i * 3 + 2] = tempColor.b;
    bokehSize[i] = 16 + bokehRng() * 24;
    bokehPhase[i] = bokehRng() * Math.PI * 2;
  }

  const bokehGeo = track(new THREE.BufferGeometry());
  bokehGeo.setAttribute('position', new THREE.BufferAttribute(bokehPos, 3));
  bokehGeo.setAttribute('color', new THREE.BufferAttribute(bokehCol, 3));
  bokehGeo.setAttribute('aSize', new THREE.BufferAttribute(bokehSize, 1));
  bokehGeo.setAttribute('aPhase', new THREE.BufferAttribute(bokehPhase, 1));

  const bokehMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTex: { value: bokehTex },
        uTime: { value: 0 },
        uPR: { value: renderer.getPixelRatio() },
        uParallax: { value: new THREE.Vector2(0, 0) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 color;
        uniform float uTime;
        uniform float uPR;
        uniform vec2 uParallax;
        varying vec3 vColor;
        varying float vAlpha;
        varying vec2 vNdc;

        void main() {
          vColor = color;
          vec3 p = position;
          p.x += uParallax.x * 16.0 + sin(uTime * 0.25 + aPhase) * 3.0;
          p.y += -uParallax.y * 12.0 + cos(uTime * 0.22 + aPhase) * 2.5;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float depth = -mv.z;
          float nearWindow = smoothstep(8.0, 28.0, depth) * (1.0 - smoothstep(115.0, 260.0, depth));
          vAlpha = nearWindow * (0.2 + 0.12 * sin(uTime * 0.8 + aPhase));
          vec4 clip = projectionMatrix * mv;
          vNdc = clip.xy / max(abs(clip.w), 0.0001);
          gl_PointSize = clamp(aSize * uPR * (95.0 / max(depth, 16.0)), 6.0, 44.0);
          gl_Position = clip;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        varying vec3 vColor;
        varying float vAlpha;
        varying vec2 vNdc;
        void main() {
          vec4 tex = texture2D(uTex, gl_PointCoord);
          float centerClearance = mix(0.08, 1.0, smoothstep(0.24, 0.78, length(vNdc)));
          float a = tex.a * vAlpha * centerClearance;
          if (a < 0.008) discard;
          gl_FragColor = vec4(vColor * a, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  scene.add(new THREE.Points(bokehGeo, bokehMat));

  // 5. Distant Spike Stars & Galaxies
  const spikePalette = [0xcfe0ff, 0xa9c3ff, 0xffffff, 0xfff1d6, 0x9fb8ff];
  const spikeRng = seededRandom(3030);
  const spikeAnchor = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < (useLiteScene ? 22 : 40); i++) {
    const t = spikeRng();
    cameraPositionAt(t, spikeAnchor);
    const zPos = spikeAnchor.z - 80 - spikeRng() * 260;
    const mat = track(
      new THREE.SpriteMaterial({
        map: starSpikeTex,
        color: spikePalette[i % spikePalette.length],
        transparent: true,
        opacity: 0.26 + spikeRng() * 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    mat.rotation = spikeRng() * 1.5;
    const sprite = new THREE.Sprite(mat);
    const size = 12 + spikeRng() * 20;
    sprite.position.set(
      spikeAnchor.x + (spikeRng() < 0.5 ? -1 : 1) * (150 + spikeRng() * 380),
      spikeAnchor.y + (spikeRng() - 0.5) * 480,
      zPos,
    );
    sprite.scale.set(size, size, 1);
    scene.add(sprite);
  }

  const createVolumetricSpiralGalaxy = (
    count: number,
    radius: number,
    arms: number,
    spin: number,
    seed: number,
    coreColorHex: number,
    armColorHex: number,
  ) => {
    const gGroup = new THREE.Group();
    const rng = seededRandom(seed);
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);
    const cCore = new THREE.Color(coreColorHex);
    const cArm = new THREE.Color(armColorHex);
    const cTip = new THREE.Color(0x6366f1);

    for (let i = 0; i < count; i++) {
      const rNorm = Math.pow(rng(), 1.35);
      const r = rNorm * radius;
      const armOffset = ((i % arms) / arms) * Math.PI * 2;
      const spread = (rng() - 0.5) * (0.28 + rNorm * 0.62);
      const angle = armOffset + rNorm * spin + spread;
      const thickness = (1 - rNorm * 0.78) * (radius * 0.085);

      positions[i * 3] = Math.cos(angle) * r + (rng() - 0.5) * radius * 0.04;
      positions[i * 3 + 1] = (rng() - 0.5) * thickness;
      positions[i * 3 + 2] = Math.sin(angle) * r + (rng() - 0.5) * radius * 0.04;

      tempColor.copy(cCore).lerp(cArm, Math.min(1, rNorm * 1.15));
      if (rNorm > 0.58) {
        tempColor.lerp(cTip, (rNorm - 0.58) / 0.42);
      }
      colors[i * 3] = tempColor.r;
      colors[i * 3 + 1] = tempColor.g;
      colors[i * 3 + 2] = tempColor.b;
      sizes[i] = rNorm < 0.16 ? 3.8 + rng() * 3.0 : 2.1 + rng() * 3.8;
      phases[i] = rng() * Math.PI * 2;
    }

    const gGeo = track(new THREE.BufferGeometry());
    gGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    gGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    gGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    gGeo.setAttribute('aPh', new THREE.BufferAttribute(phases, 1));

    const points = new THREE.Points(gGeo, bgMat);
    gGroup.add(points);

    const coreGlow = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: coreColorHex,
          transparent: true,
          opacity: 0.48,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      ),
    );
    coreGlow.scale.set(radius * 0.62, radius * 0.62, 1);
    gGroup.add(coreGlow);

    const haloGlow = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: softGlowTex,
          color: armColorHex,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      ),
    );
    haloGlow.scale.set(radius * 1.38, radius * 1.38, 1);
    gGroup.add(haloGlow);

    return { group: gGroup, points };
  };

  // True 3D volumetric spiral galaxy near FAQ anchor (no flat crooked sprite)
  const faqGalaxy = createVolumetricSpiralGalaxy(
    useLiteScene ? 2200 : 4000,
    172,
    3,
    6.8,
    9042,
    0xf8edff,
    0xc4b5fd,
  );
  faqGalaxy.group.position.set(106, 16, -2355);
  faqGalaxy.group.rotation.set(0.68, 0.18, -0.22);
  scene.add(faqGalaxy.group);

  // Distant Hero backdrop 3D spiral galaxy
  const heroGalaxy = createVolumetricSpiralGalaxy(
    useLiteScene ? 600 : 1200,
    78,
    2,
    5.4,
    4019,
    0xfde68a,
    0xc4b5fd,
  );
  heroGalaxy.group.position.set(275, 86, -275);
  heroGalaxy.group.rotation.set(1.04, -0.28, 0.18);
  scene.add(heroGalaxy.group);

  const nebRight = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: coolNebulae[2],
        transparent: true,
        opacity: 0.26,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  nebRight.position.set(298, -32, -205);
  nebRight.scale.set(430, 430, 1);
  scene.add(nebRight);

  [
    { pos: [248, 74, -165], sz: 22, col: 0xdbeafe },
    { pos: [262, -26, -142], sz: 18, col: 0xe9d5ff },
    { pos: [216, 94, -195], sz: 16, col: 0xfff1d6 },
  ].forEach((s) => {
    const sp = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: starSpikeTex,
          color: s.col,
          transparent: true,
          opacity: 0.65,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      ),
    );
    sp.position.set(s.pos[0], s.pos[1], s.pos[2]);
    sp.scale.set(s.sz, s.sz, 1);
    scene.add(sp);
  });

  const nebLeft = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: warmNebulae[0],
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  nebLeft.position.set(-165, 128, -210);
  nebLeft.scale.set(470, 470, 1);
  scene.add(nebLeft);

  // 6. Comet + Plasma & Dust Tails
  const cometGroup = new THREE.Group();
  cometGroup.position.set(-84, 108, -142);
  const cometCore = new THREE.Mesh(
    track(createAsteroidGeometry(909, 2, 0)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        roughness: 0.65,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.65,
      }),
    ),
  );
  cometCore.scale.setScalar(1.05);
  cometGroup.add(cometCore);

  const comaOuter = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  comaOuter.scale.set(17, 17, 1);
  cometGroup.add(comaOuter);

  const comaInner = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xffffff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    ),
  );
  comaInner.scale.set(7.2, 7.2, 1);
  cometGroup.add(comaInner);

  const createCometTail = (colorHex: number, length: number, width: number, opacity: number) => {
    const geo = track(new THREE.PlaneGeometry(length, width));
    geo.translate(length * 0.5, 0, 0);
    const mat = track(
      new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(colorHex) },
          uOpacity: { value: opacity },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uOpacity;
          varying vec2 vUv;
          void main() {
            float along = clamp(vUv.x, 0.0, 1.0);
            float spread = mix(0.08, 0.5, pow(along, 0.72));
            float dy = abs(vUv.y - 0.5) / spread;
            float crossFade = exp(-dy * dy * 4.2) * smoothstep(1.0, 0.72, dy);
            float lengthFade = smoothstep(0.0, 0.06, along) * pow(1.0 - along, 1.75);
            float a = crossFade * lengthFade * uOpacity;
            if (a < 0.005) discard;
            gl_FragColor = vec4(uColor * a, a);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
    return new THREE.Mesh(geo, mat);
  };

  const plasmaTail = createCometTail(0x38bdf8, 66, 15, 0.62);
  plasmaTail.rotation.z = 0.34;
  cometGroup.add(plasmaTail);

  const dustTail = createCometTail(0xfde68a, 50, 20, 0.36);
  dustTail.rotation.z = 0.54;
  cometGroup.add(dustTail);
  scene.add(cometGroup);

  // Pleiades cluster
  const nebBottomLeft = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: coolNebulae[1],
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  nebBottomLeft.position.set(-92, -40, -82);
  nebBottomLeft.scale.set(360, 360, 1);
  scene.add(nebBottomLeft);

  const nebDeepBottomLeft = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: coolNebulae[3],
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  nebDeepBottomLeft.position.set(-158, -68, -210);
  nebDeepBottomLeft.scale.set(440, 440, 1);
  scene.add(nebDeepBottomLeft);

  const clusterCount = 175;
  const clusterRng = seededRandom(5521);
  const clusterPos = new Float32Array(clusterCount * 3);
  const clusterCol = new Float32Array(clusterCount * 3);
  const clusterSize = new Float32Array(clusterCount);
  const clusterPhase = new Float32Array(clusterCount);
  for (let i = 0; i < clusterCount; i++) {
    const r = Math.pow(clusterRng(), 0.72) * 52;
    const a = clusterRng() * Math.PI * 2;
    const zSpread = (clusterRng() - 0.5) * 1.2;
    clusterPos[i * 3] = -84 + Math.cos(a) * r * 1.3;
    clusterPos[i * 3 + 1] = -38 + Math.sin(a) * r * 0.75;
    clusterPos[i * 3 + 2] = -78 + zSpread * r;
    tempColor.setHSL(clusterRng() > 0.32 ? 0.59 + clusterRng() * 0.14 : 0.09, 0.68, 0.84);
    clusterCol[i * 3] = tempColor.r;
    clusterCol[i * 3 + 1] = tempColor.g;
    clusterCol[i * 3 + 2] = tempColor.b;
    clusterSize[i] = 3.5 + Math.pow(clusterRng(), 1.8) * 10.5;
    clusterPhase[i] = clusterRng() * Math.PI * 2;
  }
  const clusterGeo = track(new THREE.BufferGeometry());
  clusterGeo.setAttribute('position', new THREE.BufferAttribute(clusterPos, 3));
  clusterGeo.setAttribute('color', new THREE.BufferAttribute(clusterCol, 3));
  clusterGeo.setAttribute('aSize', new THREE.BufferAttribute(clusterSize, 1));
  clusterGeo.setAttribute('aPh', new THREE.BufferAttribute(clusterPhase, 1));
  scene.add(new THREE.Points(clusterGeo, bgMat));

  [
    { pos: [-74, -34, -68], sz: 22, col: 0xbae6fd },
    { pos: [-104, -48, -90], sz: 18, col: 0xd8b4fe },
  ].forEach((s) => {
    const sp = new THREE.Sprite(
      track(
        new THREE.SpriteMaterial({
          map: starSpikeTex,
          color: s.col,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        }),
      ),
    );
    sp.position.set(s.pos[0], s.pos[1], s.pos[2]);
    sp.scale.set(s.sz, s.sz, 1);
    scene.add(sp);
  });

  // 7. Lights
  scene.add(new THREE.HemisphereLight(0x4f46e5, 0x03040c, 0.08));
  const sunLight = new THREE.DirectionalLight(0xfff3de, 1.68);
  sunLight.position.set(-250, 88, 85);
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0x8b5cf6, 0.78);
  rimLight.position.set(220, -90, -280);
  scene.add(rimLight);

  // 8. Sun
  const sunGroup = new THREE.Group();
  sunGroup.position.copy(sunPos);
  const sunGeo = track(new THREE.SphereGeometry(52, 80, 60));
  const sunMat = track(
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vObjPos;
        varying vec3 vViewPos;
        void main() {
          vObjPos = normalize(position);
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = -mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vObjPos;
        varying vec3 vViewPos;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = p * 2.15 + vec3(0.08 * uTime, -0.055 * uTime, 0.045 * uTime);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 warp = vec3(
            fbm(vObjPos * 5.0 + vec3(uTime * 0.04)),
            fbm(vObjPos * 5.0 + vec3(3.1 - uTime * 0.03)),
            fbm(vObjPos * 5.0 + vec3(6.7 + uTime * 0.035))
          );
          float gran = fbm(vObjPos * 16.5 + warp * 1.45 + vec3(uTime * 0.06));
          float fineCell = fbm(vObjPos * 34.0 - warp * 0.8);
          float boil = gran * 0.72 + fineCell * 0.28;
          float activeRegion = smoothstep(0.22, 0.42, fbm(vObjPos * 7.5 - vec3(uTime * 0.015)));
          float faculae = smoothstep(0.62, 0.85, boil);

          vec3 coreCol = vec3(1.12, 0.96, 0.68);
          vec3 plasmaCol = vec3(1.0, 0.54, 0.14);
          vec3 spotCol = vec3(0.48, 0.15, 0.03);

          vec3 col = mix(plasmaCol, coreCol, smoothstep(0.34, 0.78, boil));
          col = mix(spotCol, col, mix(0.4, 1.0, activeRegion));
          col += vec3(0.3, 0.18, 0.05) * faculae;

          vec3 viewDir = normalize(vViewPos);
          float ndotv = clamp(dot(vNormal, viewDir), 0.0, 1.0);
          float limb = pow(ndotv, 0.56);
          col *= mix(0.46, 1.2, limb);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
      fog: false,
    }),
  );
  sunGroup.add(new THREE.Mesh(sunGeo, sunMat));

  const sunCoronaInner = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xffaf42,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  sunCoronaInner.scale.set(228, 228, 1);
  sunGroup.add(sunCoronaInner);

  const sunCoronaOuter = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xf97316,
        transparent: true,
        opacity: 0.17,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  sunCoronaOuter.scale.set(345, 345, 1);
  sunGroup.add(sunCoronaOuter);
  scene.add(sunGroup);

  // 9. Probe near Hero
  const metalNormalMap = track(createMetalNormalMap(anisotropy));
  const probe = createProbe(metalNormalMap);
  trackObject(probe);
  probe.position.set(46, -12, 38);
  probe.rotation.set(0.35, -0.75, 0.25);
  probe.scale.setScalar(1.62);
  scene.add(probe);

  // 10. Mercury & Venus
  const mercuryTex = createMercuryTextures(planetTexWidth, anisotropy);
  track(mercuryTex.map);
  track(mercuryTex.normalMap);
  const mercury = new THREE.Mesh(
    track(new THREE.SphereGeometry(7.8, 56, 42)),
    track(
      new THREE.MeshStandardMaterial({
        map: mercuryTex.map,
        normalMap: mercuryTex.normalMap,
        normalScale: new THREE.Vector2(1.85, 1.85),
        color: 0xebd8be,
        roughness: 0.94,
        metalness: 0.02,
        envMapIntensity: 0.04,
      }),
    ),
  );
  mercury.position.set(116, -22, -162);
  scene.add(mercury);

  const venusMap = track(createVenusTexture(useLiteScene ? 384 : 640, anisotropy));
  const venusGroup = new THREE.Group();
  const venusMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(18.5, 72, 54)),
    track(
      new THREE.MeshStandardMaterial({
        map: venusMap,
        roughness: 0.86,
        metalness: 0,
        envMapIntensity: 0.04,
      }),
    ),
  );
  venusGroup.add(venusMesh);
  const venusAtmos = createAtmosphere(19.05, 0xfde68a, 0.42, 2.8, sunLight.position);
  track(venusAtmos.geometry);
  track(venusAtmos.material as THREE.Material);
  venusGroup.add(venusAtmos);
  venusGroup.position.set(126, 26, -125);
  scene.add(venusGroup);

  // 11. Earth + Clouds + City Lights + Moon + ISS + Shuttle + Rocket + Debris
  const earthTex = createEarthTextures(useLiteScene ? 512 : 1024, anisotropy);
  track(earthTex.map);
  track(earthTex.normalMap);
  track(earthTex.roughnessMap);
  track(earthTex.nightMap);
  track(earthTex.cloudsMap);

  const earthGroup = new THREE.Group();
  earthGroup.position.set(-48, -6, -480);
  earthGroup.rotation.z = 0.409;

  const earthUniforms = {
    uNightMap: { value: earthTex.nightMap },
    uCloudMap: { value: earthTex.cloudsMap },
    uCloudUvOffset: { value: 0 },
    uSunDir: { value: sunLight.position.clone().normalize() },
  };
  const earthMat = track(
    new THREE.MeshStandardMaterial({
      map: earthTex.map,
      normalMap: earthTex.normalMap,
      normalScale: new THREE.Vector2(1.85, 1.85),
      roughnessMap: earthTex.roughnessMap,
      roughness: 1,
      metalness: 0.06,
      envMapIntensity: 0.08,
    }),
  );
  earthMat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightMap = earthUniforms.uNightMap;
    shader.uniforms.uCloudMap = earthUniforms.uCloudMap;
    shader.uniforms.uCloudUvOffset = earthUniforms.uCloudUvOffset;
    shader.uniforms.uSunDir = earthUniforms.uSunDir;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEarthWorldNormal;')
      .replace(
        '#include <worldpos_vertex>',
        '#include <worldpos_vertex>\nvEarthWorldNormal = normalize(mat3(modelMatrix) * normal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uNightMap;
         uniform sampler2D uCloudMap;
         uniform float uCloudUvOffset;
         uniform vec3 uSunDir;
         varying vec3 vEarthWorldNormal;`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         float dayShadowMask = smoothstep(-0.1, 0.35, dot(normalize(vEarthWorldNormal), uSunDir));
         vec2 cloudShadowUv = vec2(fract(vMapUv.x - uCloudUvOffset + 0.0055), clamp(vMapUv.y - 0.003, 0.0, 1.0));
         float cloudShadow = texture2D(uCloudMap, cloudShadowUv).a;
         diffuseColor.rgb *= (1.0 - cloudShadow * 0.45 * dayShadowMask);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         float nightFactor = smoothstep(0.12, -0.25, dot(normalize(vEarthWorldNormal), uSunDir));
         vec3 cityLight = texture2D(uNightMap, vMapUv).rgb;
         totalEmissiveRadiance += cityLight * nightFactor * 1.45;`,
      );
  };

  const earthMesh = new THREE.Mesh(track(new THREE.SphereGeometry(35, 96, 72)), earthMat);
  const earthClouds = new THREE.Mesh(
    track(new THREE.SphereGeometry(35.65, 96, 72)),
    track(
      new THREE.MeshStandardMaterial({
        map: earthTex.cloudsMap,
        transparent: true,
        depthWrite: false,
        roughness: 0.94,
        metalness: 0,
        envMapIntensity: 0.03,
      }),
    ),
  );
  const earthAtmos = createAtmosphere(36.05, 0x38bdf8, 0.56, 3, sunLight.position);
  track(earthAtmos.geometry);
  track(earthAtmos.material as THREE.Material);
  earthGroup.add(earthMesh, earthClouds, earthAtmos);
  scene.add(earthGroup);

  const moonTex = createMoonTextures(useLiteScene ? 512 : 1024, anisotropy);
  track(moonTex.map);
  track(moonTex.normalMap);
  track(moonTex.roughnessMap);
  const moonMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(9.5, 64, 48)),
    track(
      new THREE.MeshStandardMaterial({
        map: moonTex.map,
        normalMap: moonTex.normalMap,
        normalScale: new THREE.Vector2(2.15, 2.15),
        roughnessMap: moonTex.roughnessMap,
        roughness: 1,
        metalness: 0,
        envMapIntensity: 0.03,
      }),
    ),
  );
  scene.add(moonMesh);

  let moonAngle = 3.25;
  const orbitTemp = { x: 0, y: 0, z: 0 };
  const solarTex = track(createSolarPanelTexture(anisotropy));
  const station = createStation(solarTex, metalNormalMap);
  trackObject(station);
  station.scale.setScalar(1.75);
  scene.add(station);

  let stationAngle = 0.24;
  const stationOrbitPos = { x: 0, y: 0, z: 0 };
  const shuttle = createShuttle(solarTex, metalNormalMap);
  trackObject(shuttle);
  shuttle.scale.setScalar(1.42);
  scene.add(shuttle);

  let shuttleAngle = 4.15;
  const shuttleOrbitPos = { x: 0, y: 0, z: 0 };
  const rocketAsm = createRocket(softGlowTex, metalNormalMap);
  trackObject(rocketAsm.rocket);
  track(rocketAsm.haloMat);
  rocketAsm.rocket.scale.setScalar(1.38);
  scene.add(rocketAsm.rocket);

  // Orbital debris around Earth
  const debrisCount = 24;
  const debrisGeo = track(new THREE.BoxGeometry(0.35, 0.22, 0.55));
  const debrisMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.35,
      metalness: 0.88,
      envMapIntensity: 1.2,
    }),
  );
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, debrisCount);
  debrisMesh.frustumCulled = false;
  scene.add(debrisMesh);

  const debrisRng = seededRandom(4419);
  interface DebrisItem {
    dist: number;
    angle: number;
    speed: number;
    inc: number;
    rx: number;
    ry: number;
    rz: number;
    vrx: number;
    vry: number;
    sc: number;
  }
  const debrisList: DebrisItem[] = [];
  for (let i = 0; i < debrisCount; i++) {
    debrisList.push({
      dist: 38.5 + debrisRng() * 5.2,
      angle: debrisRng() * Math.PI * 2,
      speed: (0.15 + debrisRng() * 0.25) * (debrisRng() > 0.5 ? 1 : -1),
      inc: (debrisRng() - 0.5) * 0.75,
      rx: debrisRng() * 6.28,
      ry: debrisRng() * 6.28,
      rz: debrisRng() * 6.28,
      vrx: (debrisRng() - 0.5) * 1.5,
      vry: (debrisRng() - 0.5) * 1.5,
      sc: 0.6 + debrisRng() * 0.8,
    });
  }

  // Scratch math objects for zero-allocation update loop
  const tempMat4 = new THREE.Matrix4();
  const tempQuat = new THREE.Quaternion();
  const tempEuler = new THREE.Euler();
  const tempPos = new THREE.Vector3();
  const tempScale = new THREE.Vector3();

  const launchDir = new THREE.Vector3(0.78, 0.4, 0.48).normalize();
  const p0 = new THREE.Vector3();
  const p1 = new THREE.Vector3();
  const p2 = new THREE.Vector3();
  const p3 = new THREE.Vector3();
  const rocketPos = new THREE.Vector3();
  const rocketNext = new THREE.Vector3();
  const rocketDir = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);

  const evalCubicBezier = (t: number, out: THREE.Vector3) => {
    const inv = 1 - t;
    const inv2 = inv * inv;
    const t2 = t * t;
    out
      .set(0, 0, 0)
      .addScaledVector(p0, inv2 * inv)
      .addScaledVector(p1, 3 * inv2 * t)
      .addScaledVector(p2, 3 * inv * t2)
      .addScaledVector(p3, t2 * t);
  };

  // 12. Mars & Phobos
  const marsTex = createMarsTextures(planetTexWidth, anisotropy);
  track(marsTex.map);
  track(marsTex.normalMap);
  const marsGroup = new THREE.Group();
  marsGroup.position.set(74, 16, -695);
  marsGroup.rotation.z = 0.44;
  const marsMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(22, 56, 42)),
    track(
      new THREE.MeshStandardMaterial({
        map: marsTex.map,
        normalMap: marsTex.normalMap,
        normalScale: new THREE.Vector2(1.5, 1.5),
        roughness: 0.9,
        metalness: 0.02,
        envMapIntensity: 0.04,
      }),
    ),
  );
  marsGroup.add(marsMesh);
  const marsAtmos = createAtmosphere(22.8, 0xfb923c, 0.54, 3.1, sunLight.position);
  track(marsAtmos.geometry);
  track(marsAtmos.material as THREE.Material);
  marsGroup.add(marsAtmos);
  scene.add(marsGroup);

  const rockTex = createAsteroidTextures(anisotropy);
  track(rockTex.map);
  track(rockTex.normalMap);
  track(rockTex.roughnessMap);
  const phobos = new THREE.Mesh(
    track(createAsteroidGeometry(404, isSmallScreen ? 2 : 3)),
    track(
      new THREE.MeshStandardMaterial({
        map: rockTex.map,
        normalMap: rockTex.normalMap,
        normalScale: new THREE.Vector2(1.8, 1.8),
        roughnessMap: rockTex.roughnessMap,
        roughness: 1,
        color: 0x6e645e,
        envMapIntensity: 0.04,
      }),
    ),
  );
  phobos.scale.set(2.1, 1.5, 1.7);
  scene.add(phobos);
  let phobosAngle = 1.1;

  // 13. Asteroid Belt (InstancedMesh variants)
  const totalAsteroids = useLiteScene ? 150 : 250;
  const variantCount = 5;
  const perVariant = Math.floor(totalAsteroids / variantCount);
  const asteroidMeshes: THREE.InstancedMesh[] = [];
  interface AsteroidInstance {
    m: number;
    i: number;
    cx: number;
    cy: number;
    cz: number;
    rad: number;
    angle: number;
    orbitSpeed: number;
    sx: number;
    sy: number;
    sz: number;
    rx: number;
    ry: number;
    rz: number;
    vx: number;
    vy: number;
  }
  const asteroids: AsteroidInstance[] = [];
  const asteroidMat = track(
    new THREE.MeshStandardMaterial({
      map: rockTex.map,
      normalMap: rockTex.normalMap,
      normalScale: new THREE.Vector2(2.15, 2.15),
      roughnessMap: rockTex.roughnessMap,
      roughness: 1,
      metalness: 0.14,
      color: 0xaaafc2,
      envMapIntensity: 0.05,
    }),
  );

  for (let v = 0; v < variantCount; v++) {
    const geo = track(createAsteroidGeometry(700 + v * 29, isSmallScreen ? 3 : 4, v));
    const inst = new THREE.InstancedMesh(geo, asteroidMat, perVariant);
    inst.frustumCulled = false;
    asteroidMeshes.push(inst);
    scene.add(inst);
  }

  const beltRng = seededRandom(8842);
  const beltColor = new THREE.Color();
  const beltMat4 = new THREE.Matrix4();
  const beltQuat = new THREE.Quaternion();
  const beltEuler = new THREE.Euler();
  const beltPos = new THREE.Vector3();
  const beltScale = new THREE.Vector3();
  const beltAnchor = { x: 0, y: 0, z: 0 };

  for (let idx = 0; idx < perVariant * variantCount; idx++) {
    const meshIdx = idx % variantCount;
    const instIdx = Math.floor(idx / variantCount);
    const zPos = -730 - beltRng() * 175;
    const beltTotalSegs = Math.max(1, SOLAR_WAYPOINTS.length - 1);
    const beltT = clamp01(3 / beltTotalSegs + ((-695 - zPos) / 210) * (1 / beltTotalSegs));
    cameraPositionAt(beltT, beltAnchor);
    const angle = beltRng() * Math.PI * 2;
    const rad = 52 + beltRng() * 155;
    const size = Math.pow(beltRng(), 2.4) * 6 + 1.05;
    const speedFactor = 0.014 + beltRng() * 0.022;
    asteroids.push({
      m: meshIdx,
      i: instIdx,
      cx: beltAnchor.x,
      cy: beltAnchor.y,
      cz: zPos,
      rad,
      angle,
      orbitSpeed: beltRng() > 0.15 ? speedFactor : -speedFactor * 0.65,
      sx: size * (0.82 + beltRng() * 0.38),
      sy: size * (0.82 + beltRng() * 0.36),
      sz: size * (0.82 + beltRng() * 0.38),
      rx: beltRng() * 6.28,
      ry: beltRng() * 6.28,
      rz: beltRng() * 6.28,
      vx: (beltRng() - 0.5) * 0.55,
      vy: (beltRng() - 0.5) * 0.55,
    });
    const tintRoll = beltRng();
    if (tintRoll < 0.38) {
      beltColor.setHSL(0.08 + beltRng() * 0.04, 0.14 + beltRng() * 0.1, 0.24 + beltRng() * 0.14);
    } else if (tintRoll < 0.72) {
      beltColor.setHSL(0.6 + (beltRng() - 0.5) * 0.08, 0.06 + beltRng() * 0.1, 0.18 + beltRng() * 0.14);
    } else {
      beltColor.setHSL(0.64, 0.1 + beltRng() * 0.1, 0.28 + beltRng() * 0.15);
    }
    asteroidMeshes[meshIdx].setColorAt(instIdx, beltColor);
  }
  asteroidMeshes.forEach((m) => {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });

  // 14. Jupiter & Galilean Moons
  const jupiterMap = track(createJupiterTexture(planetTexWidth, anisotropy));
  const jupiterGroup = new THREE.Group();
  jupiterGroup.position.set(-106, 2, -1080);
  jupiterGroup.rotation.z = 0.054;

  const jupiterMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(56, 64, 48)),
    track(
      new THREE.MeshStandardMaterial({
        map: jupiterMap,
        roughness: 0.88,
        metalness: 0,
        envMapIntensity: 0.04,
      }),
    ),
  );
  jupiterMesh.scale.set(1, 0.935, 1);
  jupiterGroup.add(jupiterMesh);

  const jupiterAtmos = createAtmosphere(57.2, 0xfdb474, 0.48, 3.3, sunLight.position);
  track(jupiterAtmos.geometry);
  track(jupiterAtmos.material as THREE.Material);
  jupiterAtmos.scale.set(1, 0.935, 1);
  jupiterGroup.add(jupiterAtmos);
  scene.add(jupiterGroup);

  const ioMap = track(createMinorMoonTexture('io', 256, anisotropy));
  const europaMap = track(createMinorMoonTexture('europa', 256, anisotropy));
  const ganymedeMap = track(createMoonTextures(256, anisotropy).map);

  const jupiterMoons = [
    {
      mesh: new THREE.Mesh(
        track(new THREE.SphereGeometry(3.1, 24, 18)),
        track(new THREE.MeshStandardMaterial({ map: ioMap, roughness: 0.85, envMapIntensity: 0.04 })),
      ),
      radius: 76,
      angle: 0.4,
      speed: 0.24,
    },
    {
      mesh: new THREE.Mesh(
        track(new THREE.SphereGeometry(2.7, 24, 18)),
        track(new THREE.MeshStandardMaterial({ map: europaMap, roughness: 0.45, envMapIntensity: 0.06 })),
      ),
      radius: 94,
      angle: 2.3,
      speed: 0.16,
    },
    {
      mesh: new THREE.Mesh(
        track(new THREE.SphereGeometry(4.3, 24, 18)),
        track(new THREE.MeshStandardMaterial({ map: ganymedeMap, roughness: 0.88, envMapIntensity: 0.04 })),
      ),
      radius: 118,
      angle: 4.5,
      speed: 0.1,
    },
  ];
  jupiterMoons.forEach((m) => scene.add(m.mesh));

  // 15. Saturn + Shadow-Receiving Rings + Titan
  const saturnPos = new THREE.Vector3(118, 10, -1680);
  const saturnMap = track(createSaturnTexture(planetTexWidth, anisotropy));
  const saturnRingMap = track(createSaturnRingTexture(anisotropy));
  const saturnGroup = new THREE.Group();
  saturnGroup.position.copy(saturnPos);
  saturnGroup.rotation.z = -0.466;

  const saturnMesh = new THREE.Mesh(
    track(new THREE.SphereGeometry(46, 72, 54)),
    track(
      new THREE.MeshStandardMaterial({
        map: saturnMap,
        roughness: 0.9,
        metalness: 0,
        envMapIntensity: 0.03,
      }),
    ),
  );
  saturnMesh.scale.set(1, 0.902, 1);
  saturnGroup.add(saturnMesh);

  const saturnAtmos = createAtmosphere(47.2, 0xfef08a, 0.56, 2.9, sunLight.position);
  track(saturnAtmos.geometry);
  track(saturnAtmos.material as THREE.Material);
  saturnAtmos.scale.set(1, 0.902, 1);
  saturnGroup.add(saturnAtmos);

  const saturnGlowWarm = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xfef3c7,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  saturnGlowWarm.scale.set(188, 188, 1);
  saturnGroup.add(saturnGlowWarm);

  const saturnGlowOuter = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xe9d5ff,
        transparent: true,
        opacity: 0.21,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  saturnGlowOuter.scale.set(340, 340, 1);
  saturnGroup.add(saturnGlowOuter);

  const ringGeo = track(new THREE.RingGeometry(62, 122, 128, 1));
  const ringUv = ringGeo.attributes.uv;
  const ringPosAttr = ringGeo.attributes.position;
  for (let i = 0; i < ringPosAttr.count; i++) {
    const r = Math.hypot(ringPosAttr.getX(i), ringPosAttr.getY(i));
    ringUv.setXY(i, (r - 62) / 60, 0.5);
  }
  const ringMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uRingTex: { value: saturnRingMap },
        uSaturnPos: { value: saturnPos },
        uSaturnRadius: { value: 45.5 },
        uSunDir: { value: sunLight.position.clone().normalize() },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uRingTex;
        uniform vec3 uSaturnPos;
        uniform float uSaturnRadius;
        uniform vec3 uSunDir;
        varying vec2 vUv;
        varying vec3 vWorldPos;

        void main() {
          vec4 tex = texture2D(uRingTex, vUv);
          if (tex.a < 0.015) discard;

          vec3 rel = vWorldPos - uSaturnPos;
          float proj = dot(rel, uSunDir);
          float perpDist = length(rel - uSunDir * proj);
          float shadow = 1.0;
          if (proj < 0.0) {
            shadow = mix(0.12, 1.0, smoothstep(uSaturnRadius * 0.94, uSaturnRadius * 1.06, perpDist));
          }

          vec3 litColor = tex.rgb * mix(vec3(0.42, 0.38, 0.68), vec3(1.12, 1.18, 1.32), shadow);
          gl_FragColor = vec4(litColor, tex.a);
        }
      `,
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const saturnRings = new THREE.Mesh(ringGeo, ringMat);
  saturnRings.rotation.x = Math.PI / 2.25;
  saturnGroup.add(saturnRings);
  scene.add(saturnGroup);

  const titanMap = track(createMinorMoonTexture('titan', 256, anisotropy));
  const titanGroup = new THREE.Group();
  titanGroup.add(
    new THREE.Mesh(
      track(new THREE.SphereGeometry(5.6, 36, 26)),
      track(new THREE.MeshStandardMaterial({ map: titanMap, roughness: 0.78, envMapIntensity: 0.04 })),
    ),
  );
  const titanAtmos = createAtmosphere(5.95, 0xf59e0b, 0.54, 2.5, sunLight.position);
  track(titanAtmos.geometry);
  track(titanAtmos.material as THREE.Material);
  titanGroup.add(titanAtmos);
  const titanHalo = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softGlowTex,
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    ),
  );
  titanHalo.scale.set(28, 28, 1);
  titanGroup.add(titanHalo);
  scene.add(titanGroup);
  let titanAngle = 2.4;

  if (!isSoftwareGl) {
    renderer.compile(scene, camera);
  }

  let sectionAnchors: number[] = [];
  const measureSectionAnchors = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const measured: number[] = [];
    for (let i = 0; i < SOLAR_WAYPOINTS.length; i++) {
      const wp = SOLAR_WAYPOINTS[i];
      if (i === 0) {
        measured.push(0);
        continue;
      }
      if (i === SOLAR_WAYPOINTS.length - 1) {
        measured.push(maxScroll);
        continue;
      }
      const el = document.getElementById(wp.id);
      if (!el) {
        measured.push((i / (SOLAR_WAYPOINTS.length - 1)) * maxScroll);
        continue;
      }
      const rect = el.getBoundingClientRect();
      const anchorTop = rect.top + window.scrollY;
      const prev = measured[i - 1];
      measured.push(Math.min(maxScroll, Math.max(prev + 1, anchorTop)));
    }
    sectionAnchors = measured;
  };
  measureSectionAnchors();

  const computeProgressTarget = () =>
    sectionAnchors.length === SOLAR_WAYPOINTS.length
      ? scrollToWaypointProgress(window.scrollY, sectionAnchors)
      : scrollProgress(window.scrollY, document.documentElement.scrollHeight, window.innerHeight);

  let progressTarget = computeProgressTarget();
  let progressSmoothed = progressTarget;
  let mouseTargetX = 0;
  let mouseTargetY = 0;
  let mouseX = 0;
  let mouseY = 0;

  options.onFrameProgress?.(progressSmoothed, mouseX, mouseY, reducedMotion);

  const onScroll = () => {
    progressTarget = computeProgressTarget();
  };
  const onMouseMove = (e: MouseEvent) => {
    mouseTargetX = (e.clientX / window.innerWidth) * 2 - 1;
    mouseTargetY = (e.clientY / window.innerHeight) * 2 - 1;
  };

  const onResize = () => {
    updateCameraAspect();
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    if (composer && bloomPass) {
      composer.setSize(window.innerWidth, window.innerHeight);
      bloomPass.resolution.set(window.innerWidth, window.innerHeight);
    }
    measureSectionAnchors();
    onScroll();
  };
  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    reducedMotion = e.matches;
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    options.onContextLost?.(true);
  };
  const onContextRestored = () => {
    options.onContextLost?.(false);
  };

  let bodyResizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    bodyResizeObserver = new ResizeObserver(() => {
      measureSectionAnchors();
      onScroll();
    });
    bodyResizeObserver.observe(document.body);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('mousemove', onMouseMove, { passive: true });
  window.addEventListener('resize', onResize);
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const lookTargetVec = new THREE.Vector3();
  const camLookAnchor = { x: 0, y: 0, z: 0 };
  const camPosAnchor = { x: 0, y: 0, z: 0 };
  const startTime = performance.now();
  let lastTime = startTime;
  let rafOrTimerId = 0;
  let disposed = false;

  const updateOrbits = (dt: number, elapsed: number) => {
    moonAngle += dt * 0.08;
    orbitPosition(earthGroup.position, 94, moonAngle, 0.3, orbitTemp);
    moonMesh.position.set(orbitTemp.x, orbitTemp.y, orbitTemp.z);
    moonMesh.rotation.y = -moonAngle + Math.PI;

    stationAngle += dt * 0.12;
    orbitPosition(earthGroup.position, 56, stationAngle, 0.52, stationOrbitPos);
    station.position.set(stationOrbitPos.x, stationOrbitPos.y, stationOrbitPos.z);
    station.lookAt(earthGroup.position);

    shuttleAngle -= dt * 0.22;
    orbitPosition(earthGroup.position, 44, shuttleAngle, 0.68, shuttleOrbitPos);
    shuttle.position.set(shuttleOrbitPos.x, shuttleOrbitPos.y, shuttleOrbitPos.z);
    shuttle.lookAt(earthGroup.position);

    const cycle = (elapsed * 0.08 + 0.42) % 1;
    const flightT = Math.min(cycle / 0.86, 1);
    const flightSmooth = flightT * flightT * (3 - 2 * flightT);

    p0.copy(earthGroup.position).addScaledVector(launchDir, 35.1);
    p1.copy(earthGroup.position).addScaledVector(launchDir, 49);
    p3.copy(station.position);
    p2.copy(p1)
      .lerp(p3, 0.55)
      .sub(earthGroup.position)
      .normalize()
      .multiplyScalar(53.5)
      .add(earthGroup.position);

    evalCubicBezier(flightSmooth, rocketPos);
    evalCubicBezier(Math.min(flightSmooth + 0.012, 1), rocketNext);
    rocketAsm.rocket.position.copy(rocketPos);
    rocketDir.subVectors(rocketNext, rocketPos);
    if (rocketDir.lengthSq() > 1e-6) {
      rocketDir.normalize();
      rocketAsm.rocket.quaternion.setFromUnitVectors(upVec, rocketDir);
    }

    const thrust =
      cycle < 0.72
        ? 0.92 + 0.16 * Math.sin(elapsed * 26)
        : cycle < 0.86
          ? Math.max(0.18, (0.86 - cycle) / 0.14)
          : 0;
    const visibility = cycle > 0.9 ? Math.max(0, 1 - (cycle - 0.9) / 0.1) : 1;
    rocketAsm.rocket.visible = visibility > 0.02;
    rocketAsm.plumeGroup.visible = thrust > 0.05;
    rocketAsm.plumeGroup.scale.set(0.85 + thrust * 0.25, 0.45 + thrust * 0.85, 0.85 + thrust * 0.25);
    rocketAsm.plumeMat.opacity = 0.85 * thrust * visibility;
    rocketAsm.corePlumeMat.opacity = 0.95 * thrust * visibility;
    rocketAsm.haloMat.opacity = 0.82 * thrust * visibility;

    phobosAngle += dt * 0.35;
    orbitPosition(marsGroup.position, 36, phobosAngle, 0.2, orbitTemp);
    phobos.position.set(orbitTemp.x, orbitTemp.y, orbitTemp.z);
    phobos.rotation.y += dt * 0.4;

    jupiterMoons.forEach((m) => {
      m.angle += dt * m.speed;
      orbitPosition(jupiterGroup.position, m.radius, m.angle, 0.08, orbitTemp);
      m.mesh.position.set(orbitTemp.x, orbitTemp.y, orbitTemp.z);
      m.mesh.rotation.y = -m.angle;
    });

    titanAngle += dt * 0.07;
    orbitPosition(saturnGroup.position, 154, titanAngle, 0.35, orbitTemp);
    titanGroup.position.set(orbitTemp.x, orbitTemp.y, orbitTemp.z);

    for (let i = 0; i < debrisList.length; i++) {
      const d = debrisList[i];
      d.angle += dt * d.speed;
      d.rx += d.vrx * dt;
      d.ry += d.vry * dt;
      const cosA = Math.cos(d.angle);
      const sinA = Math.sin(d.angle);
      tempPos.set(
        earthGroup.position.x + cosA * d.dist,
        earthGroup.position.y + sinA * d.dist * d.inc,
        earthGroup.position.z + sinA * d.dist,
      );
      tempEuler.set(d.rx, d.ry, d.rz);
      tempQuat.setFromEuler(tempEuler);
      tempScale.set(d.sc, d.sc * 0.8, d.sc * 1.2);
      tempMat4.compose(tempPos, tempQuat, tempScale);
      debrisMesh.setMatrixAt(i, tempMat4);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;
  };

  updateOrbits(0, 0);

  const afterDraw = (callback: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      rafOrTimerId = window.setTimeout(callback, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const pollSync = () => {
      if (disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        rafOrTimerId = window.setTimeout(pollSync, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        rafOrTimerId = window.setTimeout(callback, 80);
      }
    };
    rafOrTimerId = window.setTimeout(pollSync, 5);
  };

  const animate = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.25);
    lastTime = now;

    const animDt = reducedMotion ? 0 : dt;
    const elapsed = reducedMotion ? 0 : (now - startTime) / 1000;

    progressSmoothed = damp(progressSmoothed, progressTarget, dt, 0.065, reducedMotion);
    if (Math.abs(progressTarget - progressSmoothed) < 0.00015) {
      progressSmoothed = progressTarget;
    }
    mouseX = damp(mouseX, mouseTargetX, dt, 0.16, reducedMotion);
    mouseY = damp(mouseY, mouseTargetY, dt, 0.16, reducedMotion);

    options.onFrameProgress?.(progressSmoothed, mouseX, mouseY, reducedMotion);

    cameraPositionAt(progressSmoothed, camPosAnchor);
    camera.position.set(camPosAnchor.x + mouseX * 3.2, camPosAnchor.y - mouseY * 2.2, camPosAnchor.z);
    cameraLookAt(progressSmoothed, camLookAnchor);
    lookTargetVec.set(camLookAnchor.x + mouseX * 6.5, camLookAnchor.y - mouseY * 4.2, camLookAnchor.z);
    camera.lookAt(lookTargetVec);
    camera.rotation.z += Math.sin(progressSmoothed * Math.PI * 3) * 0.025;

    sunMat.uniforms.uTime.value = elapsed;
    bgMat.uniforms.uT.value = elapsed;
    bgStars.rotation.z = elapsed * 0.0035;
    dustMat.uniforms.uTime.value = elapsed;
    dustMat.uniforms.uMouse.value.set(mouseX * 0.45, mouseY * 0.45);
    bokehMat.uniforms.uTime.value = elapsed;
    bokehMat.uniforms.uParallax.value.set(mouseX * 0.45, mouseY * 0.45);

    probe.rotation.y += animDt * 0.14;
    probe.position.y = -4 + Math.sin(elapsed * 0.6) * 1.1;

    mercury.rotation.y += animDt * 0.02;
    venusMesh.rotation.y -= animDt * 0.015;
    earthMesh.rotation.y += animDt * 0.032;
    earthClouds.rotation.y += animDt * 0.042;
    earthUniforms.uCloudUvOffset.value =
      (earthClouds.rotation.y - earthMesh.rotation.y) / (Math.PI * 2);
    marsMesh.rotation.y += animDt * 0.035;
    jupiterMesh.rotation.y += animDt * 0.075;
    saturnMesh.rotation.y += animDt * 0.065;
    saturnRings.rotation.z += animDt * 0.008;
    faqGalaxy.points.rotation.y += animDt * 0.018;
    heroGalaxy.points.rotation.y += animDt * 0.014;
    cometCore.rotation.y += animDt * 0.25;
    cometGroup.position.y = 108 + Math.sin(elapsed * 0.35) * 1.6;

    updateOrbits(animDt, elapsed);

    for (let i = 0; i < asteroids.length; i++) {
      const a = asteroids[i];
      a.angle += a.orbitSpeed * animDt;
      a.rx += a.vx * animDt;
      a.ry += a.vy * animDt;
      beltPos.set(
        a.cx + Math.cos(a.angle) * a.rad,
        a.cy + Math.sin(a.angle) * a.rad * 0.55,
        a.cz + Math.sin(a.angle * 2) * 2.6,
      );
      beltEuler.set(a.rx, a.ry, a.rz);
      beltQuat.setFromEuler(beltEuler);
      beltScale.set(a.sx, a.sy, a.sz);
      beltMat4.compose(beltPos, beltQuat, beltScale);
      asteroidMeshes[a.m].setMatrixAt(a.i, beltMat4);
    }
    for (let m = 0; m < variantCount; m++) {
      asteroidMeshes[m].instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < nebulaSprites.length; i++) {
      nebulaSprites[i].material.rotation += animDt * 0.009 * (i % 2 ? 1 : -1);
    }

    if (options.barFillEl) {
      options.barFillEl.style.width = `${(progressSmoothed * 100).toFixed(2)}%`;
    }

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    if (isSoftwareGl) {
      afterDraw(animate);
    } else {
      rafOrTimerId = window.requestAnimationFrame(animate);
    }
  };

  rafOrTimerId = window.requestAnimationFrame(animate);

  return {
    setProgressTarget(target: number) {
      progressTarget = target;
    },
    dispose() {
      disposed = true;
      window.cancelAnimationFrame(rafOrTimerId);
      window.clearTimeout(rafOrTimerId);
      bodyResizeObserver?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    },
  };
}
