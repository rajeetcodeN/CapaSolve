import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { KeyRound, Copy, Trash2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useAppStore } from "@/lib/store";
import { getAccessToken } from "@/lib/neon-auth";
import {
  listApiKeysServerFn,
  createApiKeyServerFn,
  revokeApiKeyServerFn,
} from "@/lib/account.server";
import { getErrorMessage } from "@/lib/utils";

interface ApiKeyRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[] | null;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

/** Admin-only management of REST API keys for ERP integrations. */
export function ApiKeysManager() {
  const { role } = useAppStore();
  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [allowed, setAllowed] = useState(true);
  const [name, setName] = useState("");
  const [newKey, setNewKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) return;
    const res = await listApiKeysServerFn({ data: { token } });
    if (res.success) {
      setKeys(res.keys);
      setAllowed(res.apiAccessAllowed);
    }
  }, []);

  useEffect(() => {
    if (role === "ADMIN") load();
  }, [role, load]);

  if (role !== "ADMIN") return null;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error("Session expired. Please sign in again.");
      const res = await createApiKeyServerFn({ data: { token, name: name.trim() } });
      if (!res.success) throw new Error(res.error);
      setNewKey(res.apiKey);
      setName("");
      load();
    } catch (err) {
      toast.error(getErrorMessage(err) || "Could not create API key.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id: string) => {
    if (!window.confirm("Revoke this API key? Integrations using it will stop working.")) return;
    const token = await getAccessToken();
    if (!token) return;
    const res = await revokeApiKeyServerFn({ data: { token, keyId: id } });
    if (res.success) {
      toast.success("API key revoked.");
      load();
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="bg-card border border-border/70 rounded-2xl p-6 shadow-sm space-y-5">
      <div className="flex items-center gap-3 border-b border-border/50 pb-4">
        <div className="h-10 w-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-foreground">API Keys</h2>
          <p className="text-xs text-muted-foreground">
            Keys for ERP / MES integrations via <code>/api/v1</code>. Send as the{" "}
            <code>X-API-Key</code> header.
          </p>
        </div>
      </div>

      {!allowed ? (
        <p className="text-xs text-muted-foreground">
          REST API access is not enabled for this workspace.
        </p>
      ) : (
        <form onSubmit={create} className="flex flex-col sm:flex-row gap-2 sm:items-end">
          <div className="flex-1 space-y-1">
            <Label htmlFor="api-key-name" className="text-xs">
              Key name
            </Label>
            <Input
              id="api-key-name"
              placeholder="e.g. SAP production sync"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={100}
              className="text-xs"
            />
          </div>
          <Button type="submit" size="sm" disabled={busy || !name.trim()}>
            <Plus className="h-3.5 w-3.5 mr-1" /> Create key
          </Button>
        </form>
      )}

      {newKey && (
        <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
          <p className="text-xs font-semibold">Copy this key now. It will not be shown again.</p>
          <div className="flex gap-2 items-center">
            <code className="text-[11px] break-all flex-1">{newKey}</code>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(newKey);
                toast.success("API key copied.");
              }}
            >
              <Copy className="h-3.5 w-3.5" />
            </Button>
          </div>
          <Button size="sm" variant="ghost" className="text-xs" onClick={() => setNewKey(null)}>
            I have stored it safely
          </Button>
        </div>
      )}

      {keys.length > 0 && (
        <ul className="divide-y divide-border/60 text-xs">
          {keys.map((k) => (
            <li key={k.id} className="py-2 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-medium truncate">{k.name}</div>
                <div className="text-muted-foreground font-mono">
                  {k.prefix}… · created {new Date(k.created_at).toLocaleDateString()}
                  {k.last_used_at
                    ? ` · last used ${new Date(k.last_used_at).toLocaleDateString()}`
                    : " · never used"}
                </div>
              </div>
              {k.revoked_at ? (
                <Badge variant="outline" className="text-[10px]">
                  Revoked
                </Badge>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => revoke(k.id)}
                  aria-label="Revoke key"
                >
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
