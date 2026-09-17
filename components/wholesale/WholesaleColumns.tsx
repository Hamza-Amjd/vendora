"use client";

import { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { formatMoney, formatStoreDate, type Region } from "@/lib/currency";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ArrowUpDown, MoreHorizontal, Trash2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

export type WholesaleRequest = {
  _id: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  country: string;
  products: Array<{
    productId: any;
    productName: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }>;
  preferredDeliveryDate: string;
  deliveryNotes?: string;
  paymentMethod: string;
  specialRequirements?: string;
  orderTotal: number;
  submittedAt: string;
  source: string;
  status: "pending" | "reviewed" | "approved" | "rejected" | "completed";
  adminNotes?: string;
  reviewedAt?: string;
  reviewedBy?: string;
  statusHistory?: Array<{ status: string; at: string; by?: string; note?: string }>;
};

const getStatusBadge = (status: string) => {
  const statusConfig = {
    pending: { label: "Pending", className: "bg-yellow-100 text-yellow-800" },
    reviewed: { label: "Reviewed", className: "bg-blue-100 text-blue-800" },
    approved: { label: "Approved", className: "bg-green-100 text-green-800" },
    rejected: { label: "Rejected", className: "bg-red-100 text-red-800" },
    completed: { label: "Completed", className: "bg-purple-100 text-purple-800" },
  };

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending;

  return (
    <Badge className={config.className}>
      {config.label}
    </Badge>
  );
};

const shortDate = (d: string, region: Region) =>
  formatStoreDate(d, region.locale, { dateStyle: "short" });

export function renderWholesaleCard(
  request: WholesaleRequest,
  region: Region,
  onDelete?: (id: string) => void
) {
  return (
    <div className="flex items-start justify-between gap-3">
      <Link href={`/wholesale/${request._id}`} className="min-w-0 flex-1 space-y-1">
        <p className="font-mono text-sm font-semibold text-blue-600">
          #{request._id.slice(-6).toUpperCase()}
        </p>
        <p className="font-medium text-foreground">{request.contactName}</p>
        <p className="text-xs text-muted-foreground">{request.email}</p>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {getStatusBadge(request.status)}
          <span className="text-sm font-semibold">{formatMoney(request.orderTotal, region)}</span>
          <span className="text-xs text-muted-foreground">{shortDate(request.submittedAt, region)}</span>
        </div>
      </Link>
      <ActionsCell wholesaleRequest={request} onDelete={onDelete} />
    </div>
  );
}

export function getColumns(region: Region, onDelete?: (id: string) => void): ColumnDef<WholesaleRequest>[] {
  return [
  {
    id: "requestId",
    accessorKey: "_id",
    header: "Request ID",
    cell: ({ row }) => {
      const id = row.original._id;
      const short = id.slice(-6).toUpperCase();
      return (
        <Link href={`/wholesale/${id}`} className="font-mono text-blue-600 hover:underline">
          #{short}
        </Link>
      );
    },
  },
  {
    accessorKey: "contactName",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Contact Name
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
  },
  {
    accessorKey: "email",
    header: "Email",
    meta: { hideOnMobile: true },
  },
  {
    accessorKey: "phone",
    header: "Phone",
    meta: { hideOnMobile: true },
  },
  {
    accessorKey: "orderTotal",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Total ($)
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const amount = parseFloat(row.getValue("orderTotal"));
      return <div className="font-medium">{formatMoney(amount, region)}</div>;
    },
  },
  {
    accessorKey: "products",
    header: "Products",
    meta: { hideOnMobile: true },
    cell: ({ row }) => {
      const products = row.getValue("products") as any[];
      return (
        <div className="text-sm">
          {products.length} item{products.length !== 1 ? "s" : ""}
        </div>
      );
    },
  },
  {
    accessorKey: "preferredDeliveryDate",
    header: "Delivery Date",
    meta: { hideOnMobile: true },
    cell: ({ row }) => {
      const date = row.getValue("preferredDeliveryDate") as string;
      return <div className="text-sm">{shortDate(date, region)}</div>;
    },
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => {
      return getStatusBadge(row.getValue("status"));
    },
  },
  {
    accessorKey: "submittedAt",
    header: ({ column }) => {
      return (
        <Button
          variant="ghost"
          onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
        >
          Submitted
          <ArrowUpDown className="ml-2 h-4 w-4" />
        </Button>
      );
    },
    cell: ({ row }) => {
      const date = row.getValue("submittedAt") as string;
      return <div className="text-sm">{shortDate(date, region)}</div>;
    },
  },
  {
    id: "actions",
    cell: ({ row }) => {
      const wholesaleRequest = row.original;
      return <ActionsCell wholesaleRequest={wholesaleRequest} onDelete={onDelete} />;
    },
  },
];
}

type ActionsCellProps = {
  wholesaleRequest: WholesaleRequest;
  onDelete?: (id: string) => void;
};

function ActionsCell({ wholesaleRequest, onDelete }: ActionsCellProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    try {
      setDeleting(true);
      const res = await fetch(`/api/wholesale/${wholesaleRequest._id}`, { method: "DELETE" });
      if (res.ok) {
        onDelete?.(wholesaleRequest._id);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-8 w-8 p-0">
          <span className="sr-only">Open menu</span>
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Actions</DropdownMenuLabel>
        <DropdownMenuItem onClick={() => navigator.clipboard.writeText(wholesaleRequest._id)}>
          Copy ID
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => router.push(`/wholesale/${wholesaleRequest._id}`)}>
          View details
        </DropdownMenuItem>
        {onDelete && (
          <>
            <DropdownMenuSeparator />
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <DropdownMenuItem
                  className="text-red-600"
                  onSelect={(e) => e.preventDefault()}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete wholesale request?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This cannot be undone. The request will be permanently removed.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-red-600 hover:bg-red-700"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting..." : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
