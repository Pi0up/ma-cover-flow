export interface RuntimeConfig {
  /** True when served behind the built-in Nginx reverse proxy (HA Add-on / Docker) */
  proxyEnabled: boolean;
  /** True when a target Music Assistant server URL is configured on the proxy */
  hasServerUrl: boolean;
  /** Optional default access token injected by the HA Add-on / Docker environment */
  defaultToken?: string;
}

/**
 * Resolves the current app base URL including any Home Assistant Ingress prefix
 * (e.g. `https://ha.local/api/hassio_ingress/<token>`), stripping trailing slashes.
 */
export function resolveSameOriginBaseUrl(locationHref: string): string {
  try {
    const base = new URL(".", locationHref);
    return base.href.replace(/\/+$/, "");
  } catch {
    return "";
  }
}

/**
 * Loads optional `./runtime-config.json` emitted at container boot (Docker / HA Add-on).
 * Returns null gracefully during local Vite development or static hosting without proxy.
 */
export async function fetchRuntimeConfig(): Promise<RuntimeConfig | null> {
  if (typeof fetch === "undefined") return null;
  try {
    const response = await fetch("./runtime-config.json", { cache: "no-store" });
    if (!response.ok) return null;
    const data = (await response.json()) as Partial<RuntimeConfig>;
    if (typeof data.proxyEnabled !== "boolean") return null;
    return {
      proxyEnabled: data.proxyEnabled,
      hasServerUrl: Boolean(data.hasServerUrl),
      defaultToken: typeof data.defaultToken === "string" ? data.defaultToken : "",
    };
  } catch {
    return null;
  }
}
