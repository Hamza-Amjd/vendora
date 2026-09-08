"use client";

import { useState } from "react";
import {
    ColumnDef,
    ColumnFiltersState,
    getCoreRowModel,
    getPaginationRowModel,
    useReactTable,
    flexRender,
} from "@tanstack/react-table";
import { useMemo } from "react";

import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Download, Search } from "lucide-react";
import { subDays, startOfDay, isAfter } from "date-fns";
import toast from "react-hot-toast";

interface DataTableProps<TData, TValue> {
    columns: ColumnDef<TData, TValue>[];
    data: TData[];
    searchKey: string;
    onRefresh?: () => void;
}

export function OrderDataTable<TData, TValue>({
    columns,
    data,
    searchKey,
    onRefresh,
}: DataTableProps<TData, TValue>) {
    const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
    const [globalFilter, setGlobalFilter] = useState("");
    const [statusFilter, setStatusFilter] = useState("All");
    const [dateFilter, setDateFilter] = useState("All Time");

    // Custom filtering logic
    const filteredData = useMemo(() => {
        return data.filter((item: any) => {
            // Global Search
            const searchString = globalFilter.toLowerCase();
            const matchesSearch =
                globalFilter === "" ||
                item._id.toLowerCase().includes(searchString) ||
                (item.customer && item.customer.toLowerCase().includes(searchString)) ||
                (item.email && item.email.toLowerCase().includes(searchString)) ||
                (item.phone && item.phone.toLowerCase().includes(searchString));

            // Status Filter
            let matchesStatus = statusFilter === "All";
            if (!matchesStatus) {
                if (statusFilter === "Unfulfilled") {
                    matchesStatus = item.fulfillmentStatus === "Pending" || item.fulfillmentStatus === "Processing";
                } else {
                    matchesStatus =
                        item.paymentStatus === statusFilter ||
                        item.fulfillmentStatus === statusFilter;
                }
            }

            // Date Filter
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

    const table = useReactTable({
        data: filteredData,
        columns,
        getCoreRowModel: getCoreRowModel(),
        getPaginationRowModel: getPaginationRowModel(),
        onColumnFiltersChange: setColumnFilters,
        state: {
            columnFilters,
        },
    });

    const formatCad = (n: number) =>
        new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 }).format(n);
    const formatDate = (d: string) => new Date(d).toLocaleDateString("en-CA", { dateStyle: "short", timeStyle: "short" });

    const handleExport = () => {
        try {
            const headers = ["Order ID", "Customer", "Email", "Phone", "Items", "Total", "Payment Status", "Fulfillment Status", "Date"];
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
                        `"${(row.originalCreatedAt ? formatDate(new Date(row.originalCreatedAt).toISOString()) : (row.createdAt || "")).replace(/"/g, '""')}"`
                    ].join(",")
                ),
            ].join("\n");

            const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.setAttribute("href", url);
            link.setAttribute("download", `orders_export_${new Date().toISOString().split("T")[0]}.csv`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
            toast.success("Export downloaded");
        } catch (e) {
            toast.error("Export failed");
        }
    };

    if (data.length === 0) {
        return (
            <div className="py-5">
                <div className="rounded-md border py-12 text-center">
                    <p className="text-grey-2 mb-2">No orders yet.</p>
                    {onRefresh && (
                        <Button variant="outline" size="sm" onClick={onRefresh}>
                            Refresh
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="py-5">
            <div className="flex flex-col gap-4 py-4 md:flex-row md:items-center md:justify-between">
                <div className="flex items-center gap-2 w-full max-w-sm">
                    <Search className="w-4 h-4 text-gray-500" />
                    <Input
                        placeholder="Search Order ID, Name, Email, Phone..."
                        value={globalFilter}
                        onChange={(event) => setGlobalFilter(event.target.value)}
                        className="max-w-sm"
                    />
                </div>

                <div className="flex flex-wrap gap-2">
                    <Select
                        value={statusFilter}
                        onValueChange={(value) => setStatusFilter(value)}
                    >
                        <SelectTrigger className="w-[140px]">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent className="text-small-regular bg-white">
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

                    <Select
                        value={dateFilter}
                        onValueChange={(value) => setDateFilter(value)}
                    >
                        <SelectTrigger className="w-[140px]">
                            <SelectValue placeholder="Date Range" />
                        </SelectTrigger>
                        <SelectContent className="text-small-regular bg-white">
                            <SelectItem value="All Time">All Time</SelectItem>
                            <SelectItem value="Today">Today</SelectItem>
                            <SelectItem value="Last 7 Days">Last 7 Days</SelectItem>
                            <SelectItem value="This Month">This Month</SelectItem>
                        </SelectContent>
                    </Select>

                    <Button variant="outline" onClick={handleExport} className="flex gap-2">
                        <Download className="h-4 w-4" />
                        Export
                    </Button>
                </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-200">
                <Table>
                    <TableHeader>
                        {table.getHeaderGroups().map((headerGroup) => (
                            <TableRow key={headerGroup.id}>
                                {headerGroup.headers.map((header) => {
                                    return (
                                        <TableHead key={header.id}>
                                            {header.isPlaceholder
                                                ? null
                                                : flexRender(
                                                    header.column.columnDef.header,
                                                    header.getContext()
                                                )}
                                        </TableHead>
                                    );
                                })}
                            </TableRow>
                        ))}
                    </TableHeader>
                    <TableBody>
                        {table.getRowModel().rows?.length ? (
                            table.getRowModel().rows.map((row) => (
                                <TableRow
                                    key={row.id}
                                    data-state={row.getIsSelected() && "selected"}
                                >
                                    {row.getVisibleCells().map((cell) => (
                                        <TableCell key={cell.id}>
                                            {flexRender(
                                                cell.column.columnDef.cell,
                                                cell.getContext()
                                            )}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell
                                    colSpan={columns.length}
                                    className="h-24 text-center"
                                >
                                    No results.
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex items-center justify-end space-x-2 py-4">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.previousPage()}
                    disabled={!table.getCanPreviousPage()}
                >
                    Previous
                </Button>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => table.nextPage()}
                    disabled={!table.getCanNextPage()}
                >
                    Next
                </Button>
            </div>
        </div>
    );
}
