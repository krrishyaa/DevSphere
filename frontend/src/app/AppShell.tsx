import { useEffect, useMemo, useRef, useState, type PropsWithChildren } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  BarChart3,
  Bell,
  Bot,
  CheckCheck,
  ChevronDown,
  Code2,
  Command,
  FileBarChart,
  FolderKanban,
  Keyboard,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PlugZap,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./AuthProvider";
import { api } from "../lib/api";
import type { Profile } from "../lib/types";
import { Dialog, ErrorPanel, Loading } from "../components/ui";

const navGroups = [
  {
    label: "Workspace",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
      { to: "/projects", label: "Projects", icon: FolderKanban },
      { to: "/tasks", label: "Tasks", icon: ListTodo },
    ],
  },
  {
    label: "Activity",
    items: [
      { to: "/activity", label: "Activity", icon: Activity },
      { to: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Tools",
    items: [
      { to: "/reports", label: "Reports & exports", icon: FileBarChart },
      { to: "/analytics", label: "Analytics", icon: BarChart3 },
      { to: "/assistant", label: "Assistant", icon: Bot },
      { to: "/integrations", label: "Integrations", icon: PlugZap },
    ],
  },
];

const titles: Record<string, string> = {
  "/": "Overview",
  "/projects": "My projects",
  "/tasks": "Tasks",
  "/activity": "Activity",
  "/notifications": "Notifications",
  "/reports": "Reports & exports",
  "/analytics": "Analytics",
  "/assistant": "Assistant",
  "/search": "Search",
  "/integrations": "Integrations",
  "/settings": "Settings",
};

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  notification_type: string;
  entity_type: string | null;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
};

type QuickCommand = {
  id: string;
  label: string;
  shortcut?: string;
  icon: typeof LayoutDashboard;
  run: () => void;
};

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable;
}

export function AppShell({ children }: PropsWithChildren) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("devsphere-sidebar-collapsed") === "true");
  const [searchText, setSearchText] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandIndex, setCommandIndex] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const searchInput = useRef<HTMLInputElement>(null);
  const searchWrap = useRef<HTMLDivElement>(null);
  const createWrap = useRef<HTMLDivElement>(null);
  const notificationWrap = useRef<HTMLDivElement>(null);
  const profileWrap = useRef<HTMLDivElement>(null);

  const profileQuery = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const preferencesQuery = useQuery({ queryKey: ["preferences"], queryFn: () => api<{ theme: string }>("/me/preferences") });
  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () => api<{ items: NotificationItem[]; unread_count: number }>("/notifications?limit=8"),
    refetchInterval: 60_000,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => api<NotificationItem>(`/notifications/${id}/read`, { method: "POST" }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["notifications"] }); },
  });
  const markAllRead = useMutation({
    mutationFn: () => api<{ updated: number }>("/notifications/read-all", { method: "POST" }),
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ["notifications"] }); },
  });
  const themeMutation = useMutation({
    mutationFn: (theme: string) => api<{ theme: string }>("/me/preferences", { method: "PUT", body: JSON.stringify({ theme }) }),
    onSuccess: (value) => { queryClient.setQueryData(["preferences"], value); applyTheme(value.theme); },
  });
  const currentTheme = preferencesQuery.data?.theme || localStorage.getItem("devsphere-theme") || "dark";

  useEffect(() => { applyTheme(currentTheme); }, [currentTheme]);
  useEffect(() => {
    setMobileOpen(false);
    setCommandOpen(false);
    setCreateOpen(false);
    setNotificationsOpen(false);
    setProfileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (searchWrap.current && !searchWrap.current.contains(target)) setCommandOpen(false);
      if (createWrap.current && !createWrap.current.contains(target)) setCreateOpen(false);
      if (notificationWrap.current && !notificationWrap.current.contains(target)) setNotificationsOpen(false);
      if (profileWrap.current && !profileWrap.current.contains(target)) setProfileOpen(false);
    }
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, []);

  useEffect(() => {
    function onShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInput.current?.focus();
        setCommandOpen(true);
        return;
      }
      if (event.key === "Escape") {
        setCommandOpen(false);
        setCreateOpen(false);
        setNotificationsOpen(false);
        setProfileOpen(false);
        setShortcutsOpen(false);
        return;
      }
      if (isEditableElement(event.target)) return;
      if (event.key === "/") {
        event.preventDefault();
        searchInput.current?.focus();
        setCommandOpen(true);
      } else if (event.key === "[") {
        setCollapsed((value) => {
          const next = !value;
          localStorage.setItem("devsphere-sidebar-collapsed", String(next));
          return next;
        });
      } else if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen((open) => !open);
      }
    }
    window.addEventListener("keydown", onShortcut);
    return () => window.removeEventListener("keydown", onShortcut);
  }, []);

  function applyTheme(theme: string) {
    const prefersDark = typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches;
    const resolved = theme === "system" ? (prefersDark ? "dark" : "light") : theme;
    document.documentElement.classList.toggle("light", resolved === "light");
    localStorage.setItem("devsphere-theme", theme);
  }

  function toggleSidebar() {
    setCollapsed((value) => {
      const next = !value;
      localStorage.setItem("devsphere-sidebar-collapsed", String(next));
      return next;
    });
  }

  const quickCommands = useMemo<QuickCommand[]>(() => {
    const base: QuickCommand[] = [
      { id: "new-project", label: "Create new project", shortcut: "P", icon: Plus, run: () => navigate("/projects?new=1") },
      { id: "new-task", label: "Create new task", shortcut: "T", icon: ListTodo, run: () => navigate("/tasks?new=1") },
      { id: "go-overview", label: "Go to Overview", icon: LayoutDashboard, run: () => navigate("/") },
      { id: "go-projects", label: "Go to Projects", icon: FolderKanban, run: () => navigate("/projects") },
      { id: "go-tasks", label: "Go to Tasks", icon: ListTodo, run: () => navigate("/tasks") },
      { id: "go-analytics", label: "Go to Analytics", icon: BarChart3, run: () => navigate("/analytics") },
      { id: "go-integrations", label: "Go to Integrations", icon: PlugZap, run: () => navigate("/integrations") },
      { id: "toggle-theme", label: `Switch to ${currentTheme === "dark" ? "light" : "dark"} theme`, icon: currentTheme === "dark" ? Sun : Moon, run: () => themeMutation.mutate(currentTheme === "dark" ? "light" : "dark") },
    ];
    const query = searchText.trim().toLowerCase();
    if (!query) return base;
    const filtered = base.filter((item) => item.label.toLowerCase().includes(query));
    return [
      { id: "search-all", label: `Search workspace for "${searchText.trim()}"`, shortcut: "Enter", icon: Search, run: () => navigate(`/search?q=${encodeURIComponent(searchText.trim())}`) },
      ...filtered,
    ];
  }, [currentTheme, navigate, searchText, themeMutation]);

  useEffect(() => { setCommandIndex(0); }, [searchText, commandOpen]);

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    const query = searchText.trim();
    setCommandOpen(false);
    if (query) {
      navigate(`/search?q=${encodeURIComponent(query)}`);
      return;
    }
    const chosen = quickCommands[commandIndex];
    if (chosen) chosen.run();
  }

  function handleSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!commandOpen || !quickCommands.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setCommandIndex((index) => (index + 1) % quickCommands.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setCommandIndex((index) => (index - 1 + quickCommands.length) % quickCommands.length);
    }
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
  const unreadCount = notificationsQuery.data?.unread_count || 0;

  return (
    <div className={`app-shell ${collapsed ? "app-shell-collapsed" : ""}`}>
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-top-row">
          <div className="sidebar-brand">
            <span className="brand-mark"><Code2 size={16} /></span>
            <span className="sidebar-brand-text">devsphere<span className="brand-dot">.</span></span>
          </div>
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar ([)" : "Collapse sidebar ([)"}
            onClick={toggleSidebar}
          >
            {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}
          </button>
          <button type="button" className="sidebar-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}>
            <X size={18} />
          </button>
        </div>

        <div className="workspace-label" title={profileName}>
          <span className="workspace-avatar">{profileName.slice(0, 1).toUpperCase()}</span>
          <span className="workspace-text min-w-0 flex-1">
            <b>{profileName}</b>
            <small>Personal workspace</small>
          </span>
        </div>

        <nav className="nav-groups" aria-label="Main navigation">
          {navGroups.map((group) => (
            <section className="nav-group" key={group.label}>
              <p className="nav-caption">{group.label}</p>
              <div className="main-nav">
                {group.items.map(({ to, label, icon: Icon, end }) => (
                  <NavLink
                    end={end}
                    key={to}
                    to={to}
                    title={collapsed ? label : undefined}
                    className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
                  >
                    <Icon size={16} strokeWidth={1.8} />
                    <span>{label}</span>
                    {to === "/notifications" && unreadCount > 0 && <em className="nav-badge not-italic">{unreadCount}</em>}
                  </NavLink>
                ))}
              </div>
            </section>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <NavLink
            to="/settings"
            title={collapsed ? "Settings" : undefined}
            className={({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`}
          >
            <Settings size={16} />
            <span>Settings</span>
          </NavLink>
          <div className="sidebar-version"><span>DEVSPHERE</span><span>v0.1</span></div>
        </div>
      </aside>

      {mobileOpen && <button type="button" aria-label="Close navigation overlay" className="mobile-backdrop" onClick={() => setMobileOpen(false)} />}

      <div className="main-column">
        <header className="topbar">
          <div className="topbar-title">
            <button type="button" className="mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
              <Menu size={18} />
            </button>
            <span className="crumb-muted">Workspace</span>
            <span className="crumb-slash">/</span>
            <strong>{routeTitle}</strong>
          </div>

          <div className="topbar-actions">
            <div ref={searchWrap} className="search-box-wrap">
              <form className="global-search" onSubmit={runSearch}>
                <Search size={14} />
                <input
                  ref={searchInput}
                  aria-label="Search your workspace"
                  placeholder="Search or jump to…"
                  value={searchText}
                  onFocus={() => setCommandOpen(true)}
                  onKeyDown={handleSearchKeyDown}
                  onChange={(event) => {
                    setSearchText(event.target.value);
                    setCommandOpen(true);
                  }}
                />
                <kbd><Command size={10} />K</kbd>
              </form>
              {commandOpen && (
                <div className="command-popover" role="region" aria-label="Quick commands">
                  <div className="command-popover-header">
                    <span>QUICK COMMANDS</span>
                    <span>↑↓ navigate · Esc close</span>
                  </div>
                  <div className="command-popover-list">
                    {quickCommands.map((item, index) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`command-item ${index === commandIndex ? "command-item-active" : ""}`}
                          onClick={() => {
                            setCommandOpen(false);
                            item.run();
                          }}
                        >
                          <span className="command-item-left"><Icon size={14} /><span className="truncate">{item.label}</span></span>
                          {item.shortcut && <kbd>{item.shortcut}</kbd>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div ref={createWrap} className="menu-wrap">
              <button
                type="button"
                className="create-trigger"
                aria-label="Create new item"
                aria-expanded={createOpen}
                onClick={() => setCreateOpen((open) => !open)}
              >
                <Plus size={15} />
                <ChevronDown size={12} />
              </button>
              {createOpen && (
                <div className="action-menu">
                  <button type="button" onClick={() => { setCreateOpen(false); navigate("/projects?new=1"); }}>
                    <FolderKanban size={14} />New project
                  </button>
                  <button type="button" onClick={() => { setCreateOpen(false); navigate("/tasks?new=1"); }}>
                    <ListTodo size={14} />New task
                  </button>
                </div>
              )}
            </div>

            <div ref={notificationWrap} className="notification-wrap">
              <button
                type="button"
                className="topbar-icon notification-trigger"
                aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
              >
                <Bell size={15} />
                {Boolean(unreadCount) && <i className="notification-dot" />}
              </button>
              {notificationsOpen && (
                <section className="notification-popover" aria-label="Notifications">
                  <div className="notification-heading">
                    <div>
                      <b>Notifications</b>
                      <small>{unreadCount} unread</small>
                    </div>
                    <button type="button" disabled={!unreadCount || markAllRead.isPending} onClick={() => markAllRead.mutate()}>
                      <CheckCheck size={14} />Mark all read
                    </button>
                  </div>
                  {notificationsQuery.isLoading ? (
                    <p className="notification-empty">Loading notifications…</p>
                  ) : notificationsQuery.isError ? (
                    <p className="notification-empty" role="alert">{notificationsQuery.error.message}</p>
                  ) : notificationsQuery.data?.items.length ? (
                    <div className="notification-items">
                      {notificationsQuery.data.items.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`notification-item ${item.read_at ? "" : "notification-unread"}`}
                          onClick={() => {
                            markRead.mutate(item.id);
                            setNotificationsOpen(false);
                            navigate(
                              item.entity_type === "project" && item.entity_id
                                ? `/projects/${item.entity_id}`
                                : item.entity_type === "task" && item.entity_id
                                  ? `/tasks?task_id=${item.entity_id}`
                                  : item.entity_type === "integration"
                                    ? "/integrations"
                                    : "/activity",
                            );
                          }}
                        >
                          <b>{item.title}</b>
                          <span>{item.message}</span>
                          <small>{new Date(item.created_at).toLocaleString()}</small>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="notification-empty">No unread notifications.</p>
                  )}
                  <button
                    type="button"
                    className="notification-history"
                    onClick={() => { setNotificationsOpen(false); navigate("/notifications"); }}
                  >
                    View notification history <Activity size={13} />
                  </button>
                </section>
              )}
            </div>

            <button
              type="button"
              className="topbar-icon"
              aria-label={currentTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              title={currentTheme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              onClick={() => themeMutation.mutate(currentTheme === "dark" ? "light" : "dark")}
            >
              {currentTheme === "dark" ? <Sun size={15} /> : <Moon size={15} />}
            </button>

            <div className="topbar-divider" />

            <div ref={profileWrap} className="menu-wrap">
              <button
                type="button"
                className="profile-trigger"
                aria-label="Open account menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((open) => !open)}
              >
                <span className="profile-avatar">{profileName.slice(0, 1).toUpperCase()}</span>
                <ChevronDown size={13} />
              </button>
              {profileOpen && (
                <div className="profile-dropdown">
                  <div className="profile-dropdown-name">
                    <b>{profileName}</b>
                    <small>{auth.session?.user.email}</small>
                  </div>
                  <button type="button" onClick={() => { setProfileOpen(false); navigate("/settings"); }}>
                    <Settings size={14} />Settings
                  </button>
                  <button type="button" onClick={() => { setProfileOpen(false); setShortcutsOpen(true); }}>
                    <Keyboard size={14} />Keyboard shortcuts
                  </button>
                  <button
                    type="button"
                    onClick={() => { setProfileOpen(false); themeMutation.mutate(currentTheme === "dark" ? "light" : "dark"); }}
                  >
                    {currentTheme === "dark" ? <Sun size={14} /> : <Moon size={14} />}
                    {currentTheme === "dark" ? "Light appearance" : "Dark appearance"}
                  </button>
                  <button type="button" className="logout-action" onClick={() => void logout()}>
                    <LogOut size={14} />Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          {profileQuery.isLoading ? (
            <Loading label="Loading workspace" />
          ) : profileQuery.isError ? (
            <div className="page-wide"><ErrorPanel message={profileQuery.error.message} onRetry={() => void profileQuery.refetch()} /></div>
          ) : (
            children
          )}
        </main>

        <footer className="app-footer">
          <span>DevSphere · Personal developer workspace</span>
          <span><i /> Workspace ready</span>
        </footer>
      </div>

      <Dialog open={shortcutsOpen} title="Keyboard shortcuts" onClose={() => setShortcutsOpen(false)}>
        <div className="shortcuts-list">
          <div className="shortcut-row"><span>Focus search & commands</span><kbd>Ctrl / ⌘ + K</kbd></div>
          <div className="shortcut-row"><span>Quick search</span><kbd>/</kbd></div>
          <div className="shortcut-row"><span>Toggle sidebar</span><kbd>[</kbd></div>
          <div className="shortcut-row"><span>Keyboard shortcuts</span><kbd>?</kbd></div>
          <div className="shortcut-row"><span>Close open menus</span><kbd>Esc</kbd></div>
        </div>
      </Dialog>
    </div>
  );
}
