import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter, useLocation } from "react-router-dom";

const authMock = vi.hoisted(() => ({
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  resetPassword: vi.fn(),
  updatePassword: vi.fn(),
  session: null,
  recovery: false,
  loading: false,
}));

vi.mock("../app/authConfig", () => ({ authConfigured: true, authSetupMessage: "" }));
vi.mock("../app/AuthProvider", () => ({ useAuth: () => authMock }));

import { AuthPage } from "../features/auth/AuthPage";

function setup() {
  function CurrentPath() {
    return <output data-testid="current-path">{useLocation().pathname}</output>;
  }
  return { user: userEvent.setup(), ...render(<MemoryRouter initialEntries={["/login"]}><AuthPage /><CurrentPath /></MemoryRouter>) };
}

describe("email authentication forms", () => {
  beforeEach(() => vi.clearAllMocks());

  it("submits email and password to the sign-in service", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Email address"), "developer@example.test");
    await user.type(screen.getByLabelText("Password"), "a-long-test-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));
    await waitFor(() => expect(authMock.signIn).toHaveBeenCalledWith("developer@example.test", "a-long-test-password"));
  });

  it("routes to the workspace after successful sign-in", async () => {
    const { user } = setup();
    await user.type(screen.getByLabelText("Email address"), "developer@example.test");
    await user.type(screen.getByLabelText("Password"), "a-long-test-password");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    expect(await screen.findByTestId("current-path")).toHaveTextContent("/");
  });

  it("displays verification guidance after a successful registration request", async () => {
    authMock.signUp.mockResolvedValue(true);
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Create an account" }));
    await user.type(screen.getByPlaceholderText("Alex Morgan"), "Dev User");
    await user.type(screen.getByLabelText("Email address"), "developer@example.test");
    await user.type(screen.getByLabelText("Password"), "a-long-test-password");
    await user.click(screen.getByRole("button", { name: /create account/i }));
    await expect(screen.findByText(/check your inbox for the verification link/i)).resolves.toBeVisible();
    expect(authMock.signUp).toHaveBeenCalledWith("developer@example.test", "a-long-test-password", "Dev User");
  });

  it("routes to the workspace when signup returns an auto-confirmed session", async () => {
    authMock.signUp.mockResolvedValue(false);
    const { user } = setup();
    await user.click(screen.getByRole("button", { name: "Create an account" }));
    await user.type(screen.getByPlaceholderText("Alex Morgan"), "Dev User");
    await user.type(screen.getByLabelText("Email address"), "developer@example.test");
    await user.type(screen.getByLabelText("Password"), "a-long-test-password");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(await screen.findByTestId("current-path")).toHaveTextContent("/");
  });
});
