import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/store";
import { useTranslations } from "@/lib/translations";
import { toast } from "sonner";
import { Factory, Rocket } from "lucide-react";

import { neonAuth } from "@/lib/neon-auth";
import { getInvitationPreviewServerFn, acceptInvitationServerFn } from "@/lib/account.server";
import { syncUserSession, savePendingSignup } from "@/lib/auth-service";
import { cn, getErrorMessage } from "@/lib/utils";

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>) => ({
    invite: typeof search.invite === "string" ? search.invite : "",
  }),
  head: () => ({
    meta: [
      { title: "Create a workspace | CapaSolve" },
      {
        name: "description",
        content: "Create your CapaSolve account and optimize your factory processes.",
      },
    ],
  }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const search = Route.useSearch();
  const inviteToken =
    search?.invite ||
    (typeof window !== "undefined"
      ? new URL(window.location.href).searchParams.get("invite") || ""
      : "");

  const { language } = useTranslations();
  const { user } = useAppStore();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [company, setCompany] = useState("");
  const [machines, setMachines] = useState("1-5");
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const consentMessage =
    language === "de"
      ? "Bitte stimmen Sie den Nutzungsbedingungen und der Datenschutzerklärung zu."
      : "Please accept the Terms of Service and Privacy Policy.";

  const [inviteDetails, setInviteDetails] = useState<{
    orgName: string;
    email: string;
    role: string;
  } | null>(null);

  useEffect(() => {
    if (!inviteToken) return;
    let isMounted = true;
    async function loadInvite() {
      try {
        const res = await getInvitationPreviewServerFn({ data: { invite: inviteToken } });
        if (res.success && isMounted) {
          setInviteDetails({
            orgName: res.orgName,
            email: res.email,
            role: res.role,
          });
          setEmail(res.email);
          setCompany(res.orgName);
        } else if (isMounted) {
          toast.error("This invitation link is invalid or has expired.");
        }
      } catch (err) {
        console.warn("Could not load invitation details:", err);
      }
    }
    loadInvite();
    return () => {
      isMounted = false;
    };
  }, [inviteToken]);

  // If already logged in, route straight to dashboard
  useEffect(() => {
    if (user) {
      navigate({ to: "/dashboard" });
    }
  }, [user, navigate]);

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !password || (!company && !inviteDetails)) {
      toast.error("Please fill in all required fields.");
      return;
    }
    if (!agreed) {
      toast.error(consentMessage);
      return;
    }

    setLoading(true);
    try {
      const { data: authData, error: authError } = await neonAuth.signUp(email, password, {
        full_name: name,
      });

      if (authError) {
        toast.error(authError.message || "Signup failed.");
        return;
      }

      if (!authData.session?.access_token) {
        // Neon Auth requires email verification before a session is issued. Keep the invite and
        // company name for the first sign-in, or the user would get a new empty workspace.
        // With an invite the user joins that workspace; its name is never used for a new one.
        savePendingSignup({
          email,
          invite: inviteDetails ? inviteToken : undefined,
          companyName: inviteDetails ? undefined : company,
          fullName: name,
        });
        toast.success(
          language === "de"
            ? "Konto erstellt. Bitte bestätigen Sie Ihre E-Mail-Adresse und melden Sie sich dann an."
            : "Account created. Please verify your email address, then sign in.",
        );
        navigate({ to: "/login" });
        return;
      }

      // 1. Invitation signup: join the inviting organization (server checks the invited email)
      if (inviteToken && inviteDetails) {
        const accepted = await acceptInvitationServerFn({
          data: { token: authData.session.access_token, invite: inviteToken },
        });
        if (!accepted.success) {
          toast.error(accepted.error);
        }
      }

      // 2. Load (or, for new admins, provision) the workspace on the server
      const synced = await syncUserSession(true, {
        companyName: inviteDetails ? undefined : company,
        fullName: name,
      });
      if (!synced) {
        toast.error("Could not load your workspace. Please sign in again.");
        navigate({ to: "/login" });
        return;
      }

      if (inviteDetails) {
        toast.success(
          language === "de"
            ? `Willkommen bei ${inviteDetails.orgName}!`
            : `Welcome to ${inviteDetails.orgName}!`,
        );
        navigate({ to: "/dashboard" });
        return;
      }

      toast.success(
        language === "de"
          ? `Willkommen bei CapaSolve! Ihr Administratorkonto für ${company} ist jetzt aktiv.`
          : `Welcome to CapaSolve. The ${company} workspace is ready.`,
      );
      navigate({ to: "/dashboard" });
    } catch (err) {
      toast.error(getErrorMessage(err) || "An error occurred during registration.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center flex-grow py-16 px-6 bg-slate-50/50 dark:bg-slate-950">
      <Card className="w-full max-w-lg border border-slate-200 dark:border-slate-800 shadow-2xs rounded-2xl bg-white dark:bg-slate-900 z-10">
        <CardHeader className="space-y-2 text-center pt-8">
          <div className="flex justify-center">
            <div className="p-2.5 bg-slate-100 dark:bg-slate-800 rounded-xl text-slate-700 dark:text-slate-200">
              <Rocket className="h-5 w-5" />
            </div>
          </div>
          <CardTitle className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            {inviteDetails
              ? language === "de"
                ? "Einladung annehmen"
                : "Join Factory Workspace"
              : language === "de"
                ? "Kostenlos registrieren"
                : "Create your workspace"}
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            {inviteDetails
              ? language === "de"
                ? `Sie wurden eingeladen, der Organisation ${inviteDetails.orgName} als ${inviteDetails.role} beizutreten.`
                : `You've been invited to join ${inviteDetails.orgName} as a ${inviteDetails.role}.`
              : language === "de"
                ? "Erstellen Sie Ihr Konto, um die Produktionsplaner-SaaS zu starten."
                : "CapaSolve is free while it is in beta. No payment details needed."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-5">
          {inviteDetails && (
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-200">
              <Factory className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Joining <strong>{inviteDetails.orgName}</strong> with role{" "}
                <strong>{inviteDetails.role}</strong>.
              </span>
            </div>
          )}

          <form onSubmit={handleSignup} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Name */}
              <div className="space-y-1">
                <Label
                  htmlFor="signup-name"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {language === "de" ? "Ihr Name" : "Your Name"} *
                </Label>
                <Input
                  id="signup-name"
                  placeholder="e.g. John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                  required
                />
              </div>

              {/* Email Address */}
              <div className="space-y-1">
                <Label
                  htmlFor="signup-email"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {language === "de" ? "E-Mail-Adresse" : "Email Address"} *
                </Label>
                <Input
                  id="signup-email"
                  type="email"
                  placeholder="e.g. name@factory.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={Boolean(inviteDetails)}
                  className={cn(
                    "text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800",
                    inviteDetails && "opacity-75 bg-slate-100 dark:bg-slate-800 cursor-not-allowed",
                  )}
                  required
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1">
              <Label
                htmlFor="signup-password"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {language === "de" ? "Passwort" : "Password"} *
              </Label>
              <Input
                id="signup-password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* Company Name */}
              <div className="space-y-1">
                <Label
                  htmlFor="signup-company"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {language === "de" ? "Firmenname" : "Company Name"} *
                </Label>
                <Input
                  id="signup-company"
                  placeholder="e.g. Tesla Giga Berlin"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  disabled={Boolean(inviteDetails)}
                  className={cn(
                    "text-xs bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800",
                    inviteDetails && "opacity-75 bg-slate-100 dark:bg-slate-800 cursor-not-allowed",
                  )}
                  required
                />
              </div>

              {/* Estimate Machines */}
              <div className="space-y-1">
                <Label
                  htmlFor="signup-machines"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {language === "de" ? "Anzahl der Maschinen" : "Estimated Machines"}
                </Label>
                <select
                  id="signup-machines"
                  value={machines}
                  onChange={(e) => setMachines(e.target.value)}
                  className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2.5 py-1 text-xs h-8 outline-none focus:ring-1 focus:ring-slate-900 cursor-pointer text-slate-800 dark:text-slate-200"
                >
                  <option value="1-5">1 - 5 machines</option>
                  <option value="5-20">5 - 20 machines</option>
                  <option value="20-100">20 - 100 machines</option>
                  <option value="100+">100+ machines</option>
                </select>
              </div>
            </div>

            <label className="flex items-start gap-2 text-[11px] text-slate-600 dark:text-slate-400 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer"
              />
              <span>
                {language === "de" ? "Ich stimme den " : "I agree to the "}
                <Link to="/terms" target="_blank" className="underline hover:text-foreground">
                  {language === "de" ? "Nutzungsbedingungen" : "Terms of Service"}
                </Link>
                {language === "de" ? " zu und habe die " : " and have read the "}
                <Link to="/privacy" target="_blank" className="underline hover:text-foreground">
                  {language === "de" ? "Datenschutzerklärung" : "Privacy Policy"}
                </Link>
                {language === "de" ? " gelesen." : "."}
              </span>
            </label>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={loading}
              className="w-full text-xs h-9 mt-5 cursor-pointer bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 font-semibold shadow-2xs"
            >
              {loading
                ? language === "de"
                  ? "Registrierung läuft..."
                  : "Creating Account..."
                : language === "de"
                  ? "Registrierung abschließen"
                  : "Create account"}
            </Button>
          </form>

          {/* Social Sign-In Mockups */}
          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
            <span className="flex-shrink mx-3 text-[10px] text-slate-400 uppercase tracking-wider font-semibold">
              {language === "de" ? "oder registrieren mit" : "or continue with"}
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-800"></div>
          </div>

          <Button
            variant="outline"
            size="sm"
            type="button"
            className="w-full text-xs h-9 cursor-pointer gap-2 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
            onClick={async () => {
              if (!agreed) {
                toast.error(consentMessage);
                return;
              }
              try {
                const { signInWithOAuthProvider } = await import("@/lib/auth-service");
                await signInWithOAuthProvider("google", inviteToken || undefined);
              } catch (err) {
                toast.error(getErrorMessage(err) || "Google authentication failed.");
              }
            }}
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                fill="#EA4335"
              />
            </svg>
            <span>{language === "de" ? "Mit Google registrieren" : "Continue with Google"}</span>
          </Button>

          {/* Call to Sign In */}
          <div className="text-center text-xs text-slate-500 mt-3 pt-1">
            {language === "de" ? "Bereits ein Konto?" : "Already have an account?"}{" "}
            <Link
              to="/login"
              className="text-slate-900 dark:text-white font-semibold underline underline-offset-2"
            >
              {language === "de" ? "Einloggen" : "Sign In"}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
