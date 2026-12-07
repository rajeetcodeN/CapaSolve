import { createFileRoute, Link } from "@tanstack/react-router";
import { useTranslations } from "@/lib/translations";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Factory, ShieldCheck, Mail, MapPin, Phone, Users, Cpu, Globe } from "lucide-react";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About Us | CapaSolve" },
      { name: "description", content: "Learn more about CapaSolve, powered by Digital Biz Tech." },
    ],
  }),
  component: AboutPage,
});

function AboutPage() {
  const { language } = useTranslations();

  return (
    <div className="flex-1 py-16 px-6 relative bg-gradient-to-b from-background via-muted/10 to-background">
      <div className="max-w-4xl mx-auto space-y-16 relative z-10">
        {/* Header Section */}
        <div className="text-center space-y-4">
          <div className="flex justify-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold tracking-wider uppercase bg-primary/10 text-primary">
              About
            </div>
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight text-foreground">
            About CapaSolve
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto text-sm md:text-base leading-relaxed">
            CapaSolve schedules production orders across machines, setup technicians and shifts, so
            planners can see capacity problems before they reach the shop floor.
          </p>
        </div>

        {/* Company Ownership Details */}
        <div className="grid md:grid-cols-2 gap-8 items-center pt-4">
          <div className="space-y-6 text-left">
            <div className="space-y-2">
              <h2 className="text-2xl font-bold tracking-tight text-foreground">Who builds it</h2>
              <p className="text-xs text-muted-foreground leading-relaxed">
                CapaSolve is built and run by{" "}
                <span className="font-semibold text-foreground">Digital Biz Tech</span>, a software
                company in Dublin, Ohio.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex gap-3 items-center">
                <MapPin className="h-4 w-4 text-primary shrink-0" />
                <span className="text-xs text-muted-foreground">
                  565 Metro Pl S, Ste 300, Dublin, OH 43017
                </span>
              </div>
              <div className="flex gap-3 items-center">
                <Phone className="h-4 w-4 text-primary shrink-0" />
                <span className="text-xs text-muted-foreground">(614) 347-3250</span>
              </div>
              <div className="flex gap-3 items-center">
                <Mail className="h-4 w-4 text-primary shrink-0" />
                <span className="text-xs text-muted-foreground">info@digitalbiz.tech</span>
              </div>
              <div className="flex gap-3 items-center">
                <Globe className="h-4 w-4 text-primary shrink-0" />
                <a
                  href="https://www.digitalbiz.tech/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-primary hover:underline"
                >
                  www.digitalbiz.tech
                </a>
              </div>
            </div>

            <Button asChild size="sm" className="cursor-pointer">
              <Link to="/contact">Contact us</Link>
            </Button>
          </div>

          <div className="relative flex justify-center">
            <img
              src="/digitalbiz_Logo.jpg"
              alt="Digital Biz Tech Logo"
              className="max-h-32 object-contain rounded-2xl bg-white p-6 border border-border/60 shadow-lg relative z-10"
            />
          </div>
        </div>

        {/* Core Values / Features */}
        <div className="space-y-6">
          <h3 className="text-lg font-bold text-center text-foreground">What it does</h3>
          <div className="grid sm:grid-cols-3 gap-6">
            <Card className="border-border/60 bg-card shadow-xs">
              <CardContent className="pt-6 space-y-3 text-left">
                <div className="p-3 bg-primary/10 rounded-xl text-primary w-fit">
                  <Cpu className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-sm text-foreground">Scheduling</h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  The scheduler takes setup times, machine availability and operator hours into
                  account when it builds a plan.
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card shadow-xs">
              <CardContent className="pt-6 space-y-3 text-left">
                <div className="p-3 bg-primary/10 rounded-xl text-primary w-fit">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-sm text-foreground">Separate company data</h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Every request is checked against your signed-in session, and each company only
                  reads and writes its own rows.{" "}
                  <Link to="/security" className="text-primary hover:underline">
                    How we protect data
                  </Link>
                </p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card shadow-xs">
              <CardContent className="pt-6 space-y-3 text-left">
                <div className="p-3 bg-primary/10 rounded-xl text-primary w-fit">
                  <Users className="h-5 w-5" />
                </div>
                <h4 className="font-bold text-sm text-foreground">Shared with your team</h4>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Planners, OEE managers and setup technicians work from the same schedule.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
