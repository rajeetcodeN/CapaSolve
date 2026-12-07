import { useAppStore } from "./store";
import { neonAuth } from "./neon-auth";

export async function checkAuthSession() {
  if (typeof window === "undefined") return { authenticated: true, user: null };

  try {
    const {
      data: { session },
    } = await neonAuth.getSession();
    if (session?.user) {
      return { authenticated: true, user: session.user };
    }
  } catch (err) {
    console.error("Auth session check error:", err);
  }

  // Fallback check on Zustand store user
  const storeUser = useAppStore.getState().user;

  if (storeUser) {
    return { authenticated: true, user: storeUser };
  }

  return { authenticated: false, user: null };
}

export const PUBLIC_ROUTES = [
  "/",
  "/pricing",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/auth/callback",
  "/about",
  "/contact",
  "/privacy",
  "/security",
  "/documentation",
  "/api-reference",
  "/support",
  "/terms",
];

export function isPublicRoute(pathname: string): boolean {
  if (pathname === "/documentation" || pathname.startsWith("/documentation/")) {
    return true;
  }
  return PUBLIC_ROUTES.includes(pathname);
}
