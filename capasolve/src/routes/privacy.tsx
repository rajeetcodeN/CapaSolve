import { createFileRoute } from "@tanstack/react-router";
import { Card, CardContent } from "@/components/ui/card";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | CapaSolve" },
      {
        name: "description",
        content: "What personal data CapaSolve processes, why, who receives it, and your rights.",
      },
    ],
  }),
  component: PrivacyPage,
});

const PROCESSORS = [
  ["Neon", "Database, sign-in and file backup of saved plans", "United States"],
  ["Vercel", "Hosting and request handling", "United States"],
  ["Google", "Sign-in, only if you choose “Continue with Google”", "United States"],
  ["Mistral AI", "Schedule analysis, only when you request it", "European Union"],
  ["Sentry", "Error reports, if error monitoring is enabled", "United States"],
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-bold text-base text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function PrivacyPage() {
  return (
    <div className="flex-1 py-16 px-6 text-left">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="text-muted-foreground text-xs">Last updated: 3 December 2026</p>
          <p className="text-xs rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 text-amber-900 dark:text-amber-200 p-3">
            CapaSolve is in beta. This policy is being reviewed by a lawyer and may change. We will
            tell account holders by email before any change that affects how their data is used.
          </p>
        </div>

        <Card className="border-border/60 bg-card/60 shadow-sm">
          <CardContent className="pt-6 space-y-8 text-sm text-muted-foreground leading-relaxed">
            <Section title="1. Who is responsible">
              <p>
                CapaSolve is operated by Digital Biz Tech, 565 Metro Pl S, Ste 300, Dublin, OH
                43017, USA. Digital Biz Tech is the controller for account data. For the production
                data a company stores in its workspace, that company is the controller and Digital
                Biz Tech processes it on the company’s behalf.
              </p>
              <p>
                Contact for privacy questions and requests:{" "}
                <a className="text-primary underline" href="mailto:info@digitalbiz.tech">
                  info@digitalbiz.tech
                </a>
                .
              </p>
            </Section>

            <Section title="2. What we process and why">
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border text-left text-foreground">
                      <th className="py-2 pr-3">Data</th>
                      <th className="py-2 pr-3">Purpose</th>
                      <th className="py-2">Legal basis (GDPR)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50 align-top">
                    <tr>
                      <td className="py-2 pr-3">Name, email address, company name, role</td>
                      <td className="py-2 pr-3">Creating and running your account and workspace</td>
                      <td className="py-2">Contract, Art. 6(1)(b)</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">Password</td>
                      <td className="py-2 pr-3">
                        Sign-in. It is handled by our sign-in provider (Neon Auth) and stored only
                        as a hash; CapaSolve never sees it in plain text.
                      </td>
                      <td className="py-2">Contract, Art. 6(1)(b)</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">
                        Production data you import or enter: orders, materials, machines, capacity
                        and schedules
                      </td>
                      <td className="py-2 pr-3">Planning and saving your schedule</td>
                      <td className="py-2">Contract, Art. 6(1)(b)</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">
                        Activity records (for example invitations sent, members removed, API keys
                        created)
                      </td>
                      <td className="py-2 pr-3">
                        Security and an audit trail for workspace admins
                      </td>
                      <td className="py-2">Legitimate interests, Art. 6(1)(f)</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">IP address, browser error details</td>
                      <td className="py-2 pr-3">Preventing abuse and fixing errors</td>
                      <td className="py-2">Legitimate interests, Art. 6(1)(f)</td>
                    </tr>
                    <tr>
                      <td className="py-2 pr-3">Messages you send us by email</td>
                      <td className="py-2 pr-3">Answering you</td>
                      <td className="py-2">Legitimate interests, Art. 6(1)(f)</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p>
                When you ask for an AI schedule analysis, only summary figures (counts of orders,
                steps and late orders, and the staffing setting) are sent to Mistral AI. Order
                details are not sent. We do not sell data, show ads or use data to train AI models.
              </p>
            </Section>

            <Section title="3. Who receives the data">
              <p>We use these service providers. Each processes data only on our instructions.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border text-left text-foreground">
                      <th className="py-2 pr-3">Provider</th>
                      <th className="py-2 pr-3">Used for</th>
                      <th className="py-2">Location</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50 align-top">
                    {PROCESSORS.map(([name, use, where]) => (
                      <tr key={name}>
                        <td className="py-2 pr-3 text-foreground">{name}</td>
                        <td className="py-2 pr-3">{use}</td>
                        <td className="py-2">{where}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p>
                Data of users in the EU or UK is transferred to the United States. These transfers
                rely on the European Commission’s Standard Contractual Clauses or the EU-US Data
                Privacy Framework, depending on the provider.
              </p>
            </Section>

            <Section title="4. How long we keep it">
              <ul className="list-disc pl-5 space-y-1">
                <li>
                  Workspace data and activity records: until a workspace admin deletes the workspace
                  in Settings. Deletion removes it from our database at once; copies in our database
                  provider’s backups expire with that provider’s restore window.
                </li>
                <li>Account data: until you ask us to delete your account.</li>
                <li>IP addresses used for rate limiting: up to one day.</li>
                <li>Error reports: according to the error-monitoring provider’s retention.</li>
              </ul>
            </Section>

            <Section title="5. Data in your browser">
              <p>
                CapaSolve stores your sign-in session and a working copy of your plan in your
                browser’s local storage so the app works offline on the shop floor. Signing out
                removes the working copy. We do not use advertising or tracking cookies.
              </p>
            </Section>

            <Section title="6. Your rights">
              <p>
                You can ask for access to your data, correction, deletion, restriction of
                processing, a copy in a portable format, and you can object to processing based on
                legitimate interests. Workspace admins can export and delete their workspace
                themselves in Settings. For anything else, email{" "}
                <a className="text-primary underline" href="mailto:info@digitalbiz.tech">
                  info@digitalbiz.tech
                </a>
                . If your workspace belongs to your employer, we may pass your request to them,
                because they control that data.
              </p>
              <p>
                You also have the right to complain to a data protection supervisory authority, for
                example the one where you live or work.
              </p>
            </Section>

            <Section title="7. Security">
              <p>
                Data is encrypted in transit and stored with our database provider. Every request is
                checked against your sign-in and your workspace, so one company cannot read another
                company’s data. No system is perfectly secure; if a breach affects your personal
                data we will inform you and the authorities as the law requires.
              </p>
            </Section>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
