import React from "react";
import { usePermissions, Role } from "@/lib/permissions";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert } from "lucide-react";
import { Link } from "@tanstack/react-router";

interface AuthGuardProps {
  children: React.ReactNode;
  requiredRole?: Role[];
  requiredPermission?: keyof ReturnType<typeof usePermissions>;
}

export function AuthGuard({ children, requiredRole, requiredPermission }: AuthGuardProps) {
  const permissions = usePermissions();

  if (requiredRole && requiredRole.length > 0 && !requiredRole.includes(permissions.role)) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full border-destructive/30 shadow-lg">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-3">
              <ShieldAlert className="w-6 h-6 text-destructive" />
            </div>
            <CardTitle className="text-xl">No access</CardTitle>
            <CardDescription className="text-xs">
              Your role (<span className="font-bold text-foreground">{permissions.role}</span>)
              can't open this page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-center">
            <p className="text-xs text-muted-foreground">
              Needs: {requiredRole.join(" or ")}. Ask your admin to change your role.
            </p>
            <Link to="/dashboard">
              <Button variant="secondary" className="w-full mt-2">
                Return to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (requiredPermission && !permissions[requiredPermission]) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-6">
        <Card className="max-w-md w-full border-destructive/30 shadow-lg">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center mb-3">
              <ShieldAlert className="w-6 h-6 text-destructive" />
            </div>
            <CardTitle className="text-xl">No access</CardTitle>
            <CardDescription className="text-xs">
              Missing permission:{" "}
              <span className="font-mono text-xs">{String(requiredPermission)}</span>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-center">
            <Link to="/dashboard">
              <Button variant="secondary" className="w-full">
                Return to Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
