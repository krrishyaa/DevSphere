import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../lib/api";

afterEach(() => vi.unstubAllGlobals());

describe("API client", () => {
  it("returns empty success responses for delete requests", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    await expect(api<void>("/projects/one", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("preserves server error messages and status codes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "Authentication is not configured." }), { status: 503 })));
    await expect(api("/dashboard")).rejects.toMatchObject({ message: "Authentication is not configured.", status: 503 });
  });
});
