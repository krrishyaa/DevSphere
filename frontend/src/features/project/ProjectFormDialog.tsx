import { useEffect } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { projectSchema, type ProjectForm } from "../../lib/schemas";
import type { Project } from "../../lib/types";
import { Button, Dialog, Field, Input, Select, Textarea } from "../../components/ui";

const blank: ProjectForm = { name: "", description: "", status: "planning", tech_stack: "", repository_url: "", start_date: "", target_date: "" };

export function ProjectFormDialog({ open, onClose, project, onSubmit, busy }: {
  open: boolean;
  onClose: () => void;
  project?: Project;
  onSubmit: (data: Record<string, unknown>) => void;
  busy: boolean;
}) {
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ProjectForm>({ resolver: zodResolver(projectSchema), defaultValues: blank });
  useEffect(() => {
    reset(project ? {
      name: project.name,
      description: project.description || "",
      status: project.status,
      tech_stack: project.tech_stack.join(", "),
      repository_url: project.repository_url || "",
      start_date: project.start_date || "",
      target_date: project.target_date || "",
    } : blank);
  }, [open, project, reset]);

  const submit = handleSubmit((value) => onSubmit({
    name: value.name,
    description: value.description || null,
    status: value.status,
    tech_stack: value.tech_stack?.split(",").map((part) => part.trim()).filter(Boolean) || [],
    repository_url: value.repository_url || null,
    start_date: value.start_date || null,
    target_date: value.target_date || null,
  }));

  return <Dialog open={open} onClose={onClose} title={project ? "Edit project" : "Create a project"}>
    <form onSubmit={submit} className="form-stack">
      <Field label="Project name" error={errors.name?.message}><Input autoFocus placeholder="e.g. Atlas API" {...register("name")} /></Field>
      <Field label="Description" error={errors.description?.message}><Textarea placeholder="What are you building?" {...register("description")} /></Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Status"><Select {...register("status")}><option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option><option value="archived">Archived</option></Select></Field>
        <Field label="Technology stack" hint="Separate items with commas"><Input placeholder="TypeScript, FastAPI" {...register("tech_stack")} /></Field>
      </div>
      <Field label="Repository URL" error={errors.repository_url?.message}><Input placeholder="https://github.com/you/repo" {...register("repository_url")} /></Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Start date"><Input type="date" {...register("start_date")} /></Field>
        <Field label="Target date" error={errors.target_date?.message}><Input type="date" {...register("target_date")} /></Field>
      </div>
      <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={busy}>{busy ? "Saving…" : project ? "Save changes" : "Create project"}</Button></div>
    </form>
  </Dialog>;
}
