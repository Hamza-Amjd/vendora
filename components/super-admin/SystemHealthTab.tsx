"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  Zap,
} from "lucide-react";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { SystemHealthInfo } from "./types";

export default function SystemHealthTab() {
  const [health, setHealth] = useState<SystemHealthInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = async () => {
    try {
      const res = await fetch("/api/platform/health");
      if (!res.ok) throw new Error("Could not load health metrics");
      const data = await res.json();
      setHealth(data);
    } catch {
      toast.error("Failed to load health metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const handleCopyDiagnostics = async () => {
    if (!health) return;
    await navigator.clipboard.writeText(JSON.stringify(health, null, 2));
    toast.success("Diagnostic info copied to clipboard");
  };

  const isMongoConnected = health?.mongo?.readyState === "connected";

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50/70 via-indigo-50/40 to-slate-50 p-5 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-600 text-white shadow-md shadow-violet-200">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">Platform Core Engine</h3>
              <Badge
                variant="outline"
                className={
                  isMongoConnected
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300 font-semibold"
                    : "bg-amber-50 text-amber-700 border-amber-300"
                }
              >
                <span
                  className={`mr-1.5 h-2 w-2 rounded-full ${
                    isMongoConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                  }`}
                />
                {isMongoConnected ? "Operational" : "Degraded"}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Live diagnostics and cluster connection telemetry for the Vendora control-plane.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyDiagnostics}
            disabled={!health}
            className="h-9 text-xs bg-white"
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" />
            Copy JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLoading(true);
              fetchHealth();
            }}
            disabled={loading}
            className="h-9 text-xs bg-white text-slate-700"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Grid of Diagnostics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Database Connectivity */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Database className="h-4 w-4 text-violet-600" />
                MongoDB Driver
              </CardTitle>
              <CheckCircle2
                className={`h-4 w-4 ${isMongoConnected ? "text-emerald-500" : "text-slate-300"}`}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-1 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Connection State:</span>
              <span className="font-semibold capitalize text-slate-800">
                {health?.mongo?.readyState || "unknown"}
              </span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Platform Database:</span>
              <span className="font-mono font-medium text-slate-800">
                {health?.platformDb || "platform"}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">Legacy DB Fallback:</span>
              <span className="font-mono text-slate-500">
                {health?.legacyDbFallback || "none"}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Runtime Environment */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <Server className="h-4 w-4 text-blue-600" />
                Runtime & Environment
              </CardTitle>
              <Cpu className="h-4 w-4 text-slate-400" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-1 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Environment:</span>
              <Badge variant="secondary" className="font-medium text-[11px] capitalize">
                {health?.environment || "development"}
              </Badge>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Dev DB Override:</span>
              <span className="font-medium text-slate-700">
                {health?.productionDbOverrideInDev ? "Allowed" : "Isolated (Safe Dev)"}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">Multi-tenant Routing:</span>
              <span className="font-semibold text-emerald-600">Active (Subdomain/Slug)</span>
            </div>
          </CardContent>
        </Card>

        {/* Security & Access Plane */}
        <Card className="border-slate-200/80 bg-white shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold text-slate-800 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Security & Session
              </CardTitle>
              <Lock className="h-4 w-4 text-slate-400" />
            </div>
          </CardHeader>
          <CardContent className="space-y-2 pt-1 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Authenticated As:</span>
              <span className="font-semibold text-slate-900">@{health?.signedInAs}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-slate-400">Access Tier:</span>
              <span className="font-semibold uppercase tracking-wider text-violet-700">
                {health?.role}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">Secrets Encryption:</span>
              <span className="font-medium text-emerald-600 flex items-center gap-1">
                <Zap className="h-3 w-3" />
                AES-256-GCM
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Security Policies Overview Banner */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-xs text-slate-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-200/60 text-slate-700 font-mono text-xs">
            TTL
          </div>
          <div>
            <p className="font-semibold text-slate-800">Rate Limiting & Lockout Guard</p>
            <p className="text-slate-500 mt-0.5">
              Admin sessions are protected by progressive exponential backoff. Failed attempts
              automatically expire after 60 minutes via MongoDB TTL index.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
