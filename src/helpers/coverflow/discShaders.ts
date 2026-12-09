/**
 * GLSL shaders for the WebGL 3D Vinyl & Compact Disc meshes and their synchronized floor reflection.
 * Supports both calm ambient rotation and realistic physical rendering (33 1/3 RPM micro-eccentricity
 * & specular shimmer on vinyl; rotational angular motion blur & prismatic shimmer on high-speed CDs).
 */

export const DISC_VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SHARED_DISC_EVAL = `
  vec2 rotatePoint(vec2 p, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec2(p.x * c + p.y * s, -p.x * s + p.y * c);
  }

  vec4 sampleAngularBlur(sampler2D tex, vec2 p, float baseAngle, float spinBlur) {
    if (spinBlur < 0.02) {
      return texture2D(tex, clamp(rotatePoint(p, baseAngle) + 0.5, 0.002, 0.998));
    }
    float arc = spinBlur * 0.42;
    vec4 acc = texture2D(tex, clamp(rotatePoint(p, baseAngle) + 0.5, 0.002, 0.998)) * 0.28;
    acc += texture2D(tex, clamp(rotatePoint(p, baseAngle + arc * 0.45) + 0.5, 0.002, 0.998)) * 0.20;
    acc += texture2D(tex, clamp(rotatePoint(p, baseAngle - arc * 0.45) + 0.5, 0.002, 0.998)) * 0.20;
    acc += texture2D(tex, clamp(rotatePoint(p, baseAngle + arc) + 0.5, 0.002, 0.998)) * 0.16;
    acc += texture2D(tex, clamp(rotatePoint(p, baseAngle - arc) + 0.5, 0.002, 0.998)) * 0.16;
    return acc;
  }

  vec4 evaluateDisc(
    vec2 uv,
    float mode,
    float rotation,
    float hasDiscArt,
    vec3 rimColor,
    float realism,
    float spinBlur
  ) {
    vec2 p = uv - 0.5;
    float r = length(p);
    float outerMask = 1.0 - smoothstep(0.490, 0.500, r);
    if (outerMask <= 0.001) {
      return vec4(0.0);
    }

    float worldAngle = atan(p.y, p.x);

    if (mode < 0.5) {
      // === VINYL RECORD ===
      // Subtle organic pressing eccentricity in realistic mode so 33 1/3 RPM spin feels physical
      vec2 wobble = vec2(cos(rotation), sin(rotation)) * (0.0024 * realism);
      vec2 grooveP = p + wobble;
      float gr = length(grooveP);
      vec2 rotP = rotatePoint(grooveP, rotation);

      float holeMask = smoothstep(0.017, 0.023, r);
      float labelRadius = 0.172;
      float labelMask = 1.0 - smoothstep(labelRadius - 0.004, labelRadius + 0.004, gr);

      // Deep black vinyl with concentric microgrooves and track-gap bands
      float fineGrooves = sin(gr * 340.0) * 0.5 + 0.5;
      float mediumGrooves = sin(gr * 92.0) * 0.5 + 0.5;
      float trackBand1 = smoothstep(0.008, 0.0, abs(gr - 0.275));
      float trackBand2 = smoothstep(0.007, 0.0, abs(gr - 0.365));
      float trackBand3 = smoothstep(0.007, 0.0, abs(gr - 0.445));
      float grooveRegion = smoothstep(labelRadius + 0.028, labelRadius + 0.042, gr) * (1.0 - smoothstep(0.472, 0.486, gr));
      float grooveDepth = (0.35 + 0.65 * fineGrooves) * (0.7 + 0.3 * mediumGrooves) * grooveRegion;
      grooveDepth *= (1.0 - 0.65 * max(trackBand1, max(trackBand2, trackBand3)));

      // Fixed-studio anisotropic diagonal specular lobes + subtle organic shimmer in realistic mode
      float shimmer = 1.0 + realism * (0.16 * sin(rotation * 2.0 + gr * 24.0) + 0.08 * cos(rotation * 3.0 - worldAngle * 2.0));
      float lobePrimary = pow(abs(sin(worldAngle * 2.0 - 0.85)), 7.0) * shimmer;
      float lobeSecondary = pow(abs(sin(worldAngle * 2.0 + 0.65)), 11.0);
      float sheen = (lobePrimary * (0.24 + 0.06 * realism) + lobeSecondary * 0.09) * (0.45 + 0.55 * grooveDepth);
      float rimHighlight = smoothstep(0.482, 0.494, r) * (0.16 + 0.05 * realism);

      vec3 vinylColor = vec3(0.030, 0.033, 0.040);
      vinylColor += vec3(0.024) * grooveDepth;
      vinylColor += vec3(0.92, 0.95, 1.0) * sheen;
      vinylColor += rimColor * (lobePrimary * 0.20 + rimHighlight * 0.6);
      vinylColor += vec3(rimHighlight);

      // Center paper label (uses DISCART if available, otherwise album cover)
      vec2 labelUv = clamp(rotP * 2.55 + 0.5, 0.01, 0.99);
      vec3 labelSample = hasDiscArt > 0.5
        ? texture2D(uDiscArtMap, clamp(rotP * 2.35 + 0.5, 0.01, 0.99)).rgb
        : texture2D(uLabelMap, labelUv).rgb;
      float pressRing = smoothstep(0.004, 0.0, abs(gr - 0.062)) * 0.11;
      float labelEdgeShadow = smoothstep(labelRadius - 0.014, labelRadius, gr) * 0.22;
      vec3 labelColor = labelSample * 0.92 + vec3(pressRing) - vec3(labelEdgeShadow);

      vec3 finalRgb = mix(vinylColor, labelColor, labelMask);
      return vec4(finalRgb, outerMask * holeMask);
    }

    // === COMPACT DISC ===
    float holeMask = smoothstep(0.066, 0.074, r);
    float innerClampRing = 1.0 - smoothstep(0.142, 0.152, r);
    float mirrorBand = smoothstep(0.145, 0.154, r) * (1.0 - smoothstep(0.162, 0.172, r));

    // Fixed-angle prismatic iridescence, more lively and dancing when spinning in realistic mode
    float prismPhase = worldAngle * 3.0 + r * 8.0 + sin(rotation * 0.8) * 0.45 * realism;
    float prismLobe = pow(abs(sin(worldAngle * 2.0 - 0.72 + sin(rotation * 0.6) * 0.08 * realism)), 5.0);
    float prismSecondary = pow(abs(sin(worldAngle * 2.0 + 0.85)), 9.0);
    vec3 rainbow = 0.55 + 0.45 * cos(prismPhase + vec3(0.0, 2.094, 4.188));
    float outerEdge = smoothstep(0.482, 0.495, r);

    // Clear polycarbonate inner clamping hub
    vec3 clampColor = vec3(0.42, 0.45, 0.52) + rainbow * prismLobe * (0.22 + 0.14 * realism);
    float clampAlpha = 0.48;

    vec3 surfaceColor;
    float surfaceAlpha = 1.0;

    if (hasDiscArt > 0.5) {
      vec4 art = sampleAngularBlur(uDiscArtMap, p, rotation, spinBlur);
      vec3 metallicBase = vec3(0.68, 0.71, 0.76) + rainbow * prismLobe * (0.30 + 0.18 * realism);
      surfaceColor = mix(metallicBase, art.rgb, art.a);
      surfaceColor += (rainbow * prismLobe * (0.14 + 0.14 * realism) + vec3(0.12) * prismSecondary);
      surfaceColor += vec3(0.24) * outerEdge + vec3(0.32) * mirrorBand;
    } else {
      vec3 coverSample = sampleAngularBlur(uLabelMap, p, rotation, spinBlur).rgb;
      float microTrack = (sin(r * 240.0) * 0.5 + 0.5) * 0.04;
      vec3 silverBase = vec3(0.72, 0.75, 0.80) + vec3(microTrack) + rainbow * (prismLobe * (0.42 + 0.22 * realism) + prismSecondary * 0.18);
      silverBase += rimColor * 0.12;
      surfaceColor = mix(silverBase, coverSample * 0.94 + rainbow * prismLobe * (0.22 + 0.12 * realism), 0.64);
      surfaceColor += vec3(0.28) * outerEdge + vec3(0.38) * mirrorBand;
    }

    vec3 finalRgb = mix(surfaceColor, clampColor, innerClampRing);
    float finalAlpha = mix(surfaceAlpha, clampAlpha, innerClampRing) * outerMask * holeMask;
    return vec4(finalRgb, finalAlpha);
  }
`;

export const DISC_FRAGMENT_SHADER = `
  uniform sampler2D uLabelMap;
  uniform sampler2D uDiscArtMap;
  uniform float uHasDiscArt;
  uniform float uMode;
  uniform float uRotation;
  uniform vec3 uRimColor;
  uniform float uAlpha;
  uniform float uRealism;
  uniform float uSpinBlur;
  varying vec2 vUv;

  ${SHARED_DISC_EVAL}

  void main() {
    vec4 disc = evaluateDisc(vUv, uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    float alpha = disc.a * uAlpha;
    if (alpha <= 0.005) discard;
    gl_FragColor = vec4(disc.rgb, alpha);
  }
`;

export const DISC_REFLECTION_FRAGMENT_SHADER = `
  uniform sampler2D uLabelMap;
  uniform sampler2D uDiscArtMap;
  uniform float uHasDiscArt;
  uniform float uMode;
  uniform float uRotation;
  uniform vec3 uRimColor;
  uniform float uOpacity;
  uniform float uRealism;
  uniform float uSpinBlur;
  varying vec2 vUv;

  ${SHARED_DISC_EVAL}

  void main() {
    vec2 sampleUv = vec2(vUv.x, 1.0 - (1.0 - vUv.y) * 0.64);
    vec4 disc = evaluateDisc(sampleUv, uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.95);
    float alpha = disc.a * fade * uOpacity;
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(disc.rgb * 0.82, alpha);
  }
`;
