import { useEffect, useState, type PropsWithChildren } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Activity, Bell, ChevronDown, Code2, Command, FolderKanban, LayoutDashboard, LogOut, Menu, Moon, Search, Settings, Sun, X, ListTodo, PlugZap } from "lucide-react";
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
  { to: "/integrations", label: "Integrations", icon: PlugZap },
];

const titles: Record<string, string> = {
  "/": "Overview", "/projects": "My projects", "/tasks": "Tasks", "/activity": "Activity", "/integrations": "Integrations", "/settings": "Settings",
};

export function AppShell({ children }: PropsWithChildren) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchText, setSearchText] = useState("");
  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const preferencesQuery = useQuery({ queryKey: ["preferences"], queryFn: () => api<{ theme: string }>("/me/preferences") });
  const themeMutation = useMutation({
    mutationFn: (theme: string) => api<{ theme: string }>("/me/preferences", { method: "PUT", body: JSON.stringify({ theme }) }),
    onSuccess: (value) => { queryClient.setQueryData(["preferences"], value); applyTheme(value.theme); },
  });
  const currentTheme = preferencesQuery.data?.theme || localStorage.getItem("devsphere-theme") || "dark";

  useEffect(() => { applyTheme(currentTheme); }, [currentTheme]);
  useEffect(() => setMobileOpen(false), [location.pathname]);

  function applyTheme(theme: string) {
    const resolved = theme === "system" ? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light") : theme;
    document.documentElement.classList.toggle("light", resolved === "light");
    localStorage.setItem("devsphere-theme", theme);
  }

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    const query = searchText.trim();
    if (query) navigate(`/projects?q=${encodeURIComponent(query)}`);
  }

  async function logout() {
    await auth.signOut();
    queryClient.clear();
    navigate("/login");
  }

  const profileName = profileQuery.data?.display_name || auth.session?.user.user_metadata.full_name || auth.session?.user.email?.split("@")[0] || "Developer";
  const routeTitle = location.pathname.startsWith("/projects/") ? "Project workspace" : titles[location.pathname] || "Workspace";

  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><span className="brand-mark"><Code2 size={17} /></span><span>devsphere</span><span className="brand-dot">.</span><button className="sidebar-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}><X size={19} /></button></div>
      <div className="workspace-label"><span className="workspace-avatar">{profileName.slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1"><b>{profileName}</b><small>Personal workspace</small></span><ChevronDown size={15} /></div>
      <p className="nav-caption">WORKSPACE</p>
      <nav className="main-nav" aria-label="Main navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink end={end} key={to} to={to} className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{label === "Tasks" && <span className="nav-trailing-dot" />}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-tip"><span className="tip-spark">✦</span><b>Keep your momentum</b><p>Small steps move good work forward.</p><span className="tip-orbit orbit-one" /><span className="tip-orbit orbit-two" /></div>
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}><Settings size={17} /><span>Settings</span></NavLink>
        <div className="sidebar-version">DEVSPHERE WORKSPACE <span>v0.1</span></div>
      </div>
    </aside>
    {mobileOpen && <button aria-label="Close navigation overlay" className="mobile-backdrop" onClick={() => setMobileOpen(false)} />}
    <div className="main-column">
      <header className="topbar"><div className="topbar-title"><button className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={20} /></button><span className="crumb-muted">Workspace</span><span className="crumb-slash">/</span><strong>{routeTitle}</strong></div>
        <div className="topbar-actions"><form className="global-search" onSubmit={runSearch}><Search size={15} /><input aria-label="Search projects" placeholder="Search projects…" value={searchText} onChange={(event) => setSearchText(event.target.value)} /><kbd><Command size={11} /> K</kbd></form><div className="topbar-divider" /><button className="topbar-icon" aria-label="Open recent activity" title="Recent activity" onClick={() => navigate("/activity")}><Bell size={17} /></button><details className="profile-menu"><summary aria-label="Open account menu"><span className="profile-avatar">{profileName.slice(0, 1).toUpperCase()}</span><ChevronDown size={14} /></summary><div className="profile-dropdown"><div className="profile-dropdown-name"><b>{profileName}</b><small>{auth.session?.user.email}</small></div><button onClick={() => navigate("/settings")}><Settings size={15} />Settings</button><button onClick={() => themeMutation.mutate(currentTheme === "dark" ? "light" : "dark")}><>{currentTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}</>{currentTheme === "dark" ? "Light appearance" : "Dark appearance"}</button><button className="logout-action" onClick={() => void logout()}><LogOut size={15} />Sign out</button></div></details></div>
      </header>
      <main className="page-content">{profileQuery.isLoading ? <Loading label="Opening your workspace" /> : profileQuery.isError ? <div className="page-wide"><ErrorPanel message={profileQuery.error.message} onRetry={() => void profileQuery.refetch()} /></div> : children}</main>
      <footer className="app-footer"><span>Made for the work in progress.</span><span><i /> DevSphere workspace</span></footer>
    </div>
  </div>;
}
