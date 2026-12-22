export type ProjectStatus = "planning" | "active" | "on_hold" | "completed" | "archived";
export type TaskStatus = "todo" | "in_progress" | "done" | "blocked";
export type TaskPriority = "low" | "medium" | "high" | "critical";

export interface Profile {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  status: ProjectStatus;
  tech_stack: string[];
  repository_url: string | null;
  start_date: string | null;
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectProgress extends Project {
  completed_tasks: number;
  total_tasks: number;
  progress_percent: number;
}

export interface Task {
  id: string;
  user_id: string;
  project_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Activity {
  id: string;
  event_type: string;
  related_entity_type: string | null;
  related_entity_id: string | null;
  event_metadata: Record<string, unknown>;
  created_at: string;
}

export interface Dashboard {
  total_projects: number;
  active_projects: number;
  completed_projects: number;
  pending_tasks: number;
  recent_projects: Project[];
  project_progress: ProjectProgress[];
  recent_activity: Activity[];
  focus_tasks: Task[];
}
