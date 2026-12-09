import { computed, reactive } from "vue";
import type { Player, PlayerQueue, ServerInfoMessage } from "@/plugins/api/interfaces";

export type ConnectionMode = "disconnected" | "connecting" | "connected" | "demo";

export interface AppStore {
  mode: ConnectionMode;
  serverUrl: string;
  serverInfo: ServerInfoMessage | null;
  players: Record<string, Player>;
  queues: Record<string, PlayerQueue>;
  selectedPlayerId: string | null;
  mobileLayout: boolean;
  lastError: string | null;
}

const MOBILE_BREAKPOINT_PX = 769;

const state = reactive<AppStore>({
  mode: "disconnected",
  serverUrl: "",
  serverInfo: null,
  players: {},
  queues: {},
  selectedPlayerId: null,
  mobileLayout: typeof window !== "undefined" ? window.innerWidth < MOBILE_BREAKPOINT_PX : false,
  lastError: null,
});

export const availablePlayers = computed<Player[]>(() =>
  Object.values(state.players)
    .filter((player) => player.enabled && player.available)
    .sort((a, b) => a.name.localeCompare(b.name)),
);

export const activePlayer = computed<Player | null>(() => {
  if (state.selectedPlayerId && state.players[state.selectedPlayerId]) {
    return state.players[state.selectedPlayerId];
  }
  return availablePlayers.value[0] ?? null;
});

export const activePlayerQueue = computed<PlayerQueue | null>(() => {
  const player = activePlayer.value;
  if (!player) return null;
  const sourceId = player.active_source ?? player.player_id;
  return state.queues[sourceId] ?? state.queues[player.player_id] ?? null;
});

export function updateViewportLayout(): void {
  if (typeof window === "undefined") return;
  state.mobileLayout = window.innerWidth < MOBILE_BREAKPOINT_PX;
}

export function setSelectedPlayerId(playerId: string | null): void {
  state.selectedPlayerId = playerId;
  if (typeof localStorage !== "undefined") {
    if (playerId) {
      localStorage.setItem("ma_coverflow_player_id", playerId);
    } else {
      localStorage.removeItem("ma_coverflow_player_id");
    }
  }
}

export const store = state;
