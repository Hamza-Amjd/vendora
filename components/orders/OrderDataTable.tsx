"use client";

import { ReactNode, useMemo, useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Download } from "lucide-react";
import { isAfter, startOfDay, subDays } from "date-fns";
import toast from "react-hot-toast";

import { Button } from "@/components/ui/button";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EntityList } from "@/components/custom ui/EntityList";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey: string;
  onRefresh?: () => void;
  renderCard?: (row: TData) => ReactNode;
}

export function OrderDataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  onRefresh,
  renderCard,
}: DataTableProps<TData, TValue>) {
  const [globalFilter, setGlobalFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFilter, setDateFilter] = useState("All Time");

  const filteredData = useMemo(() => {
    return data.filter((item: any) => {
      const searchString = globalFilter.toLowerCase();
      const matchesSearch =
        globalFilter === "" ||
        item._id.toLowerCase().includes(searchString) ||
        (item.customer && item.customer.toLowerCase().includes(searchString)) ||
        (item.email && item.email.toLowerCase().includes(searchString)) ||
        (item.phone && item.phone.toLowerCase().includes(searchString));

      let matchesStatus = statusFilter === "All";
      if (!matchesStatus) {
        if (statusFilter === "Unfulfilled") {
          matchesStatus =
            item.fulfillmentStatus === "Pending" || item.fulfillmentStatus === "Processing";
        } else {
          matchesStatus =
            item.paymentStatus === statusFilter || item.fulfillmentStatus === statusFilter;
        }
      }

      let matchesDate = true;
      if (dateFilter !== "All Time") {
        const date = new Date(item.originalCreatedAt);
        const today = startOfDay(new Date());

        if (dateFilter === "Today") {
          matchesDate = isAfter(date, startOfDay(new Date()));
        } else if (dateFilter === "Last 7 Days") {
          matchesDate = isAfter(date, subDays(today, 7));
        } else if (dateFilter === "This Month") {
          matchesDate = isAfter(date, subDays(today, 30));
        }
      }

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [data, globalFilter, statusFilter, dateFilter]);

  const { money: formatCad, date: formatStoreDateValue } = useMoney();
  const formatDate = (d: string) =>
    formatStoreDateValue(d, { dateStyle: "short", timeStyle: "short" });

  const handleExport = () => {
    try {
      const headers = [
        "Order ID",
        "Customer",
        "Email",
        "Phone",
        "Items",
        "Total",
        "Payment Status",
        "Fulfillment Status",
        "Date",
      ];
      const csvContent = [
        headers.join(","),
        ...filteredData.map((row: any) =>
          [
            row._id,
            `"${(row.customer || "").replace(/"/g, '""')}"`,
            row.email || "",
            row.phone || "",
            row.itemCount,
            typeof row.totalAmount === "number" ? formatCad(row.totalAmount) : row.totalAmount,
            row.paymentStatus,
            row.fulfillmentStatus || "",
            `"${(row.originalCreatedAt
              ? formatDate(new Date(row.originalCreatedAt).toISOString())
              : row.createdAt || ""
            ).replace(/"/g, '""')}"`,
          ].join(",")
        ),
      ].join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute(
        "download",
        `orders_export_${new Date().toISOString().split("T")[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      toast.success("Export downloaded");
    } catch {
      toast.error("Export failed");
    }
  };

  if (data.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 py-12 text-center">
        <p className="mb-2 text-slate-500">No orders yet.</p>
        {onRefresh && (
          <Button variant="outline" size="sm" onClick={onRefresh}>
            Refresh
          </Button>
        )}
      </div>
    );
  }

  return (
    <EntityList
      columns={columns}
      data={filteredData}
      hideSearch
      viewStorageKey={searchKey || "orders"}
      renderCard={renderCard}
      emptyMessage="No results."
      toolbar={
        <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Input
            placeholder="Search Order ID, Name, Email, Phone..."
            value={globalFilter}
            onChange={(event) => setGlobalFilter(event.target.value)}
            className="h-10 w-full max-w-sm border-slate-200"
          />
          <div className="flex flex-wrap gap-2">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent className="bg-white text-small-regular">
                <SelectItem value="All">All Statuses</SelectItem>
                <SelectItem value="Paid">Paid</SelectItem>
                <SelectItem value="Pending">Pending</SelectItem>
                <SelectItem value="Failed">Failed</SelectItem>
                <SelectItem value="Unfulfilled">Unfulfilled</SelectItem>
                <SelectItem value="Shipped">Shipped</SelectItem>
                <SelectItem value="Delivered">Delivered</SelectItem>
                <SelectItem value="Returned">Returned</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dateFilter} onValueChange={setDateFilter}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Date Range" />
              </SelectTrigger>
              <SelectContent className="bg-white text-small-regular">
                <SelectItem value="All Time">All Time</SelectItem>
                <SelectItem value="Today">Today</SelectItem>
                <SelectItem value="Last 7 Days">Last 7 Days</SelectItem>
                <SelectItem value="This Month">This Month</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={handleExport} className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>
      }
    />
  );
}
