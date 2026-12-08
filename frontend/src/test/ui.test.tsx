import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AuthSetupPage } from "../features/auth/AuthSetupPage";
import { ErrorPanel } from "../components/ui";

describe("configuration and error states", () => {
  it("shows the exact Supabase variables needed to activate sign-in", () => {
    render(<AuthSetupPage />);
    expect(screen.getByRole("heading", { name: /give the desk a key/i })).toBeVisible();
    expect(screen.getAllByText(/VITE_SUPABASE_URL/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/VITE_SUPABASE_PUBLISHABLE_KEY/).length).toBeGreaterThan(0);
    expect(screen.getByText(/restart Vite/i)).toBeVisible();
  });

  it("exposes API failures as an accessible alert with retry", () => {
    render(<ErrorPanel message="The database is not configured." onRetry={() => undefined} />);
    expect(screen.getByRole("alert")).toHaveTextContent("The database is not configured.");
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("turns expired sessions into a sign-in handoff instead of a generic error", () => {
    render(<ErrorPanel message="The access token is invalid or expired." onRetry={() => undefined} />);
    expect(screen.getByRole("status")).toHaveTextContent("Your session ended");
    expect(screen.queryByText("This didn’t load")).not.toBeInTheDocument();
  });
});
