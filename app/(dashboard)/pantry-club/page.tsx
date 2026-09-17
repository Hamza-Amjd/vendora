"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { RefreshCw, ExternalLink, ImageIcon } from "lucide-react";
import toast from "react-hot-toast";

type Subscription = {
  _id: string;
  customerName: string;
  customerEmail: string;
  phone?: string;
  planName: string;
  planPrice?: number;
  status: "active" | "canceled" | "past_due";
  paymentMethod: "stripe" | "manual";
  paymentStatus: "Pending" | "Paid";
  paymentProofUrl?: string;
  startDate: string;
  canceledAt?: string;
  stripeSubscriptionId?: string;
};

const PAGE_SIZE = 10;

const statusBadgeClass: Record<string, string> = {
  active: "border-green-200 bg-green-50 text-green-800",
  canceled: "border-border bg-muted text-muted-foreground",
  past_due: "border-amber-200 bg-amber-50 text-amber-800",
};

export default function PantryClubPage() {
  const { money: formatCad, date } = useMoney();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [activeCount, setActiveCount] = useState(0);

  const fetchSubscriptions = useCallback(async () => {
    try {
      setLoading(true);
      const searchParam = searchTerm.trim() ? `&search=${encodeURIComponent(searchTerm.trim())}` : "";
      const res = await fetch(`/api/subscriptions?status=${statusFilter}&page=${page}&limit=${PAGE_SIZE}${searchParam}`);
      const data = await res.json();
      setSubscriptions(data.subscriptions || []);
      setTotalPages(data.totalPages ?? 1);
      setTotalCount(data.total ?? 0);
      setActiveCount(data.activeCount ?? 0);
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, searchTerm]);

  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  const markPaid = async (id: string) => {
    try {
      const res = await fetch(`/api/subscriptions/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "Paid" }),
      });
      if (!res.ok) throw new Error("Failed");
      toast.success("Marked as paid");
      fetchSubscriptions();
    } catch (err) {
      console.error("Failed to mark subscription paid:", err);
      toast.error("Couldn't update payment status");
    }
  };

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pantry Club</h1>
          <p className="text-muted-foreground mt-1">
            Recurring subscribers. Stripe members are billed automatically — manage those plans and
            cancellations in Stripe. Manual (e-transfer/bank) members are collected here each cycle by you.
          </p>
        </div>
        <Button variant="outline" onClick={fetchSubscriptions} disabled={loading}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total subscribers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{totalCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{activeCount}</div>
          </CardContent>
        </Card>
      </div>

      <Card className="mb-6">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by name or email..."
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="w-full sm:w-48">
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Filter by status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="past_due">Past due</SelectItem>
                  <SelectItem value="canceled">Canceled</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Subscribers ({loading ? "…" : totalCount})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center gap-2 text-muted-foreground py-12">
              <RefreshCw className="h-5 w-5 animate-spin" />
              <span>Loading subscribers…</span>
            </div>
          ) : subscriptions.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              No Pantry Club subscribers yet.
            </div>
          ) : (
            <>
              <div className="space-y-3 lg:hidden">
                {subscriptions.map((sub) => (
                  <div key={sub._id} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/pantry-club/${sub._id}`}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {sub.customerName || "N/A"}
                        </Link>
                        <p className="truncate text-xs text-muted-foreground">{sub.customerEmail}</p>
                        <p className="mt-1 text-sm text-muted-foreground">
                          {sub.planName}
                          {sub.paymentMethod === "manual" && sub.planPrice
                            ? ` · ${formatCad(sub.planPrice)}/mo`
                            : ""}
                        </p>
                      </div>
                      <Badge variant="secondary" className={statusBadgeClass[sub.status] || ""}>
                        {sub.status}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {sub.paymentMethod === "manual" ? (
                        <Badge
                          variant="secondary"
                          className={
                            sub.paymentStatus === "Paid"
                              ? "border-green-200 bg-green-50 text-green-800"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }
                        >
                          Manual · {sub.paymentStatus}
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="border-border bg-muted text-muted-foreground">
                          Stripe · Paid
                        </Badge>
                      )}
                      {sub.paymentProofUrl && (
                        <a
                          href={sub.paymentProofUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"
                        >
                          <ImageIcon className="h-3 w-3" /> Proof
                        </a>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">
                        {sub.startDate
                          ? date(sub.startDate, { dateStyle: "medium" })
                          : "—"}
                      </span>
                      <div className="flex items-center gap-2">
                        {sub.paymentMethod === "manual" && sub.paymentStatus === "Pending" ? (
                          <Button size="sm" variant="outline" onClick={() => markPaid(sub._id)}>
                            Mark Paid
                          </Button>
                        ) : null}
                        {sub.paymentMethod !== "manual" && sub.stripeSubscriptionId ? (
                          <a
                            href={`https://dashboard.stripe.com/subscriptions/${sub.stripeSubscriptionId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline"
                          >
                            Stripe <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : null}
                        <Link href={`/pantry-club/${sub._id}`} className="text-sm text-blue-600 hover:underline">
                          View
                        </Link>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-muted-foreground border-b">
                      <th className="py-2 pr-4 font-medium">Customer</th>
                      <th className="py-2 pr-4 font-medium">Plan</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 pr-4 font-medium">Payment</th>
                      <th className="py-2 pr-4 font-medium">Started</th>
                      <th className="py-2 pr-4 font-medium">Action</th>
                      <th className="py-2 pr-4 font-medium"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptions.map((sub) => (
                      <tr key={sub._id} className="border-b last:border-b-0">
                        <td className="py-3 pr-4">
                          <Link href={`/pantry-club/${sub._id}`} className="font-medium text-foreground hover:text-primary hover:underline">
                            {sub.customerName || "N/A"}
                          </Link>
                          <p className="text-xs text-muted-foreground">{sub.customerEmail}</p>
                        </td>
                        <td className="py-3 pr-4">
                          {sub.planName}
                          {sub.paymentMethod === "manual" && sub.planPrice ? (
                            <p className="text-xs text-muted-foreground">{formatCad(sub.planPrice)}/mo</p>
                          ) : null}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="secondary" className={statusBadgeClass[sub.status] || ""}>
                            {sub.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          {sub.paymentMethod === "manual" ? (
                            <div className="flex items-center gap-2">
                              <Badge
                                variant="secondary"
                                className={
                                  sub.paymentStatus === "Paid"
                                    ? "border-green-200 bg-green-50 text-green-800"
                                    : "border-amber-200 bg-amber-50 text-amber-800"
                                }
                              >
                                Manual · {sub.paymentStatus}
                              </Badge>
                              {sub.paymentProofUrl && (
                                <a
                                  href={sub.paymentProofUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 text-blue-600 hover:underline text-xs"
                                >
                                  <ImageIcon className="h-3 w-3" /> Proof
                                </a>
                              )}
                            </div>
                          ) : (
                            <Badge variant="secondary" className="border-border bg-muted text-muted-foreground">
                              Stripe · Paid
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-muted-foreground">
                          {sub.startDate ? date(sub.startDate, { dateStyle: "medium" }) : "—"}
                        </td>
                        <td className="py-3 pr-4">
                          {sub.paymentMethod === "manual" ? (
                            sub.paymentStatus === "Pending" ? (
                              <Button size="sm" variant="outline" onClick={() => markPaid(sub._id)}>
                                Mark Paid
                              </Button>
                            ) : (
                              <span className="text-xs text-gray-400">—</span>
                            )
                          ) : sub.stripeSubscriptionId ? (
                            <a
                              href={`https://dashboard.stripe.com/subscriptions/${sub.stripeSubscriptionId}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-blue-600 hover:underline"
                            >
                              View in Stripe <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <Link href={`/pantry-club/${sub._id}`} className="text-blue-600 hover:underline">
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-4">
                  <p className="text-sm text-muted-foreground">
                    Page {page} of {totalPages} ({totalCount} total)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages || loading}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
