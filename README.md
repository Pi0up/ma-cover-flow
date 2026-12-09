# ma-cover-flow

<img width="1501" height="948" alt="Capture d’écran 2026-12-09 à 17 59 03" src="https://github.com/user-attachments/assets/bbe150c0-a23f-4a22-a5f6-5009bea4451f" />


An immersive **WebGL 3D Cover Flow** album browser for **[Music Assistant](https://music-assistant.io/)**, built strictly to **`music-assistant/frontend` conventions** (Vue 3, TypeScript, Tailwind CSS v4, `@lucide/vue`, `vue-sonner`, `vue-i18n`, Oxlint, ESLint, Prettier, Vitest) so it can be run standalone today and upstreamed cleanly into Music Assistant.

## Highlights

- **Lazy-loaded Three.js WebGL stage** (`/flow`): zero impact on initial bundle size; virtualized mesh pool (max 17 slots regardless of library size) with LRU GPU texture cache and clean `dispose()` lifecycle.
- **Cinematic dark aesthetic**: 100% opaque artwork-only album sleeves with a custom WebGL multi-tap optical blur and luminance dimming shader (no see-through cover opacity), soft floor-reflection shader, and dynamic ambient backdrop glow extracted from the active album cover.
- **Camera-shift Tracklist Panel**: clicking the centered album smoothly shifts the Three.js camera and slides in a glassmorphism tracklist panel (or mobile bottom sheet) with *Play*, *Shuffle*, *Play Next*, *Add to Queue*, and single-track playback.
- **Auto-dimming minimal HUD**: quick scrubber with dynamic letter/year marker, sort (*Artist*, *Title*, *Year*, *Recently Added*, *Shuffle*), Favorites filter, instant search (`/`), and **Follow Playback** idle auto-focus.
- **Ambient Standby Mode**: after 15 seconds of inactivity (or immediately via `S`), chrome, controls, and buttons smoothly fade away over 1 second to spotlight only the hero album cover, the currently playing track title, album title, artist, and year — waking smoothly on any pointer, touch, or keyboard interaction.
- **Spinning Vinyl / CD Disc (with `Auto` detection)**: when the currently playing album is centered (in browsing or Ambient Standby), a realistic WebGL Vinyl record (photorealistic hair-fine microgrooves, dead-wax, bowtie specular sheen & center label) or Compact Disc (metallic iridescent sheen / printed `DISCART` from Music Assistant metadata) smoothly slides out to the right with turntable motor inertia and a sleeve-clipped floor reflection. **Auto** mode detects Vinyl vs CD automatically from album metadata (explicit `version`/`disc_subtitle`/`provider_mappings` tokens, pre-1983 vs 1986–2008 release era, single-disc duration > 52 min, and `DISCART` presence). Choose between **Calm** ambient rotation and **Realistic** physical mode (true 33⅓ RPM vinyl or motion-blurred high-speed CD spin).
- **Dedicated Settings page (`/settings`)**: customize Playing Disc mode (`Auto` / `Vinyl` / `CD` / `Off`, `Calm` / `Realistic` rotation, `DISCART` toggle), Ambient Standby (delay, recession, low-light ambient level, playing track visibility), 3D stage visuals (cover spacing density, 3D tilt angle, floor reflection intensity, optical side blur, side cover dimming, dynamic ambient glow), interface toggles (auto-dim HUD, scrubber, Now Playing pill, default sort, language override), and Music Assistant server connection — persisted automatically in `localStorage`.
- **Floating Now Playing pill**: glassmorphism control bar with live player switcher, Play/Pause, Next, Volume/Mute, and a discreet non-interactive 2px track progress hairline synced to server `elapsed_time` (designed for full-track audiophile listening).
- **Graceful fallback & accessibility**: handles `webglcontextlost`, respects `prefers-reduced-motion`, full keyboard navigation, and clean fallback when WebGL is unavailable.
- **Instant Demo Mode + live Music Assistant WebSocket**: works out of the box with a curated procedural demo library or connects directly to your Music Assistant server (`/ws` + `/imageproxy`).

## Easy Installation

### Option 1 — Home Assistant Add-on (Recommended, with Sidebar Ingress)

[![Open your Home Assistant instance and show the add add-on repository dialog with a specific repository URL pre-filled.](https://my.home-assistant.io/badges/supervisor_add_addon_repository.svg)](https://my.home-assistant.io/redirect/supervisor_add_addon_repository/?repository_url=https%3A%2F%2Fgithub.com%2FPi0up%2Fma-cover-flow)

1. Click the badge above (or go to **Settings → Add-ons → Add-on Store → ⋮ → Repositories** and add `https://github.com/Pi0up/ma-cover-flow`).
2. Install **Music Assistant Cover Flow**.
3. Open the **Configuration** tab and set `music_assistant_url` (for example `http://homeassistant.local:8095` or `http://192.168.1.10:8095`) and optional `access_token` (if MA authentication is enabled).
4. Start the Add-on and enable **Show in sidebar** — Cover Flow opens directly inside Home Assistant via **Ingress**, with a built-in same-origin proxy for `/ws` and `/imageproxy` (zero CORS issues).

### Option 2 — Docker / Docker Compose (Multi-arch `amd64` + `arm64`)

```bash
docker run -d --name ma-cover-flow \
  -p 8096:8096 \
  -e MA_SERVER_URL=http://192.168.1.10:8095 \
  -e MA_ACCESS_TOKEN="" \
  ghcr.io/pi0up/ma-cover-flow:latest
```

Or use the included [`docker-compose.yml`](./docker-compose.yml) and open `http://localhost:8096`.

### Option 3 — Local Development

```bash
pnpm install
pnpm dev
```

Open `http://localhost:3000`:
- By default, `#/flow` launches immediately with the built-in **Demo Library**.
- To proxy a real Music Assistant server locally without CORS issues during development:
  ```bash
  VITE_MA_URL=http://192.168.1.10:8095 pnpm dev
  ```
- Or open **Settings** (gear icon) to enter your Music Assistant server URL and optional long-lived access token.

## Keyboard Shortcuts (`/flow`)

| Key | Action |
| --- | --- |
| `←` / `→` | Previous / Next album |
| `Home` / `End` | Jump to first / last album |
| `Enter` | Open / close tracklist panel |
| `Escape` | Close tracklist panel or search |
| `/` | Focus album search |
| `S` | Toggle Ambient Standby Mode |
| `F` | Toggle Fullscreen Mode |

## Development & Quality Checks

Matches `music-assistant/frontend` CI scripts:

```bash
pnpm typecheck     # vue-tsc --noEmit
pnpm lint:check    # oxlint --deny-warnings + eslint --max-warnings=0 + prettier --check
pnpm lint          # auto-fix eslint + format
pnpm test:run      # vitest (happy-dom)
pnpm build         # typecheck + production bundle
```

## Upstreaming to Music Assistant

See [`UPSTREAM_INTEGRATION.md`](./UPSTREAM_INTEGRATION.md) for the drop-in integration checklist targeting `music-assistant/frontend`.

## License

Apache-2.0 — aligned with Music Assistant.
