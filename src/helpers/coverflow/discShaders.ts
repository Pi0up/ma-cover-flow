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
      // === PHOTOREALISTIC 12" VINYL RECORD ===
      // Subtle organic pressing eccentricity in realistic mode so 33 1/3 RPM spin feels physical
      vec2 wobble = vec2(cos(rotation), sin(rotation)) * (0.0020 * realism);
      vec2 grooveP = p + wobble;
      float gr = length(grooveP);
      vec2 rotP = rotatePoint(grooveP, rotation);

      float holeMask = smoothstep(0.016, 0.021, r);
      float labelRadius = 0.168;
      float labelMask = 1.0 - smoothstep(labelRadius - 0.003, labelRadius + 0.003, gr);

      // Authentic vinyl zones:
      // 1) Dead-wax (run-out) mirror-smooth glossy black PVC around center label (0.168..0.222)
      // 2) Finely etched microgroove playing surface (0.222..0.478)
      // 3) Smooth raised outer lead-in rim (0.478..0.496)
      float grooveZone =
        smoothstep(0.218, 0.226, gr) * (1.0 - smoothstep(0.476, 0.483, gr));

      // Crisp narrow glossy inter-track gap bands (silence between tracks)
      float gap1 = smoothstep(0.0042, 0.0008, abs(gr - 0.282));
      float gap2 = smoothstep(0.0038, 0.0008, abs(gr - 0.348));
      float gap3 = smoothstep(0.0040, 0.0008, abs(gr - 0.416));
      float trackGap = max(gap1, max(gap2, gap3));

      // Hair-fine multi-frequency concentric microgrooves (no chunky bands)
      float microA = sin(gr * 1380.0) * 0.5 + 0.5;
      float microB = sin(gr * 2180.0 + 1.3) * 0.5 + 0.5;
      float microC = sin(gr * 790.0 + 2.1) * 0.5 + 0.5;
      // Organic musical-passage density modulation along radius (louder vs quieter passages)
      float passageDynamics =
        0.52 +
        0.26 * sin(gr * 68.0 + 0.4) +
        0.14 * sin(gr * 173.0 + 1.9) +
        0.08 * cos(gr * 310.0);

      float microTexture = (microA * 0.52 + microB * 0.30 + microC * 0.18) * passageDynamics;
      float etchedGrooves = grooveZone * (1.0 - trackGap * 0.92) * microTexture;

      // Single whisper-thin spiral lead-out groove inside the glossy dead-wax area
      float deadWaxZone = smoothstep(labelRadius + 0.006, labelRadius + 0.012, gr) * (1.0 - smoothstep(0.214, 0.222, gr));
      float spiralDist = abs(fract((gr - labelRadius) * 28.0 + (worldAngle + rotation) / 6.2831853) - 0.5);
      float runoutTrace = deadWaxZone * smoothstep(0.045, 0.0, spiralDist) * 0.14;

      // Authentic hourglass / bowtie anisotropic specular reflection across radial microgrooves
      float shimmer =
        1.0 +
        realism * (0.12 * sin(rotation * 2.0 + gr * 46.0) + 0.06 * cos(rotation * 3.0 - worldAngle * 2.0));
      float bowtieBroad = pow(abs(sin(worldAngle * 2.0 - 0.78)), 5.0) * shimmer;
      float bowtieCore = pow(abs(sin(worldAngle * 2.0 - 0.78)), 18.0) * shimmer;
      float bowtieCounter = pow(abs(sin(worldAngle * 2.0 + 0.72)), 14.0);

      // Grooved area catches bright crisp hairline specular; dead-wax & gaps stay deep glossy piano black
      float radialSheenWeight = 0.22 + 0.78 * etchedGrooves;
      float specularHighlight =
        (bowtieBroad * 0.15 + bowtieCore * 0.24 + bowtieCounter * 0.07) *
        (grooveZone * radialSheenWeight + deadWaxZone * 0.14 + trackGap * grooveZone * 0.10);

      // Subtle glossy raised outer bead rim & micro-groove edge glint
      float outerBead = smoothstep(0.480, 0.491, r) * (1.0 - smoothstep(0.492, 0.498, r));
      float outerRimGlint = outerBead * (0.14 + 0.22 * bowtieBroad);

      // Deep jet-black PVC vinyl base with razor-fine specular etchings
      vec3 vinylColor = vec3(0.018, 0.020, 0.025);
      vinylColor += vec3(0.022, 0.024, 0.029) * etchedGrooves;
      vinylColor += vec3(0.012) * runoutTrace;
      vinylColor += vec3(0.92, 0.95, 1.0) * specularHighlight;
      vinylColor += rimColor * (bowtieBroad * (0.08 + 0.14 * etchedGrooves) + outerRimGlint * 0.55);
      vinylColor += vec3(0.85, 0.90, 1.0) * outerRimGlint;

      // Center pressed paper label (uses DISCART if available, otherwise album cover)
      vec2 labelUv = clamp(rotP * 2.60 + 0.5, 0.01, 0.99);
      vec3 labelSample = hasDiscArt > 0.5
        ? texture2D(uDiscArtMap, clamp(rotP * 2.40 + 0.5, 0.01, 0.99)).rgb
        : texture2D(uLabelMap, labelUv).rgb;
      float pressRing = smoothstep(0.0035, 0.0, abs(gr - 0.060)) * 0.12;
      float spindleShadow = (1.0 - smoothstep(0.021, 0.032, r)) * 0.22;
      float labelEdgeShadow = smoothstep(labelRadius - 0.010, labelRadius, gr) * 0.26;
      vec3 labelColor = labelSample * 0.90 + vec3(pressRing) - vec3(labelEdgeShadow + spindleShadow);

      vec3 finalRgb = mix(vinylColor, labelColor, labelMask);
      return vec4(finalRgb, outerMask * holeMask);
    }

    // === COMPACT DISC ===
    float holeMask = smoothstep(0.066, 0.074, r);
    float innerClampRing = 1.0 - smoothstep(0.142, 0.152, r);
    float mirrorBand = smoothstep(0.145, 0.154, r) * (1.0 - smoothstep(0.162, 0.172, r));

    // Fixed-angle prismatic iridescence, gently shifting as the disc turns in calm mode and livelier in realistic mode
    float spinPhase = rotation * (0.45 + 0.55 * realism);
    float prismPhase = worldAngle * 3.0 + r * 11.0 + spinPhase;
    float prismLobe = pow(abs(sin(worldAngle * 2.0 - 0.72 + sin(rotation * 0.7) * (0.06 + 0.08 * realism))), 4.5);
    float prismSecondary = pow(abs(sin(worldAngle * 2.0 + 0.85 - sin(rotation * 0.5) * (0.04 + 0.06 * realism))), 7.5);
    vec3 rainbow = 0.50 + 0.50 * cos(prismPhase + vec3(0.0, 2.094, 4.188));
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
      // Pure metallic silver optical Compact Disc with alias-free concentric data striations,
      // vibrant multicolor diffraction lobes, and crisp rotating optical sheen in both Calm and Realistic modes
      float dataZone = smoothstep(0.175, 0.188, r) * (1.0 - smoothstep(0.456, 0.468, r));
      float microTrackA = (sin(r * 240.0) * 0.5 + 0.5) * 0.045 * dataZone;
      float microTrackB = (sin(r * 480.0 + 1.1) * 0.5 + 0.5) * 0.025 * dataZone;
      float dataBoundaryRing = smoothstep(0.004, 0.0, abs(r - 0.460)) * 0.12;
      float innerStackRing = smoothstep(0.0035, 0.0, abs(r - 0.182)) * 0.14;

      float phaseAngle = worldAngle + rotation;
      float spinAtten = 1.0 - spinBlur * 0.55;
      float rotBrushed = sin(phaseAngle * 2.0 + r * 8.0) * 0.085 * dataZone * spinAtten;
      float rotSector = sin(phaseAngle * 6.0 - r * 14.0) * 0.045 * dataZone * (1.0 - spinBlur * 0.65);

      float matrixBand = smoothstep(0.006, 0.0, abs(r - 0.160));
      float matrixTicks = smoothstep(0.35, 0.85, sin(phaseAngle * 14.0)) * smoothstep(0.1, 0.6, sin(phaseAngle * 2.0));
      float matrixMark = matrixBand * matrixTicks * 0.24 * (1.0 - spinBlur * 0.70);

      float conicalPrism = pow(
        abs(sin(worldAngle * 2.0 - 0.72 + sin(rotation * 0.6) * (0.05 + 0.07 * realism))),
        3.5
      );
      float sharpPrismCore = pow(abs(sin(worldAngle * 2.0 - 0.72)), 12.0);
      vec3 spectrum = 0.50 + 0.50 * cos(prismPhase * 1.15 + r * 14.0 + vec3(0.0, 2.094, 4.188));

      vec3 silverBase =
        vec3(0.46, 0.49, 0.55) + vec3(microTrackA + microTrackB + rotBrushed + rotSector);
      silverBase +=
        spectrum *
        (conicalPrism * (0.48 + 0.16 * realism) + prismSecondary * 0.30 + sharpPrismCore * 0.22) *
        (0.35 + 0.65 * dataZone);
      silverBase += vec3(0.90, 0.94, 1.0) * (prismSecondary * 0.16 + sharpPrismCore * 0.18);
      silverBase += rimColor * (0.08 + conicalPrism * 0.12);
      silverBase +=
        vec3(0.24) * outerEdge +
        vec3(0.34) * mirrorBand +
        vec3(dataBoundaryRing + innerStackRing + matrixMark);
      surfaceColor = silverBase;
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
  uniform float uClipLeftUv;
  varying vec2 vUv;

  ${SHARED_DISC_EVAL}

  void main() {
    // Strictly clip away the portion of the disc reflection hidden behind the album cover
    float sleeveOccMask = smoothstep(uClipLeftUv - 0.003, uClipLeftUv + 0.003, vUv.x);
    if (sleeveOccMask <= 0.004) discard;

    // True vertical mirror across the cover bottom edge (y = -COVER_SIZE / 2)
    vec2 mirrorUv = vec2(vUv.x, (1.0 - vUv.y) * 0.6699 - 0.0263);

    // Soft frosted-floor blur matching the album cover reflection without dark edge fringing
    float rBlur = 0.013 + (1.0 - vUv.y) * 0.014;
    float d = rBlur * 0.7071;

    vec4 s0 = evaluateDisc(mirrorUv, uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    vec4 s1 = evaluateDisc(mirrorUv + vec2(d, d), uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    vec4 s2 = evaluateDisc(mirrorUv + vec2(-d, d), uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    vec4 s3 = evaluateDisc(mirrorUv + vec2(d, -d), uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);
    vec4 s4 = evaluateDisc(mirrorUv + vec2(-d, -d), uMode, uRotation, uHasDiscArt, uRimColor, uRealism, uSpinBlur);

    vec3 premulRgb =
      s0.rgb * s0.a * 0.36 +
      (s1.rgb * s1.a + s2.rgb * s2.a + s3.rgb * s3.a + s4.rgb * s4.a) * 0.16;
    float blurredAlpha = s0.a * 0.36 + (s1.a + s2.a + s3.a + s4.a) * 0.16;
    if (blurredAlpha <= 0.004) discard;
    vec3 discRgb = premulRgb / blurredAlpha;

    // Balanced shadowless floor reflection matching the album sleeve reflection
    float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.65);
    float lightEnergy = max(discRgb.r, max(discRgb.g, discRgb.b));
    float shadowlessMask = smoothstep(0.015, 0.12, lightEnergy);
    float alpha = blurredAlpha * sleeveOccMask * fade * uOpacity * shadowlessMask;
    if (alpha <= 0.003) discard;
    gl_FragColor = vec4(discRgb * 0.72, alpha);
  }
`;
