import { describe, expect, it } from "vitest";
import { projectSchema, taskSchema } from "../lib/schemas";

describe("form schemas", () => {
  it("requires a non-empty project name and validates the target date", () => {
    expect(projectSchema.safeParse({ name: "  ", status: "planning" }).success).toBe(false);
    const result = projectSchema.safeParse({ name: "Atlas", status: "active", start_date: "2026-04-20", target_date: "2026-04-19" });
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.issues[0].path).toContain("target_date");
  });

  it("rejects unknown task states and accepts a project-free task", () => {
    expect(taskSchema.safeParse({ title: "Ship route", status: "waiting", priority: "low" }).success).toBe(false);
    expect(taskSchema.safeParse({ title: "Ship route", status: "todo", priority: "low" }).success).toBe(true);
  });
});
