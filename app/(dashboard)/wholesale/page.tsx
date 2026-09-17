"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { DataTable } from "@/components/custom ui/DataTable";
import { getColumns, renderWholesaleCard } from "@/components/wholesale/WholesaleColumns";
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
import { RefreshCw, Filter, Download } from "lucide-react";
import toast from "react-hot-toast";
import type { WholesaleRequest } from "@/components/wholesale/WholesaleColumns";

const PAGE_SIZE = 10;

export default function WholesaleRequestsPage() {
  const { region, money, date } = useMoney();
  const [wholesaleRequests, setWholesaleRequests] = useState<WholesaleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    reviewed: 0,
    approved: 0,
    rejected: 0,
    completed: 0,
  });

  const fetchStats = useCallback(async () => {
    try {
      const res = await fetch("/api/wholesale/stats");
      const data = await res.json();
      if (res.ok && data) {
        setStats({
          total: data.total ?? 0,
          pending: data.pending ?? 0,
          reviewed: data.reviewed ?? 0,
          approved: data.approved ?? 0,
          rejected: data.rejected ?? 0,
          completed: data.completed ?? 0,
        });
      }
    } catch (e) {
      console.error("Error fetching wholesale stats:", e);
    }
  }, []);

  const fetchWholesaleRequests = useCallback(async (pageNum: number = page) => {
    try {
      setLoading(true);
      const searchParam = searchTerm.trim() ? `&search=${encodeURIComponent(searchTerm.trim())}` : "";
      const response = await fetch(
        `/api/wholesale?status=${statusFilter}&page=${pageNum}&limit=${PAGE_SIZE}${searchParam}`
      );
      const data = await response.json();
      setWholesaleRequests(data.wholesaleRequests || []);
      setTotalPages(data.totalPages ?? 1);
      setTotalCount(data.total ?? 0);
      await fetchStats();
    } catch (error) {
      console.error("Error fetching wholesale requests:", error);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page, searchTerm, fetchStats]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  // Debounce search: update searchTerm from searchInput after delay
  useEffect(() => {
    const t = setTimeout(() => setSearchTerm(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    fetchWholesaleRequests(page);
  }, [statusFilter, page, searchTerm, fetchWholesaleRequests]);

  // Server-side search: list shows API result; no client-side filter
  const filteredRequests = wholesaleRequests;

  const handleDelete = useCallback((id: string) => {
    setWholesaleRequests((prev) => prev.filter((r) => r._id !== id));
    setTotalCount((c) => Math.max(0, c - 1));
    toast.success("Request deleted");
    fetchStats();
  }, [fetchStats]);

  const tableColumns = useMemo(() => getColumns(region, handleDelete), [region, handleDelete]);

  const exportData = () => {
    try {
      const csvContent = [
        ["Contact Name", "Email", "Phone", "Total", "Status", "Submitted Date"],
        ...filteredRequests.map((request) => [
          request.contactName,
          request.email,
          request.phone,
          money(Number(request.orderTotal)),
          request.status,
          date(request.submittedAt, { dateStyle: "short" }),
        ]),
      ]
        .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
        .join("\n");

      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `wholesale-requests-${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch (e) {
      toast.error("Export failed");
    }
  };

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Wholesale Requests</h1>
          <p className="text-muted-foreground mt-1">Manage and review wholesale order requests</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => {
              fetchWholesaleRequests(page);
              toast.success("Refreshed");
            }}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="outline" onClick={exportData}>
            <Download className="h-4 w-4 mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 mb-8">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">{stats.pending}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Reviewed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">{stats.reviewed}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.approved}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Rejected</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.rejected}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-600">{stats.completed}</div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-4 w-4" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by name, email, or phone..."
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
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="reviewed">Reviewed</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="rejected">Rejected</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card>
        <CardHeader>
          <CardTitle>Wholesale Requests ({loading ? "…" : totalCount})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3 py-8">
              <div className="flex items-center justify-center gap-2 text-muted-foreground">
                <RefreshCw className="h-5 w-5 animate-spin" />
                <span>Loading requests…</span>
              </div>
              <div className="rounded-lg border">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="flex items-center gap-4 p-4 border-b last:border-b-0">
                    <div className="h-10 w-24 rounded bg-muted animate-pulse" />
                    <div className="h-4 flex-1 max-w-[200px] rounded bg-muted animate-pulse" />
                    <div className="h-4 w-32 rounded bg-muted animate-pulse" />
                    <div className="h-4 w-20 rounded bg-muted animate-pulse" />
                  </div>
                ))}
              </div>
            </div>
          ) : wholesaleRequests.length === 0 || filteredRequests.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-muted-foreground mb-2">
                {statusFilter !== "all" || searchTerm
                  ? "No wholesale requests match your filters."
                  : "No wholesale requests yet."}
              </p>
              {(statusFilter !== "all" || searchInput || searchTerm) && (
                <Button
                  variant="outline"
                  onClick={() => {
                    setStatusFilter("all");
                    setSearchInput("");
                    setSearchTerm("");
                    setPage(1);
                  }}
                >
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <>
              <DataTable
                columns={tableColumns}
                data={filteredRequests}
                searchKey="contactName"
                hideSearch
                viewStorageKey="wholesale"
                renderCard={(row) => renderWholesaleCard(row, region, handleDelete)}
              />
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
