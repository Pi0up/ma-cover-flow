import { describe, expect, it } from "vitest";
import { resolveSameOriginBaseUrl } from "@/plugins/runtimeConfig";

describe("runtimeConfig helper", () => {
  it("preserves Home Assistant Ingress sub-paths and strips hash/trailing slash", () => {
    expect(
      resolveSameOriginBaseUrl("https://ha.example.com/api/hassio_ingress/abc123token/#/flow"),
    ).toBe("https://ha.example.com/api/hassio_ingress/abc123token");

    expect(resolveSameOriginBaseUrl("http://192.168.1.20:8096/#/settings")).toBe(
      "http://192.168.1.20:8096",
    );
  });
});
