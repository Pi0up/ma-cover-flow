# Changelog

## 0.10.16

- Eliminated browser-generated `li::marker` pseudo-elements in the tracklist by forcing `display: block` and scoped `list-style: none` / `::marker { content: none; display: none }` on `CoverFlowTrackPanel.vue` list items.

## 0.10.15

- Fixed stray tiny white dots at the start of tracklist rows caused by browser default `<ol>` `::marker` numbers/periods when Tailwind Preflight is disabled (`m-0 list-none p-0` in `CoverFlowTrackPanel.vue`).

## 0.10.14

- Enabled **Realistic** disc rotation mode by default (`discSpinStyle = "realistic"`).
- Added an explicit **Show playing disc** toggle switch (`showDisc`) in settings so users can turn off the emerging Vinyl/CD disc without losing their preferred format (`Auto / Vinyl / CD`).

## 0.10.13

- Optically raised and centered the 3D cover row (`computeStageCameraY`) so sleeves sit evenly balanced between the fixed top app bar and the floating bottom player controls instead of riding low.

## 0.10.12

- Applied tuned optical CD shader values (`discShaders.ts`, `disc.ts`): seamless `2π`-periodic rotation with zero loop seam, focused conical rainbow rays instead of full-disc iridescence, ultra-subtle striations, `0.45` slide-out ratio, and refined `20%` / `0.008` blur / `0.03` floating floor reflections.
- Applied tuned Cover Flow geometry (`layout.ts`, `useCoverFlowScene.ts`, `useCoverFlowPhysics.ts`): subtle `0.02` sleeve thickness, `60°` default tilt, `1.5` center offset, `0.71` side spacing, and silky `rotPower = 2.8` / `hermiteBoost = 0.92` / `SNAP_STIFFNESS = 11` transitions.

## 0.10.11

- Reworked the cover transition curve into a continuous C1 cubic Hermite spline (`layout.ts`) with smoother snap damping (`useCoverFlowPhysics.ts`) so sleeves stay closer together without stalling, jerking, or overlapping.
- Upgraded cover geometry to 3D sleeves with realistic thickness (`0.055` unit `BoxGeometry`) and a subtle artwork-tinted spine shader (`SPINE_FRAGMENT_SHADER`).

## 0.10.10

- Moved active album metadata (album title, artist/year, playing track in standby, and compact Play / Tracklist icon buttons) into the center of the fixed top app bar (`CoverFlowHudTop.vue`), freeing the entire 3D stage below for unobstructed cover browsing.
- Sized the WebGL Cover Flow stage to span between the fixed top app bar and the bottom of the page while keeping the bottom scrubber and Now Playing module floating over the stage.
- Made cover height responsive to available stage height (`computeResponsiveCameraZ`) across desktop, widescreen, and mobile portrait viewports.

## 0.10.9

- Enhanced the fallback Compact Disc shader (`discShaders.ts`) with alias-free concentric striations, richer multicolor prismatic diffraction, and clearly visible rotation cues in both Calm and Realistic spin modes.
- Reworked cover transition curves in `layout.ts` so neighboring sleeves rotate and separate cleanly without intersecting or clipping through each other during slow scrolls.
- Centered the inspected album sleeve (and protruding spinning disc when visible) inside the available left viewport space while the side tracklist panel is open.
- Aligned the volume mute icon and range slider vertically in `CoverFlowNowPlayingPill.vue`.

## 0.10.8

- Restored the realistic metallic silver striated optical Compact Disc fallback (with micro-etched concentric data tracks and prismatic diffraction iridescence) when no `DISCART` image exists, removing the flat solid-color surface.

## 0.10.7

- Centered the 3D WebGL cover line vertically on the stage (`BASE_CAMERA_Y = 0`, `BASE_CAMERA_Z = 6.5`, neutral look-at Y).
- Moved the album caption (track title, album, artist/year, and Play / Show tracks actions) into the dark upper space above the centered cover so text and buttons stay legible over bright or white album covers.

## 0.10.6

- Replaced abrupt CSS `radial-gradient` swaps with smooth frame-interpolated exponential RGB crossfades (`useCoverFlowAmbient.ts`), holding the active ambient color while incoming album covers load so the cinema backdrop glides organically between colors without snapping or flashing.

## 0.10.5

- Added a subtle floating gap (`REFLECTION_GAP = 0.055`) between album covers / spinning discs and their mirrored floor reflection so covers gently hover above the reflective stage.

## 0.10.4

- Rebalanced floor reflection luminance (`0.72`), vertical fade (`pow(..., 1.65)`), and dark-tone mask (`smoothstep(0.015, 0.12, ...)`) so reflections read clearly across the full 0–100% intensity slider while remaining softly blurred, dimmer than the cover, and free of drop shadows.

## 0.10.3

- Fixed the floor reflection shader on both album covers and spinning discs to apply a true vertical mirror flip, progressive frosted-floor blur, lower luminance, and shadowless alpha blending with zero drop shadow or dark seam.

## 0.10.2

- Kept the playing Vinyl / CD disc out and spinning beside the album cover while the side tracklist panel is open (with clean panel clearance).
- Fixed clicking anywhere on the cover area while the tracklist panel is open so it reliably closes the tracklist instead of prematurely closing on pointerdown and reopening on pointerup.

## 0.10.1

- Styled the fallback CD surface (when no `DISCART` artwork exists) with a clean solid satin color extracted from the album cover, framed by the metallic polycarbonate mirror ring and outer rim.

## 0.10.0

- Added Fullscreen mode toggle button in the top HUD and keyboard shortcut (`F`) with graceful fallback feedback.

## 0.9.1

- Improved CD fallback rendering when no `DISCART` image exists: renders a pure metallic silver optical Compact Disc with rainbow diffraction iridescence instead of stretching the album cover onto the spinning disc.

## 0.9.0

- First Home Assistant Add-on release with native **Ingress** support, sidebar panel (`Cover Flow`), and built-in Nginx reverse proxy for `/ws` and `/imageproxy` (zero CORS issues on WebGL textures).
- Multi-arch container image (`linux/amd64`, `linux/arm64`) published to `ghcr.io/pi0up/ma-cover-flow`.
- Includes full WebGL 3D Cover Flow, photorealistic spinning Vinyl / CD disc with `Auto` format detection & `DISCART` support, Ambient Standby mode, audiophile track progress hairline, and `/settings`.
