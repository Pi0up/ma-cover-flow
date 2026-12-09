# Upstream Integration Guide (`music-assistant/frontend`)

`ma-cover-flow` is structured so that its Cover Flow feature can be adopted directly into [`music-assistant/frontend`](https://github.com/music-assistant/frontend) via a clean, single-purpose Pull Request with minimal diff outside the new module.

## Architectural Alignment

| Convention (`music-assistant/frontend`) | Status in `ma-cover-flow` |
| --- | --- |
| Vue 3 `<script setup lang="ts">` + strict TS (zero `any`) | Enforced via `vue-tsc` + ESLint |
| Tailwind CSS v4 + `cn()` + `@lucide/vue` (no Vuetify) | Enforced across all components |
| `vue-sonner` `toast.success` / `toast.error` on all user actions | Implemented in library & player actions |
| `vue-i18n` with `src/translations/en.json` as source of truth | `coverflow.*` namespace isolated |
| Pure helpers in `src/helpers/coverflow/` with colocated `*.test.ts` | 4 helpers + 16 unit tests |
| Shared stateful logic in `src/composables/coverflow/` | 5 focused composables |
| Components kept under ~300 lines | All 6 components + view under budget |
| `oxlint --deny-warnings` + `eslint --max-warnings=0` + `prettier` | Identical configuration |
| Lazy-loaded route (`/flow`) so Three.js never bloats main bundle | Dynamic `import()` + `vendor-three` chunk |

## Drop-In Integration Steps

1. **Add dependency** in `music-assistant/frontend/package.json`:
   - `three` (and `@types/three` in `devDependencies`).
2. **Copy Cover Flow modules directly** (zero standalone wrapper coupling):
   - `src/helpers/coverflow/*`
   - `src/composables/coverflow/*`
   - `src/components/coverflow/*`
   - `src/views/CoverFlowView.vue`
3. **Wire existing MA singletons**:
   - `useCoverFlowLibrary.ts`, `useCoverFlowScene.ts`, `useFollowPlayback.ts`, and `CoverFlowNowPlayingPill.vue` already target the exact method names and shapes of MA's `api` (`getLibraryAlbums`, `getLibraryAlbumsCount`, `getAlbumTracks`, `playMedia`, `queueCommandPlayPause`, `queueCommandNext`, `queueCommandShuffle`, `playerCommandVolumeSet`, `playerCommandVolumeMute`) and `store` (`activePlayer`, `activePlayerQueue`, `mobileLayout`).
   - Replace `src/helpers/coverflow/imageUrl.ts` calls with MA's built-in `getMediaItemImageUrl` if desired.
   - Replace the player switcher popover in `CoverFlowNowPlayingPill.vue` with MA's `eventbus.emit("showPlayers")` / `store.showPlayersMenu` if preferred.
4. **Register route** in `src/plugins/router.ts`:
   ```ts
   {
     path: "/flow",
     name: "coverflow",
     component: () => import("@/views/CoverFlowView.vue"),
   }
   ```
5. **Add entry button** in `LibraryAlbums.vue` toolbar linking to `{ name: "coverflow" }`.
6. **Merge `coverflow` keys** from `src/translations/en.json` into `music-assistant/frontend/src/translations/en.json` (other locales sync automatically via Lokalise).
