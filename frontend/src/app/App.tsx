import { lazy, Suspense } from "react";
import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { authConfigured } from "./authConfig";
import { AuthSetupPage } from "../features/auth/AuthSetupPage";
import { Loading } from "../components/ui";

const AppShell = lazy(() => import("./AppShell").then((module) => ({ default: module.AppShell })));
const AuthPage = lazy(() => import("../features/auth/AuthPage").then((module) => ({ default: module.AuthPage })));
const DashboardPage = lazy(() => import("../features/dashboard/DashboardPage").then((module) => ({ default: module.DashboardPage })));
const ProjectsPage = lazy(() => import("../features/projects/ProjectsPage").then((module) => ({ default: module.ProjectsPage })));
const ProjectDetailPage = lazy(() => import("../features/project/ProjectDetailPage").then((module) => ({ default: module.ProjectDetailPage })));
const TasksPage = lazy(() => import("../features/tasks/TasksPage").then((module) => ({ default: module.TasksPage })));
const ActivityPage = lazy(() => import("../features/activity/ActivityPage").then((module) => ({ default: module.ActivityPage })));
const IntegrationsPage = lazy(() => import("../features/integrations/IntegrationsPage").then((module) => ({ default: module.IntegrationsPage })));
const AnalyticsPage = lazy(() => import("../features/analytics/AnalyticsPage").then((module) => ({ default: module.AnalyticsPage })));
const SearchPage = lazy(() => import("../features/search/SearchPage").then((module) => ({ default: module.SearchPage })));
const AssistantPage = lazy(() => import("../features/assistant/AssistantPage").then((module) => ({ default: module.AssistantPage })));
const NotificationsPage = lazy(() => import("../features/notifications/NotificationsPage").then((module) => ({ default: module.NotificationsPage })));
const ReportsPage = lazy(() => import("../features/reports/ReportsPage").then((module) => ({ default: module.ReportsPage })));
const SettingsPage = lazy(() => import("../features/settings/SettingsPage").then((module) => ({ default: module.SettingsPage })));

function ProtectedWorkspace() {
  const auth = useAuth();
  const location = useLocation();
  if (!authConfigured) return <AuthSetupPage />;
  if (auth.loading) return <div className="auth-loading"><Loading label="Checking your session" /></div>;
  if (!auth.session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return <AppShell><Outlet /></AppShell>;
}

function LoginRoute() {
  const auth = useAuth();
  if (authConfigured && auth.loading && !auth.recovery) return <div className="auth-loading"><Loading label="Checking your session" /></div>;
  if (authConfigured && auth.session && !auth.recovery) return <Navigate to="/" replace />;
  return <AuthPage />;
}

export default function App() {
  return <Suspense fallback={<div className="auth-loading"><Loading label="Opening DevSphere" /></div>}><Routes>
    <Route path="/login" element={<LoginRoute />} />
    <Route element={<ProtectedWorkspace />}>
      <Route index element={<DashboardPage />} />
      <Route path="projects" element={<ProjectsPage />} />
      <Route path="projects/:projectId" element={<ProjectDetailPage />} />
      <Route path="tasks" element={<TasksPage />} />
      <Route path="activity" element={<ActivityPage />} />
      <Route path="integrations" element={<IntegrationsPage />} />
      <Route path="analytics" element={<AnalyticsPage />} />
      <Route path="search" element={<SearchPage />} />
      <Route path="assistant" element={<AssistantPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="settings" element={<SettingsPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></Suspense>;
}
