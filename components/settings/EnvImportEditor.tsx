"use client";

import { useEffect, useMemo, useRef, useState, type ClipboardEvent } from "react";
import {
  Check,
  ClipboardPaste,
  Copy,
  Eye,
  EyeOff,
  FileCode2,
  FileUp,
  KeyRound,
  List,
  Loader2,
  Lock,
  Pencil,
  Shield,
  ShieldCheck,
  SquareTerminal,
  Unlock,
  X,
} from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  CLOUDINARY_ALIASES,
  ENV_PLACEHOLDER,
  SECRET_ALIASES,
  SECRET_LABELS,
  importFromEnvText,
  looksLikeDotEnv,
  type EnvImportResult,
} from "@/lib/platform/env-import";
import { cn } from "@/lib/utils";

type SecretState = { set: boolean; hint: string };

type Props = {
  secrets: Record<string, SecretState>;
  secretInputs: Record<string, string>;
  onSecretChange: (key: string, value: string) => void;
  cloudinary: { cloudName: string; uploadPreset: string };
  onCloudinaryChange: (next: { cloudName: string; uploadPreset: string }) => void;
  environment: "development" | "production";
  pendingCount: number;
  onApply: (result: EnvImportResult) => void;
};

const SECRET_KEYS = Object.keys(SECRET_ALIASES);

function canonicalEnvKey(field: string) {
  return SECRET_ALIASES[field]?.[0] || field;
}

function isSensitiveField(field: string) {
  const lower = field.toLowerCase();
  return lower.includes("pass") || lower.includes("secret") || lower.includes("key");
}

const EnvImportEditor = ({
  secrets,
  secretInputs,
  onSecretChange,
  cloudinary,
  onCloudinaryChange,
  environment,
  pendingCount,
  onApply,
}: Props) => {
  const [view, setView] = useState<"variables" | "raw">("variables");
  const [rawTab, setRawTab] = useState<"active" | "paste">("active");
  const [raw, setRaw] = useState("");
  const [dragging, setDragging] = useState(false);
  const [filter, setFilter] = useState<"all" | "configured" | "missing">("all");
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({});
  const [editingFields, setEditingFields] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, string> | null>(null);
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [unlockPassword, setUnlockPassword] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");
  const relockTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = raw.trim() ? importFromEnvText(raw) : null;

  const resetRelockTimer = () => {
    if (relockTimeoutRef.current) clearTimeout(relockTimeoutRef.current);
    relockTimeoutRef.current = setTimeout(() => {
      setRevealedSecrets(null);
      toast("Credentials auto-locked for security", { icon: "🔒" });
    }, 5 * 60 * 1000);
  };

  const handleLockSecrets = () => {
    if (relockTimeoutRef.current) clearTimeout(relockTimeoutRef.current);
    setRevealedSecrets(null);
    toast.success("Credentials locked and obscured");
  };

  useEffect(() => {
    return () => {
      if (relockTimeoutRef.current) clearTimeout(relockTimeoutRef.current);
    };
  }, []);

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockPassword) {
      setUnlockError("Please enter your admin password");
      return;
    }
    setUnlocking(true);
    setUnlockError("");

    try {
      const res = await fetch("/api/platform/tenant/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: unlockPassword }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const msg = data.message || "Failed to authenticate";
        setUnlockError(msg);
        toast.error(msg);
        return;
      }

      setRevealedSecrets(data.secrets || {});
      const initialVisibility: Record<string, boolean> = {};
      Object.keys(data.secrets || {}).forEach((k) => {
        initialVisibility[k] = true;
      });
      setVisibleSecrets((prev) => ({ ...prev, ...initialVisibility }));

      setIsUnlockModalOpen(false);
      setUnlockPassword("");
      resetRelockTimer();
      toast.success("Credentials decrypted and revealed");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "An unexpected error occurred";
      setUnlockError(msg);
      toast.error(msg);
    } finally {
      setUnlocking(false);
    }
  };

  // Toggle eye visibility
  const toggleVisibility = (key: string) => {
    setVisibleSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Copy helper
  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(label);
      toast.success(`Copied ${label}`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error("Failed to copy to clipboard");
    }
  };

  // Summary statistics
  const stats = useMemo(() => {
    const total = SECRET_KEYS.length + 2; // secrets + cloudName + uploadPreset
    let configured = 0;

    SECRET_KEYS.forEach((key) => {
      if (secrets[key]?.set || Boolean(secretInputs[key])) configured++;
    });
    if (cloudinary.cloudName) configured++;
    if (cloudinary.uploadPreset) configured++;

    return {
      total,
      configured,
      missing: Math.max(0, total - configured),
      percentage: Math.round((configured / total) * 100),
    };
  }, [secrets, secretInputs, cloudinary]);

  // Formatted active setup in .env format
  const activeEnvExport = useMemo(() => {
    const isUnlocked = Boolean(revealedSecrets);
    const lines = [
      `# ==========================================================`,
      `# Active Store Environment Configuration (${environment.toUpperCase()})`,
      isUnlocked
        ? `# DECRYPTED SESSION — Sensitive secrets revealed`
        : `# Generated securely — sensitive passwords/secrets are masked`,
      `# ==========================================================`,
      "",
    ];

    SECRET_KEYS.forEach((key) => {
      const envKey = canonicalEnvKey(key);
      const state = secrets[key];
      const pendingVal = secretInputs[key];
      const revealedVal = revealedSecrets ? revealedSecrets[key] : null;

      if (pendingVal) {
        lines.push(`${envKey}=${pendingVal}  # (Pending change)`);
      } else if (revealedVal) {
        lines.push(`${envKey}=${revealedVal}`);
      } else if (state?.set) {
        const masked = isSensitiveField(key)
          ? state.hint
            ? `••••••••••••••••${state.hint}`
            : `••••••••••••••••`
          : state.hint
            ? `••••••••${state.hint}`
            : `configured`;
        lines.push(`${envKey}=${masked}`);
      } else {
        lines.push(`# ${envKey}=  # Not configured`);
      }
    });

    lines.push("");
    lines.push("# Cloudinary media assets");
    lines.push(
      `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=${cloudinary.cloudName || "# Not configured"}`
    );
    lines.push(`CLOUDINARY_UPLOAD_PRESET=${cloudinary.uploadPreset || "# Not configured"}`);

    return lines.join("\n");
  }, [secrets, secretInputs, cloudinary, environment, revealedSecrets]);

  // Storefront specific snippet
  const storefrontSnippet = useMemo(() => {
    return [
      `# Storefront environment variables (.env.local)`,
      `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=${cloudinary.cloudName || ""}`,
      `CLOUDINARY_UPLOAD_PRESET=${cloudinary.uploadPreset || ""}`,
    ].join("\n");
  }, [cloudinary]);

  const applyText = (text: string) => {
    const result = importFromEnvText(text);
    setRaw(text);
    if (!result.matched.length) {
      toast.error("No matching variables found in that .env");
      return;
    }
    onApply(result);
    setView("variables");
    toast.success(`Imported ${result.matched.length} variable${result.matched.length === 1 ? "" : "s"}`);
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    const text = event.clipboardData.getData("text");
    if (!looksLikeDotEnv(text)) return;
    event.preventDefault();
    applyText(text);
  };

  const readFile = async (file: File) => {
    const text = await file.text();
    applyText(text);
  };

  const pasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.error("Clipboard is empty");
        return;
      }
      applyText(text);
    } catch {
      toast.error("Could not read clipboard — paste directly into the editor");
    }
  };

  // Filter keys
  const filteredSecretKeys = useMemo(() => {
    return SECRET_KEYS.filter((key) => {
      const isSet = Boolean(secrets[key]?.set || secretInputs[key]);
      if (filter === "configured") return isSet;
      if (filter === "missing") return !isSet;
      return true;
    });
  }, [secrets, secretInputs, filter]);

  const showCloudinary = useMemo(() => {
    if (filter === "all") return true;
    const isNameSet = Boolean(cloudinary.cloudName);
    const isPresetSet = Boolean(cloudinary.uploadPreset);
    if (filter === "configured") return isNameSet || isPresetSet;
    if (filter === "missing") return !isNameSet || !isPresetSet;
    return true;
  }, [filter, cloudinary]);

  return (
    <div className="space-y-4">
      {/* Top Controls Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Navigation Tabs */}
        <div
          role="tablist"
          aria-label="Environment editor"
          className="inline-flex w-fit rounded-lg border border-border bg-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "variables"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
              view === "variables"
                ? "bg-card text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setView("variables")}
          >
            <List className="h-3.5 w-3.5 text-blue-600" />
            Variables View
            <span className="ml-1 rounded-full bg-muted px-1.5 py-0.2 text-[10px] text-foreground">
              {stats.configured}/{stats.total}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "raw"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600",
              view === "raw"
                ? "bg-card text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            )}
            onClick={() => setView("raw")}
          >
            <SquareTerminal className="h-3.5 w-3.5 text-foreground" />
            Raw .env / Importer
          </button>
        </div>

        {/* Global Import & Reveal Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {revealedSecrets ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="cursor-pointer border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-xs shadow-2xs font-medium"
              onClick={handleLockSecrets}
            >
              <Lock className="mr-1.5 h-3.5 w-3.5 text-amber-700" />
              Lock Secrets
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="cursor-pointer border-blue-200 bg-blue-50/60 text-blue-700 hover:bg-blue-100/80 text-xs shadow-2xs font-medium"
              onClick={() => {
                setUnlockError("");
                setIsUnlockModalOpen(true);
              }}
            >
              <KeyRound className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
              Reveal Secrets
            </Button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".env,.env.*,text/plain"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void readFile(file);
              event.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="cursor-pointer border-border bg-card text-foreground hover:bg-muted text-xs shadow-2xs"
            onClick={() => fileRef.current?.click()}
          >
            <FileUp className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
            Import .env
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="cursor-pointer border-border bg-card text-foreground hover:bg-muted text-xs shadow-2xs"
            onClick={() => void pasteClipboard()}
          >
            <ClipboardPaste className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
            Quick Paste
          </Button>
        </div>
      </div>

      {/* Setup Status Overview Card */}
      <div className={cn(
        "rounded-xl border p-3.5 sm:p-4 transition-colors",
        revealedSecrets
          ? "border-emerald-200 bg-emerald-50/40"
          : "border-border bg-muted/60"
      )}>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              {revealedSecrets ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-950">
                    Secrets Decrypted &amp; Revealed
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                    Unlocked for 5 min
                  </span>
                </>
              ) : (
                <>
                  <Shield className="h-4 w-4 text-muted-foreground" />
                  <span className="text-xs font-semibold text-foreground">
                    Setup Status: {stats.configured} of {stats.total} configured
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                    {stats.percentage}% ready
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground">
              {revealedSecrets
                ? "Plaintext credential values are active. Click \"Lock Secrets\" anytime to re-obscure."
                : "Secrets are encrypted at rest and obscured. Click \"Reveal Secrets\" to unlock with your password."}
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                filter === "all"
                  ? "bg-foreground text-background shadow-2xs"
                  : "bg-card text-muted-foreground border border-border hover:bg-muted"
              )}
            >
              All ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setFilter("configured")}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                filter === "configured"
                  ? "bg-emerald-700 text-white shadow-2xs"
                  : "bg-card text-emerald-700 border border-border hover:bg-emerald-50"
              )}
            >
              Configured ({stats.configured})
            </button>
            <button
              type="button"
              onClick={() => setFilter("missing")}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                filter === "missing"
                  ? "bg-amber-600 text-white shadow-2xs"
                  : "bg-card text-amber-700 border border-border hover:bg-amber-50"
              )}
            >
              Missing ({stats.missing})
            </button>
          </div>
        </div>

        {/* Progress Track */}
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-out"
            style={{ width: `${stats.percentage}%` }}
          />
        </div>
      </div>

      {/* Pending Unsaved Changes Notification */}
      {pendingCount > 0 ? (
        <div className="flex items-center justify-between rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-2xs animate-in fade-in duration-200">
          <span className="font-medium">
            ⚠️ {pendingCount} unsaved change{pendingCount === 1 ? "" : "s"} ready to encrypt and store.
          </span>
          <span className="text-[11px] font-semibold text-amber-800">
            Click &ldquo;Save changes&rdquo; at the top to commit
          </span>
        </div>
      ) : null}

      {/* Variables Tab */}
      {view === "variables" ? (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-2xs">
          <div className="hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem] gap-4 border-b border-border bg-muted/80 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
            <span>Environment Key</span>
            <span>Value &amp; Obscuring</span>
            <span className="text-right">Status</span>
          </div>

          <div className="divide-y divide-border">
            {filteredSecretKeys.map((key) => {
              const state = secrets[key];
              const isConfigured = Boolean(state?.set);
              const pendingVal = secretInputs[key];
              const isPending = Boolean(pendingVal);
              const isSensitive = isSensitiveField(key);
              const isEditing = editingFields[key] || isPending;
              const showPlain = visibleSecrets[key];
              const envName = canonicalEnvKey(key);
              const revealedVal = revealedSecrets ? revealedSecrets[key] : null;

              return (
                <div
                  key={key}
                  className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem] sm:items-center hover:bg-muted/40 transition-colors"
                >
                  {/* Left: Key & Label */}
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-foreground">{SECRET_LABELS[key]}</p>
                      {isSensitive ? (
                        <span className="inline-flex items-center rounded bg-muted px-1 py-0.5 text-[9px] font-medium text-muted-foreground" title="Sensitive credential">
                          <Lock className="h-2.5 w-2.5 mr-0.5" />
                          Secret
                        </span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">{envName}</span>
                      <button
                        type="button"
                        onClick={() => void copyToClipboard(envName, envName)}
                        className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer transition-colors"
                        title="Copy variable name"
                      >
                        {copiedKey === envName ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Middle: Value & Obscuring Control */}
                  <div>
                    {isConfigured && !isEditing ? (
                      /* Masked representation for already setup secrets */
                      <div className="flex items-center justify-between rounded-lg border border-border bg-muted/80 px-3 py-2 text-xs">
                        <div className="flex items-center gap-2 font-mono overflow-hidden">
                          {revealedVal ? (
                            showPlain ? (
                              <span className="text-foreground font-semibold select-all break-all">
                                {revealedVal}
                              </span>
                            ) : (
                              <>
                                <span className="tracking-widest text-foreground select-none">••••••••••••••••</span>
                                {state.hint ? (
                                  <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                                    {state.hint}
                                  </span>
                                ) : null}
                              </>
                            )
                          ) : isSensitive ? (
                            <>
                              <span className="tracking-widest text-foreground select-none">••••••••••••••••</span>
                              {state.hint ? (
                                <span className="rounded bg-muted px-1.5 py-0.5 text-[11px] font-semibold text-foreground">
                                  {state.hint}
                                </span>
                              ) : (
                                <span className="text-[11px] text-muted-foreground italic">obscured</span>
                              )}
                            </>
                          ) : (
                            <span className="text-foreground font-medium">
                              {state.hint ? `••••••••${state.hint}` : "Configured"}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0 ml-2">
                          {revealedVal ? (
                            <>
                              <button
                                type="button"
                                onClick={() => toggleVisibility(key)}
                                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors"
                                title={showPlain ? "Obscure value" : "Show plain text"}
                              >
                                {showPlain ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => void copyToClipboard(revealedVal, SECRET_LABELS[key] || envName)}
                                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer transition-colors"
                                title="Copy secret value"
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : isSensitive ? (
                            <button
                              type="button"
                              onClick={() => {
                                setUnlockError("");
                                setIsUnlockModalOpen(true);
                              }}
                              className="p-1 rounded text-muted-foreground hover:text-blue-600 hover:bg-blue-50 cursor-pointer transition-colors"
                              title="Unlock with password to reveal"
                            >
                              <Lock className="h-3.5 w-3.5" />
                            </button>
                          ) : null}

                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setEditingFields((prev) => ({ ...prev, [key]: true }))}
                            className="h-7 px-2 text-xs font-medium text-blue-600 hover:text-blue-800 hover:bg-blue-50 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3 mr-1" />
                            Change
                          </Button>
                        </div>
                      </div>
                    ) : (
                      /* Active input for new entries or updates */
                      <div className="relative flex items-center">
                        <Input
                          id={key}
                          type={isSensitive && !showPlain ? "password" : "text"}
                          autoComplete="new-password"
                          placeholder={
                            isConfigured
                              ? "Enter new value (or cancel to keep current)"
                              : "Not configured (paste or type to set)"
                          }
                          value={pendingVal ?? ""}
                          onChange={(e) => onSecretChange(key, e.target.value)}
                          className={cn(
                            "font-mono text-[13px] pr-16 bg-card transition-colors",
                            isPending && "border-amber-400 focus-visible:ring-amber-500 bg-amber-50/20"
                          )}
                        />

                        {/* Action buttons inside input */}
                        <div className="absolute right-1.5 flex items-center gap-1">
                          {isSensitive ? (
                            <button
                              type="button"
                              tabIndex={-1}
                              onClick={() => toggleVisibility(key)}
                              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors"
                              title={showPlain ? "Obscure value" : "Show plain text"}
                            >
                              {showPlain ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                          ) : null}

                          {isConfigured && !isPending ? (
                            <button
                              type="button"
                              onClick={() => setEditingFields((prev) => ({ ...prev, [key]: false }))}
                              className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors"
                              title="Cancel change"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}

                          {isPending ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSecretChange(key, "");
                                setEditingFields((prev) => ({ ...prev, [key]: false }));
                              }}
                              className="p-1 rounded text-amber-600 hover:text-amber-800 hover:bg-amber-100 cursor-pointer transition-colors"
                              title="Discard unsaved entry"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Right: Status Badge */}
                  <div className="flex justify-start sm:justify-end">
                    <StatusBadge
                      set={isConfigured}
                      hint={state?.hint || ""}
                      pending={isPending}
                    />
                  </div>
                </div>
              );
            })}

            {/* Cloudinary Cloud Name */}
            {showCloudinary ? (
              <>
                <div className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem] sm:items-center hover:bg-muted/40 transition-colors">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">Cloudinary Cloud Name</p>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">
                        NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME",
                            "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME"
                          )
                        }
                        className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer transition-colors"
                      >
                        {copiedKey === "NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME" ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <Input
                      id="cloudName"
                      value={cloudinary.cloudName}
                      placeholder="e.g. your-cloud-name"
                      onChange={(e) => onCloudinaryChange({ ...cloudinary, cloudName: e.target.value })}
                      className="font-mono text-[13px] bg-card"
                    />
                  </div>
                  <div className="flex justify-start sm:justify-end">
                    <StatusBadge set={Boolean(cloudinary.cloudName)} hint="" pending={false} />
                  </div>
                </div>

                {/* Cloudinary Upload Preset */}
                <div className="grid gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1.8fr)_7.5rem] sm:items-center hover:bg-muted/40 transition-colors">
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-foreground">Upload Preset</p>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">CLOUDINARY_UPLOAD_PRESET</span>
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard("CLOUDINARY_UPLOAD_PRESET", "CLOUDINARY_UPLOAD_PRESET")
                        }
                        className="text-muted-foreground hover:text-foreground p-0.5 rounded cursor-pointer transition-colors"
                      >
                        {copiedKey === "CLOUDINARY_UPLOAD_PRESET" ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div>
                    <Input
                      id="preset"
                      value={cloudinary.uploadPreset}
                      placeholder="e.g. store_uploads"
                      onChange={(e) =>
                        onCloudinaryChange({ ...cloudinary, uploadPreset: e.target.value })
                      }
                      className="font-mono text-[13px] bg-card"
                    />
                  </div>
                  <div className="flex justify-start sm:justify-end">
                    <StatusBadge set={Boolean(cloudinary.uploadPreset)} hint="" pending={false} />
                  </div>
                </div>
              </>
            ) : null}
          </div>
        </div>
      ) : (
        /* Raw Editor / Importer Tab */
        <div className="space-y-3">
          {/* Subtabs for Raw view: Active Setup vs Paste Importer */}
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRawTab("active")}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  rawTab === "active"
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                Active Setup (.env)
              </button>
              <button
                type="button"
                onClick={() => setRawTab("paste")}
                className={cn(
                  "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                  rawTab === "paste"
                    ? "bg-foreground text-background"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                Paste / Import New .env
              </button>
            </div>

            {rawTab === "active" ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void copyToClipboard(storefrontSnippet, "Storefront .env snippet")}
                  className="h-8 text-xs cursor-pointer border-border bg-card shadow-2xs"
                >
                  <FileCode2 className="mr-1.5 h-3.5 w-3.5 text-blue-600" />
                  Copy Storefront .env
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void copyToClipboard(activeEnvExport, "Active .env setup")}
                  className="h-8 text-xs cursor-pointer bg-blue-600 text-white hover:bg-blue-700 shadow-2xs"
                >
                  <Copy className="mr-1.5 h-3.5 w-3.5" />
                  Copy All Active .env
                </Button>
              </div>
            ) : null}
          </div>

          {rawTab === "active" ? (
            /* Active Setup Display */
            <div className="space-y-2">
              {revealedSecrets ? (
                <div className="flex items-center justify-between rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 shadow-2xs">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Unlock className="h-3.5 w-3.5 text-emerald-600" />
                    Secrets unlocked. Decrypted credentials are shown in the snippet below.
                  </span>
                  <button
                    type="button"
                    onClick={handleLockSecrets}
                    className="text-[11px] font-semibold text-emerald-800 hover:underline cursor-pointer"
                  >
                    Lock now
                  </button>
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border border-border bg-muted px-3.5 py-2 text-xs text-muted-foreground shadow-2xs">
                  <span className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                    Sensitive credentials are masked with bullet dots.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setUnlockError("");
                      setIsUnlockModalOpen(true);
                    }}
                    className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Reveal with password
                  </button>
                </div>
              )}
              <div className="rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[12px] leading-6 text-slate-200 overflow-x-auto shadow-inner">
                <pre className="whitespace-pre">{activeEnvExport}</pre>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {revealedSecrets
                  ? "Caution: Decrypted plaintext credentials are shown above and will be included if copied."
                  : "This shows the current setup state for your store. Sensitive credentials like passwords and Stripe keys are safely masked with bullet dots."}
              </p>
            </div>
          ) : (
            /* Paste Importer Display */
            <div className="space-y-3">
              <div
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  const file = event.dataTransfer.files[0];
                  if (file) void readFile(file);
                }}
                className={cn(
                  "rounded-xl border transition-colors duration-200",
                  dragging ? "border-blue-600 bg-blue-50/20" : "border-slate-800"
                )}
              >
                <Textarea
                  value={raw}
                  onChange={(event) => setRaw(event.target.value)}
                  onPaste={onPaste}
                  spellCheck={false}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  aria-label="Raw environment variables"
                  placeholder={ENV_PLACEHOLDER}
                  className="min-h-[260px] resize-y rounded-xl border-0 bg-slate-950 font-mono text-[12px] leading-5 text-slate-100 caret-slate-100 selection:bg-slate-700 selection:text-white placeholder:text-muted-foreground focus-visible:ring-slate-400 focus-visible:ring-offset-0"
                />
              </div>

              {preview ? (
                <div className="space-y-1.5 rounded-lg border border-border bg-muted p-3 text-xs">
                  {preview.matched.length ? (
                    <p className="text-foreground">
                      Found <span className="font-semibold text-emerald-700">{preview.matched.length}</span> matching{" "}
                      {preview.matched.length === 1 ? "variable" : "variables"}:{" "}
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {preview.matched.map((m) => m.envKey).join(", ")}
                      </span>
                    </p>
                  ) : (
                    <p className="text-muted-foreground">No keys in this store&apos;s mapping.</p>
                  )}
                  {preview.ignored.length ? (
                    <p className="text-muted-foreground">
                      Skipped database/platform keys: {preview.ignored.join(", ")}
                    </p>
                  ) : null}
                  {preview.unknown.length ? (
                    <p className="text-muted-foreground">
                      Unmapped keys: {preview.unknown.join(", ")}
                    </p>
                  ) : null}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Paste a full .env, drop a file, or click Quick Paste. Mapped variables will be populated into the variables list.
                </p>
              )}

              <Button
                type="button"
                size="sm"
                className="cursor-pointer bg-blue-600 text-white hover:bg-blue-700 shadow-2xs"
                disabled={!preview?.matched.length}
                onClick={() => applyText(raw)}
              >
                Apply to variables
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Environment Footnote */}
      <div className="flex items-center gap-2 rounded-lg bg-muted/80 px-3 py-2 text-[11px] text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
        <span>
          {environment === "development"
            ? "You are managing credentials for the DEVELOPMENT store database."
            : "These credentials are live and securely utilized for customer payments, transactional emails, and image delivery."}
        </span>
      </div>

      {/* Password Unlock Modal Dialog */}
      <Dialog open={isUnlockModalOpen} onOpenChange={setIsUnlockModalOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-600 shrink-0">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base font-semibold text-foreground">
                  Reveal Environment Secrets
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Enter your admin account password to decrypt and view stored credentials.
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <form onSubmit={handleUnlockSubmit} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <Label htmlFor="admin-unlock-password" className="text-xs font-medium text-foreground">
                Admin Password
              </Label>
              <Input
                id="admin-unlock-password"
                type="password"
                placeholder="••••••••••••"
                value={unlockPassword}
                onChange={(e) => {
                  setUnlockPassword(e.target.value);
                  if (unlockError) setUnlockError("");
                }}
                autoFocus
                className="text-sm font-mono"
              />
              {unlockError ? (
                <p className="text-xs text-red-600 font-medium">{unlockError}</p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Password verification is rate-limited to protect your credentials.
                </p>
              )}
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setIsUnlockModalOpen(false);
                  setUnlockPassword("");
                  setUnlockError("");
                }}
                disabled={unlocking}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={unlocking || !unlockPassword}
                className="bg-blue-600 hover:bg-blue-700 text-white text-xs gap-1.5"
              >
                {unlocking ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Verifying...
                  </>
                ) : (
                  <>
                    <Unlock className="h-3.5 w-3.5" />
                    Unlock Secrets
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const StatusBadge = ({ set, hint, pending }: { set: boolean; hint: string; pending: boolean }) => {
  if (pending) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
        Will save
      </span>
    );
  }
  if (set) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/60 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
        <Check className="h-3 w-3 text-emerald-600 shrink-0" />
        Configured
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
      Not set
    </span>
  );
};

export default EnvImportEditor;
