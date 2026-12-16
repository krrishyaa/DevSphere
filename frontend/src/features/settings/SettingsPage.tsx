import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Check, CircleUserRound, Laptop, LogOut, Moon, Palette, Sun } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../app/AuthProvider";
import { api } from "../../lib/api";
import type { Profile } from "../../lib/types";
import { Button, Card, ErrorPanel, Input, Loading, PageHeader } from "../../components/ui";

const themes = [
  { value: "light", label: "Light", icon: Sun, description: "High-contrast light surface" },
  { value: "dark", label: "Dark", icon: Moon, description: "Default dark slate theme" },
  { value: "system", label: "System", icon: Laptop, description: "Match your OS setting" },
];

type Preferences = {
  theme: string;
  notifications_enabled: boolean;
  task_due_reminders: boolean;
  project_milestone_reminders: boolean;
  updated_at: string;
};

export function SettingsPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const client = useQueryClient();
  const profile = useQuery({ queryKey: ["profile"], queryFn: () => api<Profile>("/me") });
  const preferences = useQuery({ queryKey: ["preferences"], queryFn: () => api<Preferences>("/me/preferences") });
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState("");
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (profile.data) {
      setName(profile.data.display_name);
      setAvatar(profile.data.avatar_url || "");
    }
  }, [profile.data]);

  const saveProfile = useMutation({
    mutationFn: (body: { display_name: string; avatar_url: string | null }) => api<Profile>("/me", { method: "PATCH", body: JSON.stringify(body) }),
    onSuccess: (value) => {
      client.setQueryData(["profile"], value);
      setSaved(true);
      setError("");
      window.setTimeout(() => setSaved(false), 2500);
    },
    onError: (cause) => setError(cause.message),
  });
  const saveTheme = useMutation({
    mutationFn: (theme: string) => api<Preferences>("/me/preferences", { method: "PUT", body: JSON.stringify({ theme }) }),
    onSuccess: (value) => { client.setQueryData(["preferences"], value); setError(""); },
    onError: (cause) => setError(cause.message),
  });
  const saveNotificationPreference = useMutation({
    mutationFn: (value: Partial<Pick<Preferences, "notifications_enabled" | "task_due_reminders" | "project_milestone_reminders">>) =>
      api<Preferences>("/me/preferences", { method: "PUT", body: JSON.stringify(value) }),
    onSuccess: (value) => { client.setQueryData(["preferences"], value); setError(""); },
    onError: (cause) => setError(cause.message),
  });

  const selectedTheme = preferences.data?.theme || "dark";

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaved(false);
    setError("");
    saveProfile.mutate({ display_name: name.trim(), avatar_url: avatar.trim() || null });
  }

  async function logout() {
    try {
      await auth.signOut();
    } finally {
      client.clear();
      navigate("/login", { replace: true });
    }
  }

  if (profile.isLoading || preferences.isLoading) return <div className="page-wide"><Loading label="Loading settings" /></div>;
  if (profile.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Settings" description="Account and workspace preferences." />
        <ErrorPanel message={profile.error.message} onRetry={() => void profile.refetch()} />
      </div>
    );
  }
  if (preferences.isError) {
    return (
      <div className="page-wide">
        <PageHeader title="Settings" description="Account and workspace preferences." />
        <ErrorPanel message={preferences.error.message} onRetry={() => void preferences.refetch()} />
      </div>
    );
  }
  if (!preferences.data) return <div className="page-wide"><Loading label="Loading preferences" /></div>;

  return (
    <div className="page-wide settings-page">
      <PageHeader eyebrow="ACCOUNT & PREFERENCES" title="Settings" description="Manage your profile, theme, notification preferences, and active session." />
      {error && <div className="mb-4"><ErrorPanel message={error} /></div>}

      <section className="settings-section">
        <div className="settings-section-heading">
          <span className="settings-heading-icon"><CircleUserRound size={16} /></span>
          <div>
            <h2>Profile</h2>
            <p>Your display identity across DevSphere.</p>
          </div>
        </div>
        <Card className="settings-card">
          <form onSubmit={submit} className="profile-settings-form">
            <div className="settings-avatar">{name.trim().slice(0, 1).toUpperCase() || "D"}</div>
            <div className="profile-fields">
              <label className="field-wrap">
                <span className="field-label">Display name</span>
                <Input value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required />
              </label>
              <label className="field-wrap">
                <span className="field-label">Email address</span>
                <Input value={profile.data?.email || auth.session?.user.email || ""} readOnly disabled />
                <span className="field-hint">Managed by Supabase Auth.</span>
              </label>
              <label className="field-wrap">
                <span className="field-label">Avatar URL <span className="optional-label">OPTIONAL</span></span>
                <Input value={avatar} onChange={(event) => setAvatar(event.target.value)} type="url" placeholder="https://example.com/avatar.png" />
              </label>
              <div className="profile-save-row">
                <Button disabled={saveProfile.isPending}>
                  {saved && <Check size={14} />}
                  {saveProfile.isPending ? "Saving…" : saved ? "Changes saved" : "Save profile"}
                </Button>
                {saved && <span className="save-confirmation">Profile updated.</span>}
              </div>
            </div>
          </form>
        </Card>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span className="settings-heading-icon"><Palette size={16} /></span>
          <div>
            <h2>Appearance</h2>
            <p>Select your color mode for this device.</p>
          </div>
        </div>
        <Card className="appearance-card">
          {themes.map(({ value, label, icon: Icon, description }) => (
            <button
              key={value}
              type="button"
              className={`theme-choice ${selectedTheme === value ? "theme-choice-active" : ""}`}
              onClick={() => saveTheme.mutate(value)}
              aria-pressed={selectedTheme === value}
            >
              <span className="theme-choice-icon"><Icon size={16} /></span>
              <span className="theme-choice-copy">
                <b>{label}</b>
                <small>{description}</small>
              </span>
              <span className="theme-radio">{selectedTheme === value && <i />}</span>
            </button>
          ))}
        </Card>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span className="settings-heading-icon"><BellRing size={16} /></span>
          <div>
            <h2>Notifications</h2>
            <p>Choose which reminders appear in your notification inbox.</p>
          </div>
        </div>
        <Card className="notification-preferences">
          {([
            ["notifications_enabled", "Notification center", "Show reminders and event notifications."],
            ["task_due_reminders", "Task deadlines", "Notify when tasks are due soon or overdue."],
            ["project_milestone_reminders", "Project milestones", "Notify when project target dates are approaching."],
          ] as const).map(([key, title, description]) => (
            <div className="notification-preference-row" key={key}>
              <span>
                <b>{title}</b>
                <small>{description}</small>
              </span>
              <button
                className={`preference-toggle ${preferences.data[key] ? "preference-toggle-on" : ""}`}
                type="button"
                role="switch"
                aria-checked={preferences.data[key]}
                aria-label={title}
                disabled={saveNotificationPreference.isPending || (key !== "notifications_enabled" && !preferences.data.notifications_enabled)}
                onClick={() => saveNotificationPreference.mutate({ [key]: !preferences.data[key] })}
              >
                <i />
              </button>
            </div>
          ))}
        </Card>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <span className="settings-heading-icon"><LogOut size={16} /></span>
          <div>
            <h2>Session</h2>
            <p>Manage the active session on this browser.</p>
          </div>
        </div>
        <Card className="session-card">
          <div>
            <b>Signed in as {profile.data?.email || auth.session?.user.email}</b>
            <span>Your workspace records remain private to this account.</span>
          </div>
          <Button variant="secondary" onClick={() => void logout()}><LogOut size={14} />Sign out</Button>
        </Card>
      </section>
    </div>
  );
}
