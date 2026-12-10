import { computed, ref, watch, type Ref, type WatchStopHandle } from "vue";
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
  type CoverTransform,
} from "@/helpers/coverflow/layout";
import {
  compileShaderProgram,
  createCoverBoxVaos,
  createUnitQuadVao,
  disposeMeshVao,
  mat4LookAt,
  mat4Multiply,
  mat4Perspective,
  mat4TransformY,
  pickCoverByRay,
  uploadSrgbTexture,
  type CompiledProgram,
  type PickableCover,
  type SceneCamera,
  type StaticMeshVao,
} from "@/helpers/coverflow/webglScene";
import { api } from "@/plugins/api";
import type { Album, Track } from "@/plugins/api/interfaces";
import { settings } from "@/plugins/settings";
import { activePlayer, activePlayerQueue } from "@/plugins/store";

interface TextureCacheEntry {
  texture: WebGLTexture;
  lastUsed: number;
}

interface VisibleCoverDraw extends PickableCover {
  transform: CoverTransform;
  texture: WebGLTexture;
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
const REFLECTION_Y_OFFSET = -(COVER_SIZE / 2 + REFLECTION_HEIGHT / 2 + REFLECTION_GAP);
const MAX_TEXTURE_CACHE = 48;
const MAX_DISC_ART_CACHE = 24;
const MAX_PIXEL_RATIO = 2;
const MAX_FRAME_DT_SECONDS = 0.05;
const INSPECT_LERP_SPEED = 7.5;
const STANDBY_LERP_SPEED = 2.6;
const CAMERA_FOV = 40;
const CAMERA_NEAR = 0.1;
const CAMERA_FAR = 40;

const SHARED_VERTEX_SHADER = `
  attribute vec3 position;
  attribute vec2 uv;
  uniform mat4 projectionMatrix;
  uniform mat4 modelViewMatrix;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * Opaque album sleeve shader with 9-tap optical blur and luminance dimming.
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
    float d2 = blurAmount * 0.032 * 0.7071;

    vec4 acc = texture2D(tex, uv) * 0.24;
    acc += texture2D(tex, clamp(uv + vec2(r1, 0.0), 0.002, 0.998)) * 0.12;
    acc += texture2D(tex, clamp(uv + vec2(-r1, 0.0), 0.002, 0.998)) * 0.12;
    acc += texture2D(tex, clamp(uv + vec2(0.0, r1), 0.002, 0.998)) * 0.12;
    acc += texture2D(tex, clamp(uv + vec2(0.0, -r1), 0.002, 0.998)) * 0.12;

    acc += texture2D(tex, clamp(uv + vec2(d2, d2), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(-d2, d2), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(d2, -d2), 0.002, 0.998)) * 0.07;
    acc += texture2D(tex, clamp(uv + vec2(-d2, -d2), 0.002, 0.998)) * 0.07;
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

/**
 * Shadowless frosted-floor cover reflection with 5-tap mipmapped blur (~62% fewer lookups).
 */
const REFLECTION_FRAGMENT_SHADER = `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uBlur;
  varying vec2 vUv;

  vec4 sampleFloorBlur(sampler2D tex, vec2 uv, float blurRadius) {
    float d = blurRadius * 0.75;
    vec4 acc = texture2D(tex, clamp(uv, 0.002, 0.998)) * 0.36;
    acc += texture2D(tex, clamp(uv + vec2(d, d), 0.002, 0.998)) * 0.16;
    acc += texture2D(tex, clamp(uv + vec2(-d, d), 0.002, 0.998)) * 0.16;
    acc += texture2D(tex, clamp(uv + vec2(d, -d), 0.002, 0.998)) * 0.16;
    acc += texture2D(tex, clamp(uv + vec2(-d, -d), 0.002, 0.998)) * 0.16;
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
    // Do not discard dark sleeve pixels so depth writes keep behind reflections occluded.
    gl_FragColor = vec4(tex.rgb * 0.72, alpha);
  }
`;

function createPlaceholderTexture(gl: WebGL2RenderingContext): WebGLTexture | null {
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
  return uploadSrgbTexture(gl, canvas, false, 1, null);
}

export function useCoverFlowScene(options: CoverFlowSceneOptions) {
  const webglAvailable = ref(true);
  const contextLost = ref(false);
  const layoutConfig = computed(() => buildLayoutConfigFromSettings(settings));

  let containerEl: HTMLElement | null = null;
  let canvasEl: HTMLCanvasElement | null = null;
  let gl: WebGL2RenderingContext | null = null;
  let anisoExt: EXT_texture_filter_anisotropic | null = null;
  let maxAnisotropy = 1;
  let resizeObserver: ResizeObserver | null = null;
  let rafId: number | null = null;
  let lastFrameTime = 0;

  let coverProgram: CompiledProgram | null = null;
  let spineProgram: CompiledProgram | null = null;
  let reflectionProgram: CompiledProgram | null = null;
  let discProgram: CompiledProgram | null = null;
  let discReflectionProgram: CompiledProgram | null = null;

  let coverFrontVao: StaticMeshVao | null = null;
  let coverSpineVao: StaticMeshVao | null = null;
  let unitQuadVao: StaticMeshVao | null = null;
  let placeholderTexture: WebGLTexture | null = null;

  const textureCache = new Map<string, TextureCacheEntry>();
  const discArtCache = new Map<string, TextureCacheEntry>();
  const inflightLoads = new Set<string>();
  const inflightDiscArtLoads = new Set<string>();
  const watchStops: WatchStopHandle[] = [];

  // Preallocated render/picking scratch buffers to keep steady-state frames allocation-free
  const projMatrix = new Float32Array(16);
  const viewMatrix = new Float32Array(16);
  const modelMatrix = new Float32Array(16);
  const modelViewMatrix = new Float32Array(16);
  const visibleCovers: VisibleCoverDraw[] = [];
  const reflectionSortOrder: VisibleCoverDraw[] = [];
  const currentCamera: SceneCamera = {
    fovDeg: CAMERA_FOV,
    aspect: 16 / 9,
    near: CAMERA_NEAR,
    far: CAMERA_FAR,
    eyeX: 0,
    eyeY: 0,
    eyeZ: 6.5,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
  };

  let inspectProgress = 0;
  let standbyProgress = 0;
  let discState: DiscPhysicsState = createInitialDiscState();
  let anchoredDiscAlbumIndex = -1;
  let currentLightRgb: RgbColor = { ...DEFAULT_AMBIENT_COLOR };
  let rimR = DEFAULT_AMBIENT_COLOR.r / 255;
  let rimG = DEFAULT_AMBIENT_COLOR.g / 255;
  let rimB = DEFAULT_AMBIENT_COLOR.b / 255;
  let isDisposed = false;

  function scheduleRender(): void {
    if (isDisposed || contextLost.value || !gl || rafId !== null) return;
    rafId = requestAnimationFrame(animate);
  }

  function evictOldestIfNeeded(cache: Map<string, TextureCacheEntry>, limit: number): void {
    while (cache.size > limit) {
      let oldestKey: string | null = null;
      let oldestTime = Infinity;
      for (const [key, entry] of cache) {
        if (entry.lastUsed < oldestTime) {
          oldestTime = entry.lastUsed;
          oldestKey = key;
        }
      }
      if (!oldestKey) break;
      const entry = cache.get(oldestKey);
      if (entry && gl) {
        gl.deleteTexture(entry.texture);
      }
      cache.delete(oldestKey);
    }
  }

  function requestDiscArtTexture(url: string): WebGLTexture | null {
    if (!url || !gl) return null;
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
      if (isDisposed || !gl || contextLost.value) return;

      const texture = uploadSrgbTexture(gl, img, true, maxAnisotropy, anisoExt);
      if (!texture) return;

      discArtCache.set(url, { texture, lastUsed: performance.now() });
      evictOldestIfNeeded(discArtCache, MAX_DISC_ART_CACHE);
      scheduleRender();
    };

    img.onerror = () => {
      inflightDiscArtLoads.delete(url);
    };

    img.src = url;
    return null;
  }

  function requestCoverTexture(album: Album): WebGLTexture | null {
    const cached = textureCache.get(album.uri);
    if (cached) {
      cached.lastUsed = performance.now();
      return cached.texture;
    }

    const url = getAlbumCoverUrl(album, api.baseUrl, 512);
    if (!url || inflightLoads.has(album.uri) || !gl) {
      return placeholderTexture;
    }

    inflightLoads.add(album.uri);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      inflightLoads.delete(album.uri);
      if (isDisposed || !gl || contextLost.value) return;

      const texture = uploadSrgbTexture(gl, img, true, maxAnisotropy, anisoExt);
      if (!texture) return;

      textureCache.set(album.uri, {
        texture,
        lastUsed: performance.now(),
      });
      evictOldestIfNeeded(textureCache, MAX_TEXTURE_CACHE);

      const extracted = extractAmbientColorFromImage(img);
      options.onColorExtracted(album.uri, extracted);
      scheduleRender();
    };

    img.onerror = () => {
      inflightLoads.delete(album.uri);
    };

    img.src = url;
    return placeholderTexture;
  }

  function disposeGlResources(): void {
    if (!gl) return;
    disposeMeshVao(gl, coverFrontVao);
    disposeMeshVao(gl, coverSpineVao);
    disposeMeshVao(gl, unitQuadVao);
    coverFrontVao = null;
    coverSpineVao = null;
    unitQuadVao = null;

    if (coverProgram) gl.deleteProgram(coverProgram.program);
    if (spineProgram) gl.deleteProgram(spineProgram.program);
    if (reflectionProgram) gl.deleteProgram(reflectionProgram.program);
    if (discProgram) gl.deleteProgram(discProgram.program);
    if (discReflectionProgram) gl.deleteProgram(discReflectionProgram.program);
    coverProgram = null;
    spineProgram = null;
    reflectionProgram = null;
    discProgram = null;
    discReflectionProgram = null;

    if (placeholderTexture) {
      gl.deleteTexture(placeholderTexture);
      placeholderTexture = null;
    }

    for (const [, entry] of textureCache) {
      gl.deleteTexture(entry.texture);
    }
    textureCache.clear();
    for (const [, entry] of discArtCache) {
      gl.deleteTexture(entry.texture);
    }
    discArtCache.clear();
  }

  function initGlResources(): boolean {
    if (!gl) return false;
    anisoExt =
      gl.getExtension("EXT_texture_filter_anisotropic") ||
      gl.getExtension("WEBKIT_EXT_texture_filter_anisotropic");
    maxAnisotropy = anisoExt
      ? Math.min(4, Number(gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) || 1)
      : 1;

    try {
      coverProgram = compileShaderProgram(gl, SHARED_VERTEX_SHADER, COVER_FRAGMENT_SHADER, [
        "uMap",
        "uBrightness",
        "uBlur",
        "uRimColor",
      ]);
      spineProgram = compileShaderProgram(gl, SHARED_VERTEX_SHADER, SPINE_FRAGMENT_SHADER, [
        "uMap",
        "uBrightness",
        "uRimColor",
      ]);
      reflectionProgram = compileShaderProgram(
        gl,
        SHARED_VERTEX_SHADER,
        REFLECTION_FRAGMENT_SHADER,
        ["uMap", "uOpacity", "uBlur"],
      );
      discProgram = compileShaderProgram(gl, DISC_VERTEX_SHADER, DISC_FRAGMENT_SHADER, [
        "uLabelMap",
        "uDiscArtMap",
        "uHasDiscArt",
        "uMode",
        "uRotation",
        "uRimColor",
        "uAlpha",
        "uRealism",
        "uSpinBlur",
      ]);
      discReflectionProgram = compileShaderProgram(
        gl,
        DISC_VERTEX_SHADER,
        DISC_REFLECTION_FRAGMENT_SHADER,
        [
          "uLabelMap",
          "uDiscArtMap",
          "uHasDiscArt",
          "uMode",
          "uRotation",
          "uRimColor",
          "uOpacity",
          "uRealism",
          "uSpinBlur",
          "uClipLeftUv",
        ],
      );
    } catch {
      disposeGlResources();
      return false;
    }

    const boxVaos = createCoverBoxVaos(
      gl,
      COVER_SIZE,
      COVER_THICKNESS,
      coverProgram.aPosition,
      coverProgram.aUv,
      spineProgram.aPosition,
      spineProgram.aUv,
    );
    coverFrontVao = boxVaos.front;
    coverSpineVao = boxVaos.spine;
    unitQuadVao = createUnitQuadVao(gl, reflectionProgram.aPosition, reflectionProgram.aUv);
    placeholderTexture = createPlaceholderTexture(gl);
    return Boolean(placeholderTexture);
  }

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    contextLost.value = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTime = 0;
  };

  const handleContextRestored = () => {
    contextLost.value = false;
    textureCache.clear();
    discArtCache.clear();
    inflightLoads.clear();
    inflightDiscArtLoads.clear();
    if (initGlResources()) {
      resize();
      scheduleRender();
    }
  };

  function bindTextureUnit(unit: number, texture: WebGLTexture | null): void {
    if (!gl || !texture) return;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
  }

  function stepAndRender(dtSeconds: number, physicsMoving: boolean): boolean {
    if (!gl || !coverProgram || !spineProgram || !reflectionProgram) return false;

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

    const inspectMoving = Math.abs(targetInspect - inspectProgress) > 0.0005;
    const standbyMoving = Math.abs(targetStandby - standbyProgress) > 0.0005;

    // Smoothly blend rim sheen color with active album ambient color
    const ambientTarget = options.ambientColor.value;
    const blendRate = options.reducedMotion.value ? 1 : 1 - Math.exp(-1.8 * dtSeconds);
    currentLightRgb = lerpRgb(currentLightRgb, ambientTarget, blendRate);
    const ambientDist = Math.max(
      Math.abs(currentLightRgb.r - ambientTarget.r),
      Math.abs(currentLightRgb.g - ambientTarget.g),
      Math.abs(currentLightRgb.b - ambientTarget.b),
    );
    const ambientMoving = !options.reducedMotion.value && ambientDist > 0.25;
    if (!ambientMoving) {
      currentLightRgb = { ...ambientTarget };
    }

    const activeGlowScale = settings.ambientGlowEnabled ? settings.ambientGlowIntensity / 100 : 0;
    const standbyGlowScale = settings.standbyAmbientOpacity / 100;
    const ambientLightFactor =
      activeGlowScale * (1 - standbyProgress + standbyProgress * standbyGlowScale);
    rimR = (currentLightRgb.r / 255) * ambientLightFactor;
    rimG = (currentLightRgb.g / 255) * ambientLightFactor;
    rimB = (currentLightRgb.b / 255) * ambientLightFactor;

    const list = options.albums.value;
    const scrollPos = options.scrollPosition.value;
    const activeConfig = layoutConfig.value;

    // Anchor disc strictly to the playing album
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

    const discMoving =
      Math.abs(discState.ejectProgress - discTarget.targetEject) > 0.0015 ||
      Math.abs(discState.angularVelocity) > 0.0005;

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

    // Camera framing
    const aspect = currentCamera.aspect || 1.6;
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
      currentCamera.eyeX = 0;
      currentCamera.eyeY = baseY - inspectProgress * 0.72;
      currentCamera.eyeZ = baseZ - inspectProgress * 0.4;
      currentCamera.targetX = 0;
      currentCamera.targetY = baseY - inspectProgress * 0.78;
      currentCamera.targetZ = 0;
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
      currentCamera.eyeX = inspectProgress * inspectFraming.cameraX;
      currentCamera.eyeY = activeY;
      currentCamera.eyeZ = activeZ;
      currentCamera.targetX = currentCamera.eyeX;
      currentCamera.targetY = activeY;
      currentCamera.targetZ = 0;
    }

    mat4Perspective(projMatrix, CAMERA_FOV, aspect, CAMERA_NEAR, CAMERA_FAR);
    mat4LookAt(
      viewMatrix,
      currentCamera.eyeX,
      currentCamera.eyeY,
      currentCamera.eyeZ,
      currentCamera.targetX,
      currentCamera.targetY,
      currentCamera.targetZ,
    );

    const { start, end } = computeVisibleWindow(scrollPos, list.length, activeConfig.visibleRadius);
    const activeRightClearance =
      isPlayingAlbumCentered && Math.abs(ownerDelta) < 0.6 ? discState.ejectProgress : 0;

    visibleCovers.length = 0;
    for (let idx = start; idx <= end; idx++) {
      const album = list[idx];
      const transform = computeCoverTransform(
        idx - scrollPos,
        inspectProgress,
        standbyProgress,
        activeConfig,
        activeRightClearance,
      );
      if (!transform.visible) continue;
      const tex = requestCoverTexture(album) ?? placeholderTexture;
      if (!tex) continue;
      visibleCovers.push({
        albumIndex: idx,
        x: transform.x,
        y: transform.y,
        z: transform.z,
        rotationY: transform.rotationY,
        scale: transform.scale,
        transform,
        texture: tex,
      });
    }

    // Clear framebuffer
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    // Pass 1: Opaque 3D album sleeves (5-face cardstock edge + artwork front face)
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    if (coverSpineVao) {
      gl.useProgram(spineProgram.program);
      gl.uniformMatrix4fv(spineProgram.uniforms.projectionMatrix, false, projMatrix);
      gl.uniform1i(spineProgram.uniforms.uMap, 0);
      gl.uniform3f(spineProgram.uniforms.uRimColor, rimR, rimG, rimB);
      gl.bindVertexArray(coverSpineVao.vao);

      for (let i = 0; i < visibleCovers.length; i++) {
        const c = visibleCovers[i];
        const t = c.transform;
        mat4TransformY(modelMatrix, t.x, t.y, t.z, t.rotationY, t.scale, t.scale, t.scale);
        mat4Multiply(modelViewMatrix, viewMatrix, modelMatrix);
        gl.uniformMatrix4fv(spineProgram.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniform1f(spineProgram.uniforms.uBrightness, t.brightness);
        bindTextureUnit(0, c.texture);
        gl.drawElements(gl.TRIANGLES, coverSpineVao.indexCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    if (coverFrontVao) {
      gl.useProgram(coverProgram.program);
      gl.uniformMatrix4fv(coverProgram.uniforms.projectionMatrix, false, projMatrix);
      gl.uniform1i(coverProgram.uniforms.uMap, 0);
      gl.uniform3f(coverProgram.uniforms.uRimColor, rimR, rimG, rimB);
      gl.bindVertexArray(coverFrontVao.vao);

      for (let i = 0; i < visibleCovers.length; i++) {
        const c = visibleCovers[i];
        const t = c.transform;
        mat4TransformY(modelMatrix, t.x, t.y, t.z, t.rotationY, t.scale, t.scale, t.scale);
        mat4Multiply(modelViewMatrix, viewMatrix, modelMatrix);
        gl.uniformMatrix4fv(coverProgram.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniform1f(coverProgram.uniforms.uBrightness, t.brightness);
        gl.uniform1f(coverProgram.uniforms.uBlur, t.blur);
        bindTextureUnit(0, c.texture);
        gl.drawElements(gl.TRIANGLES, coverFrontVao.indexCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    // Pass 2: Opaque-occluding floor reflections (front-to-back with depth writes so behind
    // reflections never bleed through front ones) + spinning disc
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(true);

    if (unitQuadVao) {
      const hasActiveDisc =
        Boolean(discProgram && discReflectionProgram) &&
        discState.ejectProgress > 0.01 &&
        Boolean(ownerAlbum) &&
        resolvedDiscType !== null;
      const ownerTransform = hasActiveDisc
        ? computeCoverTransform(
            ownerDelta,
            inspectProgress,
            standbyProgress,
            activeConfig,
            activeRightClearance,
          )
        : null;
      const drawDiscStage = Boolean(hasActiveDisc && ownerTransform?.visible);

      let discModeVal = 0;
      let discCoverTex: WebGLTexture | null = null;
      let discArtTex: WebGLTexture | null = null;
      let discHasArt = 0;
      let discSlideX = 0;
      let discAlpha = 0;
      let discReflectionOpacity = 0;
      let discRealismVal = 0;
      let discSpinBlurVal = 0;
      let worldDiscX = 0;
      let worldDiscZ = 0;

      if (drawDiscStage && ownerAlbum && ownerTransform && resolvedDiscType !== null) {
        discModeVal = resolvedDiscType === "cd" ? 1 : 0;
        discCoverTex = requestCoverTexture(ownerAlbum) ?? placeholderTexture;
        discArtTex = discUrl ? requestDiscArtTexture(discUrl) : null;
        discHasArt = discArtTex ? 1 : 0;
        discSlideX = computeDiscSlideOffsetX(
          discState.ejectProgress,
          standbyProgress,
          COVER_SIZE,
          inspectProgress,
        );
        discAlpha = Math.min(1, discState.ejectProgress * 3.5);
        discReflectionOpacity =
          discAlpha *
          ownerTransform.brightness *
          activeConfig.reflectionStrength *
          (0.9 - standbyProgress * 0.12);
        discRealismVal = settings.discSpinStyle === "realistic" ? 1 : 0;
        discSpinBlurVal = computeDiscSpinBlur(
          discState.angularVelocity,
          resolvedDiscType,
          settings.discSpinStyle,
        );

        const discZOffset = -(COVER_THICKNESS / 2 + 0.035);
        const cosY = Math.cos(ownerTransform.rotationY);
        const sinY = Math.sin(ownerTransform.rotationY);
        const sxLocal = discSlideX * ownerTransform.scale;
        const szLocal = discZOffset * ownerTransform.scale;
        worldDiscX = ownerTransform.x + sxLocal * cosY + szLocal * sinY;
        worldDiscZ = ownerTransform.z - sxLocal * sinY + szLocal * cosY;
      }

      const drawDiscReflection = () => {
        if (
          !gl ||
          !unitQuadVao ||
          !discReflectionProgram ||
          !drawDiscStage ||
          !ownerTransform ||
          discReflectionOpacity <= 0.003
        ) {
          return;
        }
        bindTextureUnit(0, discCoverTex);
        bindTextureUnit(1, discArtTex ?? placeholderTexture);
        gl.useProgram(discReflectionProgram.program);
        mat4TransformY(
          modelMatrix,
          worldDiscX,
          ownerTransform.y + REFLECTION_Y_OFFSET * ownerTransform.scale,
          worldDiscZ,
          ownerTransform.rotationY,
          DISC_SIZE * ownerTransform.scale,
          REFLECTION_HEIGHT * ownerTransform.scale,
          ownerTransform.scale,
        );
        mat4Multiply(modelViewMatrix, viewMatrix, modelMatrix);
        gl.uniformMatrix4fv(discReflectionProgram.uniforms.projectionMatrix, false, projMatrix);
        gl.uniformMatrix4fv(discReflectionProgram.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniform1i(discReflectionProgram.uniforms.uLabelMap, 0);
        gl.uniform1i(discReflectionProgram.uniforms.uDiscArtMap, 1);
        gl.uniform1f(discReflectionProgram.uniforms.uHasDiscArt, discHasArt);
        gl.uniform1f(discReflectionProgram.uniforms.uMode, discModeVal);
        gl.uniform1f(discReflectionProgram.uniforms.uRotation, discState.rotationRad);
        gl.uniform3f(discReflectionProgram.uniforms.uRimColor, rimR, rimG, rimB);
        gl.uniform1f(discReflectionProgram.uniforms.uOpacity, discReflectionOpacity);
        gl.uniform1f(discReflectionProgram.uniforms.uRealism, discRealismVal);
        gl.uniform1f(discReflectionProgram.uniforms.uSpinBlur, discSpinBlurVal);
        gl.uniform1f(
          discReflectionProgram.uniforms.uClipLeftUv,
          computeDiscReflectionClipUv(discSlideX, COVER_SIZE, DISC_SIZE),
        );
        gl.drawElements(gl.TRIANGLES, unitQuadVao.indexCount, gl.UNSIGNED_SHORT, 0);
      };

      reflectionSortOrder.length = visibleCovers.length;
      for (let i = 0; i < visibleCovers.length; i++) {
        reflectionSortOrder[i] = visibleCovers[i];
      }
      // Front-to-back order (closest z first) so each reflection writes depth and blocks objects behind
      reflectionSortOrder.sort((a, b) => b.z - a.z);

      gl.bindVertexArray(unitQuadVao.vao);
      let reflectionProgActive = false;
      let discReflectionDrawn = false;
      const shouldDrawDiscReflection = drawDiscStage && discReflectionOpacity > 0.003;

      for (let i = 0; i < reflectionSortOrder.length; i++) {
        const c = reflectionSortOrder[i];
        if (shouldDrawDiscReflection && !discReflectionDrawn && c.z < worldDiscZ) {
          drawDiscReflection();
          discReflectionDrawn = true;
          reflectionProgActive = false;
        }

        const t = c.transform;
        if (t.reflectionOpacity <= 0.003) continue;

        if (!reflectionProgActive) {
          gl.useProgram(reflectionProgram.program);
          gl.uniformMatrix4fv(reflectionProgram.uniforms.projectionMatrix, false, projMatrix);
          gl.uniform1i(reflectionProgram.uniforms.uMap, 0);
          reflectionProgActive = true;
        }

        mat4TransformY(
          modelMatrix,
          t.x,
          t.y + REFLECTION_Y_OFFSET * t.scale,
          t.z,
          t.rotationY,
          COVER_SIZE * t.scale,
          REFLECTION_HEIGHT * t.scale,
          t.scale,
        );
        mat4Multiply(modelViewMatrix, viewMatrix, modelMatrix);
        gl.uniformMatrix4fv(reflectionProgram.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniform1f(reflectionProgram.uniforms.uOpacity, t.reflectionOpacity);
        gl.uniform1f(reflectionProgram.uniforms.uBlur, t.blur);
        bindTextureUnit(0, c.texture);
        gl.drawElements(gl.TRIANGLES, unitQuadVao.indexCount, gl.UNSIGNED_SHORT, 0);
      }

      if (shouldDrawDiscReflection && !discReflectionDrawn) {
        drawDiscReflection();
      }

      // Active Vinyl / CD Disc above the floor (reads sleeve depth, does not write depth)
      gl.depthMask(false);
      if (discProgram && drawDiscStage && ownerTransform) {
        bindTextureUnit(0, discCoverTex);
        bindTextureUnit(1, discArtTex ?? placeholderTexture);
        gl.useProgram(discProgram.program);
        mat4TransformY(
          modelMatrix,
          worldDiscX,
          ownerTransform.y,
          worldDiscZ,
          ownerTransform.rotationY,
          DISC_SIZE * ownerTransform.scale,
          DISC_SIZE * ownerTransform.scale,
          ownerTransform.scale,
        );
        mat4Multiply(modelViewMatrix, viewMatrix, modelMatrix);
        gl.uniformMatrix4fv(discProgram.uniforms.projectionMatrix, false, projMatrix);
        gl.uniformMatrix4fv(discProgram.uniforms.modelViewMatrix, false, modelViewMatrix);
        gl.uniform1i(discProgram.uniforms.uLabelMap, 0);
        gl.uniform1i(discProgram.uniforms.uDiscArtMap, 1);
        gl.uniform1f(discProgram.uniforms.uHasDiscArt, discHasArt);
        gl.uniform1f(discProgram.uniforms.uMode, discModeVal);
        gl.uniform1f(discProgram.uniforms.uRotation, discState.rotationRad);
        gl.uniform3f(discProgram.uniforms.uRimColor, rimR, rimG, rimB);
        gl.uniform1f(discProgram.uniforms.uAlpha, discAlpha);
        gl.uniform1f(discProgram.uniforms.uRealism, discRealismVal);
        gl.uniform1f(discProgram.uniforms.uSpinBlur, discSpinBlurVal);
        gl.drawElements(gl.TRIANGLES, unitQuadVao.indexCount, gl.UNSIGNED_SHORT, 0);
      }
    }

    gl.bindVertexArray(null);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    return physicsMoving || inspectMoving || standbyMoving || ambientMoving || discMoving;
  }

  function resize(): void {
    if (!containerEl || !canvasEl || !gl) return;
    const width = Math.max(1, containerEl.clientWidth);
    const height = Math.max(1, containerEl.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
    canvasEl.width = Math.round(width * dpr);
    canvasEl.height = Math.round(height * dpr);
    currentCamera.aspect = width / height;
    gl.viewport(0, 0, canvasEl.width, canvasEl.height);
    scheduleRender();
  }

  function animate(now: number): void {
    rafId = null;
    if (isDisposed || contextLost.value || !gl) {
      lastFrameTime = 0;
      return;
    }

    const dtSeconds =
      lastFrameTime > 0
        ? Math.min(Math.max((now - lastFrameTime) / 1000, 0), MAX_FRAME_DT_SECONDS)
        : 1 / 60;
    lastFrameTime = now;

    const physicsMoving = options.stepPhysics(dtSeconds);
    const keepAnimating = stepAndRender(dtSeconds, physicsMoving);

    if (keepAnimating && !isDisposed && !contextLost.value) {
      rafId = requestAnimationFrame(animate);
    } else {
      lastFrameTime = 0;
    }
  }

  function registerWakeWatchers(): void {
    watchStops.push(
      watch(
        () => [
          options.scrollPosition.value,
          options.albums.value.length,
          options.isInspecting.value,
          options.isStandby.value,
          options.isMobile.value,
          options.reducedMotion.value,
          layoutConfig.value,
          activePlayer.value?.playback_state,
          activePlayer.value?.current_media?.uri,
          activePlayerQueue.value?.current_item?.queue_item_id,
          settings.showDisc,
          settings.discMode,
          settings.discSpinStyle,
          settings.useDiscArt,
          settings.ambientGlowEnabled,
          settings.ambientGlowIntensity,
          settings.standbyAmbientOpacity,
        ],
        scheduleRender,
      ),
      watch(options.ambientColor, scheduleRender, { deep: true }),
    );
  }

  function mount(element: HTMLElement): void {
    isDisposed = false;
    containerEl = element;

    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full touch-none select-none";
    const context = canvas.getContext("webgl2", {
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      depth: true,
      stencil: false,
    });

    if (!context) {
      webglAvailable.value = false;
      return;
    }

    canvasEl = canvas;
    gl = context;
    if (!initGlResources()) {
      webglAvailable.value = false;
      gl = null;
      canvasEl = null;
      return;
    }

    webglAvailable.value = true;
    canvas.addEventListener("webglcontextlost", handleContextLost, false);
    canvas.addEventListener("webglcontextrestored", handleContextRestored, false);
    containerEl.appendChild(canvas);

    registerWakeWatchers();
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(containerEl);

    lastFrameTime = 0;
    resize();
  }

  function pickCoverIndex(clientX: number, clientY: number): number | null {
    if (!canvasEl || visibleCovers.length === 0) return null;
    const rect = canvasEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;

    return pickCoverByRay(ndcX, ndcY, currentCamera, visibleCovers, COVER_SIZE, COVER_THICKNESS);
  }

  function unmount(): void {
    isDisposed = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    lastFrameTime = 0;

    while (watchStops.length > 0) {
      watchStops.pop()?.();
    }

    resizeObserver?.disconnect();
    resizeObserver = null;

    disposeGlResources();
    inflightLoads.clear();
    inflightDiscArtLoads.clear();
    visibleCovers.length = 0;
    reflectionSortOrder.length = 0;
    anchoredDiscAlbumIndex = -1;

    if (canvasEl) {
      canvasEl.removeEventListener("webglcontextlost", handleContextLost);
      canvasEl.removeEventListener("webglcontextrestored", handleContextRestored);
      canvasEl.remove();
      canvasEl = null;
    }

    gl = null;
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
