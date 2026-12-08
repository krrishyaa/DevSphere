import { supabase } from "../app/supabase";

const baseUrl = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "ApiError";
  }
}

let refreshInFlight: Promise<string | null> | null = null;
let localSignOutInFlight: Promise<void> | null = null;

function refreshAccessToken(): Promise<string | null> {
  if (!supabase) return Promise.resolve(null);
  if (!refreshInFlight) {
    refreshInFlight = supabase.auth.refreshSession()
      .then(({ data, error }) => error ? null : data.session?.access_token ?? null)
      .catch(() => null)
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

function clearExpiredSession(): Promise<void> {
  if (!supabase) return Promise.resolve();
  const client = supabase;
  if (!localSignOutInFlight) {
    localSignOutInFlight = Promise.resolve()
      .then(() => client.auth.signOut({ scope: "local" }))
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => { localSignOutInFlight = null; });
  }
  return localSignOutInFlight;
}

async function fetchWithAuth(path: string, init: RequestInit, accept: string): Promise<Response> {
  const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
  const accessToken = data.session?.access_token ?? null;
  const send = (token: string | null) => {
    const headers = new Headers(init.headers);
    headers.set("Accept", accept);
    if (init.body) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${baseUrl}${path}`, { ...init, headers });
  };

  let response = await send(accessToken);
  if (response.status === 401 && accessToken && supabase) {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken && refreshedToken !== accessToken) response = await send(refreshedToken);
    if (response.status === 401) await clearExpiredSession();
  }
  return response;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetchWithAuth(path, init, "application/json");
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null;
    const message = typeof body?.detail === "string" ? body.detail : `Request failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type DownloadResult = { filename: string; total: number | null; truncated: boolean };

export async function downloadFile(path: string): Promise<DownloadResult> {
  const response = await fetchWithAuth(path, {}, "application/json, text/csv, text/markdown");
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: unknown } | null;
    const message = typeof body?.detail === "string" ? body.detail : `Export failed (${response.status}).`;
    throw new ApiError(message, response.status);
  }
  const blob = await response.blob();
  const filename = response.headers.get("content-disposition")?.match(/filename="([A-Za-z0-9._-]+)"/)?.[1] || "devsphere-export";
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
  const totalHeader = response.headers.get("x-export-total");
  return {
    filename,
    total: totalHeader === null ? null : Number(totalHeader),
    truncated: response.headers.get("x-export-truncated") === "true",
  };
}
