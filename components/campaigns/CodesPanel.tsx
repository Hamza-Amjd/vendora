"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Ticket } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import FormSection from "@/components/layout/FormSection";

type CodeRow = {
  _id: string;
  code: string;
  maxUses: number;
  uses: number;
  disabled: boolean;
  redeemedAt?: string | null;
  batchId?: string;
};

/** Only renderable for a SAVED campaign — codes belong to a real campaignId. */
export default function CodesPanel({ campaignId }: { campaignId: string }) {
  const [codes, setCodes] = useState<CodeRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [singleCode, setSingleCode] = useState("");
  const [batchCount, setBatchCount] = useState(50);
  const [batchPrefix, setBatchPrefix] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/codes?page=${page}&pageSize=${pageSize}`);
      const data = await res.json();
      setCodes(data.codes || []);
      setTotal(data.total || 0);
    } catch (err) {
      console.log("[campaign_codes_GET]", err);
    } finally {
      setLoading(false);
    }
  }, [campaignId, page]);

  useEffect(() => {
    load();
  }, [load]);

  const addSingleCode = async () => {
    if (!singleCode.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/codes`, { method: "POST", body: JSON.stringify({ code: singleCode, maxUses: 0 }) });
      if (res.ok) {
        toast.success("Code added");
        setSingleCode("");
        load();
      } else {
        const body = await res.json().catch(() => null);
        toast.error(body?.message || "Couldn't add that code");
      }
    } finally {
      setBusy(false);
    }
  };

  const generate = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/codes`, {
        method: "POST",
        body: JSON.stringify({ count: batchCount, prefix: batchPrefix, maxUses: 1 }),
      });
      const body = await res.json().catch(() => null);
      if (res.ok) {
        toast.success(`Generated ${body.generated} code(s)`);
        setPage(1);
        load();
      } else {
        toast.error(body?.message || "Couldn't generate codes");
      }
    } finally {
      setBusy(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <FormSection title="Codes" description="A single shared code, or a batch of unique single-use codes (e.g. for influencers or a win-back email).">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium text-foreground">Add one shared code</p>
          <div className="flex gap-2">
            <Input placeholder="SAVE20" value={singleCode} onChange={(e) => setSingleCode(e.target.value)} />
            <Button type="button" onClick={addSingleCode} disabled={busy}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Unlimited uses unless you disable it later.</p>
        </div>

        <div className="space-y-2 rounded-lg border border-border p-3">
          <p className="text-sm font-medium text-foreground">Generate a batch of unique codes</p>
          <div className="flex gap-2">
            <Input type="number" min={1} max={5000} value={batchCount} onChange={(e) => setBatchCount(Math.max(1, Number(e.target.value)))} className="w-24" />
            <Input placeholder="Prefix (optional)" value={batchPrefix} onChange={(e) => setBatchPrefix(e.target.value)} />
            <Button type="button" onClick={generate} disabled={busy}>
              <Ticket className="mr-1.5 h-4 w-4" /> Generate
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Each generated code is single-use.</p>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-foreground">{total} code{total === 1 ? "" : "s"}</p>
        <a href={`/api/campaigns/${campaignId}/codes/export`} target="_blank" rel="noreferrer">
          <Button type="button" variant="outline" size="sm">
            <Download className="mr-1.5 h-3.5 w-3.5" /> Export CSV
          </Button>
        </a>
      </div>

      {!loading && codes.length === 0 && <p className="text-sm text-muted-foreground">No codes yet.</p>}

      {codes.length > 0 && (
        <div className="overflow-hidden rounded-lg border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Code</th>
                <th className="px-3 py-2">Uses</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => (
                <tr key={c._id} className="border-t border-border">
                  <td className="px-3 py-2 font-mono">{c.code}</td>
                  <td className="px-3 py-2">
                    {c.uses}
                    {c.maxUses > 0 ? ` / ${c.maxUses}` : " / ∞"}
                  </td>
                  <td className="px-3 py-2">
                    {c.disabled ? (
                      <Badge variant="outline" className="text-muted-foreground">Disabled</Badge>
                    ) : c.redeemedAt ? (
                      <Badge variant="outline" className="text-emerald-600">Redeemed</Badge>
                    ) : (
                      <Badge variant="outline">Active</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span>
            Page {page} of {totalPages}
          </span>
          <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
    </FormSection>
  );
}
