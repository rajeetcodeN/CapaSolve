import { createFileRoute, Link } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service | CapaSolve" },
      {
        name: "description",
        content: "Terms for using CapaSolve during its free beta.",
      },
    ],
  }),
  component: TermsPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-bold text-base text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function TermsPage() {
  return (
    <div className="flex-1 py-16 px-6 text-left">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            Terms of Service
          </h1>
          <p className="text-muted-foreground text-xs">Last updated: 3 December 2026</p>
          <p className="text-xs rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-900 dark:text-amber-200 p-3">
            These terms cover the free beta and are being reviewed by a lawyer. We will email
            account holders before any change takes effect.
          </p>
        </div>

        <Card className="border-border/60 bg-card/60 shadow-sm">
          <CardContent className="pt-6 space-y-8 text-sm text-muted-foreground leading-relaxed">
            <Section title="1. The service and who provides it">
              <p>
                CapaSolve is a production scheduling service provided by Digital Biz Tech, 565 Metro
                Pl S, Ste 300, Dublin, OH 43017, USA (“we”). By creating an account you agree to
                these terms on behalf of yourself and, if you sign up for a company, that company.
              </p>
            </Section>

            <Section title="2. Free beta">
              <p>
                CapaSolve is in beta and free of charge. We do not collect payment details. If we
                introduce paid plans, we will tell you in advance, and nothing is charged unless you
                choose a paid plan.
              </p>
              <p>
                Beta software can contain errors, and features can change or be removed. We can end
                the beta with at least 30 days’ notice by email, and you will be able to export your
                data during that time.
              </p>
            </Section>

            <Section title="3. Your account">
              <p>
                Keep your sign-in details private. Workspace admins decide who joins the workspace
                and which role each person has. You are responsible for what happens in your
                workspace.
              </p>
              <p>
                Do not use CapaSolve to break the law, to attack or overload the service, to access
                another company’s workspace, or to resell the service.
              </p>
            </Section>

            <Section title="4. Your data">
              <p>
                You keep all rights to the production data you put into CapaSolve. You give us
                permission to store and process it only to run the service for you. We do not sell
                it or use it to train AI models. How we handle personal data is described in the{" "}
                <Link to="/privacy" className="text-primary underline">
                  Privacy Policy
                </Link>
                .
              </p>
              <p>
                Workspace admins can export the workspace and delete it in Settings at any time.
                Deletion is permanent.
              </p>
            </Section>

            <Section title="5. Schedules are suggestions">
              <p>
                CapaSolve calculates schedules from the data you provide. Planners must check every
                schedule against the real situation on the shop floor, including tooling, materials,
                staffing and safety, before acting on it.
              </p>
            </Section>

            <Section title="6. Liability">
              <p>
                Because the beta is free and provided as is, we give no warranty that it will be
                available, error-free or fit for a particular purpose, to the extent the law allows.
                We are not liable for production downtime, lost profit or indirect losses arising
                from use of the service, except where the law does not allow this to be limited, for
                example for intent, gross negligence or injury to life, body or health.
              </p>
            </Section>

            <Section title="7. Ending your use">
              <p>
                You can stop using CapaSolve at any time and delete your workspace in Settings. To
                delete your sign-in account as well, email{" "}
                <a className="text-primary underline" href="mailto:info@digitalbiz.tech">
                  info@digitalbiz.tech
                </a>
                . We can suspend an account that breaks these terms.
              </p>
            </Section>

            <Section title="8. Governing law">
              <p>
                The governing law and place of jurisdiction will be stated here after legal review.
                Mandatory consumer and data protection law of your country is not affected.
              </p>
            </Section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
