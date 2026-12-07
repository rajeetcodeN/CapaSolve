import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTranslations } from "@/lib/translations";
import { Check, HelpCircle, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    meta: [
      { title: "Pricing | CapaSolve" },
      {
        name: "description",
        content: "CapaSolve is free while it is in beta. There is no billing.",
      },
    ],
  }),
  component: PricingPage,
});

const text = {
  en: {
    title: "Free during the beta",
    subtitle:
      "CapaSolve is in beta. Every workspace has the full product, and there is no billing and no payment details to enter.",
    cardTitle: "Beta",
    cardDesc: "Everything that is in the product today.",
    price: "Free",
    period: "while in beta",
    cta: "Create a workspace",
    features: "Included",
    items: [
      "Finite-capacity scheduling for your orders and machines",
      "Gantt, monthly and capacity views",
      "Cloud save for your plan, shared with your team",
      "Team invitations with Admin, Developer and Guest roles",
      "REST API keys",
      "Email support at info@digitalbiz.tech",
    ],
    faqTitle: "Questions",
    faqs: [
      {
        q: "Will I be charged when the beta ends?",
        a: "No. There is no billing in CapaSolve, and we do not ask for payment details. If paid plans are introduced, we will tell you first, and nothing is charged unless you choose a plan.",
      },
      {
        q: "What can each role do?",
        a: "Admins manage the workspace and team invitations. Developers edit orders, machines and capacity, and run the scheduler. Guests can view the plan but not change it.",
      },
      {
        q: "Can I take my data with me?",
        a: "Yes. Admins can export the workspace as a JSON file from Settings at any time, and can delete the workspace there too.",
      },
    ],
  },
  de: {
    title: "Kostenlos während der Beta",
    subtitle:
      "CapaSolve ist in der Beta. Jeder Arbeitsbereich hat den vollen Funktionsumfang, ohne Abrechnung und ohne Zahlungsdaten.",
    cardTitle: "Beta",
    cardDesc: "Alles, was das Produkt heute kann.",
    price: "Kostenlos",
    period: "während der Beta",
    cta: "Arbeitsbereich anlegen",
    features: "Enthalten",
    items: [
      "Planung mit begrenzter Kapazität für Ihre Aufträge und Maschinen",
      "Gantt-, Monats- und Kapazitätsansichten",
      "Cloud-Speicherung des Plans, geteilt mit Ihrem Team",
      "Team-Einladungen mit den Rollen Admin, Entwickler und Gast",
      "REST-API-Schlüssel",
      "E-Mail-Support unter info@digitalbiz.tech",
    ],
    faqTitle: "Fragen",
    faqs: [
      {
        q: "Wird mir nach der Beta etwas berechnet?",
        a: "Nein. CapaSolve hat keine Abrechnung, und wir fragen keine Zahlungsdaten ab. Falls es später kostenpflichtige Tarife gibt, informieren wir Sie vorher, und es wird nur etwas berechnet, wenn Sie einen Tarif wählen.",
      },
      {
        q: "Was darf welche Rolle?",
        a: "Admins verwalten den Arbeitsbereich und Einladungen. Entwickler bearbeiten Aufträge, Maschinen und Kapazitäten und starten die Planung. Gäste können den Plan ansehen, aber nicht ändern.",
      },
      {
        q: "Kann ich meine Daten mitnehmen?",
        a: "Ja. Admins können den Arbeitsbereich jederzeit unter Einstellungen als JSON-Datei exportieren und ihn dort auch löschen.",
      },
    ],
  },
};

function PricingPage() {
  const { language } = useTranslations();
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const str = language === "de" ? text.de : text.en;

  return (
    <div className="space-y-16 max-w-4xl mx-auto py-12 px-6">
      <div className="text-center space-y-4">
        <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
          {str.title}
        </h1>
        <p className="text-muted-foreground max-w-2xl mx-auto text-sm md:text-base">
          {str.subtitle}
        </p>
      </div>

      <Card className="border border-border/60 shadow-sm bg-card/60 max-w-md mx-auto">
        <CardHeader className="space-y-1">
          <CardTitle className="text-xl font-bold">{str.cardTitle}</CardTitle>
          <CardDescription className="text-xs">{str.cardDesc}</CardDescription>
          <div className="pt-4 flex items-baseline gap-1">
            <span className="text-4xl font-extrabold tracking-tight">{str.price}</span>
            <span className="text-xs text-muted-foreground">{str.period}</span>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 border-t border-border/40 pt-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            {str.features}
          </h2>
          <ul className="space-y-2 text-xs">
            {str.items.map((item) => (
              <li key={item} className="flex items-start gap-2 text-foreground/80">
                <Check className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" /> {item}
              </li>
            ))}
          </ul>
        </CardContent>
        <CardFooter className="pt-2">
          <Button asChild className="w-full text-xs cursor-pointer">
            <Link to="/signup">{str.cta}</Link>
          </Button>
        </CardFooter>
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-center">{str.faqTitle}</h2>
        <div className="border border-border/60 rounded-xl divide-y divide-border/40 overflow-hidden">
          {str.faqs.map((faq, idx) => (
            <div key={faq.q} className="bg-background">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                aria-expanded={openFaq === idx}
                className="w-full flex items-center justify-between p-5 text-left text-xs font-bold text-foreground hover:bg-muted/10 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="h-4 w-4 text-primary shrink-0" />
                  {faq.q}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 text-muted-foreground transition-transform shrink-0",
                    openFaq === idx && "rotate-180",
                  )}
                />
              </button>
              {openFaq === idx && (
                <div className="p-5 pt-0 text-xs text-muted-foreground leading-relaxed">
                  {faq.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
