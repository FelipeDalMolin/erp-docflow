import { api, setCsrf } from "./api";
import type { Session } from "./api";

let pending: Promise<Session> | undefined;
export async function loadSession(): Promise<Session> {
  const session = await api("/me");
  setCsrf(session.csrf);
  return session;
}

export function bootstrapSession(): Promise<Session> {
  if (!pending) {
    pending = (async () => {
      const params = new URLSearchParams(window.location.hash.slice(1));
      const token = params.get("access");
      if (token) {
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        await api("/auth/login", { method: "POST", body: JSON.stringify({ token }) });
      }
      return loadSession();
    })().finally(() => { pending = undefined; });
  }
  return pending;
}
