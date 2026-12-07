import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { taskSchema, type TaskForm } from "../../lib/schemas";
import type { Project, Task } from "../../lib/types";
import { Button, Dialog, Field, Input, Select, Textarea } from "../../components/ui";

const blank: TaskForm = { title: "", description: "", project_id: "", status: "todo", priority: "medium", due_date: "" };

export function TaskFormDialog({ open, onClose, task, projects, projectId, onSubmit, busy }: {
  open: boolean;
  onClose: () => void;
  task?: Task;
  projects: Project[];
  projectId?: string;
  onSubmit: (data: Record<string, unknown>) => void;
  busy: boolean;
}) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<TaskForm>({ resolver: zodResolver(taskSchema), defaultValues: blank });
  useEffect(() => {
    reset(task ? {
      title: task.title,
      description: task.description || "",
      project_id: task.project_id || "",
      status: task.status,
      priority: task.priority,
      due_date: task.due_date || "",
    } : { ...blank, project_id: projectId || "" });
  }, [open, projectId, reset, task]);
  const submit = handleSubmit((value) => onSubmit({
    title: value.title,
    description: value.description || null,
    project_id: value.project_id || null,
    status: value.status,
    priority: value.priority,
    due_date: value.due_date || null,
  }));

  return <Dialog open={open} onClose={onClose} title={task ? "Edit task" : "Add a task"}>
    <form onSubmit={submit} className="form-stack">
      <Field label="Task title" error={errors.title?.message}><Input autoFocus placeholder="e.g. Ship the first endpoint" {...register("title")} /></Field>
      <Field label="Description"><Textarea placeholder="Add a little context…" {...register("description")} /></Field>
      <Field label="Project"><Select {...register("project_id")}><option value="">No project</option>{projects.filter((project) => project.status !== "archived").map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}</Select></Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Status"><Select {...register("status")}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="done">Done</option><option value="blocked">Blocked</option></Select></Field>
        <Field label="Priority"><Select {...register("priority")}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></Select></Field>
      </div>
      <Field label="Due date"><Input type="date" {...register("due_date")} /></Field>
      <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : task ? "Save changes" : "Create task"}</Button></div>
    </form>
  </Dialog>;
}
