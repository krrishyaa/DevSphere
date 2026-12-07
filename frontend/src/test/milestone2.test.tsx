import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { api } from "../lib/api";
import { SearchPage } from "../features/search/SearchPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";
import { AssistantPage } from "../features/assistant/AssistantPage";
import { IntegrationsPage } from "../features/integrations/IntegrationsPage";
import { NotificationsPage } from "../features/notifications/NotificationsPage";
import { AppShell } from "../app/AppShell";
import { useAuth } from "../app/AuthProvider";

vi.mock("../lib/api", () => ({ api: vi.fn() }));
vi.mock("../app/AuthProvider", () => ({ useAuth: vi.fn() }));

const apiMock = vi.mocked(api);
const authMock = vi.mocked(useAuth);

function renderFeature(element: React.ReactNode, initialPath = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={queryClient}><MemoryRouter initialEntries={[initialPath]}>{element}</MemoryRouter></QueryClientProvider>);
}

beforeEach(() => { apiMock.mockReset(); });
afterEach(() => cleanup());

describe("milestone 2 workspace UI", () => {
  it("shows categorized backend search results", async () => {
    apiMock.mockResolvedValue({ query: "compiler", total: 1, groups: [{ category: "project", items: [{ category: "project", id: "p1", title: "Compiler", preview: "Parser work", subtitle: "active", url: "/projects/p1", updated_at: null }] }] });
    renderFeature(<SearchPage />, "/search?q=compiler");
    expect(await screen.findByRole("link", { name: /Compiler/ })).toHaveAttribute("href", "/projects/p1");
    expect(screen.getByText("Projects")).toBeInTheDocument();
  });

  it("renders analytics numbers and changes the selected date range", async () => {
    apiMock.mockImplementation(async (path: string) => path.startsWith("/projects") ? [] : ({ start_date: "2026-12-01", end_date: "2026-12-07", project_id: null, project_status_counts: { active: 1, completed: 0, planning: 0, on_hold: 0, archived: 0 }, project_progress_distribution: { no_tasks: 0, not_started: 0, "1_25": 0, "26_50": 1, "51_75": 0, "76_99": 0, complete: 0 }, current_project_progress: [{ project_id: "p1", name: "Compiler", status: "active", completed_tasks: 1, total_tasks: 2, progress_percent: 50 }], total_projects: 1, active_projects: 1, completed_projects: 0, task_status_counts: { todo: 1, in_progress: 0, done: 1, blocked: 0 }, total_tasks: 2, completed_tasks: 1, pending_tasks: 1, overdue_tasks: 0, blocked_tasks: 0, priority_counts: { low: 0, medium: 2, high: 0, critical: 0 }, total_activity: 3, completion_timeline: [{ date: "2026-12-07", activity_count: 3, completed_tasks: 1, completed_projects: 0 }] }));
    renderFeature(<AnalyticsPage />);
    expect(await screen.findByText("Tasks completed")).toBeInTheDocument();
    expect(screen.getByText("Progress by project")).toBeInTheDocument();
    expect(screen.getByText("3", { selector: ".analytics-metric > b" })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Range"), "7");
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith(expect.stringContaining("days=7")));
  });

  it("keeps AI actions disabled and names the missing Gemini setting", async () => {
    apiMock.mockImplementation(async (path: string) => path === "/integrations" ? [{ provider: "gemini", configured: false, message: "Set GEMINI_API_KEY in backend/.env to enable the AI assistant." }] : [{ id: "p1", name: "Compiler" }]);
    renderFeature(<AssistantPage />);
    expect(await screen.findByText(/Set GEMINI_API_KEY in backend\/\.env/)).toBeInTheDocument();
    await screen.findByRole("option", { name: "Compiler" });
    expect(screen.getByRole("button", { name: "Generate suggestions" })).toBeDisabled();
  });

  it("shows GitHub as disconnected when credentials are missing", async () => {
    apiMock.mockResolvedValue([
      { provider: "github", status: "disconnected", configured: false, connected: false, message: "Set GITHUB_APP_CLIENT_ID, GITHUB_APP_CLIENT_SECRET in backend/.env." },
      { provider: "gemini", status: "unconfigured", configured: false, connected: false, message: "Set GEMINI_API_KEY in backend/.env." },
    ]);
    renderFeature(<IntegrationsPage />);
    expect(await screen.findByText("GitHub is disconnected")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Connect GitHub" })).toBeDisabled();
    expect(screen.getByText(/GITHUB_APP_CLIENT_ID/)).toBeInTheDocument();
  });

  it("requires a user action before saving suggested tasks", async () => {
    const project = { id: "p1", name: "Compiler" };
    apiMock.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path === "/integrations") return [{ provider: "gemini", configured: true, message: null }];
      if (path.startsWith("/projects")) return [project];
      if (path === "/assistant/conversations") return [];
      if (path === "/assistant/task-suggestions") return { ai_generated: true, suggestions: [{ title: "Add parser tests", description: "Cover valid syntax", priority: "high" }] };
      if (path === "/tasks" && init?.method === "POST") return { id: "t1" };
      return {};
    });
    renderFeature(<AssistantPage />);
    await screen.findByRole("option", { name: "Compiler" });
    await userEvent.selectOptions(await screen.findByLabelText("Project context"), "p1");
    await userEvent.type(screen.getByLabelText("Project goal"), "Improve parser reliability");
    await userEvent.click(screen.getByRole("button", { name: "Generate suggestions" }));
    expect(await screen.findByText("Add parser tests")).toBeInTheDocument();
    expect(apiMock).not.toHaveBeenCalledWith("/tasks", expect.objectContaining({ method: "POST" }));
    await userEvent.click(screen.getByRole("button", { name: /Add 1 selected task/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith("/tasks", expect.objectContaining({ method: "POST" })));
  });

  it("loads and marks a real notification read from the shell", async () => {
    authMock.mockReturnValue({ session: { user: { user_metadata: {}, email: "dev@example.test" } }, signOut: vi.fn(), loading: false, recovery: false } as never);
    const notice = { id: "n1", title: "Task is overdue", message: "Ship the parser", notification_type: "task_overdue", entity_type: null, entity_id: null, read_at: null, created_at: "2026-12-07T12:00:00Z" };
    apiMock.mockImplementation(async (path: string) => {
      if (path === "/me") return { id: "u1", display_name: "Dev", email: "dev@example.test", avatar_url: null };
      if (path === "/me/preferences") return { theme: "dark" };
      if (path.startsWith("/notifications")) return { items: [notice], unread_count: 1 };
      if (path === "/notifications/n1/read") return { ...notice, read_at: "2026-12-07T12:01:00Z" };
      return {};
    });
    renderFeature(<AppShell><div>Workspace</div></AppShell>);
    const bell = await screen.findByRole("button", { name: /Notifications, 1 unread/ });
    await userEvent.click(bell);
    await userEvent.click(await screen.findByRole("button", { name: /Task is overdue/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith("/notifications/n1/read", expect.objectContaining({ method: "POST" })));
  });

  it("shows paginated notification history and persists mark-all", async () => {
    apiMock.mockImplementation(async (path: string) => {
      if (path === "/notifications/read-all") return { updated: 1 };
      if (path.startsWith("/notifications")) return { items: [{ id: "n1", notification_type: "project_completed", title: "Project completed", message: "Compiler shipped.", entity_type: "project", entity_id: "p1", read_at: null, created_at: "2026-12-07T12:00:00Z" }], limit: 30, offset: 0, unread_count: 1 };
      return {};
    });
    renderFeature(<NotificationsPage />);
    expect(await screen.findByText("Compiler shipped.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Mark all read/ }));
    await waitFor(() => expect(apiMock).toHaveBeenCalledWith("/notifications/read-all", expect.objectContaining({ method: "POST" })));
  });
});
