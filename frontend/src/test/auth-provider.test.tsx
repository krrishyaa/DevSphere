import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const supabaseMock = vi.hoisted(() => ({
  auth: {
    getSession: vi.fn(),
    onAuthStateChange: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock("../app/authConfig", () => ({ authConfigured: true }));
vi.mock("../app/supabase", () => ({ supabase: supabaseMock }));

import { AuthProvider, useAuth } from "../app/AuthProvider";

function Probe() {
  const auth = useAuth();
  return <><span>{auth.session ? "signed-in" : "signed-out"}</span><button onClick={() => void auth.signOut()}>Sign out</button></>;
}

describe("AuthProvider sign-out", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    supabaseMock.auth.getSession.mockResolvedValue({ data: { session: { user: { id: "u1", email: "dev@example.test" } } } });
    supabaseMock.auth.onAuthStateChange.mockReturnValue({ data: { subscription: { unsubscribe: vi.fn() } } });
    supabaseMock.auth.signOut.mockResolvedValue({ error: new Error("server revoke unavailable") });
  });

  it("clears the local session even when server revoke reports an error", async () => {
    const user = userEvent.setup();
    render(<AuthProvider><Probe /></AuthProvider>);
    expect(await screen.findByText("signed-in")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Sign out" }));

    expect(supabaseMock.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(await screen.findByText("signed-out")).toBeVisible();
  });
});
