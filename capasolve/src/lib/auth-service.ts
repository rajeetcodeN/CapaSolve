import { toast } from "sonner";
import { neonAuth, getAccessToken } from "./neon-auth";
import { useAppStore } from "./store";
import { bootstrapAccountServerFn, acceptInvitationServerFn } from "./account.server";

export type UserRole = "ADMIN" | "DEVELOPER" | "GUEST";

const WORKSPACE_OWNER_KEY = "capasolve_workspace_owner";

/**
 * Drops every piece of workspace data kept in this browser (orders, machines, settings),
 * keeping only the theme and language preference. Used on sign-out and when a different
 * account signs in on the same browser, so one user never sees or saves another user's data.
 */
export function resetLocalWorkspace() {
  const { theme, language } = useAppStore.getState();
  useAppStore.setState({ ...useAppStore.getInitialState(), theme, language }, true);
  try {
    localStorage.removeItem(WORKSPACE_OWNER_KEY);
  } catch {
    // storage unavailable
  }
}

/**
 * The owner is stored inside the persisted workspace, so it travels with the data. A sign-out in
 * another tab cannot leave behind data without an owner that the next user would then inherit.
 */
function claimLocalWorkspace(userId: string, orgId: string) {
  const owner = `${userId}:${orgId}`;
  let legacyOwner: string | null = null;
  try {
    legacyOwner = localStorage.getItem(WORKSPACE_OWNER_KEY);
    localStorage.removeItem(WORKSPACE_OWNER_KEY);
  } catch {
    // storage unavailable
  }
  const previous = useAppStore.getState().workspaceOwner ?? legacyOwner;
  if (previous && previous !== owner) resetLocalWorkspace();
  useAppStore.setState({ workspaceOwner: owner });
}

const PENDING_SIGNUP_KEY = "capasolve_pending_signup";
const PENDING_SIGNUP_MAX_AGE_MS = 14 * 24 * 3600 * 1000;

interface PendingSignup {
  email: string;
  invite?: string;
  companyName?: string;
  fullName?: string;
  savedAt: number;
}

/**
 * Keeps signup details while the user verifies their email, so the first sign-in afterwards can
 * still join the inviting workspace or create the workspace with the company name they entered.
 */
export function savePendingSignup(details: Omit<PendingSignup, "savedAt">) {
  try {
    localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify({ ...details, savedAt: Date.now() }));
  } catch {
    // storage unavailable: the user can still use the invite link again
  }
}

/**
 * Call after sign-in and before `syncUserSession`. Accepts a pending invitation for this email
 * (otherwise the server would create a new workspace) and returns the saved workspace details.
 */
export async function consumePendingSignup(
  email: string,
): Promise<{ companyName?: string; fullName?: string; inviteError?: string }> {
  let pending: PendingSignup | null = null;
  try {
    const raw = localStorage.getItem(PENDING_SIGNUP_KEY);
    pending = raw ? (JSON.parse(raw) as PendingSignup) : null;
  } catch {
    return {};
  }
  if (
    !pending ||
    pending.email.trim().toLowerCase() !== email.trim().toLowerCase() ||
    Date.now() - pending.savedAt > PENDING_SIGNUP_MAX_AGE_MS
  ) {
    return {};
  }
  try {
    localStorage.removeItem(PENDING_SIGNUP_KEY);
  } catch {
    // ignore
  }

  let inviteError: string | undefined;
  if (pending.invite) {
    const token = await getAccessToken();
    if (token) {
      const res = await acceptInvitationServerFn({ data: { token, invite: pending.invite } });
      if (!res.success) inviteError = res.error;
    }
  }
  return { companyName: pending.companyName, fullName: pending.fullName, inviteError };
}

function clearAppSession() {
  useAppStore.getState().setUser(null);
  useAppStore.getState().setOrganization(null);
  useAppStore.getState().setRole("GUEST");
}

/**
 * Loads the verified account + workspace from the server and syncs it into the app store.
 * `options.companyName` / `options.fullName` are only used when a brand-new workspace is created.
 */
export async function syncUserSession(
  forceRefresh = false,
  options: { companyName?: string; fullName?: string } = {},
) {
  const {
    data: { session },
    error: sessionError,
  } = await neonAuth.getSession(forceRefresh);

  if (sessionError || !session?.access_token) {
    clearAppSession();
    return null;
  }

  // First sign-in after email verification, from any entry point: join the invited workspace
  // before bootstrap, which would otherwise create a new one.
  const pending = session.user?.email ? await consumePendingSignup(session.user.email) : {};
  if (pending.inviteError) {
    toast.error(
      `The invitation could not be accepted: ${pending.inviteError} Ask the admin for a new invite.`,
    );
  }

  const res = await bootstrapAccountServerFn({
    data: {
      token: session.access_token,
      companyName: options.companyName ?? pending.companyName,
      fullName: options.fullName ?? pending.fullName,
    },
  });

  if (!res.success) {
    if (res.status === 401) {
      await neonAuth.signOut();
      clearAppSession();
      return null;
    }
    throw new Error(res.error);
  }

  const { user, organization, role } = res.account;
  claimLocalWorkspace(user.id, organization.id);
  useAppStore.getState().setUser(user);
  useAppStore.getState().setOrganization(organization);
  useAppStore.getState().setRole(role);
  void useAppStore.getState().autoLoadFromCloud();
  return user;
}

export function setupAuthListener() {
  if (typeof window === "undefined") return;

  syncUserSession().catch((err) => {
    console.debug("[AuthService] Background session sync check:", err?.message);
  });

  const handleStorage = (e: StorageEvent) => {
    if (e.key === "capasolve_neon_session") {
      syncUserSession().catch((err) => {
        console.debug("[AuthService] Storage sync check:", err?.message);
      });
    }
  };

  window.addEventListener("storage", handleStorage);
  return () => window.removeEventListener("storage", handleStorage);
}

/** Requests a password reset email. The reset link is only ever delivered by email. */
export async function sendPasswordResetEmail(email: string): Promise<{ success: boolean }> {
  const redirectTo =
    typeof window !== "undefined" ? `${window.location.origin}/reset-password` : "/reset-password";

  const res = await fetch(`/api/auth/request-password-reset`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, redirectTo }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || "Failed to send password reset request.");
  }

  return { success: true };
}

/**
 * Completes a password reset using the token from the reset email, or changes the password of
 * the signed-in user (requires the current password).
 */
export async function updateUserPassword(
  newPassword: string,
  token?: string,
  currentPassword?: string,
) {
  if (token) {
    const res = await fetch(`/api/auth/reset-password`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, newPassword }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || "Invalid or expired reset token. Please request a new link.");
    }
    return { success: true };
  }

  if (!currentPassword) {
    throw new Error("Missing reset token. Please request a new password reset link.");
  }
  return neonAuth.changePassword(currentPassword, newPassword);
}

export async function signInWithOAuthProvider(provider: "google", inviteToken?: string) {
  const origin = window.location.origin;
  const redirectUrl = inviteToken
    ? `${origin}/auth/callback?invite=${encodeURIComponent(inviteToken)}`
    : `${origin}/auth/callback`;

  const res = await fetch(`/api/auth/sign-in/social`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ provider, callbackURL: redirectUrl }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    if (
      err.code === "INVALID_CALLBACKURL" ||
      err.error === "Invalid callbackURL" ||
      res.status === 403
    ) {
      throw new Error(
        `Domain "${origin}" is not authorized by Neon Auth. Add it in the Neon Console under Auth -> Domains.`,
      );
    }
    throw new Error(err.message || err.error || "Failed to initialize Google authentication.");
  }

  const data = await res.json();
  if (!data?.url) throw new Error("No authorization URL returned from auth server.");
  window.location.href = data.url;
}

export async function signOutUser() {
  await neonAuth.signOut();
  resetLocalWorkspace();
  clearAppSession();
}
