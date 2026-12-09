# Changelog

All notable changes to `ma-cover-flow` will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
