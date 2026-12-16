import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { api } from "../lib/api";
import { AppShell } from "../app/AppShell";
import { useAuth } from "../app/AuthProvider";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { ProjectsPage } from "../features/projects/ProjectsPage";
import { ProjectDetailPage } from "../features/project/ProjectDetailPage";
import { TasksPage } from "../features/tasks/TasksPage";
import { AnalyticsPage } from "../features/analytics/AnalyticsPage";
import { AuthSetupPage } from "../features/auth/AuthSetupPage";

vi.mock("../lib/api", () => ({ api: vi.fn(), downloadFile: vi.fn() }));
vi.mock("../app/AuthProvider", () => ({ useAuth: vi.fn() }));

const apiMock = vi.mocked(api);
const authMock = vi.mocked(useAuth);

function renderPage(element: React.ReactNode, initialPath = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialPath]}>{element}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  apiMock.mockReset();
  localStorage.clear();
  authMock.mockReturnValue({
    session: { user: { user_metadata: { full_name: "Ada Lovelace" }, email: "ada@example.test" } },
    signOut: vi.fn(),
    loading: false,
    recovery: false,
  } as never);
});

afterEach(() => {
  cleanup();
});

describe("GitHub-inspired UI/UX regression suite", () => {
  it("supports sidebar collapse and quick command popover in AppShell", async () => {
    apiMock.mockImplementation(async (path: string) => {
      if (path === "/me") return { id: "u1", display_name: "Ada Lovelace", email: "ada@example.test", avatar_url: null };
      if (path === "/me/preferences") return { theme: "dark" };
      if (path.startsWith("/notifications")) return { items: [], unread_count: 0 };
      return {};
    });

    const user = userEvent.setup();
    const { container } = renderPage(<AppShell><div>Body</div></AppShell>);

    const collapseBtn = await screen.findByRole("button", { name: "Collapse sidebar" });
    await user.click(collapseBtn);
    expect(container.querySelector(".app-shell-collapsed")).toBeInTheDocument();
    expect(localStorage.getItem("devsphere-sidebar-collapsed")).toBe("true");

    const search = screen.getByLabelText("Search your workspace");
    await user.click(search);
    expect(await screen.findByRole("region", { name: "Quick commands" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Create new project/ })).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("region", { name: "Quick commands" })).not.toBeInTheDocument();
  });

  it("renders Dashboard with real metrics and no AI gimmick sections", async () => {
    apiMock.mockImplementation(async (path: string) => {
      if (path === "/me") return { id: "u1", display_name: "Ada Lovelace", email: "ada@example.test", avatar_url: null };
      if (path === "/dashboard") {
        return {
          total_projects: 2,
          active_projects: 1,
          completed_projects: 1,
          pending_tasks: 3,
          recent_projects: [
            {
              id: "p1",
              user_id: "u1",
              name: "Core Engine",
              description: "Parser and runtime",
              status: "active",
              tech_stack: ["TypeScript", "React"],
              repository_url: "https://github.com/ada/core-engine",
              start_date: "2026-12-01",
              target_date: "2026-12-30",
              created_at: "2026-12-01T10:00:00Z",
              updated_at: "2026-12-10T10:00:00Z",
            },
          ],
          project_progress: [
            {
              id: "p1",
              user_id: "u1",
              name: "Core Engine",
              description: "Parser and runtime",
              status: "active",
              tech_stack: ["TypeScript"],
              repository_url: null,
              start_date: null,
              target_date: null,
              created_at: "2026-12-01T10:00:00Z",
              updated_at: "2026-12-10T10:00:00Z",
              completed_tasks: 1,
              total_tasks: 4,
              progress_percent: 25,
            },
          ],
          recent_activity: [],
        };
      }
      if (path === "/recent-access") return [];
      if (path.startsWith("/analytics")) return { total_activity: 5, completed_tasks: 2, overdue_tasks: 0 };
      return {};
    });

    renderPage(<DashboardPage />);
    expect(await screen.findByRole("heading", { name: "Welcome back, Ada" })).toBeVisible();
    expect(screen.getByText("Core Engine", { selector: "h3" })).toBeVisible();
    expect(screen.queryByText(/ambient motion/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/kent beck/i)).not.toBeInTheDocument();
  });

  it("toggles between Cards and List layouts on ProjectsPage and copies repository URL", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);

    apiMock.mockResolvedValue([
      {
        id: "p1",
        user_id: "u1",
        name: "Compiler",
        description: "Bytecode compiler",
        status: "active",
        tech_stack: ["Rust", "TypeScript"],
        repository_url: "https://github.com/ada/compiler",
        start_date: "2026-12-01",
        target_date: "2026-12-20",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-15T00:00:00Z",
      },
    ]);

    renderPage(<ProjectsPage />);

    expect(await screen.findByText("Compiler")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith("https://github.com/ada/compiler");
    expect(await screen.findByText("Copied")).toBeVisible();

    await user.click(screen.getByRole("button", { name: /List/i }));
    expect(localStorage.getItem("devsphere-projects-view")).toBe("list");
    expect(screen.getByText("Bytecode compiler")).toBeVisible();
  });

  it("supports List/Board layout toggle, status tabs, and inline status updates on TasksPage", async () => {
    const task = {
      id: "t1",
      user_id: "u1",
      project_id: "p1",
      title: "Fix lexer edge case",
      description: "Handle empty string tokens",
      status: "todo",
      priority: "high",
      due_date: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-02T00:00:00Z",
    };

    apiMock.mockImplementation(async (path: string, init?: RequestInit) => {
      if (path.startsWith("/projects")) return [{ id: "p1", name: "Compiler", status: "active" }];
      if (path.startsWith("/tasks") && init?.method === "PATCH") return { ...task, status: "in_progress" };
      if (path.startsWith("/tasks")) return [task];
      return {};
    });

    const user = userEvent.setup();
    renderPage(<TasksPage />);

    expect(await screen.findByText("Fix lexer edge case")).toBeVisible();
    await user.selectOptions(screen.getByLabelText("Change status for Fix lexer edge case"), "in_progress");
    await waitFor(() =>
      expect(apiMock).toHaveBeenCalledWith("/tasks/t1", expect.objectContaining({ method: "PATCH" })),
    );

    await user.click(screen.getByRole("button", { name: /Board/i }));
    expect(localStorage.getItem("devsphere-tasks-view")).toBe("board");
    expect(screen.getByRole("region", { name: "To do column" })).toBeVisible();
    expect(screen.getByRole("region", { name: "In progress column" })).toBeVisible();
  });

  it("switches repository tabs on ProjectDetailPage", async () => {
    apiMock.mockImplementation(async (path: string) => {
      if (path === "/projects/p1") {
        return {
          id: "p1",
          user_id: "u1",
          name: "Compiler",
          description: "Fast compiler",
          status: "active",
          tech_stack: ["Rust"],
          repository_url: null,
          start_date: null,
          target_date: null,
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-10T00:00:00Z",
        };
      }
      if (path.startsWith("/tasks")) return [];
      if (path.startsWith("/activity")) return { items: [] };
      return {};
    });

    const user = userEvent.setup();
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={["/projects/p1"]}>
          <Routes>
            <Route path="/projects/:projectId" element={<ProjectDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByRole("heading", { name: "Compiler" })).toBeVisible();
    await user.click(screen.getByRole("tab", { name: /Activity/ }));
    expect(screen.getByText("No project activity yet")).toBeVisible();
    expect(screen.queryByText("No project tasks yet")).not.toBeInTheDocument();
  });

  it("updates trend readout on hover in AnalyticsPage and copies env snippet on AuthSetupPage", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<AuthSetupPage />);
    await user.click(screen.getByRole("button", { name: "Copy env" }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("VITE_SUPABASE_URL="));

    cleanup();

    apiMock.mockImplementation(async (path: string) =>
      path.startsWith("/projects")
        ? []
        : {
            start_date: "2026-12-01",
            end_date: "2026-12-07",
            project_id: null,
            project_status_counts: { active: 1 },
            project_progress_distribution: { "1_25": 1 },
            current_project_progress: [],
            total_projects: 1,
            active_projects: 1,
            completed_projects: 0,
            task_status_counts: { todo: 1 },
            total_tasks: 1,
            completed_tasks: 0,
            pending_tasks: 1,
            overdue_tasks: 0,
            blocked_tasks: 0,
            priority_counts: { medium: 1 },
            total_activity: 4,
            completion_timeline: [
              { date: "2026-12-06", activity_count: 1, completed_tasks: 0, completed_projects: 0 },
              { date: "2026-12-07", activity_count: 3, completed_tasks: 1, completed_projects: 0 },
            ],
          },
    );

    renderPage(<AnalyticsPage />);
    expect(await screen.findByText(/2026-12-07 · 3 events · 1 done/)).toBeVisible();
    await user.click(screen.getByTitle("2026-12-06: 1 events, 0 tasks completed"));
    expect(screen.getByText(/2026-12-06 · 1 events · 0 done/)).toBeVisible();
  });
});
