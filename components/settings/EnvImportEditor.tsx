"use client";

import { useRef, useState, type ClipboardEvent } from "react";
import { Check, ClipboardPaste, FileUp, List, SquareTerminal } from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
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
  const [view, setView] = useState<"raw" | "variables">("raw");
  const [raw, setRaw] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const preview = raw.trim() ? importFromEnvText(raw) : null;

  const applyText = (text: string) => {
    const result = importFromEnvText(text);
    setRaw(text);
    if (!result.matched.length) {
      toast.error("No matching variables in that .env");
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
      toast.error("Could not read clipboard — paste into the editor instead");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Environment editor"
          className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "raw"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1",
              view === "raw" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
            )}
            onClick={() => setView("raw")}
          >
            <SquareTerminal className="h-3.5 w-3.5" />
            Raw editor
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "variables"}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-1",
              view === "variables" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
            )}
            onClick={() => setView("variables")}
          >
            <List className="h-3.5 w-3.5" />
            Variables
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
          <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => fileRef.current?.click()}>
            <FileUp className="mr-1.5 h-3.5 w-3.5" />
            Import .env
          </Button>
          <Button type="button" variant="outline" size="sm" className="cursor-pointer" onClick={() => void pasteClipboard()}>
            <ClipboardPaste className="mr-1.5 h-3.5 w-3.5" />
            Paste
          </Button>
        </div>
      </div>

      {pendingCount > 0 ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {pendingCount} value{pendingCount === 1 ? "" : "s"} ready — click Save changes to encrypt and store them.
        </p>
      ) : null}

      {view === "raw" ? (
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
              "rounded-lg border transition-colors duration-200",
              dragging ? "border-slate-900 bg-slate-50" : "border-slate-800"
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
              className="min-h-[240px] resize-y rounded-lg border-0 bg-slate-950 font-mono text-[12px] leading-5 text-slate-100 caret-slate-100 selection:bg-slate-700 selection:text-white placeholder:text-slate-400 focus-visible:ring-slate-400 focus-visible:ring-offset-0"
            />
          </div>

          {preview ? (
            <div className="space-y-1.5 text-xs">
              {preview.matched.length ? (
                <p className="text-slate-700">
                  Will import{" "}
                  <span className="font-medium text-slate-900">{preview.matched.length}</span>
                  {": "}
                  {preview.matched.map((m) => m.envKey).join(", ")}
                </p>
              ) : (
                <p className="text-slate-500">No keys in this store&apos;s mapping.</p>
              )}
              {preview.ignored.length ? (
                <p className="text-slate-500">Skipped {preview.ignored.join(", ")}</p>
              ) : null}
              {preview.unknown.length ? (
                <p className="text-slate-500">Unknown {preview.unknown.join(", ")}</p>
              ) : null}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Paste a whole .env, drop the file, or import it. Mongo and admin keys are ignored on purpose.
            </p>
          )}

          <Button
            type="button"
            size="sm"
            className="cursor-pointer"
            disabled={!preview?.matched.length}
            onClick={() => applyText(raw)}
          >
            Apply to variables
          </Button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_7.5rem] gap-3 border-b border-slate-100 bg-slate-50 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-500 sm:grid">
            <span>Variable</span>
            <span>Value</span>
            <span>Status</span>
          </div>
          {SECRET_KEYS.map((key) => {
            const state = secrets[key];
            const pending = Boolean(secretInputs[key]);
            return (
              <div
                key={key}
                className="grid gap-2 border-b border-slate-100 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_7.5rem] sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-slate-800">{SECRET_LABELS[key]}</p>
                  <p className="font-mono text-[11px] text-slate-500">{canonicalEnvKey(key)}</p>
                </div>
                <Input
                  id={key}
                  type={key.toLowerCase().includes("pass") || key.toLowerCase().includes("secret") ? "password" : "text"}
                  autoComplete="off"
                  placeholder={state?.set ? "Leave blank to keep current" : "Not configured"}
                  value={secretInputs[key] || ""}
                  onChange={(e) => onSecretChange(key, e.target.value)}
                  className="font-mono text-[13px]"
                />
                <StatusBadge set={Boolean(state?.set)} hint={state?.hint || ""} pending={pending} />
              </div>
            );
          })}
          <div className="grid gap-2 border-b border-slate-100 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_7.5rem] sm:items-center">
            <div>
              <p className="text-sm font-medium text-slate-800">Cloudinary cloud name</p>
              <p className="font-mono text-[11px] text-slate-500">NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME</p>
            </div>
            <Input
              id="cloudName"
              value={cloudinary.cloudName}
              onChange={(e) => onCloudinaryChange({ ...cloudinary, cloudName: e.target.value })}
              className="font-mono text-[13px]"
            />
            <StatusBadge set={Boolean(cloudinary.cloudName)} hint="" pending={false} />
          </div>
          <div className="grid gap-2 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_7.5rem] sm:items-center">
            <div>
              <p className="text-sm font-medium text-slate-800">Upload preset</p>
              <p className="font-mono text-[11px] text-slate-500">CLOUDINARY_UPLOAD_PRESET</p>
            </div>
            <Input
              id="preset"
              value={cloudinary.uploadPreset}
              onChange={(e) => onCloudinaryChange({ ...cloudinary, uploadPreset: e.target.value })}
              className="font-mono text-[13px]"
            />
            <StatusBadge set={Boolean(cloudinary.uploadPreset)} hint="" pending={false} />
          </div>
        </div>
      )}

      <p className="text-[11px] text-slate-500">
        {environment === "development"
          ? "You are editing PRODUCTION credentials. Development uses a separate set that never falls back to these."
          : "These are the live credentials used for payments and email."}
      </p>
    </div>
  );
};

const StatusBadge = ({ set, hint, pending }: { set: boolean; hint: string; pending: boolean }) => {
  if (pending) {
    return <span className="text-[11px] font-medium text-amber-700">Will save</span>;
  }
  if (set) {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
        <Check className="h-3 w-3" />
        Set{hint ? ` ${hint}` : ""}
      </span>
    );
  }
  return <span className="text-[11px] font-medium text-slate-400">Not set</span>;
};

export default EnvImportEditor;
