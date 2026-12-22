import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { FocusQueue } from "../features/dashboard/FocusQueue";
import type { Task } from "../lib/types";

const task: Task = {
  id: "task-1", user_id: "user-1", project_id: null, title: "Finish parser",
  description: null, status: "todo", priority: "high", due_date: "2026-12-22",
  created_at: "2026-12-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
};

describe("FocusQueue", () => {
  it("links directly to open work and shows its priority", () => {
    render(<MemoryRouter><FocusQueue tasks={[task]} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /finish parser/i })).toHaveAttribute("href", "/tasks?task_id=task-1");
    expect(screen.getByText("High")).toBeInTheDocument();
  });

  it("explains the empty state", () => {
    render(<MemoryRouter><FocusQueue tasks={[]} /></MemoryRouter>);
    expect(screen.getByText(/no open tasks/i)).toBeInTheDocument();
  });
});
