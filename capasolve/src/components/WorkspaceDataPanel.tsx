import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAppStore } from "@/lib/store";
import { getAccessToken } from "@/lib/neon-auth";
import { exportWorkspaceServerFn, deleteWorkspaceServerFn } from "@/lib/account.server";
import { signOutUser } from "@/lib/auth-service";

/** Admin-only: download everything stored for the workspace, or delete the workspace. */
export function WorkspaceDataPanel() {
  const { organization, role } = useAppStore();
  const navigate = useNavigate();
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);
  const [confirmName, setConfirmName] = useState("");

  if (role !== "ADMIN" || !organization) return null;

  const handleExport = async () => {
    setBusy("export");
    try {
      const token = await getAccessToken();
      if (!token) return void toast.error("Your session has expired. Please sign in again.");
      const res = await exportWorkspaceServerFn({ data: { token } });
      if (!res.success) return void toast.error(res.error);
      const url = URL.createObjectURL(new Blob([res.json], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `capasolve-workspace-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Workspace exported.");
    } catch {
      toast.error("Could not export the workspace.");
    } finally {
      setBusy(null);
    }
  };

  const handleDelete = async () => {
    if (confirmName.trim() !== organization.name.trim()) {
      toast.error("Type the workspace name exactly to confirm.");
      return;
    }
    if (
      !window.confirm(
        `Delete "${organization.name}" permanently? Plans, members, invitations and API keys are removed for everyone. This cannot be undone.`,
      )
    ) {
      return;
    }
    setBusy("delete");
    try {
      const token = await getAccessToken();
      if (!token) return void toast.error("Your session has expired. Please sign in again.");
      const res = await deleteWorkspaceServerFn({ data: { token, confirmName } });
      if (!res.success) return void toast.error(res.error);
      await signOutUser();
      toast.success("Workspace deleted.");
      navigate({ to: "/" });
    } catch {
      toast.error("Could not delete the workspace.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xs space-y-5">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Workspace data</h2>
        <p className="text-[11px] text-slate-500">
          Download a copy of everything stored for this workspace, or delete it.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs text-slate-600 dark:text-slate-400">
          JSON file with the saved plan, members, invitations, API key names and activity log.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExport}
          disabled={busy !== null}
          className="gap-1.5 text-xs shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          {busy === "export" ? "Exporting…" : "Export workspace"}
        </Button>
      </div>

      <div className="rounded-xl border border-red-200 dark:border-red-900/60 p-4 space-y-3">
        <p className="text-xs text-slate-700 dark:text-slate-300">
          Deleting removes the saved plan, members, invitations, API keys and activity log for
          everyone in the workspace. Sign-in accounts stay; email info@digitalbiz.tech to delete
          yours.
        </p>
        <div className="space-y-1">
          <Label htmlFor="confirm-workspace-name" className="text-xs">
            Type <strong>{organization.name}</strong> to confirm
          </Label>
          <Input
            id="confirm-workspace-name"
            value={confirmName}
            onChange={(e) => setConfirmName(e.target.value)}
            className="h-8 text-xs"
            autoComplete="off"
          />
        </div>
        <Button
          variant="destructive"
          size="sm"
          onClick={handleDelete}
          disabled={busy !== null || confirmName.trim() !== organization.name.trim()}
          className="gap-1.5 text-xs"
        >
          <Trash2 className="h-3.5 w-3.5" />
          {busy === "delete" ? "Deleting…" : "Delete workspace"}
        </Button>
      </div>
    </div>
  );
}
