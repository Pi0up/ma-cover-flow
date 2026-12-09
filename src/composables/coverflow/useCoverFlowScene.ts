import { computed, ref, type Ref } from "vue";
import * as THREE from "three";
import {
  DEFAULT_AMBIENT_COLOR,
  extractAmbientColorFromImage,
  lerpRgb,
  type RgbColor,
} from "@/helpers/coverflow/color";
import {
  computeDiscReflectionClipUv,
  computeDiscSlideOffsetX,
  computeDiscSpinBlur,
  computeDiscTarget,
  createInitialDiscState,
  findActiveAlbumIndex,
  resolveDiscType,
  stepDiscPhysics,
  type DiscPhysicsState,
} from "@/helpers/coverflow/disc";
import {
  DISC_FRAGMENT_SHADER,
  DISC_REFLECTION_FRAGMENT_SHADER,
  DISC_VERTEX_SHADER,
} from "@/helpers/coverflow/discShaders";
import { getAlbumCoverUrl, getAlbumDiscArtUrl } from "@/helpers/coverflow/imageUrl";
import {
  buildLayoutConfigFromSettings,
  computeCoverTransform,
  computeInspectCameraFraming,
  computeResponsiveCameraZ,
  computeStageCameraY,
  computeVisibleWindow,
  DEFAULT_LAYOUT_CONFIG,
} from "@/helpers/coverflow/layout";
import { api } from "@/plugins/api";
import type { Album, Track } from "@/plugins/api/interfaces";
import { settings } from "@/plugins/settings";
import { activePlayer, activePlayerQueue } from "@/plugins/store";

interface CoverSlot {
  group: THREE.Group;
  coverMesh: THREE.Mesh<THREE.BoxGeometry, THREE.ShaderMaterial[]>;
  coverMaterial: THREE.ShaderMaterial;
  spineMaterial: THREE.ShaderMaterial;
  reflectionMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  albumIndex: number;
  albumUri: string;
}

interface TextureCacheEntry {
  texture: THREE.Texture;
  lastUsed: number;
}

export interface CoverFlowSceneOptions {
  albums: Ref<Album[]>;
  tracksCache?: Ref<Record<string, Track[]>>;
  scrollPosition: Ref<number>;
  isInspecting: Ref<boolean>;
  isStandby: Ref<boolean>;
  isMobile: Ref<boolean>;
  reducedMotion: Ref<boolean>;
  ambientColor: Ref<RgbColor>;
  stepPhysics: (dtSeconds: number) => boolean;
  onColorExtracted: (albumUri: string, color: RgbColor) => void;
}

const COVER_SIZE = 2.2;
const COVER_THICKNESS = 0.02;
const DISC_SIZE = COVER_SIZE * 0.95;
const REFLECTION_HEIGHT = 1.4;
const REFLECTION_GAP = 0.03;
const MAX_TEXTURE_CACHE = 48;
const MAX_PIXEL_RATIO = 2;
const INSPECT_LERP_SPEED = 7.5;
const STANDBY_LERP_SPEED = 2.6;
const CAMERA_FOV = 40;

const SHARED_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Opaque album sleeve shader with real optical multi-tap blur and luminance dimming.
 * Covers never become see-through: receding covers dim smoothly into shadow and soften out of focus.
 */
const COVER_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uBrightness;
  uniform float uBlur;
  uniform vec3 uRimColor;
  varying vec2 vUv;

  vec4 sampleBlurred(sampler2D tex, vec2 uv, float blurAmount) {
    if (blurAmount < 0.004) {
      return texture2D(tex, uv);
    }

    float r1 = blurAmount * 0.018;
    float r2 = blurAmount * 0.036;
    float diag = r1 * 0.7071;
    float diag2 = r2 * 0.7071;

    vec4 acc = texture2D(tex, uv) * 0.20;
    acc += texture2D(tex, clamp(uv + vec2(r1, 0.0), 0.002, 0.998)) * 0.10;
    acc += texture2D(tex, clamp(uv + vec2(-r1, 0.0), 0.002, 0.998)) * 0.10;
    acc += texture2D(tex, clamp(uv + vec2(0.0, r1), 0.002, 0.998)) * 0.10;
    acc += texture2D(tex, clamp(uv + vec2(0.0, -r1), 0.002, 0.998)) * 0.10;

    acc += texture2D(tex, clamp(uv + vec2(diag, diag), 0.002, 0.998)) * 0.06;
    acc += texture2D(tex, clamp(uv + vec2(-diag, diag), 0.002, 0.998)) * 0.06;
    acc += texture2D(tex, clamp(uv + vec2(diag, -diag), 0.002, 0.998)) * 0.06;
    acc += texture2D(tex, clamp(uv + vec2(-diag, -diag), 0.002, 0.998)) * 0.06;

    acc += texture2D(tex, clamp(uv + vec2(diag2, diag2), 0.002, 0.998)) * 0.04;
    acc += texture2D(tex, clamp(uv + vec2(-diag2, diag2), 0.002, 0.998)) * 0.04;
    acc += texture2D(tex, clamp(uv + vec2(diag2, -diag2), 0.002, 0.998)) * 0.04;
    acc += texture2D(tex, clamp(uv + vec2(-diag2, -diag2), 0.002, 0.998)) * 0.04;
    return acc;
  }

  void main() {
    vec4 tex = sampleBlurred(uMap, vUv, uBlur);

    // Subtle cinema sheen & ambient rim highlight along the top edge
    float topSheen = smoothstep(0.62, 1.0, vUv.y) * 0.045 * uBrightness;
    vec3 color = tex.rgb * uBrightness + uRimColor * topSheen;

    // Crisp hairline sleeve edge highlight
    float edgeDist = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    float border = (1.0 - smoothstep(0.0, 0.008, edgeDist)) * 0.08 * uBrightness;
    color += vec3(border);

    gl_FragColor = vec4(color, 1.0);
  }
`;

/**
 * Matte cardstock shader for the 3D sleeve edges (spine, top, bottom, right edge, back),
 * subtly tinted by the album artwork and chamfered toward the cover seams.
 */
const SPINE_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uBrightness;
  uniform vec3 uRimColor;
  varying vec2 vUv;

  void main() {
    vec3 edgeSample = texture2D(uMap, vec2(0.03, clamp(vUv.y, 0.04, 0.96))).rgb;
    float bevel = 0.78 + 0.22 * sin(vUv.x * 3.14159265);
    vec3 base = mix(vec3(0.06, 0.065, 0.075), edgeSample, 0.42) * bevel * uBrightness;
    float edgeHighlight = (1.0 - smoothstep(0.0, 0.14, min(vUv.x, 1.0 - vUv.x))) * 0.07 * uBrightness;
    vec3 color = base + uRimColor * (0.06 * uBrightness) + vec3(edgeHighlight);
    gl_FragColor = vec4(color, 1.0);
  }
`;

const REFLECTION_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uBlur;
  varying vec2 vUv;

  vec4 sampleFloorBlur(sampler2D tex, vec2 uv, float blurRadius) {
    float r1 = blurRadius * 0.55;
    float r2 = blurRadius;
    float d1 = r1 * 0.7071;
    float d2 = r2 * 0.7071;

    vec4 acc = texture2D(tex, clamp(uv, 0.002, 0.998)) * 0.16;
    acc += texture2D(tex, clamp(uv + vec2(r1, 0.0), 0.002, 0.998)) * 0.09;
    acc += texture2D(tex, clamp(uv + vec2(-r1, 0.0), 0.002, 0.998)) * 0.09;
    acc += texture2D(tex, clamp(uv + vec2(0.0, r1), 0.002, 0.998)) * 0.09;
    acc += texture2D(tex, clamp(uv + vec2(0.0, -r1), 0.002, 0.998)) * 0.09;

    acc += texture2D(tex, clamp(uv + vec2(d1, d1), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(-d1, d1), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(d1, -d1), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(-d1, -d1), 0.002, 0.998)) * 0.07;

    acc += texture2D(tex, clamp(uv + vec2(d2, d2), 0.002, 0.998)) * 0.05;
    acc += texture2D(tex, clamp(uv + vec2(-d2, d2), 0.002, 0.998)) * 0.05;
    acc += texture2D(tex, clamp(uv + vec2(d2, -d2), 0.002, 0.998)) * 0.05;
    acc += texture2D(tex, clamp(uv + vec2(-d2, -d2), 0.002, 0.998)) * 0.05;
    return acc;
  }

  void main() {
    // True vertical mirror: top of reflection (vUv.y = 1) samples cover bottom edge (uv.y = 0)
    // and travels upward into the cover (REFLECTION_HEIGHT / COVER_SIZE = 1.4 / 2.2 = 0.6364)
    vec2 sampleUv = vec2(vUv.x, (1.0 - vUv.y) * 0.6364);

    // Progressive frosted-floor blur that softens further away from the sleeve
    float floorBlur = 0.008 + (1.0 - vUv.y) * 0.008 + uBlur * 0.024;
    vec4 tex = sampleFloorBlur(uMap, sampleUv, floorBlur);

    // Balanced floor reflection: dimmer than the cover, clearly responsive up to 100%, with zero drop shadow
    float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.65);
    float lightEnergy = max(tex.r, max(tex.g, tex.b));
    float shadowlessMask = smoothstep(0.015, 0.12, lightEnergy);
    float alpha = fade * uOpacity * tex.a * shadowlessMask;
    if (alpha <= 0.003) discard;
    gl_FragColor = vec4(tex.rgb * 0.72, alpha);
  }
`;

function createPlaceholderTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 64, 64);
    grad.addColorStop(0, "#1c1f26");
    grad.addColorStop(1, "#0d0f14");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function useCoverFlowScene(options: CoverFlowSceneOptions) {
  const webglAvailable = ref(true);
  const contextLost = ref(false);
  const layoutConfig = computed(() => buildLayoutConfigFromSettings(settings));

  let containerEl: HTMLElement | null = null;
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let rafId: number | null = null;
  let lastFrameTime = 0;

  let coverGeometry: THREE.BoxGeometry | null = null;
  let reflectionGeometry: THREE.PlaneGeometry | null = null;
  let discGeometry: THREE.PlaneGeometry | null = null;
  let discReflectionGeometry: THREE.PlaneGeometry | null = null;
  let discGroup: THREE.Group | null = null;
  let discMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  let discReflectionMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  let placeholderTexture: THREE.CanvasTexture | null = null;

  const slots: CoverSlot[] = [];
  const textureCache = new Map<string, TextureCacheEntry>();
  const discArtCache = new Map<string, TextureCacheEntry>();
  const inflightLoads = new Set<string>();
  const inflightDiscArtLoads = new Set<string>();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const sharedRimColor = new THREE.Color(0x3b82f6);

  let inspectProgress = 0;
  let standbyProgress = 0;
  let discState: DiscPhysicsState = createInitialDiscState();
  let activeDiscAlbumUri = "";
  let activeDiscArtUrl = "";
  let anchoredDiscAlbumIndex = -1;
  let currentLightRgb: RgbColor = { ...DEFAULT_AMBIENT_COLOR };
  let isDisposed = false;

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost.value = true;
  };

  const handleContextRestored = () => {
    contextLost.value = false;
  };

  function evictOldestTexturesIfNeeded(): void {
    while (textureCache.size > MAX_TEXTURE_CACHE) {
      let oldestKey: string | null = null;
      let oldestTime = Infinity;
      for (const [key, entry] of textureCache) {
        if (entry.lastUsed < oldestTime) {
          oldestTime = entry.lastUsed;
          oldestKey = key;
        }
      }
      if (!oldestKey) break;
      const entry = textureCache.get(oldestKey);
      entry?.texture.dispose();
      textureCache.delete(oldestKey);
    }
  }

  function applyTextureToMatchingSlots(albumUri: string, texture: THREE.Texture): void {
    for (const slot of slots) {
      if (slot.albumUri === albumUri) {
        slot.coverMaterial.uniforms.uMap.value = texture;
        slot.spineMaterial.uniforms.uMap.value = texture;
        slot.reflectionMesh.material.uniforms.uMap.value = texture;
      }
    }
    if (activeDiscAlbumUri === albumUri && discMesh && discReflectionMesh) {
      discMesh.material.uniforms.uLabelMap.value = texture;
      discReflectionMesh.material.uniforms.uLabelMap.value = texture;
    }
  }

  function requestDiscArtTexture(url: string): THREE.Texture | null {
    if (!url) return null;
    const cached = discArtCache.get(url);
    if (cached) {
      cached.lastUsed = performance.now();
      return cached.texture;
    }

    if (inflightDiscArtLoads.has(url)) {
      return null;
    }

    inflightDiscArtLoads.add(url);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      inflightDiscArtLoads.delete(url);
      if (isDisposed) return;

      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() ?? 1);
      texture.needsUpdate = true;

      discArtCache.set(url, { texture, lastUsed: performance.now() });
      if (activeDiscArtUrl === url && discMesh && discReflectionMesh) {
        discMesh.material.uniforms.uDiscArtMap.value = texture;
        discMesh.material.uniforms.uHasDiscArt.value = 1;
        discReflectionMesh.material.uniforms.uDiscArtMap.value = texture;
        discReflectionMesh.material.uniforms.uHasDiscArt.value = 1;
      }
    };

    img.onerror = () => {
      inflightDiscArtLoads.delete(url);
    };

    img.src = url;
    return null;
  }

  function requestCoverTexture(album: Album): THREE.Texture {
    const cached = textureCache.get(album.uri);
    if (cached) {
      cached.lastUsed = performance.now();
      return cached.texture;
    }

    const fallback = placeholderTexture ?? createPlaceholderTexture();
    const url = getAlbumCoverUrl(album, api.baseUrl, 512);
    if (!url || inflightLoads.has(album.uri)) {
      return fallback;
    }

    inflightLoads.add(album.uri);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      inflightLoads.delete(album.uri);
      if (isDisposed) return;

      const texture = new THREE.Texture(img);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.generateMipmaps = true;
      texture.minFilter = THREE.LinearMipmapLinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.anisotropy = Math.min(4, renderer?.capabilities.getMaxAnisotropy() ?? 1);
      texture.needsUpdate = true;

      textureCache.set(album.uri, {
        texture,
        lastUsed: performance.now(),
      });
      evictOldestTexturesIfNeeded();
      applyTextureToMatchingSlots(album.uri, texture);

      const extracted = extractAmbientColorFromImage(img);
      options.onColorExtracted(album.uri, extracted);
    };

    img.onerror = () => {
      inflightLoads.delete(album.uri);
    };

    img.src = url;
    return fallback;
  }

  function buildSlotPool(): void {
    if (!scene || !coverGeometry || !reflectionGeometry || !placeholderTexture) return;
    const poolSize = DEFAULT_LAYOUT_CONFIG.visibleRadius * 2 + 3;

    for (let i = 0; i < poolSize; i++) {
      const group = new THREE.Group();
      group.visible = false;

      const coverMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTexture },
          uBrightness: { value: 1 },
          uBlur: { value: 0 },
          uRimColor: { value: sharedRimColor },
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: COVER_FRAGMENT_SHADER,
        transparent: false,
        depthWrite: true,
      });

      const spineMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTexture },
          uBrightness: { value: 1 },
          uRimColor: { value: sharedRimColor },
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: SPINE_FRAGMENT_SHADER,
        transparent: false,
        depthWrite: true,
      });

      const coverMesh = new THREE.Mesh(coverGeometry, [
        spineMaterial,
        spineMaterial,
        spineMaterial,
        spineMaterial,
        coverMaterial,
        spineMaterial,
      ]);
      coverMesh.position.set(0, 0, 0);

      const reflectionMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uMap: { value: placeholderTexture },
          uOpacity: { value: 0.42 },
          uBlur: { value: 0 },
        },
        vertexShader: SHARED_VERTEX_SHADER,
        fragmentShader: REFLECTION_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });

      const reflectionMesh = new THREE.Mesh(reflectionGeometry, reflectionMaterial);
      reflectionMesh.position.set(0, -(COVER_SIZE / 2 + REFLECTION_HEIGHT / 2 + REFLECTION_GAP), 0);

      group.add(coverMesh);
      group.add(reflectionMesh);
      scene.add(group);

      slots.push({
        group,
        coverMesh,
        coverMaterial,
        spineMaterial,
        reflectionMesh,
        albumIndex: -1,
        albumUri: "",
      });
    }

    // Build dedicated WebGL spinning disc + synchronized reflection mesh behind hero cover
    if (discGeometry && discReflectionGeometry) {
      discGroup = new THREE.Group();
      discGroup.visible = false;

      const discMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uLabelMap: { value: placeholderTexture },
          uDiscArtMap: { value: placeholderTexture },
          uHasDiscArt: { value: 0 },
          uMode: { value: 0 },
          uRotation: { value: 0 },
          uRimColor: { value: sharedRimColor },
          uAlpha: { value: 0 },
          uRealism: { value: 0 },
          uSpinBlur: { value: 0 },
        },
        vertexShader: DISC_VERTEX_SHADER,
        fragmentShader: DISC_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });

      discMesh = new THREE.Mesh(discGeometry, discMaterial);
      discMesh.position.set(0, 0, 0);

      const discReflectionMaterial = new THREE.ShaderMaterial({
        uniforms: {
          uLabelMap: { value: placeholderTexture },
          uDiscArtMap: { value: placeholderTexture },
          uHasDiscArt: { value: 0 },
          uMode: { value: 0 },
          uRotation: { value: 0 },
          uRimColor: { value: sharedRimColor },
          uOpacity: { value: 0 },
          uRealism: { value: 0 },
          uSpinBlur: { value: 0 },
          uClipLeftUv: { value: 1 },
        },
        vertexShader: DISC_VERTEX_SHADER,
        fragmentShader: DISC_REFLECTION_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
      });

      discReflectionMesh = new THREE.Mesh(discReflectionGeometry, discReflectionMaterial);
      discReflectionMesh.position.set(
        0,
        -(COVER_SIZE / 2 + REFLECTION_HEIGHT / 2 + REFLECTION_GAP),
        0,
      );

      discGroup.add(discMesh);
      discGroup.add(discReflectionMesh);
      scene.add(discGroup);
    }
  }

  function syncSlotsAndCamera(dtSeconds: number): void {
    if (!camera || !scene) return;

    const targetInspect = options.isInspecting.value ? 1 : 0;
    const targetStandby = options.isStandby.value && !options.isInspecting.value ? 1 : 0;
    if (options.reducedMotion.value) {
      inspectProgress = targetInspect;
      standbyProgress = targetStandby;
    } else {
      inspectProgress +=
        (targetInspect - inspectProgress) * (1 - Math.exp(-INSPECT_LERP_SPEED * dtSeconds));
      if (Math.abs(targetInspect - inspectProgress) < 0.001) {
        inspectProgress = targetInspect;
      }

      const standbyRate = targetStandby > standbyProgress ? STANDBY_LERP_SPEED : 5.5;
      standbyProgress +=
        (targetStandby - standbyProgress) * (1 - Math.exp(-standbyRate * dtSeconds));
      if (Math.abs(targetStandby - standbyProgress) < 0.001) {
        standbyProgress = targetStandby;
      }
    }

    // Smoothly blend rim sheen color with active album ambient color, respecting user ambient & standby settings
    const blendRate = options.reducedMotion.value ? 1 : 1 - Math.exp(-1.8 * dtSeconds);
    currentLightRgb = lerpRgb(currentLightRgb, options.ambientColor.value, blendRate);
    const activeGlowScale = settings.ambientGlowEnabled ? settings.ambientGlowIntensity / 100 : 0;
    const standbyGlowScale = settings.standbyAmbientOpacity / 100;
    const ambientLightFactor =
      activeGlowScale * (1 - standbyProgress + standbyProgress * standbyGlowScale);
    sharedRimColor.setRGB(
      (currentLightRgb.r / 255) * ambientLightFactor,
      (currentLightRgb.g / 255) * ambientLightFactor,
      (currentLightRgb.b / 255) * ambientLightFactor,
    );

    const list = options.albums.value;
    const scrollPos = options.scrollPosition.value;
    const activeConfig = layoutConfig.value;

    // Anchor the disc strictly to the actual playing album (never jump onto a newly centered non-playing sleeve)
    const player = activePlayer.value;
    const queue = activePlayerQueue.value;
    const playingAlbumIndex = findActiveAlbumIndex(list, player, queue);

    if (playingAlbumIndex >= 0) {
      anchoredDiscAlbumIndex = playingAlbumIndex;
    } else if (discState.ejectProgress <= 0.01) {
      anchoredDiscAlbumIndex = -1;
    }

    const ownerIndex =
      anchoredDiscAlbumIndex >= 0 && anchoredDiscAlbumIndex < list.length
        ? anchoredDiscAlbumIndex
        : -1;
    const ownerAlbum = ownerIndex >= 0 ? list[ownerIndex] : undefined;
    const ownerDelta = ownerIndex >= 0 ? ownerIndex - scrollPos : Infinity;
    const isPlayingAlbumCentered = playingAlbumIndex >= 0 && playingAlbumIndex === ownerIndex;
    const currentTrack = queue?.current_item?.media_item ?? null;
    const discUrl =
      ownerAlbum && settings.useDiscArt
        ? getAlbumDiscArtUrl(ownerAlbum, currentTrack, api.baseUrl, 512)
        : "";
    const ownerTracks = ownerAlbum ? options.tracksCache?.value[ownerAlbum.uri] : undefined;
    const resolvedDiscType = resolveDiscType({
      discMode: settings.showDisc ? settings.discMode : "off",
      album: ownerAlbum,
      currentTrack,
      albumTracks: ownerTracks,
      hasDiscArt: Boolean(discUrl),
    });

    const discTarget = computeDiscTarget({
      resolvedDiscType,
      discSpinStyle: settings.discSpinStyle,
      isPlayingAlbumCentered,
      centerDeltaAbs: Math.abs(ownerDelta),
      isInspecting: options.isInspecting.value,
      playbackState: player?.playback_state,
      reducedMotion: options.reducedMotion.value,
    });
    discState = stepDiscPhysics(
      discState,
      discTarget,
      dtSeconds,
      options.reducedMotion.value,
      settings.discSpinStyle,
    );

    const isHeroDiscVisible =
      discState.ejectProgress > 0.01 &&
      Boolean(ownerAlbum) &&
      resolvedDiscType !== null &&
      Math.abs(ownerDelta) < 0.5;
    const heroDiscSlideX = isHeroDiscVisible
      ? computeDiscSlideOffsetX(
          discState.ejectProgress,
          standbyProgress,
          COVER_SIZE,
          inspectProgress,
        )
      : 0;

    // Smooth responsive camera framing: hero cover scales with stage height and centers optically
    const aspect = camera.aspect || 1.6;
    const baseZ = computeResponsiveCameraZ({
      aspect,
      fovDeg: CAMERA_FOV,
      centerZ: activeConfig.centerZ,
      centerScale: activeConfig.centerScale,
      coverSize: COVER_SIZE,
      standbyProgress,
    });
    const baseY = computeStageCameraY({
      cameraZ: baseZ,
      centerZ: activeConfig.centerZ,
      fovDeg: CAMERA_FOV,
      standbyProgress,
    });

    if (options.isMobile.value) {
      camera.position.x = 0;
      camera.position.y = baseY - inspectProgress * 0.72;
      camera.position.z = baseZ - inspectProgress * 0.4;
      camera.lookAt(0, baseY - inspectProgress * 0.78, 0);
    } else {
      const viewportWidth = containerEl?.clientWidth || window.innerWidth || 1280;
      const inspectFraming = computeInspectCameraFraming({
        viewportWidth,
        aspect,
        fovDeg: CAMERA_FOV,
        baseZ,
        centerZ: activeConfig.centerZ,
        centerScale: activeConfig.centerScale,
        coverSize: COVER_SIZE,
        discSize: DISC_SIZE,
        discSlideX: heroDiscSlideX,
        isDiscVisible: isHeroDiscVisible,
      });
      const activeZ = baseZ + inspectProgress * (inspectFraming.cameraZ - baseZ);
      const activeY = computeStageCameraY({
        cameraZ: activeZ,
        centerZ: activeConfig.centerZ,
        fovDeg: CAMERA_FOV,
        standbyProgress: standbyProgress * (1 - inspectProgress),
      });
      camera.position.x = inspectProgress * inspectFraming.cameraX;
      camera.position.y = activeY;
      camera.position.z = activeZ;
      camera.lookAt(camera.position.x, activeY, 0);
    }

    const { start, end } = computeVisibleWindow(scrollPos, list.length, activeConfig.visibleRadius);

    // Only apply right-neighbor clearance while the playing album itself is centered
    const activeRightClearance =
      isPlayingAlbumCentered && Math.abs(ownerDelta) < 0.6 ? discState.ejectProgress : 0;

    let slotCursor = 0;
    for (let idx = start; idx <= end && slotCursor < slots.length; idx++) {
      const album = list[idx];
      const slot = slots[slotCursor++];
      const transform = computeCoverTransform(
        idx - scrollPos,
        inspectProgress,
        standbyProgress,
        activeConfig,
        activeRightClearance,
      );

      slot.albumIndex = idx;
      if (slot.albumUri !== album.uri) {
        slot.albumUri = album.uri;
        const texture = requestCoverTexture(album);
        slot.coverMaterial.uniforms.uMap.value = texture;
        slot.spineMaterial.uniforms.uMap.value = texture;
        slot.reflectionMesh.material.uniforms.uMap.value = texture;
      }

      slot.group.visible = transform.visible;
      slot.group.position.set(transform.x, transform.y, transform.z);
      slot.group.rotation.set(0, transform.rotationY, 0);
      slot.group.scale.setScalar(transform.scale);

      slot.coverMaterial.uniforms.uBrightness.value = transform.brightness;
      slot.spineMaterial.uniforms.uBrightness.value = transform.brightness;
      slot.coverMaterial.uniforms.uBlur.value = transform.blur;
      slot.reflectionMesh.material.uniforms.uOpacity.value = transform.reflectionOpacity;
      slot.reflectionMesh.material.uniforms.uBlur.value = transform.blur;
      slot.coverMesh.userData.albumIndex = idx;
    }

    for (let i = slotCursor; i < slots.length; i++) {
      slots[i].group.visible = false;
      slots[i].albumIndex = -1;
    }

    // Position and shade the spinning Vinyl / CD disc strictly in its owning album's 3D sleeve frame
    if (discGroup && discMesh && discReflectionMesh) {
      if (discState.ejectProgress > 0.01 && ownerAlbum && resolvedDiscType !== null) {
        const ownerTransform = computeCoverTransform(
          ownerDelta,
          inspectProgress,
          standbyProgress,
          activeConfig,
          activeRightClearance,
        );
        const modeVal = resolvedDiscType === "cd" ? 1 : 0;

        if (activeDiscAlbumUri !== ownerAlbum.uri) {
          activeDiscAlbumUri = ownerAlbum.uri;
          const coverTex = requestCoverTexture(ownerAlbum);
          discMesh.material.uniforms.uLabelMap.value = coverTex;
          discReflectionMesh.material.uniforms.uLabelMap.value = coverTex;
        }

        if (discUrl !== activeDiscArtUrl) {
          activeDiscArtUrl = discUrl;
          const discTex = requestDiscArtTexture(discUrl);
          if (discTex) {
            discMesh.material.uniforms.uDiscArtMap.value = discTex;
            discMesh.material.uniforms.uHasDiscArt.value = 1;
            discReflectionMesh.material.uniforms.uDiscArtMap.value = discTex;
            discReflectionMesh.material.uniforms.uHasDiscArt.value = 1;
          } else {
            discMesh.material.uniforms.uHasDiscArt.value = 0;
            discReflectionMesh.material.uniforms.uHasDiscArt.value = 0;
          }
        }

        // Slide out along the sleeve's own local X axis (tucking cleanly during inspect or Ambient Standby)
        const localSlideX = computeDiscSlideOffsetX(
          discState.ejectProgress,
          standbyProgress,
          COVER_SIZE,
          inspectProgress,
        );
        const alpha = Math.min(1, discState.ejectProgress * 3.5);
        const reflectionOpacity =
          alpha *
          ownerTransform.brightness *
          activeConfig.reflectionStrength *
          (0.9 - standbyProgress * 0.12);

        discGroup.visible = ownerTransform.visible;
        discGroup.position.set(ownerTransform.x, ownerTransform.y, ownerTransform.z);
        discGroup.rotation.set(0, ownerTransform.rotationY, 0);
        discGroup.scale.setScalar(ownerTransform.scale);

        const discZOffset = -(COVER_THICKNESS / 2 + 0.035);
        discMesh.position.set(localSlideX, 0, discZOffset);
        discReflectionMesh.position.set(
          localSlideX,
          -(COVER_SIZE / 2 + REFLECTION_HEIGHT / 2 + REFLECTION_GAP),
          discZOffset,
        );

        const realismVal = settings.discSpinStyle === "realistic" ? 1 : 0;
        const spinBlurVal = computeDiscSpinBlur(
          discState.angularVelocity,
          resolvedDiscType,
          settings.discSpinStyle,
        );

        discMesh.material.uniforms.uMode.value = modeVal;
        discMesh.material.uniforms.uRotation.value = discState.rotationRad;
        discMesh.material.uniforms.uAlpha.value = alpha;
        discMesh.material.uniforms.uRealism.value = realismVal;
        discMesh.material.uniforms.uSpinBlur.value = spinBlurVal;

        discReflectionMesh.material.uniforms.uMode.value = modeVal;
        discReflectionMesh.material.uniforms.uRotation.value = discState.rotationRad;
        discReflectionMesh.material.uniforms.uOpacity.value = reflectionOpacity;
        discReflectionMesh.material.uniforms.uRealism.value = realismVal;
        discReflectionMesh.material.uniforms.uSpinBlur.value = spinBlurVal;
        discReflectionMesh.material.uniforms.uClipLeftUv.value = computeDiscReflectionClipUv(
          localSlideX,
          COVER_SIZE,
          DISC_SIZE,
        );
      } else {
        discGroup.visible = false;
      }
    }
  }

  function resize(): void {
    if (!containerEl || !renderer || !camera) return;
    const width = Math.max(1, containerEl.clientWidth);
    const height = Math.max(1, containerEl.clientHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    renderer.setSize(width, height, false);
  }

  function animate(now: number): void {
    if (isDisposed) return;
    rafId = requestAnimationFrame(animate);

    const dtSeconds = lastFrameTime ? (now - lastFrameTime) / 1000 : 1 / 60;
    lastFrameTime = now;

    options.stepPhysics(dtSeconds);
    syncSlotsAndCamera(dtSeconds);

    if (renderer && scene && camera && !contextLost.value) {
      renderer.render(scene, camera);
    }
  }

  function mount(element: HTMLElement): void {
    isDisposed = false;
    containerEl = element;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      webglAvailable.value = false;
      return;
    }

    webglAvailable.value = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.className = "block h-full w-full touch-none select-none";
    renderer.domElement.addEventListener("webglcontextlost", handleContextLost, false);
    renderer.domElement.addEventListener("webglcontextrestored", handleContextRestored, false);
    containerEl.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    const initialZ = computeResponsiveCameraZ({
      aspect: 16 / 9,
      fovDeg: CAMERA_FOV,
      centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
      centerScale: DEFAULT_LAYOUT_CONFIG.centerScale,
      coverSize: COVER_SIZE,
    });
    camera = new THREE.PerspectiveCamera(CAMERA_FOV, 16 / 9, 0.1, 40);
    camera.position.set(
      0,
      computeStageCameraY({
        cameraZ: initialZ,
        centerZ: DEFAULT_LAYOUT_CONFIG.centerZ,
        fovDeg: CAMERA_FOV,
      }),
      initialZ,
    );

    coverGeometry = new THREE.BoxGeometry(COVER_SIZE, COVER_SIZE, COVER_THICKNESS);
    reflectionGeometry = new THREE.PlaneGeometry(COVER_SIZE, REFLECTION_HEIGHT);
    discGeometry = new THREE.PlaneGeometry(DISC_SIZE, DISC_SIZE);
    discReflectionGeometry = new THREE.PlaneGeometry(DISC_SIZE, REFLECTION_HEIGHT);
    placeholderTexture = createPlaceholderTexture();

    buildSlotPool();
    resize();

    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(containerEl);

    lastFrameTime = 0;
    rafId = requestAnimationFrame(animate);
  }

  function pickCoverIndex(clientX: number, clientY: number): number | null {
    if (!renderer || !camera) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(pointerNdc, camera);
    const meshes = slots.filter((slot) => slot.group.visible).map((slot) => slot.coverMesh);
    const hits = raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return null;

    const index = hits[0].object.userData.albumIndex;
    return typeof index === "number" ? index : null;
  }

  function unmount(): void {
    isDisposed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    resizeObserver?.disconnect();
    resizeObserver = null;

    for (const slot of slots) {
      slot.coverMaterial.dispose();
      slot.spineMaterial.dispose();
      slot.reflectionMesh.material.dispose();
    }
    slots.length = 0;

    coverGeometry?.dispose();
    coverGeometry = null;
    reflectionGeometry?.dispose();
    reflectionGeometry = null;
    discMesh?.material.dispose();
    discMesh = null;
    discReflectionMesh?.material.dispose();
    discReflectionMesh = null;
    discGroup = null;
    discGeometry?.dispose();
    discGeometry = null;
    discReflectionGeometry?.dispose();
    discReflectionGeometry = null;
    placeholderTexture?.dispose();
    placeholderTexture = null;

    for (const [, entry] of textureCache) {
      entry.texture.dispose();
    }
    textureCache.clear();
    for (const [, entry] of discArtCache) {
      entry.texture.dispose();
    }
    discArtCache.clear();
    inflightLoads.clear();
    inflightDiscArtLoads.clear();
    activeDiscAlbumUri = "";
    activeDiscArtUrl = "";
    anchoredDiscAlbumIndex = -1;

    if (renderer) {
      renderer.domElement.removeEventListener("webglcontextlost", handleContextLost);
      renderer.domElement.removeEventListener("webglcontextrestored", handleContextRestored);
      renderer.dispose();
      renderer.domElement.remove();
      renderer = null;
    }

    scene = null;
    camera = null;
    containerEl = null;
  }

  return {
    webglAvailable,
    contextLost,
    mount,
    unmount,
    pickCoverIndex,
  };
}
