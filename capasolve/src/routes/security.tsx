import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldCheck, Key, HardDrive, Activity, Mail } from "lucide-react";

export const Route = createFileRoute("/security")({
  head: () => ({
    meta: [
      { title: "Security and Compliance | CapaSolve" },
      {
        name: "description",
        content:
          "How CapaSolve isolates tenant data, verifies sessions and API keys, and protects your planning data.",
      },
    ],
  }),
  component: SecurityPage,
});

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: typeof ShieldCheck;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="font-bold text-base text-foreground flex items-center gap-2">
        <Icon className="h-4.5 w-4.5 text-primary" />
        {title}
      </h3>
      {children}
    </section>
  );
}

function SecurityPage() {
  return (
    <div className="flex-1 py-16 px-6 relative bg-gradient-to-b from-background via-muted/10 to-background text-left">
      <div className="max-w-3xl mx-auto space-y-8 relative z-10">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            Security & Compliance
          </h1>
          <p className="text-muted-foreground text-xs">
            How we protect your industrial planning data.
          </p>
        </div>

        <Card className="border-border/60 bg-card/60 backdrop-blur-md shadow-sm">
          <CardContent className="pt-6 space-y-6 text-sm text-muted-foreground leading-relaxed">
            <Section icon={ShieldCheck} title="1. Multi-tenant data isolation">
              <p>
                Every workspace (organization) is isolated. The browser never connects to the
                database: all reads and writes go through server endpoints that resolve your
                organization from your verified session and scope every query to it. Records you
                reference by ID (schedules, machine groups, capacity profiles, invitations) are
                checked for ownership before they are read or changed.
              </p>
              <p>
                As an additional layer, PostgreSQL row-level security is enabled on all tenant
                tables, so database roles other than the application service cannot read another
                organization's rows.
              </p>
            </Section>

            <Section icon={Key} title="2. Authentication & access control">
              <p>
                Sign-in is handled by Neon Auth (email/password or Google). The session token is
                kept in the browser, and every server request re-verifies it against the auth
                database, so expired or revoked sessions are rejected. Roles (Admin, Developer,
                Guest) are enforced on the server; team administration, API-key management and
                workspace export or deletion are admin-only.
              </p>
              <p>
                ERP/REST API keys are generated with 192 bits of randomness, shown once, and stored
                only as SHA-256 hashes. Keys are scoped (read / write / solve), can be revoked
                instantly, and are rate-limited to 100 requests per minute.
              </p>
            </Section>

            <Section icon={HardDrive} title="3. Encryption, storage & backups">
              <p>
                All traffic is served over HTTPS (TLS) with HSTS. Data is stored in Neon Postgres
                and Neon object storage, which encrypt data at rest. The database supports
                point-in-time restore.
              </p>
            </Section>

            <Section icon={Activity} title="4. Application hardening & monitoring">
              <p>
                Responses carry security headers (HSTS, frame blocking, content-type sniffing
                protection, and a content security policy in report-only mode). Cross-origin
                requests are restricted to an allow-list. Request sizes and AI usage are capped per
                organization. Server errors are logged centrally, and dependencies are audited for
                known vulnerabilities on every change.
              </p>
            </Section>

            <Section icon={Mail} title="5. Reporting a vulnerability">
              <p>
                If you believe you have found a security issue, please email{" "}
                <a className="text-primary underline" href="mailto:security@digitalbiz.tech">
                  security@digitalbiz.tech
                </a>{" "}
                with steps to reproduce. Please do not publicly disclose the issue until we have
                responded.
              </p>
            </Section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
