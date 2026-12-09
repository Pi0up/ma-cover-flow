# Changelog

All notable changes to `ma-cover-flow` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.10.16] - 2026-12-09

### Fixed
- Explicitly switched tracklist `<li>` items to `display: block` (`block list-none`) with scoped `::marker { content: none; display: none }` rules in `CoverFlowTrackPanel.vue` so the browser never generates a `li::marker` pseudo-element.

## [0.10.15] - 2026-12-09

### Fixed
- Added explicit `list-none m-0 p-0` classes to the `<ol>` list inside `CoverFlowTrackPanel.vue` so Music Assistant's global CSS (which omits Tailwind Preflight) never renders clipped native `::marker` periods (appearing as tiny white dots) at the start of tracklist rows.

## [0.10.14] - 2026-12-09

### Changed
- Enabled Realistic disc rotation mode by default (`discSpinStyle = "realistic"`) across standalone settings, Music Assistant frontend plugin defaults, and server plugin defaults (`cover_flow/__init__.py`).
- Added an explicit **Show playing disc** (`showDisc` / `show_disc`) toggle switch in the Visuals settings section (preserving the user's `Auto / Vinyl / CD` selection when toggling the disc off and on, with backward compatibility for legacy `discMode = "off"`).

## [0.10.13] - 2026-12-09

### Fixed
- Added optical vertical camera centering (`computeStageCameraY` in `layout.ts` and `useCoverFlowScene.ts`) compensating for the top app bar height and bottom floating player/scrubber stack so the 3D cover line sits cleanly centered on screen in browsing, inspect, and Ambient Standby modes.

## [0.10.12] - 2026-12-09

### Changed
- Applied tuned optical CD shader parameters (`discShaders.ts`): strictly `2π`-periodic harmonic rotation (eliminating end-of-revolution loops), localized conical rainbow diffraction rays (`raySharpness = 13.5`, `rayAngle = 0.39`, `spectrumSpread = 4.5`, `rayIntensity = 0.23`, `raySecondary = 0.15`), ultra-fine concentric striations (`300.0` freq at `0.008` contrast), `0.45` disc slide-out (`DISC_ACTIVE_EJECT_RATIO`), and balanced floor reflection blur/gap/opacity (`0.008`, `0.03`, `20%`).
- Refined Cover Flow 3D layout & kinematics (`layout.ts`, `useCoverFlowScene.ts`, `useCoverFlowPhysics.ts`, `settings.ts`, and `cover_flow/__init__.py`) to `coverThickness = 0.02`, `centerOffset = 1.5`, `sideSpacing = 0.71`, `sideAngleDeg = 60`, `sideDepth = -1.1`, `rotPower = 2.8`, `hermiteBoost = 0.92`, and `SNAP_STIFFNESS = 11`.

## [0.10.11] - 2026-12-09

### Changed
- Reworked cover transition kinematics (`computeCoverTransform` in `layout.ts`) to use a continuous C1 cubic Hermite spline matching `sideSpacing` velocity at `|delta| = 1` with cubic ease-out rotation, keeping sleeves tightly spaced and silky smooth without mid-transition stalls or jerks.
- Softened `SNAP_STIFFNESS` (`14` → `10` in `useCoverFlowPhysics.ts`) for smoother step glides between albums.
- Added realistic 3D sleeve thickness (`COVER_THICKNESS = 0.055`, `BoxGeometry` with a dedicated cardstock/bevel `SPINE_FRAGMENT_SHADER` in `useCoverFlowScene.ts`) and verified non-intersection across all density/tilt presets in `layout.test.ts`.

## [0.10.10] - 2026-12-09

### Changed
- Moved active album metadata (track title in standby, album title, artist/year, and compact Play / Tracklist actions) directly into the center of the fixed top app bar (`CoverFlowHudTop.vue`) so the stage below is 100% dedicated to the 3D covers and their reflection without overlapping light sleeves.
- Made the WebGL stage fill the exact vertical space between the fixed top app bar and the bottom of the viewport (`min-h-0 flex-1` in `CoverFlowView.vue`) while keeping the bottom scrubber and player pill floating cleanly over the lower stage.
- Scaled cover height dynamically with stage height (`computeResponsiveCameraZ` in `layout.ts` and `useCoverFlowScene.ts`), filling ~58% of stage height (~62% in Ambient Standby) with automatic horizontal fit clamping on portrait screens.

## [0.10.9] - 2026-12-09

### Fixed
- Enhanced the fallback optical Compact Disc shader (`discShaders.ts`) with alias-free concentric data striations, richer multicolor prismatic diffraction, and clear rotating optical surface cues in both Calm and Realistic spin modes (stopping cleanly when paused).
- Eliminated cover-to-cover geometry clipping during slow scrolling (`computeCoverTransform` in `layout.ts`) using concave horizontal separation, earlier rotation/recession curves, and a non-overlapping mid-transition clearance floor across all density and tilt presets.
- Centered the active cover—or combined cover plus protruding disc when visible—within the available left viewport region beside `CoverFlowTrackPanel` during tracklist inspect (`computeInspectCameraFraming` in `layout.ts` and `useCoverFlowScene.ts`).
- Fixed vertical baseline misalignment between the volume mute icon button and the range slider in `CoverFlowNowPlayingPill.vue`.

## [0.10.8] - 2026-12-09

### Changed
- Removed the cover-derived solid-color CD surface fallback (`uDiscColor`) in `src/helpers/coverflow/discShaders.ts` and `src/composables/coverflow/useCoverFlowScene.ts`, restoring the realistic metallic silver striated optical Compact Disc with micro-etched concentric data tracks and conical rainbow prism diffraction when no `DISCART` artwork exists.

## [0.10.7] - 2026-12-09

### Changed
- Centered the 3D cover line vertically on the screen (`BASE_CAMERA_Y = 0`, `BASE_CAMERA_Z = 6.5`, `lookAt` Y `0` in `useCoverFlowScene.ts`) for balanced breathing room above and below in both browsing and standby modes.
- Moved `CoverFlowAlbumCaption.vue` to the upper area above the centered cover (`top-12 sm:top-14` normal / `top-8 sm:top-10` standby, `mt-2.5` actions) so album metadata and buttons stay legible regardless of cover brightness.

## [0.10.6] - 2026-12-09

### Fixed
- Replaced abrupt CSS `radial-gradient` color jumps with silky frame-interpolated exponential RGB damping (`useCoverFlowAmbient.ts`, `AMBIENT_COLOR_BLEND_SPEED = 1.8`), synchronized with WebGL rim light damping (`useCoverFlowScene.ts`).
- Preserved the current ambient tone while an incoming album cover finishes loading so scrolling never flashes the default blue fallback between albums.
- Added unit tests for smooth ambient color interpolation and reduced-motion behavior in `src/composables/coverflow/useCoverFlowAmbient.test.ts` (42 passing tests total).

## [0.10.5] - 2026-12-09

### Changed
- Added a subtle floating offset (`REFLECTION_GAP = 0.055` in `src/composables/coverflow/useCoverFlowScene.ts`) between album sleeves / spinning discs and their mirrored floor reflections so covers hover slightly above the reflective floor.

## [0.10.4] - 2026-12-09

### Changed
- Rebalanced cover and disc floor reflection gain (`0.72` luminance), vertical falloff (`pow(vUv.y, 1.65)` without extra alpha attenuation), blur radius, and shadowless threshold (`smoothstep(0.015, 0.12, lightEnergy)`) so reflections stay clearly legible across the entire `0–100%` reflection intensity slider while staying dimmer than the sleeve and completely free of drop shadows.

## [0.10.3] - 2026-12-09

### Fixed
- Fixed vertical UV inversion in both cover and disc floor reflection shaders (`REFLECTION_FRAGMENT_SHADER` in `useCoverFlowScene.ts`, `DISC_REFLECTION_FRAGMENT_SHADER` in `discShaders.ts`) so floor reflections render as a true geometric vertical mirror starting directly from the sleeve's bottom edge.
- Added progressive multi-tap frosted-floor blur (`13`-tap Gaussian on cover reflections, `5`-tap premultiplied blur on disc reflections) and lowered reflection luminance (`0.48` with a softer `2.25` fade curve) so reflections remain subtle and unobtrusive.
- Eliminated dark drop-shadow artifacts under covers and discs by removing `REFLECTION_GAP` and `contactShadow` and weighting reflection alpha by reflected light energy (`shadowlessMask`) so dark cover regions never darken the ambient backdrop.

## [0.10.2] - 2026-12-09

### Fixed
- Kept the playing Vinyl / CD disc ejected and spinning beside the album cover while the side tracklist panel is open (`computeDiscTarget` and `DISC_INSPECT_EJECT_RATIO` in `src/helpers/coverflow/disc.ts`), smoothly adjusting protrusion to `28%` for clean clearance beside the tracklist panel.
- Fixed clicking on the cover area while the tracklist panel is open (`CoverFlowCanvas.vue`, `CoverFlowView.vue`): deferred drag start until movement exceeds the drag threshold during inspect mode so clicking anywhere on the cover or surrounding stage reliably closes the tracklist instead of closing on `pointerdown` and immediately reopening on `pointerup`.
- Added component tests for inspect-mode click-to-close vs drag initiation in `tests/components/CoverFlowCanvas.test.ts` (40 passing tests total).

## [0.10.1] - 2026-12-09

### Changed
- Styled the fallback Compact Disc surface (when no `DISCART` artwork exists) with a solid satin color extracted directly from the playing album's cover (`uDiscColor` via `deriveDiscSurfaceColor` in `src/helpers/coverflow/color.ts` and `src/helpers/coverflow/discShaders.ts`), preserving the clear polycarbonate hub, metallic mirror stacking ring, studio specular sheen, and crisp outer bevel — independent of the ambient glow setting or standby dimming.

## [0.10.0] - 2026-12-09

### Added
- **Fullscreen mode** toggle (`Maximize2` / `Minimize2`) in the top HUD (`CoverFlowHudTop.vue`) and **`F`** keyboard shortcut in `CoverFlowView.vue` powered by `@vueuse/core` `useFullscreen`, with graceful toast error handling if blocked by browser/iframe policies.

## [0.9.1] - 2026-12-09

### Changed
- Removed album cover silkscreen fallback from CD mode when no `DISCART` image exists (`src/helpers/coverflow/discShaders.ts`), rendering a pure metallic silver optical Compact Disc with micro-etched data rings, conical rainbow prism diffraction, and ambient rim tinting instead.

## [0.9.0] - 2026-12-09

### Added
- **Home Assistant Add-on Repository** (`repository.yaml`, `ma_cover_flow/config.yaml`, `ma_cover_flow/DOCS.md`, `ma_cover_flow/CHANGELOG.md`) with native **Ingress** support, sidebar panel (`Cover Flow`), and one-click *Add to Home Assistant* badge in `README.md`.
- **Built-in Nginx same-origin reverse proxy** (`Dockerfile`, `docker/entrypoint.sh`) forwarding `/ws`, `/imageproxy`, and `/api` to `MA_SERVER_URL` / HA Add-on `music_assistant_url` with zero WebGL CORS issues and automatic startup connection via `./runtime-config.json`.
- **Automated multi-arch Docker builds** (`linux/amd64`, `linux/arm64`) published to `ghcr.io/pi0up/ma-cover-flow` on every `v*.*.*` release tag, plus ready-to-use `docker-compose.yml`.
- **Ingress-safe routing & dev proxy**: relative Vite asset base (`./`), hash router (`createWebHashHistory`), `VITE_MA_URL` dev proxy support, and unit tests for `runtimeConfig.ts` (37 passing tests total).

## [0.8.1] - 2026-12-09

### Changed
- Smoothly tucked the spinning Vinyl / CD disc further back inside the album sleeve during Ambient Standby mode (`40%` → `23%` protrusion via `computeDiscSlideOffsetX`), keeping only a discreet spinning crescent beside the cover with synchronized sleeve-edge reflection clipping.

## [0.8.0] - 2026-12-09

### Added
- **Auto Vinyl / CD detection (`discMode: "auto"`, new default)** in `/settings` (`Auto` / `Vinyl` / `CD` / `Off`) powered by a deterministic heuristic (`resolveDiscType` in `src/helpers/coverflow/disc.ts`):
  1. Explicit edition/path cues (`album.version`, `track.disc_subtitle`, `provider_mappings[].item_id`/`details` matching Vinyl/LP/Side A vs CD/SACD/SHM-CD).
  2. Historical release era (`year < 1983` → Vinyl; `1986–2008` → CD).
  3. Single-disc duration (`> 52 min` on disc 1 → CD).
  4. Music Assistant `DISCART` presence (without explicit vinyl tag → CD).
  5. Fallback → Vinyl.
- Added `ProviderMapping` and `metadata.release_date` fields to `src/plugins/api/interfaces.ts` matching `music-assistant/frontend`.
- Added unit tests covering all `Auto` detection tiers (`disc.test.ts`, 35 passing tests total).

## [0.7.3] - 2026-12-09

### Fixed
- Clipped the disc floor reflection strictly at the album sleeve's right edge (`uClipLeftUv` via `computeDiscReflectionClipUv`) with a subtle contact shadow so the hidden half of the disc never bleeds through the semi-transparent cover reflection.

## [0.7.2] - 2026-12-09

### Fixed
- Anchored the spinning Vinyl / CD disc strictly to the owning playing album's 3D sleeve frame (`findActiveAlbumIndex` + local sleeve-axis sliding) so scrolling away to another album retracts the disc cleanly inside the playing album's own sleeve instead of jumping onto the newly centered non-playing cover.

## [0.7.1] - 2026-12-09

### Changed
- Upgraded the WebGL vinyl shader (`src/helpers/coverflow/discShaders.ts`) to photorealistic hair-fine multi-frequency microgrooves with organic musical-passage density modulation, razor-sharp glossy inter-track gap bands, a mirror-smooth dead-wax run-out area with a subtle spiral lead-out trace, tighter hourglass anisotropic specular reflections, and a glossy beveled outer lip.

## [0.7.0] - 2026-12-09

### Added
- **Disc rotation style (`Calm` / `Realistic`)** setting in `/settings` (`discSpinStyle`):
  - **Realistic Vinyl**: true **33⅓ RPM** turntable rotation, organic pressing micro-eccentricity, dynamic anisotropic specular shimmer across grooves, and deeper belt-drive spin-up / coast-down inertia.
  - **Realistic CD**: high-speed optical rotation with live GPU angular rotational motion blur proportional to real-time angular velocity (resolving smoothly back to crisp detail as the disc decelerates on Pause) and livelier shifting prismatic iridescence.
- Added unit tests for realistic angular velocities and velocity-driven CD rotational blur (`disc.test.ts`, 33 passing tests total).

## [0.6.0] - 2026-12-09

### Added
- **Spinning Vinyl / CD Disc** (`src/helpers/coverflow/disc.ts`, `src/helpers/coverflow/discShaders.ts`):
  - Slides out cleanly to the right of the active playing album when centered (browsing + Ambient Standby), gently clears the right neighboring cover to avoid 3D overlap, coasts smoothly to a stop on Pause (turntable motor inertia), and retracts when scrolling away, inspecting the tracklist, or going idle.
  - **Vinyl mode** (default): custom WebGL anisotropic shader with concentric microgrooves, track-gap bands, fixed-studio diagonal specular sheen, and circular center label using Music Assistant `DISCART` (or album cover fallback).
  - **CD mode**: renders Music Assistant `DISCART` when available with frosted inner clamping hub and iridescent clear coat, or falls back to a brushed metallic silver CD with rainbow iridescence and silkscreened cover art.
  - Synchronized WebGL floor reflection beneath the protruding rotating disc.
- Added **Playing disc** (`Vinyl` / `CD` / `Off`) and **Use Music Assistant disc art** controls in `/settings`, plus demo `DISCART` artwork for instant preview.
- Added unit tests for `disc.ts` and `getAlbumDiscArtUrl` (32 passing tests total).

## [0.5.2] - 2026-12-09

### Changed
- Refined the top HUD (`CoverFlowHudTop.vue`) visual hierarchy by removing heavy pill borders and backgrounds from tertiary navigation (`Back to Albums`, `Settings`), library status, and browse controls in favor of discreet borderless ghost icons and hairline dividers.

## [0.5.1] - 2026-12-09

### Changed
- Redesigned the bottom library position scrubber (`CoverFlowScrubber.vue`) into a whisper-thin 1px hairline track with a subtle precision capsule indicator (removing the chunky round thumb and solid fill), with the dynamic A–Z / year marker pill tracking the capsule position while scrubbing.
- Added component unit test for `CoverFlowScrubber.vue` (28 passing tests total).

## [0.5.0] - 2026-12-09

### Added
- **Discreet audiophile track progress hairline** integrated along the bottom inner edge of the floating Now Playing pill (`2px`, non-interactive `role="progressbar"`, no scrub thumb), paired with a subtle `elapsed / duration` readout next to the artist name.
- Pure real-time track progress helper (`src/helpers/coverflow/progress.ts`) synced with Music Assistant's `elapsed_time` and `elapsed_time_last_updated` (working seamlessly in both live server and Demo modes).
- Unit and component tests for `progress.ts` and `CoverFlowNowPlayingPill.vue` (27 passing tests total).

## [0.4.0] - 2026-12-09

### Added
- Dedicated **Settings page (`/settings`)** accessible from the Cover Flow top HUD and Albums header, with automatic `localStorage` persistence and one-click *Reset defaults*.
- **Ambient Standby settings**: toggle standby, idle delay (`5s–120s`), follow active playback, show playing track title, side cover recession strength, and standby ambient glow level.
- **3D Stage & Visuals settings**: cover spacing density (*Compact*, *Balanced*, *Spacious*), 3D side tilt angle (`30°–70°`), floor reflection intensity, dynamic ambient glow toggle/intensity, optical side blur strength, and side cover dimming strength.
- **Interface & Controls settings**: auto-dim top HUD, show/hide bottom scrubber and Now Playing pill, default album sort field, and live language switcher (*Auto*, *English*, *Français*).
- Integrated **Music Assistant Server** connection card inside Settings.
- Unit and component tests for `settings.ts` and `SettingsView.vue` (23 passing tests total).

## [0.3.1] - 2026-12-09

### Changed
- Deepened Ambient Standby Mode visuals: neighboring covers now spread wider, recede further in depth, dim dramatically in luminance, and soften further in optical blur while staying 100% opaque.
- Dimmed the dynamic ambient backdrop glow and WebGL rim light softly during standby for a low-light cinema listening atmosphere.

## [0.3.0] - 2026-12-09

### Added
- **Ambient Standby Mode** (`useIdleStandby`): after 15 seconds of inactivity (paused while inspecting a tracklist, searching, or using menus; also toggleable on demand with `S`), the top HUD, scrubber, floating Now Playing pill, and caption action buttons smoothly fade away (`1000ms ease-out`) to leave only the spotlighted album cover, currently playing track title, album title, artist, and year.
- Gentle WebGL standby spotlight framing: hero cover subtly scales forward while flanking covers softly dim and blur further while remaining 100% opaque.
- Unit tests for `useIdleStandby` and standby transform calculations in `layout.test.ts`.

## [0.2.0] - 2026-12-09

### Changed
- Replaced cover opacity fading with a 100% opaque WebGL `ShaderMaterial` combining multi-tap optical blur (`uBlur`) and luminance dimming (`uBrightness`) for receding and inspected neighboring covers.
- Removed text cartouches (title/artist overlays) from procedural demo covers so every sleeve displays pure, full-bleed artwork only.
- Updated `computeCoverTransform` and its unit tests to expose `brightness` and `blur` instead of cover `opacity`.

## [0.1.1] - 2026-12-09

### Fixed
- Prevented the bottom scrubber container from overlapping the `Play` and `Show tracks` caption buttons by scoping pointer events strictly to the scrubber track and floating the marker pill above it.
- Moved `vue-sonner` notifications to `top-center` below the top HUD so toasts never cover the floating Now Playing pill.
- Refined Three.js camera framing and medium-viewport tracklist panel width (`340px` on `md`) so the centered album cover stays cleanly framed beside the tracklist panel without clipping.

## [0.1.0] - 2026-12-09

### Added
- Initial standalone release of **ma-cover-flow**, structured to `music-assistant/frontend` conventions.
- Lazy-loaded WebGL 3D Cover Flow view (`/flow`) powered by Three.js with virtualized mesh pooling and LRU GPU texture cache.
- Custom WebGL floor-reflection shader with exponential fade and dynamic rim lighting.
- Dynamic ambient backdrop color extracted from the active album cover.
- Camera-shift inspection mode with glassmorphism tracklist side panel (desktop/tablet) and bottom sheet (mobile portrait), supporting *Play*, *Shuffle*, *Play Next*, *Add to Queue*, and direct track playback.
- Auto-dimming top HUD with instant search (`/`), Favorites filter, sort modes (*Artist*, *Title*, *Year*, *Recently Added*, *Shuffle*), and **Follow Playback** idle auto-focus.
- Interactive bottom scrubber with dynamic A–Z / Year / Date marker pill.
- Floating glassmorphism Now Playing pill with live player switcher, Play/Pause, Next, and Volume/Mute controls.
- Music Assistant WebSocket client (`/ws` + `/imageproxy`) alongside an offline procedural Demo Library.
- Graceful WebGL fallback (`webglcontextlost`, WebGL unavailable) and `prefers-reduced-motion` support.
- Unit and component test suite (Vitest), CI workflow, automated GitHub Release workflow, Docker packaging, and `UPSTREAM_INTEGRATION.md`.
