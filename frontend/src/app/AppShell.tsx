import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Activity, BarChart3, Bell, Bot, ChevronDown, Code2, Command, FolderKanban, LayoutDashboard, LogOut, Menu, Moon, Search, Settings, Sun, X, ListTodo, PlugZap, CheckCheck, FileBarChart } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthProvider";
import { api } from "../lib/api";
import type { Profile } from "../lib/types";
import { ErrorPanel, Loading } from "../components/ui";

const navItems = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/projects", label: "My projects", icon: FolderKanban },
  { to: "/tasks", label: "Tasks", icon: ListTodo },
  { to: "/activity", label: "Activity", icon: Activity },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/reports", label: "Reports & exports", icon: FileBarChart },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/assistant", label: "Assistant", icon: Bot },
  { to: "/integrations", label: "Integrations", icon: PlugZap },
];

const titles: Record<string, string> = {
  "/": "Overview", "/projects": "My projects", "/tasks": "Tasks", "/activity": "Activity", "/notifications": "Notifications", "/reports": "Reports & exports", "/analytics": "Analytics", "/assistant": "Assistant", "/search": "Search", "/integrations": "Integrations", "/settings": "Settings",
};

type NotificationItem = { id: string; title: string; message: string; notification_type: string; entity_type: string | null; entity_id: string | null; read_at: string | null; created_at: string };

export function AppShell({ children }: PropsWithChildren) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const preferencesQuery = useQuery({ queryKey: ["preferences"], queryFn: () => api<{ theme: string }>("/me/preferences") });
  const notificationsQuery = useQuery({ queryKey: ["notifications"], queryFn: () => api<{ items: NotificationItem[]; unread_count: number }>("/notifications?limit=8"), refetchInterval: 60_000 });
  const markRead = useMutation({ mutationFn: (id: string) => api<NotificationItem>(`/notifications/${id}/read`, { method: "POST" }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["notifications"] }); } });
  const markAllRead = useMutation({ mutationFn: () => api<{ updated: number }>("/notifications/read-all", { method: "POST" }), onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["notifications"] }); } });
  const themeMutation = useMutation({
    mutationFn: (theme: string) => api<{ theme: string }>("/me/preferences", { method: "PUT", body: JSON.stringify({ theme }) }),
    onSuccess: (value) => { queryClient.setQueryData(["preferences"], value); applyTheme(value.theme); },
  });
  const currentTheme = preferencesQuery.data?.theme || localStorage.getItem("devsphere-theme") || "dark";

  useEffect(() => { applyTheme(currentTheme); }, [currentTheme]);
  useEffect(() => setMobileOpen(false), [location.pathname]);
  useEffect(() => {
    function movePointer(event: PointerEvent) {
      const x = Math.round((event.clientX / window.innerWidth) * 100);
      const y = Math.round((event.clientY / window.innerHeight) * 100);
      document.documentElement.style.setProperty("--pointer-x", `${x}%`);
      document.documentElement.style.setProperty("--pointer-y", `${y}%`);
    }
    window.addEventListener("pointermove", movePointer, { passive: true });
    return () => window.removeEventListener("pointermove", movePointer);
  }, []);
  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); searchInput.current?.focus(); }
      if (event.key === "Escape") setNotificationsOpen(false);
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  function applyTheme(theme: string) {
    const resolved = theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
    document.documentElement.classList.toggle("light", resolved === "light");
    localStorage.setItem("devsphere-theme", theme);
  }

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    const query = searchText.trim();
    if (query) navigate(`/search?q=${encodeURIComponent(query)}`);
  }

  async function logout() {
    try {
      await auth.signOut();
    } finally {
      queryClient.clear();
      navigate("/login", { replace: true });
    }
  }

  const profileName = profileQuery.data?.display_name || auth.session?.user.user_metadata.full_name || auth.session?.user.email?.split("@")[0] || "Developer";
  const routeTitle = location.pathname.startsWith("/projects/") ? "Project workspace" : titles[location.pathname] || "Workspace";

  return <div className="app-shell">
    <div className="ambient-field" aria-hidden="true"><span className="ambient-grid" /><span className="ambient-glow ambient-glow-a" /><span className="ambient-glow ambient-glow-b" /><span className="ambient-noise" /><span className="ambient-mote mote-a" /><span className="ambient-mote mote-b" /><span className="ambient-mote mote-c" /></div>
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><span className="brand-mark"><Code2 size={17} /></span><span>devsphere</span><span className="brand-dot">.</span><button className="sidebar-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={19} /></button></div>
      <div className="workspace-label"><span className="workspace-avatar">{profileName.slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1"><b>{profileName}</b><small>Personal desk</small></span><ChevronDown size={15} /></div>
      <p className="nav-caption">Your desk</p>
      <nav className="main-nav" aria-label="Main navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink end={end} key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{label === "Tasks" && <span className="nav-trailing-dot" />}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><span className="tip-spark">✦</span><b>A note from the workbench</b><p>Open a task when you know the next move.</p><span className="tip-orbit orbit-one" /><span className="tip-orbit orbit-two" /></div>
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}><Settings size={17} /><span>Settings</span></NavLink>
        <div className="sidebar-version">DEVSPHERE DESK <span>v0.1</span></div>
      </div>
    </aside>
    {mobileOpen && <button aria-label="Close navigation overlay" className="mobile-backdrop" onClick={() => setMobileOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><div className="topbar-title"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button><span className="crumb-muted">Workspace</span><span className="crumb-slash">/</span><strong>{routeTitle}</strong></div>
        <div className="topbar-actions"><form className="global-search" onSubmit={runSearch}><Search size={15} /><input ref={searchInput} aria-label="Search your workspace" placeholder="Search your workspace…" value={searchText} onChange={(event) => setSearchText(event.target.value)} /><kbd><Command size={11} /> K</kbd></form><div className="topbar-divider" /><div className="notification-wrap"><button className="topbar-icon notification-trigger" aria-label={`Notifications${notificationsQuery.data?.unread_count ? `, ${notificationsQuery.data.unread_count} unread` : ""}`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)}><Bell size={17} />{Boolean(notificationsQuery.data?.unread_count) && <i className="notification-dot" />}</button>{notificationsOpen && <section className="notification-popover" aria-label="Notifications"><div className="notification-heading"><div><b>Notifications</b><small>{notificationsQuery.data?.unread_count || 0} unread</small></div><button disabled={!notificationsQuery.data?.unread_count || markAllRead.isPending} onClick={() => markAllRead.mutate()}><CheckCheck size={14} />Mark all read</button></div>{notificationsQuery.isLoading ? <p className="notification-empty">Loading notifications…</p> : notificationsQuery.isError ? <p className="notification-empty" role="alert">{notificationsQuery.error.message}</p> : notificationsQuery.data?.items.length ? <div className="notification-items">{notificationsQuery.data.items.map((item) => <button key={item.id} className={`notification-item ${item.read_at ? "" : "notification-unread"}`} onClick={() => { markRead.mutate(item.id); setNotificationsOpen(false); navigate(item.entity_type === "project" && item.entity_id ? `/projects/${item.entity_id}` : item.entity_type === "task" && item.entity_id ? `/tasks?task_id=${item.entity_id}` : item.entity_type === "integration" ? "/integrations" : "/activity"); }}><b>{item.title}</b><span>{item.message}</span><small>{new Date(item.created_at).toLocaleString()}</small></button>)}</div> : <p className="notification-empty">You’re all caught up. Deadlines and project milestones will appear here.</p>}<button className="notification-history" onClick={() => { setNotificationsOpen(false); navigate("/notifications"); }}>View notification history <Activity size={14} /></button></section>}</div><details className="profile-menu"><summary aria-label="Open account menu"><span className="profile-avatar">{profileName.slice(0, 1).toUpperCase()}</span><ChevronDown size={14} /></summary><div className="profile-dropdown"><div className="profile-dropdown-name"><b>{profileName}</b><small>{auth.session?.user.email}</small></div><button onClick={() => navigate("/settings")}><Settings size={15} />Settings</button><button onClick={() => themeMutation.mutate(currentTheme === "dark" ? "light" : "dark")}><>{currentTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}</>{currentTheme === "dark" ? "Light appearance" : "Dark appearance"}</button><button className="logout-action" onClick={() => void logout()}><LogOut size={15} />Sign out</button></div></details></div>
      </header>
      <main className="page-content">{profileQuery.isLoading ? <Loading label="Opening your workspace" /> : profileQuery.isError ? <div className="page-wide"><ErrorPanel message={profileQuery.error.message} onRetry={() => void profileQuery.refetch()} /></div> : children}</main>
      <footer className="app-footer"><span>Made for the work in progress.</span><span><i /> DevSphere desk</span></footer>
    </div>
  </div>;
}
