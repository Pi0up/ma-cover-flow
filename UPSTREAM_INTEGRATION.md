# Upstream Integration Guide (`music-assistant/server` + `music-assistant/frontend`)

`ma-cover-flow` is designed to ship as a native **Music Assistant Plugin** following the exact two-repository pattern used by official UI plugins such as **Party** (`party`) and **MilkDrop Visualizer** (`milkdrop_visualizer`).

## Upstream Fork Branches (PR-Ready)

| Repository | Fork & Branch | What It Adds |
| --- | --- | --- |
| `music-assistant/server` | [`Pi0up/server`](https://github.com/Pi0up/server) → `feat/cover-flow-plugin` | Native `cover_flow` `PluginProvider` (`music_assistant/providers/cover_flow/`), `manifest.json` (`type: "plugin"`, `provides: ["visualizer"]`), server-wide default config entries in *Settings → Plugins → Cover Flow*, `cover_flow/config` API command, SVG icons, `strings.json`, and `pytest` unit tests. |
| `music-assistant/frontend` | [`Pi0up/frontend`](https://github.com/Pi0up/frontend) → `feat/cover-flow-plugin` | Sidebar **Plugins** entry (`getMenuItems.ts` guarded by `store.enabledPlugins.has("cover_flow")`), lazy-loaded frameless routes `/cover-flow` & `/cover-flow/settings` (`router.ts`), discreet **Albums** toolbar shortcut (`LibraryAlbums.vue`), native `api` / `store` / `userPreferences` wiring, isolated lazy `three` chunk (`vite.config.ts`), and `en.json` / `fr.json` translations. |

## Live Testing on an Existing Music Assistant Docker Instance

Before opening upstream Pull Requests, you can test the full integrated plugin (*Settings → Plugins → Cover Flow* + sidebar **Plugins → Cover Flow**) on your own Music Assistant Docker container without touching your `/data` volume:

1. **Prepare the Docker overlay build context** (bundles the Python plugin + compiled `music_assistant_frontend` build):
   ```bash
   ./scripts/build-ma-overlay.sh
   ```
2. **Build the overlay image** on your Docker host (matching your running tag, e.g. `beta` or `latest`):
   ```bash
   docker build --build-arg MA_IMAGE_TAG=beta \
     -t ma-server-cover-flow:beta \
     dist/ma-overlay-context
   ```
3. **Start Music Assistant with the overlay Compose override**:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.ma-overlay.yml up -d
   ```
4. Open Music Assistant → **Settings → Plugins → Add Plugin → Cover Flow**, enable it, and **Cover Flow** immediately appears under **Plugins** in the sidebar (as well as a discreet icon in the **Albums** toolbar).
5. **Revert anytime** back to the official image with zero impact on your library or settings:
   ```bash
   docker compose up -d
   ```

## Upstream Submission Checklist

1. Open a short feature proposal in [`music-assistant/discussions`](https://github.com/orgs/music-assistant/discussions/categories/feature-requests-and-ideas) confirming acceptance of the lazy-loaded `three` dependency in `music-assistant/frontend`.
2. Open the backend PR from `Pi0up/server:feat/cover-flow-plugin` → `music-assistant/server:dev`.
3. Open the frontend PR from `Pi0up/frontend:feat/cover-flow-plugin` → `music-assistant/frontend:main` linking to the server PR.
