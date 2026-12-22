import * as THREE from 'three';
import { WinterAudio } from './audio.js';
import { createDeerHerd } from './deer.js';

// ============================================================
// Deterministic PRNG & Terrain Height Function
// ============================================================
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261225);

function getTerrainHeight(x, z) {
  // Smooth, gently rolling winter drifts
  let h =
    Math.sin(x * 0.055) * Math.cos(z * 0.055) * 1.15 +
    Math.sin(x * 0.13 + 1.4) * Math.sin(z * 0.11 + 0.6) * 0.38 +
    Math.cos((x + z) * 0.04) * 0.55;

  // Flatten the clearing around the Christmas tree at (0, 0)
  const distTree = Math.hypot(x, z);
  const clearingBlend = THREE.MathUtils.smoothstep(distTree, 3.5, 13.5);
  h *= clearingBlend;

  // Gentle dip along the winding approach path from spawn (0, 26) to (0, 0)
  if (z > 0 && z < 30) {
    const pathX = Math.sin(z * 0.16) * 2.2;
    const distPath = Math.abs(x - pathX);
    const pathFlatten = THREE.MathUtils.smoothstep(distPath, 1.5, 5.0);
    h *= 0.35 + 0.65 * pathFlatten;
  }

  return h;
}

// ============================================================
// Procedural Canvas Textures (Snow, Bark, Wrapping Paper, Glow)
// ============================================================
function createSnowTextures() {
  const size = 512;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  // Base mid-gray
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Soft wind-sculpted drifts
  for (let i = 0; i < 65; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = 40 + rand() * 110;
    const ry = 14 + rand() * 34;
    const grad = bCtx.createRadialGradient(x, y, 2, x, y, rx);
    const bright = rand() > 0.5 ? 165 : 95;
    grad.addColorStop(0, `rgba(${bright},${bright},${bright},0.22)`);
    grad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.save();
    bCtx.translate(x, y);
    bCtx.rotate(-0.2 + rand() * 0.4);
    bCtx.scale(1, ry / rx);
    bCtx.fillStyle = grad;
    bCtx.beginPath();
    bCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bCtx.fill();
    bCtx.restore();
  }

  // Fine granular snow crystal noise
  const img = bCtx.getImageData(0, 0, size, size);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * 26;
    const v = Math.max(0, Math.min(255, d[i] + n));
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  bCtx.putImageData(img, 0, 0);

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(22, 22);

  return { bumpTex };
}

function createBarkTexture() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#33241c';
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 120; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const bw = 2 + rand() * 5;
    const bh = 18 + rand() * 55;
    const shade = 24 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade + 12}, ${shade + 4}, ${shade})`;
    ctx.fillRect(x, y, bw, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture(innerColor = 'rgba(255,255,255,1)', outerColor = 'rgba(255,255,255,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.28, innerColor.replace(',1)', ',0.65)'));
  grad.addColorStop(0.65, outerColor.replace(',0)', ',0.16)'));
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWrappingTexture(baseColor, stripeColor, pattern = 'stripes') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = stripeColor;
  if (pattern === 'stripes') {
    for (let i = -size; i < size * 2; i += 18) {
      ctx.save();
      ctx.translate(i, 0);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(0, -size, 5, size * 3);
      ctx.restore();
    }
  } else if (pattern === 'dots') {
    for (let y = 10; y < size; y += 22) {
      for (let x = 10; x < size; x += 22) {
        ctx.beginPath();
        ctx.arc(x + ((y / 22) % 2 ? 10 : 0), y, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 'plaid') {
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < size; i += 24) {
      ctx.fillRect(i, 0, 6, size);
      ctx.fillRect(0, i, size, 6);
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
// Organic Pine Foliage + Snow Cap Geometry Builder
// ============================================================
function mergeSimpleGeometries(geoms) {
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geoms) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const colors = new Float32Array(totalVerts * 3);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geoms) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const col = g.attributes.color;
    positions.set(pos.array, vOffset * 3);
    normals.set(norm.array, vOffset * 3);
    if (col) {
      colors.set(col.array, vOffset * 3);
    } else {
      for (let i = 0; i < pos.count * 3; i++) colors[vOffset * 3 + i] = 1;
    }

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) {
        indices[iOffset + i] = idx[i] + vOffset;
      }
      iOffset += idx.length;
    } else {
      for (let i = 0; i < pos.count; i++) {
        indices[iOffset + i] = i + vOffset;
      }
      iOffset += pos.count;
    }
    vOffset += pos.count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function buildPineGeometries(tiers = 6, snowDensity = 1.0) {
  const foliageParts = [];
  const snowParts = [];

  for (let t = 0; t < tiers; t++) {
    const progress = t / (tiers - 1); // 0 = bottom, 1 = top
    const radius = THREE.MathUtils.lerp(2.15, 0.42, Math.pow(progress, 0.88));
    const height = THREE.MathUtils.lerp(2.35, 1.35, progress);
    const yBase = 1.15 + t * 1.18;
    const radialSegs = t < 3 ? 13 : 10;

    // Bough tier cone with organic ruffled skirt & slight droop
    const cone = new THREE.ConeGeometry(radius, height, radialSegs, 3, false);
    const pos = cone.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const tierPhase = t * 1.9;

    for (let i = 0; i < pos.count; i++) {
      let vx = pos.getX(i);
      let vy = pos.getY(i);
      let vz = pos.getZ(i);

      const angle = Math.atan2(vz, vx);
      const r = Math.hypot(vx, vz);
      const isBottom = vy < -height * 0.15;

      if (r > 0.05) {
        // Ruffle branch tips organically
        const lobe =
          Math.sin(angle * 5 + tierPhase) * 0.14 +
          Math.cos(angle * 3 - tierPhase * 0.7) * 0.09;
        const scaleR = 1 + lobe * (isBottom ? 1.15 : 0.45);
        vx *= scaleR;
        vz *= scaleR;

        // Droop outer boughs slightly downward
        if (isBottom) {
          vy -= (0.14 + Math.abs(lobe) * 0.35) * (r / radius);
        }
      }

      pos.setXYZ(i, vx, vy + yBase + height * 0.5, vz);

      // Subtle shading: darker inside/underneath, slightly lighter frosted tips
      const normH = (vy + height * 0.5) / height;
      const tipFactor = Math.min(1, r / Math.max(0.01, radius));
      const shade = 0.55 + normH * 0.35 + tipFactor * 0.18;
      cols[i * 3] = 0.14 * shade;
      cols[i * 3 + 1] = 0.29 * shade;
      cols[i * 3 + 2] = 0.21 * shade;
    }

    cone.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    cone.computeVertexNormals();
    foliageParts.push(cone);

    // Matching snow mantle draped over the upper portion of each tier
    if (snowDensity > 0) {
      const snowRadius = radius * (0.86 + snowDensity * 0.08);
      const snowHeight = height * 0.56;
      const snowCap = new THREE.ConeGeometry(snowRadius, snowHeight, radialSegs, 2, true);
      const sPos = snowCap.attributes.position;
      const sCols = new Float32Array(sPos.count * 3);

      for (let i = 0; i < sPos.count; i++) {
        let vx = sPos.getX(i);
        let vy = sPos.getY(i);
        let vz = sPos.getZ(i);
        const angle = Math.atan2(vz, vx);
        const r = Math.hypot(vx, vz);
        const isEdge = vy < 0;

        if (r > 0.05) {
          const lobe =
            Math.sin(angle * 5 + tierPhase) * 0.14 +
            Math.cos(angle * 3 - tierPhase * 0.7) * 0.09;
          const scaleR = 1 + lobe * (isEdge ? 1.05 : 0.4);
          vx *= scaleR;
          vz *= scaleR;
          if (isEdge) {
            vy -= (0.08 + Math.sin(angle * 7 + t) * 0.07);
          }
        }
        // Sit slightly above the foliage surface
        sPos.setXYZ(i, vx, vy + yBase + height * 0.74 + 0.04, vz);

        const sShade = 0.86 + (vy / snowHeight + 0.5) * 0.14;
        sCols[i * 3] = 0.88 * sShade;
        sCols[i * 3 + 1] = 0.93 * sShade;
        sCols[i * 3 + 2] = 1.0 * sShade;
      }

      snowCap.setAttribute('color', new THREE.BufferAttribute(sCols, 3));
      snowCap.computeVertexNormals();
      snowParts.push(snowCap);
    }
  }

  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.36, 4.2, 8);
  trunkGeo.translate(0, 2.0, 0);

  return {
    trunkGeo,
    foliageGeo: mergeSimpleGeometries(foliageParts),
    snowGeo: snowParts.length ? mergeSimpleGeometries(snowParts) : null,
  };
}

// ============================================================
// Scene Setup
// ============================================================
const container = document.getElementById('canvas-container');
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const fogColor = new THREE.Color(0x0d192a);
scene.background = fogColor;
scene.fog = new THREE.FogExp2(0x0d192a, 0.024);

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.1,
  260
);

// ============================================================
// Cloudy Moonlit Night Sky Dome (Custom Procedural GLSL)
// ============================================================
const moonDir = new THREE.Vector3(-0.32, 0.44, -0.84).normalize();

const skyUniforms = {
  uTime: { value: 0 },
  uMoonDir: { value: moonDir.clone() },
};

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vWorldDir;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldDir = normalize(position);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uMoonDir;
    varying vec3 vWorldDir;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 5; i++) {
        v += amp * noise(p);
        p = p * 2.03 + vec2(17.1, 9.2);
        amp *= 0.5;
      }
      return v;
    }

    void main() {
      vec3 dir = normalize(vWorldDir);
      float elev = clamp(dir.y, 0.0, 1.0);

      // Deep overcast winter night gradient
      vec3 horizonCol = vec3(0.055, 0.102, 0.168);
      vec3 zenithCol = vec3(0.022, 0.045, 0.095);
      vec3 col = mix(horizonCol, zenithCol, pow(elev, 0.65));

      // Project clouds onto upper sky plane
      if (dir.y > 0.01) {
        vec2 uv = dir.xz / (dir.y + 0.22);
        vec2 drift1 = vec2(uTime * 0.014, uTime * 0.006);
        vec2 drift2 = vec2(-uTime * 0.008, uTime * 0.011);
        float c1 = fbm(uv * 1.45 + drift1);
        float c2 = fbm(uv * 2.8 + drift2);
        float clouds = smoothstep(0.26, 0.78, c1 * 0.7 + c2 * 0.35);

        // Moon glow & silver-lining through overcast clouds
        float moonDot = max(dot(dir, normalize(uMoonDir)), 0.0);
        float moonHalo = pow(moonDot, 10.0) * 0.55 + pow(moonDot, 55.0) * 0.65;
        float moonDisc = smoothstep(0.9982, 0.9994, moonDot) * (1.0 - clouds * 0.55);

        vec3 cloudDark = vec3(0.06, 0.10, 0.165);
        vec3 cloudLit = vec3(0.28, 0.39, 0.56);
        vec3 cloudColor = mix(cloudDark, cloudLit, clamp(moonHalo * 1.35 + (1.0 - clouds) * 0.25, 0.0, 1.0));

        float horizonFade = smoothstep(0.02, 0.26, dir.y);
        col = mix(col, cloudColor, clouds * 0.78 * horizonFade);
        col += vec3(0.55, 0.70, 0.92) * moonHalo * 0.42 * horizonFade;
        col += vec3(0.92, 0.96, 1.0) * moonDisc * 1.4;
      }

      gl_FragColor = vec4(col, 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 32, 20), skyMat);
scene.add(skyDome);

// ============================================================
// Lighting (Cool Moonlight + Warm Christmas Tree Beacon)
// ============================================================
const hemiLight = new THREE.HemisphereLight(0x5b7fb3, 0x162233, 0.62);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0x9bc4ff, 0.92);
moonLight.position.copy(moonDir).multiplyScalar(45);
moonLight.castShadow = true;
moonLight.shadow.mapSize.width = 1024;
moonLight.shadow.mapSize.height = 1024;
moonLight.shadow.camera.near = 10;
moonLight.shadow.camera.far = 110;
const shadowBounds = 28;
moonLight.shadow.camera.left = -shadowBounds;
moonLight.shadow.camera.right = shadowBounds;
moonLight.shadow.camera.top = shadowBounds;
moonLight.shadow.camera.bottom = -shadowBounds;
moonLight.shadow.bias = -0.0005;
scene.add(moonLight);

// ============================================================
// Snowy Terrain + Subtle Moonlit Snow Sparkles
// ============================================================
const { bumpTex } = createSnowTextures();

const terrainSize = 190;
const terrainSegs = 140;
const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegs, terrainSegs);
terrainGeo.rotateX(-Math.PI / 2);

const tPos = terrainGeo.attributes.position;
const tCols = new Float32Array(tPos.count * 3);
for (let i = 0; i < tPos.count; i++) {
  const x = tPos.getX(i);
  const z = tPos.getZ(i);
  const y = getTerrainHeight(x, z);
  tPos.setY(i, y);

  // Subtle cool shadow in dips, bright snow on crests
  const crest = THREE.MathUtils.clamp((y + 1.2) / 2.6, 0, 1);
  tCols[i * 3] = THREE.MathUtils.lerp(0.76, 0.94, crest);
  tCols[i * 3 + 1] = THREE.MathUtils.lerp(0.83, 0.97, crest);
  tCols[i * 3 + 2] = THREE.MathUtils.lerp(0.93, 1.0, crest);
}
terrainGeo.setAttribute('color', new THREE.BufferAttribute(tCols, 3));
terrainGeo.computeVertexNormals();

const terrainMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.82,
  metalness: 0.04,
  bumpMap: bumpTex,
  bumpScale: 0.14,
});
const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
terrainMesh.receiveShadow = true;
scene.add(terrainMesh);

// Ground snow crystal sparkles (tiny glints catching moonlight & tree glow)
const sparkleCount = 1400;
const sparklePositions = new Float32Array(sparkleCount * 3);
const sparklePhases = new Float32Array(sparkleCount);
for (let i = 0; i < sparkleCount; i++) {
  const r = Math.sqrt(rand()) * 42;
  const a = rand() * Math.PI * 2;
  const x = Math.cos(a) * r;
  const z = Math.sin(a) * r + 8;
  sparklePositions[i * 3] = x;
  sparklePositions[i * 3 + 1] = getTerrainHeight(x, z) + 0.04;
  sparklePositions[i * 3 + 2] = z;
  sparklePhases[i] = rand() * 100;
}
const sparkleGeo = new THREE.BufferGeometry();
sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
sparkleGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparklePhases, 1));

const sparkleUniforms = {
  uTime: { value: 0 },
  uPixelRatio: { value: renderer.getPixelRatio() },
};
const sparkleMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: sparkleUniforms,
  vertexShader: `
    attribute float aPhase;
    uniform float uTime;
    uniform float uPixelRatio;
    varying float vTwinkle;
    void main() {
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      float dist = -mvPos.z;
      // Sparkle reacts to camera motion + time
      float angleSeed = dot(normalize(cameraPosition - position), vec3(12.3, 45.7, 29.1));
      float glint = sin(angleSeed * 18.0 + aPhase + uTime * 0.9);
      vTwinkle = pow(max(glint, 0.0), 14.0) * smoothstep(26.0, 2.0, dist);
      gl_PointSize = (2.6 * uPixelRatio) * (8.0 / max(dist, 2.0));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float alpha = (1.0 - d * 2.0) * vTwinkle * 0.85;
      gl_FragColor = vec4(0.85, 0.94, 1.0, alpha);
    }
  `,
});
scene.add(new THREE.Points(sparkleGeo, sparkleMat));

// ============================================================
// Instanced Snow-Laden Pine Forest (Varied Sizes)
// ============================================================
const barkTex = createBarkTexture();
const { trunkGeo, foliageGeo, snowGeo } = buildPineGeometries(6, 1.0);

const trunkMat = new THREE.MeshStandardMaterial({
  map: barkTex,
  roughness: 0.95,
  metalness: 0.0,
});
const foliageMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.88,
  metalness: 0.02,
});
const snowCapMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.78,
  metalness: 0.05,
});

const treeColliders = [{ x: 0, z: 0, r: 2.35 }]; // Hero Christmas tree collider
const treeTransforms = [];
const maxTrees = 260;

for (let attempt = 0; attempt < 1800 && treeTransforms.length < maxTrees; attempt++) {
  const angle = rand() * Math.PI * 2;
  const radius = 8.8 + Math.pow(rand(), 0.78) * 68;
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;

  // Keep a clear, natural winding corridor from spawn (0, 25) to the clearing
  if (z > -2 && z < 32) {
    const pathX = Math.sin(z * 0.16) * 2.2;
    if (Math.abs(x - pathX) < 3.4) continue;
  }

  // Avoid overlapping nearby trunks
  let tooClose = false;
  for (let j = 0; j < treeColliders.length; j++) {
    const c = treeColliders[j];
    const minDist = j === 0 ? 8.6 : 2.9;
    if (Math.hypot(x - c.x, z - c.z) < minDist) {
      tooClose = true;
      break;
    }
  }
  if (tooClose) continue;

  // Varied tree sizes: young saplings (0.55x) up to towering pines (1.85x)
  const scaleY = 0.55 + Math.pow(rand(), 1.15) * 1.35;
  const scaleXZ = scaleY * (0.78 + rand() * 0.34);
  const y = getTerrainHeight(x, z) - 0.18;
  const rotY = rand() * Math.PI * 2;
  const tiltX = (rand() - 0.5) * 0.06;
  const tiltZ = (rand() - 0.5) * 0.06;

  treeTransforms.push({ x, y, z, scaleXZ, scaleY, rotY, tiltX, tiltZ });
  treeColliders.push({ x, z, r: 0.55 * scaleXZ + 0.35 });
}

const treeCount = treeTransforms.length;
const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
const foliageInst = new THREE.InstancedMesh(foliageGeo, foliageMat, treeCount);
const snowInst = new THREE.InstancedMesh(snowGeo, snowCapMat, treeCount);

trunkInst.receiveShadow = true;
foliageInst.castShadow = true;
foliageInst.receiveShadow = true;
snowInst.receiveShadow = true;

const dummy = new THREE.Object3D();
const tintColor = new THREE.Color();

for (let i = 0; i < treeCount; i++) {
  const t = treeTransforms[i];
  dummy.position.set(t.x, t.y, t.z);
  dummy.rotation.set(t.tiltX, t.rotY, t.tiltZ);
  dummy.scale.set(t.scaleXZ, t.scaleY, t.scaleXZ);
  dummy.updateMatrix();

  trunkInst.setMatrixAt(i, dummy.matrix);
  foliageInst.setMatrixAt(i, dummy.matrix);
  snowInst.setMatrixAt(i, dummy.matrix);

  // Subtle natural spruce color variation
  const shade = 0.82 + rand() * 0.32;
  tintColor.setRGB(shade * 0.92, shade, shade * 0.96);
  foliageInst.setColorAt(i, tintColor);
}
trunkInst.instanceMatrix.needsUpdate = true;
foliageInst.instanceMatrix.needsUpdate = true;
foliageInst.instanceColor.needsUpdate = true;
snowInst.instanceMatrix.needsUpdate = true;

scene.add(trunkInst);
scene.add(foliageInst);
scene.add(snowInst);

// ============================================================
// Wandering Winter Deer Herd
// ============================================================
const deerHerd = createDeerHerd(scene, getTerrainHeight, treeColliders, rand);

// ============================================================
// Hero Decorated Christmas Tree + Presents
// ============================================================
const heroGroup = new THREE.Group();
const heroY = getTerrainHeight(0, 0) - 0.1;
heroGroup.position.set(0, heroY, 0);
scene.add(heroGroup);

const heroGeos = buildPineGeometries(7, 0.55);
const heroScaleXZ = 1.25;
const heroScaleY = 1.05;

const heroTrunk = new THREE.Mesh(heroGeos.trunkGeo, trunkMat);
heroTrunk.scale.set(heroScaleXZ, heroScaleY, heroScaleXZ);
heroTrunk.castShadow = true;
heroTrunk.receiveShadow = true;
heroGroup.add(heroTrunk);

const heroFoliageMat = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.84,
  metalness: 0.04,
});
const heroFoliage = new THREE.Mesh(heroGeos.foliageGeo, heroFoliageMat);
heroFoliage.scale.set(heroScaleXZ, heroScaleY, heroScaleXZ);
heroFoliage.castShadow = true;
heroFoliage.receiveShadow = true;
heroGroup.add(heroFoliage);

const heroSnow = new THREE.Mesh(heroGeos.snowGeo, snowCapMat);
heroSnow.scale.set(heroScaleXZ, heroScaleY, heroScaleXZ);
heroSnow.receiveShadow = true;
heroGroup.add(heroSnow);

// Warm beacon lights on the Christmas tree
const treeMainLight = new THREE.PointLight(0xffb85c, 16, 34, 1.45);
treeMainLight.position.set(0, 4.4, 0);
treeMainLight.castShadow = true;
treeMainLight.shadow.mapSize.width = 512;
treeMainLight.shadow.mapSize.height = 512;
treeMainLight.shadow.bias = -0.001;
heroGroup.add(treeMainLight);

const treeBaseLight = new THREE.PointLight(0xff9f40, 7.5, 14, 1.6);
treeBaseLight.position.set(0, 1.6, 0);
heroGroup.add(treeBaseLight);

// Helper to get radius of the hero tree at height y (approx y from 1.4 to 9.4)
function getHeroTreeRadius(y) {
  const norm = THREE.MathUtils.clamp((y - 1.4) / 8.0, 0, 1);
  return THREE.MathUtils.lerp(2.65, 0.22, Math.pow(norm, 0.92));
}

// Golden spiral garland
const garlandPoints = [];
const garlandTurns = 6.2;
for (let i = 0; i <= 140; i++) {
  const t = i / 140;
  const y = THREE.MathUtils.lerp(1.55, 8.85, t);
  const r = getHeroTreeRadius(y) + 0.08;
  const a = t * Math.PI * 2 * garlandTurns;
  garlandPoints.push(new THREE.Vector3(Math.cos(a) * r, y + Math.sin(a * 6) * 0.06, Math.sin(a) * r));
}
const garlandCurve = new THREE.CatmullRomCurve3(garlandPoints);
const garlandGeo = new THREE.TubeGeometry(garlandCurve, 180, 0.038, 6, false);
const garlandMat = new THREE.MeshStandardMaterial({
  color: 0xe6be6a,
  metalness: 0.78,
  roughness: 0.28,
  emissive: 0x3b2608,
  emissiveIntensity: 0.35,
});
heroGroup.add(new THREE.Mesh(garlandGeo, garlandMat));

// Glossy ornaments
const ornamentPalette = [0xc81d25, 0xe8b949, 0xd8e2ec, 0x1d5c8c, 0xa8183b, 0xf2d184];
const ornamentGeo = new THREE.SphereGeometry(0.115, 14, 12);
const ornamentCount = 54;
const ornamentMat = new THREE.MeshStandardMaterial({
  roughness: 0.16,
  metalness: 0.85,
});
const ornamentInst = new THREE.InstancedMesh(ornamentGeo, ornamentMat, ornamentCount);
const tmpCol = new THREE.Color();

for (let i = 0; i < ornamentCount; i++) {
  const t = (i + 0.5) / ornamentCount;
  const y = THREE.MathUtils.lerp(1.75, 8.5, Math.pow(t, 0.82));
  const r = getHeroTreeRadius(y) + 0.04;
  const a = i * 2.39996; // golden angle
  const s = 0.82 + rand() * 0.42;

  dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
  dummy.rotation.set(0, 0, 0);
  dummy.scale.setScalar(s);
  dummy.updateMatrix();
  ornamentInst.setMatrixAt(i, dummy.matrix);

  tmpCol.setHex(ornamentPalette[i % ornamentPalette.length]);
  ornamentInst.setColorAt(i, tmpCol);
}
ornamentInst.instanceMatrix.needsUpdate = true;
ornamentInst.instanceColor.needsUpdate = true;
heroGroup.add(ornamentInst);

// Twinkling Christmas lights (warm white vs multicolor toggle)
const glowTex = createSoftGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0)');
const bulbCount = 115;
const bulbPositions = new Float32Array(bulbCount * 3);
const bulbPhases = new Float32Array(bulbCount);
const bulbColors = new Float32Array(bulbCount * 3);

const warmPalette = [0xffe0a3, 0xffcc73, 0xfff1cc, 0xffba59];
const multiPalette = [0xff4242, 0xffc83b, 0x35e06b, 0x4ca6ff, 0xff77c8, 0xfff0b3];
let lightMode = 'warm'; // 'warm' | 'multi'

for (let i = 0; i < bulbCount; i++) {
  const t = i / (bulbCount - 1);
  const y = THREE.MathUtils.lerp(1.5, 9.0, Math.pow(t, 0.86));
  const r = getHeroTreeRadius(y) + 0.14;
  const a = t * Math.PI * 2 * 9.5 + (rand() - 0.5) * 0.3;
  bulbPositions[i * 3] = Math.cos(a) * r;
  bulbPositions[i * 3 + 1] = y;
  bulbPositions[i * 3 + 2] = Math.sin(a) * r;
  bulbPhases[i] = rand() * Math.PI * 2;
}

const bulbGeo = new THREE.BufferGeometry();
bulbGeo.setAttribute('position', new THREE.BufferAttribute(bulbPositions, 3));
bulbGeo.setAttribute('aPhase', new THREE.BufferAttribute(bulbPhases, 1));
bulbGeo.setAttribute('color', new THREE.BufferAttribute(bulbColors, 3));

function applyBulbPalette(mode) {
  const pal = mode === 'warm' ? warmPalette : multiPalette;
  const c = new THREE.Color();
  for (let i = 0; i < bulbCount; i++) {
    c.setHex(pal[i % pal.length]);
    bulbColors[i * 3] = c.r;
    bulbColors[i * 3 + 1] = c.g;
    bulbColors[i * 3 + 2] = c.b;
  }
  bulbGeo.attributes.color.needsUpdate = true;

  if (mode === 'warm') {
    treeMainLight.color.setHex(0xffb85c);
    treeBaseLight.color.setHex(0xff9f40);
  } else {
    treeMainLight.color.setHex(0xffc99e);
    treeBaseLight.color.setHex(0xffa0b8);
  }
}
applyBulbPalette('warm');

const bulbUniforms = {
  uTime: { value: 0 },
  uTex: { value: glowTex },
  uPixelRatio: { value: renderer.getPixelRatio() },
};
const bulbMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: bulbUniforms,
  vertexShader: `
    attribute float aPhase;
    attribute vec3 color;
    uniform float uTime;
    uniform float uPixelRatio;
    varying vec3 vColor;
    varying float vBright;
    void main() {
      vColor = color;
      float twinkle = 0.68 + 0.32 * sin(uTime * 2.4 + aPhase * 3.1);
      vBright = twinkle;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      float dist = max(-mvPos.z, 1.2);
      gl_PointSize = (20.0 * uPixelRatio * (0.85 + 0.3 * twinkle)) * (6.5 / dist);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform sampler2D uTex;
    varying vec3 vColor;
    varying float vBright;
    void main() {
      vec4 tex = texture2D(uTex, gl_PointCoord);
      vec3 col = mix(vColor, vec3(1.0), tex.r * 0.45);
      gl_FragColor = vec4(col * (1.15 * vBright), tex.a * vBright);
    }
  `,
});
heroGroup.add(new THREE.Points(bulbGeo, bulbMat));

// Glowing Star Topper
const starShape = new THREE.Shape();
const starPoints = 5;
for (let i = 0; i < starPoints * 2; i++) {
  const r = i % 2 === 0 ? 0.42 : 0.17;
  const a = (i / (starPoints * 2)) * Math.PI * 2 - Math.PI / 2;
  const sx = Math.cos(a) * r;
  const sy = Math.sin(a) * r;
  if (i === 0) starShape.moveTo(sx, sy);
  else starShape.lineTo(sx, sy);
}
starShape.closePath();
const starGeo = new THREE.ExtrudeGeometry(starShape, {
  depth: 0.08,
  bevelEnabled: true,
  bevelThickness: 0.03,
  bevelSize: 0.025,
  bevelSegments: 2,
});
starGeo.center();
const starMat = new THREE.MeshStandardMaterial({
  color: 0xffe49c,
  emissive: 0xffc652,
  emissiveIntensity: 2.2,
  metalness: 0.5,
  roughness: 0.2,
});
const starMesh = new THREE.Mesh(starGeo, starMat);
starMesh.position.set(0, 9.52, 0);
heroGroup.add(starMesh);

const starHalo = new THREE.Sprite(
  new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xffd584,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
);
starHalo.position.set(0, 9.52, 0);
starHalo.scale.set(2.4, 2.4, 1);
heroGroup.add(starHalo);

// ============================================================
// Wrapped Presents Under the Tree (Tappable with Sparkle Burst)
// ============================================================
const giftSpecs = [
  { x: 1.35, z: 1.55, w: 0.78, h: 0.56, d: 0.72, base: '#8e1b24', pat: '#d8a648', style: 'stripes', ribbon: 0xe6be5c, note: 'A warm wool scarf & cedarwood' },
  { x: -1.45, z: 1.35, w: 0.65, h: 0.68, d: 0.65, base: '#1d4d3a', pat: '#c43b3b', style: 'plaid', ribbon: 0xe8c97a, note: 'Hot cocoa & spiced cinnamon' },
  { x: 0.22, z: 2.05, w: 0.92, h: 0.44, d: 0.62, base: '#1c355e', pat: '#cfe0f5', style: 'dots', ribbon: 0xd9e6f5, note: 'A brass pocket compass' },
  { x: -0.52, z: 1.78, w: 0.48, h: 0.42, d: 0.48, base: '#d9ccb4', pat: '#9e2a2b', style: 'stripes', ribbon: 0xb0222a, note: 'Hand-carved wooden star' },
  { x: 1.85, z: 0.35, w: 0.62, h: 0.52, d: 0.84, base: '#6e2140', pat: '#e6c37a', style: 'dots', ribbon: 0xf0d28c, note: 'Midnight pine candle' },
  { x: -1.78, z: -0.25, w: 0.74, h: 0.48, d: 0.66, base: '#21443c', pat: '#e8d8b5', style: 'stripes', ribbon: 0xc92a35, note: 'A vintage music box' },
  { x: 0.88, z: -1.62, w: 0.68, h: 0.62, d: 0.68, base: '#9e2626', pat: '#f2e4c9', style: 'plaid', ribbon: 0xedd085, note: 'Woolen winter mittens' },
  { x: -0.68, z: -1.55, w: 0.56, h: 0.38, d: 0.58, base: '#263c5e', pat: '#e8c474', style: 'dots', ribbon: 0xf2d488, note: 'Sweet peppermint bark' },
];

const interactiveGifts = [];

for (const spec of giftSpecs) {
  const giftGroup = new THREE.Group();
  const gy = getTerrainHeight(spec.x, spec.z);
  giftGroup.position.set(spec.x, gy + spec.h * 0.5 - 0.04, spec.z);
  giftGroup.rotation.y = (rand() - 0.5) * 1.1;

  const wrapTex = createWrappingTexture(spec.base, spec.pat, spec.style);
  const boxMat = new THREE.MeshStandardMaterial({
    map: wrapTex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(spec.w, spec.h, spec.d), boxMat);
  box.castShadow = true;
  box.receiveShadow = true;
  giftGroup.add(box);

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: spec.ribbon,
    roughness: 0.28,
    metalness: 0.68,
  });
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(spec.w + 0.025, spec.h + 0.025, 0.085), ribbonMat);
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, spec.h + 0.025, spec.d + 0.025), ribbonMat);
  giftGroup.add(r1, r2);

  // Looped bow on top
  const bowGeo = new THREE.TorusGeometry(0.085, 0.026, 8, 14);
  const bow1 = new THREE.Mesh(bowGeo, ribbonMat);
  bow1.position.set(-0.06, spec.h * 0.5 + 0.055, 0);
  bow1.rotation.set(0.35, 0.4, 0.25);
  const bow2 = new THREE.Mesh(bowGeo, ribbonMat);
  bow2.position.set(0.06, spec.h * 0.5 + 0.055, 0);
  bow2.rotation.set(-0.35, -0.4, -0.25);
  giftGroup.add(bow1, bow2);

  giftGroup.userData = {
    baseY: giftGroup.position.y,
    jiggle: 0,
    note: spec.note,
  };
  box.userData.giftGroup = giftGroup;
  r1.userData.giftGroup = giftGroup;
  r2.userData.giftGroup = giftGroup;

  scene.add(giftGroup);
  interactiveGifts.push(giftGroup);
}

// Sparkle burst pool when tapping a gift
const burstParticles = [];
const burstMax = 140;
const burstPos = new Float32Array(burstMax * 3);
const burstAlpha = new Float32Array(burstMax);
const burstGeo = new THREE.BufferGeometry();
burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
burstGeo.setAttribute('aAlpha', new THREE.BufferAttribute(burstAlpha, 1));

const burstMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: {
    uTex: { value: glowTex },
    uPixelRatio: { value: renderer.getPixelRatio() },
  },
  vertexShader: `
    attribute float aAlpha;
    uniform float uPixelRatio;
    varying float vAlpha;
    void main() {
      vAlpha = aAlpha;
      vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = (14.0 * uPixelRatio * aAlpha) * (6.0 / max(-mvPos.z, 1.0));
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform sampler2D uTex;
    varying float vAlpha;
    void main() {
      vec4 t = texture2D(uTex, gl_PointCoord);
      gl_FragColor = vec4(1.0, 0.88, 0.56, t.a * vAlpha);
    }
  `,
});
scene.add(new THREE.Points(burstGeo, burstMat));

function spawnGiftBurst(origin) {
  for (let i = 0; i < 28; i++) {
    if (burstParticles.length >= burstMax) burstParticles.shift();
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.7 + Math.random() * 1.4;
    burstParticles.push({
      x: origin.x,
      y: origin.y + 0.35,
      z: origin.z,
      vx: Math.cos(angle) * speed,
      vy: 1.2 + Math.random() * 1.8,
      vz: Math.sin(angle) * speed,
      life: 1.0,
    });
  }
}

// ============================================================
// Wind-Stirred Falling Snow (Wraps Seamlessly Around Camera)
// ============================================================
const snowCount = 3400;
const snowBoxXZ = 54;
const snowBoxY = 26;

const snowPositions = new Float32Array(snowCount * 3);
const snowSeeds = new Float32Array(snowCount * 3); // [fallSpeed, size, phase]

for (let i = 0; i < snowCount; i++) {
  snowPositions[i * 3] = (rand() - 0.5) * snowBoxXZ;
  snowPositions[i * 3 + 1] = rand() * snowBoxY;
  snowPositions[i * 3 + 2] = (rand() - 0.5) * snowBoxXZ;

  snowSeeds[i * 3] = 0.65 + rand() * 0.95; // fall speed
  snowSeeds[i * 3 + 1] = 2.6 + rand() * 4.4; // flake size
  snowSeeds[i * 3 + 2] = rand() * Math.PI * 2; // swirl phase
}

const snowParticlesGeo = new THREE.BufferGeometry();
snowParticlesGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
snowParticlesGeo.setAttribute('aSeed', new THREE.BufferAttribute(snowSeeds, 3));

const snowTex = createSoftGlowTexture('rgba(245,250,255,1)', 'rgba(220,235,255,0)');
const snowMat = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uTex: { value: snowTex },
    uPixelRatio: { value: renderer.getPixelRatio() },
    uTreePos: { value: new THREE.Vector3(0, 4.2, 0) },
  },
  vertexShader: `
    attribute vec3 aSeed;
    uniform float uPixelRatio;
    uniform vec3 uTreePos;
    varying float vWarmth;
    varying float vAlpha;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec4 mvPos = viewMatrix * wp;
      float dist = max(-mvPos.z, 0.8);
      float treeDist = length(wp.xyz - uTreePos);
      vWarmth = smoothstep(13.0, 2.0, treeDist);
      vAlpha = smoothstep(32.0, 4.0, dist) * smoothstep(0.6, 2.0, dist);
      gl_PointSize = (aSeed.y * uPixelRatio) * (12.0 / dist);
      gl_Position = projectionMatrix * mvPos;
    }
  `,
  fragmentShader: `
    uniform sampler2D uTex;
    varying float vWarmth;
    varying float vAlpha;
    void main() {
      vec4 t = texture2D(uTex, gl_PointCoord);
      vec3 coldFlake = vec3(0.82, 0.90, 1.0);
      vec3 warmFlake = vec3(1.0, 0.91, 0.74);
      vec3 col = mix(coldFlake, warmFlake, vWarmth * 0.72);
      gl_FragColor = vec4(col, t.a * vAlpha * 0.82);
    }
  `,
});
const snowPoints = new THREE.Points(snowParticlesGeo, snowMat);
snowPoints.frustumCulled = false;
scene.add(snowPoints);

// ============================================================
// Player State, Touch Pan + Virtual Thumbstick + Desktop Controls
// ============================================================
const player = {
  x: 0,
  z: 24.5, // Start ~25 paces away with the warm tree beckoning through the pines
  eyeHeight: 1.68,
  yaw: 0,
  pitch: 0.04,
  targetYaw: 0,
  targetPitch: 0.04,
  velX: 0,
  velZ: 0,
  bobPhase: 0,
};

camera.position.set(player.x, getTerrainHeight(player.x, player.z) + player.eyeHeight, player.z);

// Input state
const moveInput = { x: 0, y: 0 }; // x: strafe, y: forward (-1..1)
const keys = {};

// Virtual thumbstick
const joyZone = document.getElementById('joystick-zone');
const joyKnob = document.getElementById('joystick-knob');
let joyPointerId = null;
const joyMaxR = 38;

function updateJoystick(clientX, clientY) {
  const rect = joyZone.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  let dx = clientX - cx;
  let dy = clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > joyMaxR) {
    dx = (dx / dist) * joyMaxR;
    dy = (dy / dist) * joyMaxR;
  }
  joyKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  moveInput.x = dx / joyMaxR;
  moveInput.y = -dy / joyMaxR;
}

joyZone.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
  joyPointerId = e.pointerId;
  joyZone.setPointerCapture(e.pointerId);
  joyZone.classList.add('active');
  updateJoystick(e.clientX, e.clientY);
});

joyZone.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joyPointerId) return;
  e.stopPropagation();
  updateJoystick(e.clientX, e.clientY);
});

function resetJoystick(e) {
  if (e.pointerId !== joyPointerId) return;
  joyPointerId = null;
  joyZone.classList.remove('active');
  joyKnob.style.transform = 'translate(-50%, -50%)';
  moveInput.x = 0;
  moveInput.y = 0;
}
joyZone.addEventListener('pointerup', resetJoystick);
joyZone.addEventListener('pointercancel', resetJoystick);

// Pan / Look over open space + tap-to-interact with presents
let lookPointerId = null;
let lookLastX = 0;
let lookLastY = 0;
let lookStartX = 0;
let lookStartY = 0;
let lookMoved = false;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const canvasEl = renderer.domElement;

canvasEl.addEventListener('pointerdown', (e) => {
  if (e.pointerId === joyPointerId) return;
  if (lookPointerId !== null) return;
  lookPointerId = e.pointerId;
  lookLastX = lookStartX = e.clientX;
  lookLastY = lookStartY = e.clientY;
  lookMoved = false;
  canvasEl.setPointerCapture(e.pointerId);
});

canvasEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookPointerId) return;
  const dx = e.clientX - lookLastX;
  const dy = e.clientY - lookLastY;
  lookLastX = e.clientX;
  lookLastY = e.clientY;

  if (Math.hypot(e.clientX - lookStartX, e.clientY - lookStartY) > 8) {
    lookMoved = true;
  }

  const sensitivity = e.pointerType === 'touch' ? 0.0044 : 0.0032;
  player.targetYaw -= dx * sensitivity;
  player.targetPitch -= dy * sensitivity;
  player.targetPitch = THREE.MathUtils.clamp(player.targetPitch, -0.78, 0.85);
});

function handleLookEnd(e) {
  if (e.pointerId !== lookPointerId) return;
  lookPointerId = null;

  // Treat a short tap/click without drag as a present interaction
  if (!lookMoved) {
    pointerNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointerNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(pointerNDC, camera);
    const hits = raycaster.intersectObjects(interactiveGifts, true);
    if (hits.length > 0 && hits[0].distance < 15) {
      let obj = hits[0].object;
      while (obj && !obj.userData.giftGroup && obj.parent) obj = obj.parent;
      const gift = hits[0].object.userData.giftGroup || (obj && obj.userData.giftGroup);
      if (gift) {
        gift.userData.jiggle = 1.0;
        spawnGiftBurst(gift.position);
        audio.playGiftChime();
        showToast(`🎁 ${gift.userData.note}`);
      }
    }
  }
}
canvasEl.addEventListener('pointerup', handleLookEnd);
canvasEl.addEventListener('pointercancel', handleLookEnd);

// Keyboard support (desktop)
window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
});
window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
});

// ============================================================
// Audio & HUD Wiring
// ============================================================
const audio = new WinterAudio();
const introOverlay = document.getElementById('intro-overlay');
const enterBtn = document.getElementById('enter-btn');
const btnAudio = document.getElementById('btn-audio');
const audioIcon = document.getElementById('audio-icon');
const audioLabel = document.getElementById('audio-label');
const btnLights = document.getElementById('btn-lights');
const lightsLabel = document.getElementById('lights-label');
const hudStatus = document.getElementById('hud-status');
const toastEl = document.getElementById('toast');

let toastTimer = null;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

enterBtn.addEventListener('click', () => {
  audio.start();
  introOverlay.classList.add('hidden');
});

btnAudio.addEventListener('click', () => {
  if (!audio.started) audio.start();
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudio.classList.toggle('active', next);
  audioIcon.textContent = next ? '🔔' : '🔇';
  audioLabel.textContent = next ? 'Sound On' : 'Muted';
});

btnLights.addEventListener('click', () => {
  lightMode = lightMode === 'warm' ? 'multi' : 'warm';
  applyBulbPalette(lightMode);
  lightsLabel.textContent = lightMode === 'warm' ? 'Warm Lights' : 'Festive Colors';
  btnLights.classList.toggle('active', lightMode === 'warm');
});

// ============================================================
// Main Animation Loop
// ============================================================
const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // 1. Gusting wind model (gentle breeze + rolling winter gusts)
  const gustWave =
    0.5 +
    0.32 * Math.sin(elapsed * 0.42) +
    0.18 * Math.sin(elapsed * 1.07 + 1.3);
  const windStrength = Math.pow(Math.max(0, gustWave), 1.45);
  const windX = 0.55 + windStrength * 2.85;
  const windZ = 0.25 + windStrength * 1.15 * Math.cos(elapsed * 0.28);

  // 2. Smooth camera look damping
  const lookLerp = 1 - Math.exp(-12 * dt);
  player.yaw += (player.targetYaw - player.yaw) * lookLerp;
  player.pitch += (player.targetPitch - player.pitch) * lookLerp;

  // 3. Movement (slow, peaceful winter stroll)
  let inForward = moveInput.y;
  let inStrafe = moveInput.x;
  if (keys['KeyW'] || keys['ArrowUp']) inForward += 1;
  if (keys['KeyS'] || keys['ArrowDown']) inForward -= 1;
  if (keys['KeyD'] || keys['ArrowRight']) inStrafe += 1;
  if (keys['KeyA'] || keys['ArrowLeft']) inStrafe -= 1;

  const inputLen = Math.hypot(inForward, inStrafe);
  if (inputLen > 1) {
    inForward /= inputLen;
    inStrafe /= inputLen;
  }

  const maxWalkSpeed = 2.35; // slow, contemplative pace
  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  const desiredVx = (forwardX * inForward + rightX * inStrafe) * maxWalkSpeed;
  const desiredVz = (forwardZ * inForward + rightZ * inStrafe) * maxWalkSpeed;

  const accel = 1 - Math.exp(-6.5 * dt);
  player.velX += (desiredVx - player.velX) * accel;
  player.velZ += (desiredVz - player.velZ) * accel;

  let nextX = player.x + player.velX * dt;
  let nextZ = player.z + player.velZ * dt;

  // Soft forest boundary so you stay inside the snowy woods
  const distFromCenter = Math.hypot(nextX, nextZ);
  if (distFromCenter > 56) {
    const push = 56 / distFromCenter;
    nextX *= push;
    nextZ *= push;
  }

  // Smooth trunk collision sliding
  const playerR = 0.45;
  for (let i = 0; i < treeColliders.length; i++) {
    const c = treeColliders[i];
    const dx = nextX - c.x;
    const dz = nextZ - c.z;
    const minDist = c.r + playerR;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist && dSq > 0.0001) {
      const d = Math.sqrt(dSq);
      const overlap = minDist - d;
      nextX += (dx / d) * overlap;
      nextZ += (dz / d) * overlap;
    }
  }

  player.x = nextX;
  player.z = nextZ;

  const speed = Math.hypot(player.velX, player.velZ);
  const speedRatio = Math.min(1, speed / maxWalkSpeed);
  if (speedRatio > 0.05) {
    player.bobPhase += dt * (4.2 + speedRatio * 2.4);
  }
  const bobY = Math.sin(player.bobPhase) * 0.032 * speedRatio;

  const groundY = getTerrainHeight(player.x, player.z);
  camera.position.set(player.x, groundY + player.eyeHeight + bobY, player.z);

  const euler = new THREE.Euler(player.pitch, player.yaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(euler);

  // 4. Update HUD hint based on distance to Christmas tree
  const distToTree = Math.hypot(player.x, player.z);
  if (distToTree < 8.5) {
    hudStatus.textContent = 'Tap the presents under the tree';
  } else if (distToTree < 18) {
    hudStatus.textContent = 'The clearing is just ahead';
  } else {
    hudStatus.textContent = 'Follow the warm glow through the pines';
  }

  // 5. Animate sky clouds, sparkles, twinkling lights & star
  skyUniforms.uTime.value = elapsed;
  sparkleUniforms.uTime.value = elapsed;
  bulbUniforms.uTime.value = elapsed;

  starMesh.rotation.y = elapsed * 0.45;
  const starPulse = 2.25 + Math.sin(elapsed * 2.6) * 0.25;
  starHalo.scale.set(starPulse, starPulse, 1);

  treeMainLight.intensity = 15.5 + Math.sin(elapsed * 3.1) * 1.1 + Math.sin(elapsed * 7.3) * 0.45;

  // 6. Animate wind-stirred snowfall wrapping seamlessly around the player
  const sArr = snowParticlesGeo.attributes.position.array;
  const halfXZ = snowBoxXZ * 0.5;
  for (let i = 0; i < snowCount; i++) {
    const idx = i * 3;
    const fallSpeed = snowSeeds[idx];
    const phase = snowSeeds[idx + 2];

    let sx = sArr[idx];
    let sy = sArr[idx + 1];
    let sz = sArr[idx + 2];

    // Gentle swirl + wind gusts
    const swirlX = Math.sin(elapsed * 1.1 + phase + sy * 0.25) * 0.35;
    const swirlZ = Math.cos(elapsed * 0.9 + phase + sy * 0.2) * 0.35;

    sx += (windX + swirlX) * dt;
    sy -= fallSpeed * (0.9 + windStrength * 0.22) * dt;
    sz += (windZ + swirlZ) * dt;

    // Wrap around player so snow is always dense nearby
    let dx = sx - player.x;
    let dz = sz - player.z;
    if (dx > halfXZ) sx -= snowBoxXZ;
    else if (dx < -halfXZ) sx += snowBoxXZ;
    if (dz > halfXZ) sz -= snowBoxXZ;
    else if (dz < -halfXZ) sz += snowBoxXZ;

    if (sy < groundY - 2.0) {
      sy += snowBoxY;
    } else if (sy > groundY + snowBoxY - 2.0) {
      sy -= snowBoxY;
    }

    sArr[idx] = sx;
    sArr[idx + 1] = sy;
    sArr[idx + 2] = sz;
  }
  snowParticlesGeo.attributes.position.needsUpdate = true;

  // 7. Animate tapped presents & sparkle bursts
  for (const gift of interactiveGifts) {
    if (gift.userData.jiggle > 0) {
      gift.userData.jiggle = Math.max(0, gift.userData.jiggle - dt * 1.8);
      const j = gift.userData.jiggle;
      const bounce = Math.sin(j * Math.PI * 5) * j;
      gift.position.y = gift.userData.baseY + Math.abs(bounce) * 0.22;
      gift.rotation.z = bounce * 0.16;
    } else {
      gift.position.y = gift.userData.baseY;
      gift.rotation.z = 0;
    }
  }

  for (let i = burstParticles.length - 1; i >= 0; i--) {
    const p = burstParticles[i];
    p.life -= dt * 1.15;
    if (p.life <= 0) {
      burstParticles.splice(i, 1);
      continue;
    }
    p.vy -= 2.4 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }
  for (let i = 0; i < burstMax; i++) {
    if (i < burstParticles.length) {
      const p = burstParticles[i];
      burstPos[i * 3] = p.x;
      burstPos[i * 3 + 1] = p.y;
      burstPos[i * 3 + 2] = p.z;
      burstAlpha[i] = p.life;
    } else {
      burstAlpha[i] = 0;
    }
  }
  burstGeo.attributes.position.needsUpdate = true;
  burstGeo.attributes.aAlpha.needsUpdate = true;

  // 8. Update wandering deer herd
  deerHerd.update(dt, elapsed, player);

  // 9. Update spatial audio
  audio.update(dt, windStrength, distToTree, speedRatio);

  renderer.render(scene, camera);
}

animate();

// ============================================================
// Resize Handler
// ============================================================
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  const pr = renderer.getPixelRatio();
  sparkleUniforms.uPixelRatio.value = pr;
  bulbUniforms.uPixelRatio.value = pr;
  snowMat.uniforms.uPixelRatio.value = pr;
  burstMat.uniforms.uPixelRatio.value = pr;
});
