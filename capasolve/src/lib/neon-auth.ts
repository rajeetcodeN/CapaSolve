/**
 * Neon Auth (Managed Better Auth) browser client.
 *
 * All calls go through the same-origin proxy at `/api/auth` (see src/server.ts), so the
 * session cookie is first-party. The session token returned by `get-session` is cached in
 * localStorage only as a hint for the UI and as the bearer token for server functions; the
 * server re-verifies it against `neon_auth.session` on every call.
 */

const isBrowser = typeof window !== "undefined";

export const NEON_AUTH_BASE_URL = "/api/auth";

export interface NeonAuthUserMetadata {
  full_name?: string;
  avatar_url?: string | null;
  [key: string]: unknown;
}

export interface NeonAuthUser {
  id: string;
  email: string;
  user_metadata?: NeonAuthUserMetadata;
  created_at?: string;
}

/** Subset of Neon Auth (Better Auth) JSON responses used by this client. */
interface AuthApiResponse {
  user?: { id: string; email: string; name?: string | null; image?: string | null };
  session?: { token?: string; expiresAt?: string };
  message?: string;
  error?: string | { message?: string };
  code?: string;
}

export interface NeonAuthSession {
  user: NeonAuthUser;
  token?: string;
  access_token?: string;
  expires_at?: number;
}

const STORAGE_KEY = "capasolve_neon_session";

function readCachedSession(): NeonAuthSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const session: NeonAuthSession = JSON.parse(raw);
    if (!session.access_token || (session.expires_at && session.expires_at < Date.now())) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function writeCachedSession(session: NeonAuthSession | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable (private mode etc.)
  }
}

async function authFetch(
  path: string,
  body?: unknown,
): Promise<{ ok: boolean; status: number; data: AuthApiResponse }> {
  const res = await fetch(`${NEON_AUTH_BASE_URL}${path}`, {
    method: body === undefined ? "GET" : "POST",
    credentials: "include",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as AuthApiResponse;
  return { ok: res.ok, status: res.status, data };
}

function errorFrom(data: AuthApiResponse, fallback: string): Error {
  const nested = typeof data?.error === "object" ? data.error?.message : data?.error;
  return new Error(data?.message || nested || fallback);
}

/** Turns a get-session response into the cached session (or clears it when there is none). */
function storeSessionFrom(ok: boolean, data: AuthApiResponse): NeonAuthSession | null {
  if (ok && data?.user && data?.session?.token) {
    const session: NeonAuthSession = {
      user: {
        id: data.user.id,
        email: data.user.email,
        user_metadata: {
          full_name: data.user.name || data.user.email?.split("@")[0],
          avatar_url: data.user.image,
        },
      },
      token: data.session.token,
      access_token: data.session.token,
      expires_at: data.session.expiresAt
        ? new Date(data.session.expiresAt).getTime()
        : Date.now() + 24 * 60 * 60 * 1000,
    };
    writeCachedSession(session);
    return session;
  }
  writeCachedSession(null);
  return null;
}

const verifierExchanges = new Map<string, Promise<NeonAuthSession | null>>();

export const neonAuth = {
  async getSession(
    forceRefresh = false,
  ): Promise<{ data: { session: NeonAuthSession | null }; error: Error | null }> {
    if (!isBrowser) return { data: { session: null }, error: null };

    if (!forceRefresh) {
      const cached = readCachedSession();
      if (cached) return { data: { session: cached }, error: null };
    }

    try {
      const { ok, data } = await authFetch("/get-session");
      return { data: { session: storeSessionFrom(ok, data) }, error: null };
    } catch (err) {
      // Network failure: fall back to the cached hint; the server still re-verifies it.
      return {
        data: { session: readCachedSession() },
        error: err instanceof Error ? err : new Error(String(err)),
      };
    }
  },

  /**
   * Finishes Google sign-in. Neon Auth returns to our callback with `neon_auth_session_verifier`;
   * spending it on get-session (with the challenge cookie set at sign-in) creates the session
   * cookie. Each verifier works once, so concurrent calls share one request.
   */
  completeOAuthSignIn(verifier: string): Promise<NeonAuthSession | null> {
    let pending = verifierExchanges.get(verifier);
    if (!pending) {
      pending = authFetch(`/get-session?neon_auth_session_verifier=${encodeURIComponent(verifier)}`)
        .then(({ ok, data }) => storeSessionFrom(ok, data))
        .catch(() => null);
      verifierExchanges.set(verifier, pending);
    }
    return pending;
  },

  async signUp(email: string, password: string, metadata: NeonAuthUserMetadata = {}) {
    try {
      const { ok, data } = await authFetch("/sign-up/email", {
        email,
        password,
        name: metadata.full_name || email.split("@")[0],
      });
      if (!ok) throw errorFrom(data, "Signup failed.");
      const { data: sessionData } = await neonAuth.getSession(true);
      return {
        data: { user: sessionData.session?.user ?? null, session: sessionData.session },
        // Null session with ok=true means email verification is required first.
        error: null,
      };
    } catch (err) {
      return { data: { user: null, session: null }, error: err as Error };
    }
  },

  async signIn(email: string, password: string) {
    try {
      const { ok, data } = await authFetch("/sign-in/email", { email, password });
      if (!ok) throw errorFrom(data, "Invalid email or password.");
      const { data: sessionData } = await neonAuth.getSession(true);
      if (!sessionData.session) throw new Error("Sign-in succeeded but no session was created.");
      return {
        data: { user: sessionData.session.user, session: sessionData.session },
        error: null,
      };
    } catch (err) {
      return { data: { user: null, session: null }, error: err as Error };
    }
  },

  async changePassword(currentPassword: string, newPassword: string) {
    const { ok, data } = await authFetch("/change-password", {
      currentPassword,
      newPassword,
      revokeOtherSessions: true,
    });
    if (!ok) throw errorFrom(data, "Could not change password.");
    return { success: true };
  },

  async signOut() {
    if (isBrowser) {
      try {
        await authFetch("/sign-out", {});
      } catch {
        // ignore network errors; local state is still cleared
      }
      writeCachedSession(null);
    }
    return { error: null };
  },
};

/** Returns the current bearer token for server functions, or null if signed out. */
export async function getAccessToken(): Promise<string | null> {
  const { data } = await neonAuth.getSession();
  return data.session?.access_token ?? null;
}
