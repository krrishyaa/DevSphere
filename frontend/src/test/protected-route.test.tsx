import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

vi.mock("../app/authConfig", () => ({ authConfigured: true, authSetupMessage: "" }));
vi.mock("../app/AuthProvider", () => ({ useAuth: () => ({
  session: null,
  loading: false,
  recovery: false,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn(),
  updatePassword: vi.fn(),
}) }));

import App from "../app/App";

describe("protected workspace routes", () => {
  it("redirects signed-out visitors from private pages to email sign-in", async () => {
    render(<MemoryRouter initialEntries={["/projects"]}><App /></MemoryRouter>);
    expect(await screen.findByRole("heading", { name: "Welcome back" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "My projects" })).not.toBeInTheDocument();
  });
});
