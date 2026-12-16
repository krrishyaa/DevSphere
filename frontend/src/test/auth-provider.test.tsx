import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock("../app/authConfig", () => ({ authConfigured: true }));
vi.mock("../app/supabase", () => ({ supabase: supabaseMock }));

import { AuthProvider, useAuth } from "../app/AuthProvider";

function Probe() {
  const auth = useAuth();
  return <><span>{auth.loading ? "loading" : auth.session ? "signed-in" : "signed-out"}</span><button onClick={() => void auth.signIn("dev@example.test", "test-password").catch(() => undefined)}>Sign in</button><button onClick={() => void auth.signUp("dev@example.test", "test-password", "Dev").catch(() => undefined)}>Sign up</button><button onClick={() => void auth.signOut().catch(() => undefined)}>Sign out</button></>;
}

describe("AuthProvider sign-out", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMock.auth.getSession.mockResolvedValue({ data: { session: { user: { id: "u1", email: "dev@example.test" } } } });
    supabaseMock.auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    supabaseMock.auth.signInWithPassword.mockResolvedValue({ data: { session: null }, error: null });
    supabaseMock.auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    supabaseMock.auth.signOut.mockResolvedValue({ error: new Error("server revoke unavailable") });
  });

  it("updates signed-in state from the successful password login response", async () => {
    supabaseMock.auth.getSession.mockResolvedValueOnce({ data: { session: null } });
    supabaseMock.auth.signInWithPassword.mockResolvedValueOnce({
      data: { session: { user: { id: "u2", email: "dev@example.test" } } },
      error: null,
    });
    const user = userEvent.setup();
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("signed-out")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("signed-in")).toBeVisible();
  });

  it("updates signed-in state from the auto-confirmed signup response", async () => {
    supabaseMock.auth.getSession.mockResolvedValueOnce({ data: { session: null } });
    supabaseMock.auth.signUp.mockResolvedValueOnce({
      data: { session: { user: { id: "u3", email: "dev@example.test" } } },
      error: null,
    });
    const user = userEvent.setup();
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("signed-out")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Sign up" }));

    expect(await screen.findByText("signed-in")).toBeVisible();
  });

  it("clears the local session even when server revoke reports an error", async () => {
    const user = userEvent.setup();
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("signed-in")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(supabaseMock.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(await screen.findByText("signed-out")).toBeVisible();
  });

  it("ends the loading state when restoring the saved session rejects", async () => {
    supabaseMock.auth.getSession.mockRejectedValueOnce(new Error("session storage unavailable"));

    render(<AuthProvider><Probe /></AuthProvider>);

    expect(await screen.findByText("signed-out")).toBeVisible();
  });

  it("clears the in-memory session when local sign-out rejects", async () => {
    supabaseMock.auth.signOut.mockRejectedValueOnce(new Error("local sign-out failed"));
    const user = userEvent.setup();
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("signed-in")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(await screen.findByText("signed-out")).toBeVisible();
  });
});
