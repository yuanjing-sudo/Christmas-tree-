import * as THREE from 'three';

type TextureSet = {
  color: THREE.DataTexture;
  normal: THREE.DataTexture;
  roughness: THREE.DataTexture;
};

type Palette = {
  base: number;
  light: number;
  dark: number;
};

const textureCache = new Map<string, TextureSet>();
const SIZE = 128;
const clamp = (v: number, lo = 0, hi = 255) => Math.max(lo, Math.min(hi, v));
const fract = (v: number) => v - Math.floor(v);

/** Deterministic hash noise; no image downloads, DOM canvas, or external assets. */
function hash(x: number, y: number, seed: number) {
  return fract(Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453);
}
function smoothNoise(x: number, y: number, seed: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed), b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed), d = hash(ix + 1, iy + 1, seed);
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a, b, ux), THREE.MathUtils.lerp(c, d, ux), uy);
}
function fbm(x: number, y: number, seed: number) {
  let sum = 0, amplitude = 0.55, frequency = 1, norm = 0;
  for (let octave = 0; octave < 5; octave++) {
    sum += smoothNoise(x * frequency, y * frequency, seed + octave * 19) * amplitude;
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}
function makeDataTexture(data: Uint8Array) {
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}
function unpack(hex: number): [number, number, number] {
  const color = new THREE.Color(hex);
  return [color.r * 255, color.g * 255, color.b * 255];
}
function buildSet(kind: string, palette: Palette, seed: number): TextureSet {
  const key = `${kind}:${palette.base}:${palette.light}:${palette.dark}:${seed}`;
  const cached = textureCache.get(key);
  if (cached) return cached;
  const base = unpack(palette.base), light = unpack(palette.light), dark = unpack(palette.dark);
  const snowShadow = unpack(0x9fb8d2), snowPowder = unpack(0xf5f8ff), snowSunlit = unpack(0xffffff);
  const color = new Uint8Array(SIZE * SIZE * 4);
  const normal = new Uint8Array(SIZE * SIZE * 4);
  const rough = new Uint8Array(SIZE * SIZE * 4);
  const heightField = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, p = i * 4;
      const u = x / SIZE, v = y / SIZE;
      const broad = fbm(u * 5, v * 5, seed);
      const fine = fbm(u * 31, v * 31, seed + 7);
      const grain = hash(x, y, seed + 13);
      let relief = broad * 0.48 + fine * 0.32 + grain * 0.2;
      if (kind === 'bark') {
        const vertical = Math.abs(Math.sin((u * 15 + smoothNoise(u * 4, v * 3, seed)) * Math.PI));
        relief = relief * 0.55 + (1 - vertical) * 0.45;
      } else if (kind === 'needle') {
        const rib = Math.pow(Math.max(0, Math.cos((u * 8 + v * 0.7) * Math.PI)), 8);
        relief = relief * 0.48 + rib * 0.52;
      } else if (kind === 'snow') {
        // Snow is layered rather than flat: broad powder drifts, wind-combed
        // ripples, tiny faceted ice plates and soft granular micro-relief.
        const drift = fbm(u * 3.6, v * 4.2, seed + 41);
        const powder = fbm(u * 23, v * 19, seed + 53);
        const windPhase = v * 38 + drift * 2.4 + u * 3;
        const windRipple = 0.5 + 0.5 * Math.sin(windPhase * Math.PI);
        const windLip = Math.pow(Math.max(0, Math.cos((windPhase + 0.16) * Math.PI)), 18);
        const facet = Math.pow(Math.max(0, Math.cos((u * 13 + v * 9 + powder * 0.7) * Math.PI)), 10);
        const crystalEdge = Math.pow(Math.max(0, Math.sin((u * 29 - v * 21 + drift) * Math.PI)), 14);
        // Tiny Voronoi-like crystal grains add irregular snow crystals instead
        // of relying on uniform pixel noise. Neighbour cells keep grains organic.
        const cellU = u * 36, cellV = v * 36;
        const cellX = Math.floor(cellU), cellY = Math.floor(cellV);
        let nearestCrystal = 1.5;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            const gx = cellX + ox, gy = cellY + oy;
            const pointU = gx + 0.18 + hash(gx, gy, seed + 67) * 0.64;
            const pointV = gy + 0.18 + hash(gx, gy, seed + 71) * 0.64;
            nearestCrystal = Math.min(nearestCrystal, Math.hypot(cellU - pointU, cellV - pointV));
          }
        }
        const crystalGrain = 1 - THREE.MathUtils.clamp(nearestCrystal / 0.72, 0, 1);
        relief = drift * 0.30 + powder * 0.16 + grain * 0.035 + windRipple * 0.105
          + windLip * 0.075 + facet * 0.19 + crystalEdge * 0.065 + crystalGrain * 0.07;
      } else if (kind === 'wood') {
        const rings = Math.sin((Math.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2) * 48 + fine * 3) * Math.PI);
        relief = relief * 0.65 + (rings * 0.5 + 0.5) * 0.35;
      }
      heightField[i] = relief;
      const variation = (relief - 0.5) * (kind === 'bark' ? 72 : kind === 'needle' ? 48 : 28);
      const cracks = kind === 'bark' && hash(Math.floor(x / 3), Math.floor(y / 5), seed + 31) > 0.965 ? -34 : 0;
      if (kind === 'snow') {
        const driftBlend = THREE.MathUtils.clamp((relief - 0.18) * 1.42, 0, 1);
        const facet = Math.pow(Math.max(0, Math.cos((u * 13 + v * 9 + fine * 0.7) * Math.PI)), 10);
        const crystalFlash = Math.pow(Math.max(0, Math.sin((u * 36 + v * 36 + fine * 2) * Math.PI)), 22);
        const sparkle = hash(x, y, seed + 83) > 0.997 ? 0.2 : 0;
        const snowHighlight = THREE.MathUtils.clamp(facet * 0.26 + crystalFlash * 0.11 + sparkle, 0, 0.46);
        for (let channel = 0; channel < 3; channel++) {
          const shadowToPowder = THREE.MathUtils.lerp(snowShadow[channel], snowPowder[channel], driftBlend);
          const snowTone = THREE.MathUtils.lerp(shadowToPowder, snowSunlit[channel], snowHighlight);
          color[p + channel] = clamp(snowTone + (grain - 0.5) * 4);
        }
        // Powder stays matte; compressed ridges and exposed crystal facets catch more light.
        rough[p] = clamp(178 + fine * 56 - facet * 24 - crystalFlash * 32 + (1 - driftBlend) * 12);
      } else {
        for (let channel = 0; channel < 3; channel++) {
          const tint = variation + cracks;
          const mix = relief > 0.5 ? (relief - 0.5) * 1.35 : (0.5 - relief) * 1.35;
          const target = relief > 0.5 ? light[channel] : dark[channel];
          color[p + channel] = clamp(base[channel] * (1 - mix) + target * mix + tint * 0.22);
        }
        rough[p] = clamp(kind === 'needle' ? 145 + fine * 70 : 205 + fine * 42);
      }
      color[p + 3] = 255;
      rough[p + 1] = rough[p + 2] = 0;
      rough[p + 3] = 255;
    }
  }
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x, p = i * 4;
      const left = heightField[y * SIZE + Math.max(0, x - 1)];
      const right = heightField[y * SIZE + Math.min(SIZE - 1, x + 1)];
      const up = heightField[Math.max(0, y - 1) * SIZE + x];
      const down = heightField[Math.min(SIZE - 1, y + 1) * SIZE + x];
      const nx = clamp(128 - (right - left) * 7200, 0, 255);
      const ny = clamp(128 - (down - up) * 7200, 0, 255);
      normal[p] = nx; normal[p + 1] = ny; normal[p + 2] = 245; normal[p + 3] = 255;
    }
  }
  const set = {
    color: makeDataTexture(color),
    normal: makeDataTexture(normal),
    roughness: makeDataTexture(rough),
  };
  set.color.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, set);
  return set;
}

function materialFrom(kind: string, palette: Palette, seed: number, options: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  const maps = buildSet(kind, palette, seed);
  const material = new THREE.MeshStandardMaterial({
    map: maps.color,
    normalMap: maps.normal,
    roughnessMap: maps.roughness,
    roughness: 0.88,
    metalness: 0,
    ...options,
  });
  material.name = `procedural-${kind}-pbr`;
  return material;
}

/**
 * Shared procedural PBR material library. Maps are generated from seeded
 * multi-octave noise and contain color, tangent-space normal and roughness data.
 * Materials are created per owner while immutable texture maps are cached.
 */
function enrichConiferGreen(hex: number, hueStrength = 0.16) {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  // Preserve each species' character while nudging dull blue/grey foliage
  // toward a healthier evergreen hue and lifting its midtone.
  const greenHue = 0.335;
  let hueDelta = greenHue - hsl.h;
  if (hueDelta > 0.5) hueDelta -= 1;
  if (hueDelta < -0.5) hueDelta += 1;
  color.offsetHSL(hueDelta * hueStrength, 0.075, 0.055);
  return color;
}

export class TreeMaterialFactory {
  static createBarkMaterial(color = 0x654b38) {
    return materialFrom('bark', { base: color, light: 0x9c7957, dark: 0x302116 }, 101, { roughness: 0.96 });
  }
  static createBranchMaterial(color = 0x62452f) {
    return materialFrom('wood', { base: color, light: 0x98704a, dark: 0x33251a }, 207, { roughness: 0.94 });
  }
  static createNeedleMaterial(palette: [number, number, number] = [0x17472c, 0x245f38, 0x347747]) {
    const greener = palette.map((hex) => enrichConiferGreen(hex).getHex()) as [number, number, number];
    return materialFrom('needle', { base: greener[1], light: greener[2], dark: greener[0] }, 313, {
      roughness: 0.78, side: THREE.DoubleSide, vertexColors: false,
    });
  }
  static createSnowMaterial(profile: 'fresh' | 'packed' | 'frost' = 'fresh') {
    const profiles = {
      fresh: { palette: { base: 0xf4f8ff, light: 0xffffff, dark: 0xb8cce2 }, seed: 419, roughness: 0.96, metalness: 0.005 },
      packed: { palette: { base: 0xe7eff8, light: 0xffffff, dark: 0x91a9c3 }, seed: 431, roughness: 0.84, metalness: 0.025 },
      frost: { palette: { base: 0xdcecff, light: 0xffffff, dark: 0x9dbbd8 }, seed: 443, roughness: 0.62, metalness: 0.055 },
    } as const;
    const selected = profiles[profile];
    return materialFrom('snow', selected.palette, selected.seed, {
      roughness: selected.roughness, metalness: selected.metalness,
    });
  }
  static createConeMaterial(color = 0x80502f) {
    return materialFrom('bark', { base: color, light: 0xb17a48, dark: 0x422817 }, 523, { roughness: 0.9 });
  }
  static createSoilMaterial() {
    return materialFrom('soil', { base: 0x59402b, light: 0x8b6845, dark: 0x251b13 }, 631, { roughness: 1 });
  }
  static createMossMaterial() {
    return materialFrom('needle', { base: 0x315b35, light: 0x6f9a53, dark: 0x193b27 }, 739, { roughness: 1 });
  }
  static createStoneMaterial() {
    return materialFrom('wood', { base: 0x777b7c, light: 0xa6aaa7, dark: 0x3c4549 }, 821, { roughness: 0.94 });
  }
  static createLeafMaterial() {
    return materialFrom('needle', { base: 0x6d5638, light: 0x9c7949, dark: 0x3e3224 }, 947, { roughness: 0.91, side: THREE.DoubleSide });
  }
}
