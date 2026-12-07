import { z } from "zod";

const optionalUrl = z.string().url().or(z.literal("")).optional();

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Give this project a name.").max(120),
  description: z.string().max(5000).optional(),
  status: z.enum(["planning", "active", "on_hold", "completed", "archived"]),
  tech_stack: z.string().optional(),
  repository_url: optionalUrl,
  start_date: z.string().optional(),
  target_date: z.string().optional(),
}).refine((value) => !value.start_date || !value.target_date || value.target_date >= value.start_date, {
  path: ["target_date"], message: "Target date must be on or after the start date.",
});

export const taskSchema = z.object({
  title: z.string().trim().min(1, "Give this task a title.").max(180),
  description: z.string().max(5000).optional(),
  project_id: z.string().optional(),
  status: z.enum(["todo", "in_progress", "done", "blocked"]),
  priority: z.enum(["low", "medium", "high", "critical"]),
  due_date: z.string().optional(),
});

export const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Name is required.").max(120),
  avatar_url: optionalUrl,
});

export type ProjectForm = z.infer<typeof projectSchema>;
export type TaskForm = z.infer<typeof taskSchema>;
