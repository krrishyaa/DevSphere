import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock("../app/supabase", () => ({ supabase: supabaseMock }));

import { api } from "../lib/api";

describe("API authentication recovery", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ detail: "The access token is invalid or expired." }), { status: 401 })));
    supabaseMock.auth.getSession.mockResolvedValue({ data: { session: { access_token: "expired-token" } } });
    supabaseMock.auth.refreshSession.mockResolvedValue({ data: { session: null }, error: new Error("refresh failed") });
    supabaseMock.auth.signOut.mockResolvedValue({ error: new Error("revoke unavailable") });
  });

  afterEach(() => vi.unstubAllGlobals());

  it("clears the local session after the final unauthorized response", async () => {
    await expect(api("/dashboard")).rejects.toMatchObject({ status: 401 });
    expect(supabaseMock.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("retries an unauthorized API request with the refreshed access token", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response("", { status: 401 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    supabaseMock.auth.refreshSession.mockResolvedValueOnce({
      data: { session: { access_token: "fresh-token" } },
      error: null,
    });

    await expect(api<{ ok: boolean }>("/dashboard")).resolves.toEqual({ ok: true });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new Headers(fetchMock.mock.calls[1][1]?.headers).get("Authorization")).toBe("Bearer fresh-token");
    expect(supabaseMock.auth.signOut).not.toHaveBeenCalled();
  });
});
