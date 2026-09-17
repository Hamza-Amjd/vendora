"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Package,
  Truck,
  CreditCard,
  Calendar,
  FileText,
  Save,
  CheckCircle,
  XCircle,
  Clock,
  MailPlus,
  Printer,
  Trash2,
  Copy,
  History,
} from "lucide-react";
import toast from "react-hot-toast";
import type { WholesaleRequest } from "@/components/wholesale/WholesaleColumns";
import { useMoney } from "@/components/providers/StoreConfigProvider";

export default function WholesaleRequestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const [request, setRequest] = useState<WholesaleRequest | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [resendType, setResendType] = useState<"confirmation" | "status" | null>(null);
  const [status, setStatus] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  const { money: formatCad, date } = useMoney();
  const formatDateEnCA = (d: string) => date(d, { dateStyle: "medium" });

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${label} copied`),
      () => toast.error("Failed to copy")
    );
  };

  const fetchRequest = useCallback(async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/wholesale/${params.requestId}`);
      if (response.ok) {
        const data = await response.json();
        setRequest(data);
        setStatus(data.status);
        setAdminNotes(data.adminNotes || "");
      }
    } catch (error) {
      console.error("Error fetching request:", error);
    } finally {
      setLoading(false);
    }
  }, [params.requestId]);

  useEffect(() => {
    fetchRequest();
  }, [fetchRequest]);

  const updateRequest = async (override?: { status?: string; adminNotes?: string }) => {
    try {
      setUpdating(true);
      const newStatus = override?.status ?? status;
      const notesToSend = override?.adminNotes !== undefined ? override.adminNotes : adminNotes;
      const response = await fetch(`/api/wholesale/${params.requestId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: newStatus,
          adminNotes: notesToSend,
        }),
      });

      if (response.ok) {
        setStatus(newStatus);
        await fetchRequest();
      }
    } catch (error) {
      console.error("Error updating request:", error);
    } finally {
      setUpdating(false);
    }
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
    return <Badge className={config.className}>{config.label}</Badge>;
  };

  const paymentMethodLabel = (value: string) => {
    const labels: Record<string, string> = {
      "Banküberweisung": "Bank transfer",
      "Kreditkarte": "Credit card",
      "Vorauszahlung": "Pre-payment (advance)",
      "Nachnahme": "Pay on delivery",
    };
    return labels[value] ?? value;
  };

  const resendEmail = async (type: "confirmation" | "status") => {
    if (!params.requestId) return;
    try {
      setResendType(type);
      const res = await fetch(`/api/wholesale/${params.requestId}/resend-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(type === "confirmation" ? "Confirmation email sent" : "Status email sent");
      } else {
        toast.error(data.error || "Failed to send email");
      }
    } catch (e) {
      toast.error("Failed to send email");
    } finally {
      setResendType(null);
    }
  };

  const handleDelete = async () => {
    if (!params.requestId) return;
    try {
      setDeleting(true);
      const res = await fetch(`/api/wholesale/${params.requestId}`, { method: "DELETE" });
      if (res.ok) {
        toast.success("Wholesale request deleted");
        router.push("/wholesale");
      } else {
        const data = await res.json().catch(() => ({}));
        toast.error(data.error || "Failed to delete");
      }
    } catch (e) {
      toast.error("Failed to delete");
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="px-4 py-6 sm:px-8 sm:py-10">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-foreground mx-auto"></div>
            <p className="mt-2 text-muted-foreground">Loading request details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!request) {
    return (
      <div className="px-4 py-6 sm:px-8 sm:py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">Request Not Found</h1>
          <Button onClick={() => router.push("/wholesale")}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Requests
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-6 sm:px-8 sm:py-10">
      {/* Header */}
      <div className="mb-8 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-4">
          <Button variant="outline" onClick={() => router.push("/wholesale")} className="no-print shrink-0">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back
          </Button>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-foreground">
              Wholesale Request #{request._id.slice(-6).toUpperCase()}
            </h1>
            <p className="text-muted-foreground text-sm">Full ID: {request._id}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {getStatusBadge(request.status)}
          <span className="text-sm text-muted-foreground">
            Submitted {formatDateEnCA(request.submittedAt)}
          </span>
          <Button variant="outline" onClick={() => window.print()} className="no-print flex gap-2">
            <Printer className="h-4 w-4" />
            Print
          </Button>
          <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
            <Button
              variant="outline"
              className="no-print text-destructive hover:text-destructive hover:bg-destructive/10 flex gap-2"
              onClick={() => setDeleteDialogOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete wholesale request?</AlertDialogTitle>
                <AlertDialogDescription>
                  This action cannot be undone. The request and its data will be permanently removed.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(e) => { e.preventDefault(); handleDelete(); }}
                  disabled={deleting}
                  className="bg-red-600 hover:bg-red-700"
                >
                  {deleting ? "Deleting..." : "Delete"}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Contact Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5" />
                Contact Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Contact Name</Label>
                  <p className="text-sm">{request.contactName}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Email</Label>
                  <p className="text-sm flex items-center gap-2">
                    <Mail className="h-4 w-4" />
                    {request.email}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 no-print"
                      onClick={() => copyToClipboard(request.email, "Email")}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Phone</Label>
                  <p className="text-sm flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    {request.phone}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0 no-print"
                      onClick={() => copyToClipboard(request.phone, "Phone")}
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                  </p>
                </div>
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Payment Method</Label>
                  <p className="text-sm flex items-center gap-2">
                    <CreditCard className="h-4 w-4" />
                    {paymentMethodLabel(request.paymentMethod)}
                  </p>
                </div>
              </div>
              <Separator />
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Address</Label>
                <p className="text-sm flex items-start gap-2 mt-1">
                  <MapPin className="h-4 w-4 mt-0.5" />
                  <span>
                    {request.address}<br />
                    {request.postalCode} {request.city}<br />
                    {request.country}
                  </span>
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Products */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Package className="h-5 w-5" />
                Products ({request.products.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {request.products.map((product, index) => {
                  const populated = typeof product.productId === "object" && product.productId;
                  const productId = populated?._id ?? (product as any).productId;
                  const productImage = populated
                    ? (populated.media?.[0] ?? (populated as any).image)
                    : null;
                  return (
                    <div key={index} className="flex items-center gap-4 p-4 border rounded-lg">
                      {productImage && (
                        <div className="relative h-14 w-14 rounded-md overflow-hidden bg-muted flex-shrink-0">
                          <Image
                            src={productImage}
                            alt={product.productName}
                            fill
                            className="object-cover"
                            sizes="56px"
                            unoptimized
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        {productId ? (
                          <Link
                            href={`/products/${productId}`}
                            className="font-medium text-primary hover:underline"
                          >
                            {product.productName}
                          </Link>
                        ) : (
                          <h4 className="font-medium">{product.productName}</h4>
                        )}
                        <p className="text-sm text-muted-foreground">
                          Quantity: {product.quantity} × {formatCad(product.unitPrice)}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-medium">{formatCad(product.totalPrice)}</p>
                      </div>
                    </div>
                  );
                })}
                <Separator />
                <div className="flex justify-between items-center">
                  <span className="text-lg font-semibold">Total</span>
                  <span className="text-lg font-bold">{formatCad(request.orderTotal)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Delivery Information */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5" />
                Delivery Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Preferred Delivery Date</Label>
                  <p className="text-sm flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    {formatDateEnCA(request.preferredDeliveryDate)}
                  </p>
                </div>
              </div>
              {request.deliveryNotes && (
                <div>
                  <Label className="text-sm font-medium text-muted-foreground">Delivery Notes</Label>
                  <p className="text-sm mt-1">{request.deliveryNotes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Special Requirements */}
          {request.specialRequirements && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Special Requirements
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm">{request.specialRequirements}</p>
              </CardContent>
            </Card>
          )}

          {/* Status History / Timeline */}
          {request.statusHistory && request.statusHistory.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="h-5 w-5" />
                  Status history
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {[...request.statusHistory]
                    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
                    .map((entry, i) => (
                      <div key={i} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="rounded-full h-3 w-3 bg-muted-foreground" />
                          {i < request.statusHistory!.length - 1 && (
                            <div className="w-px flex-1 min-h-[20px] bg-border my-0.5" />
                          )}
                        </div>
                        <div className="pb-4">
                          <p className="font-medium capitalize">{entry.status}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateEnCA(entry.at)}
                            {entry.by && ` · ${entry.by}`}
                          </p>
                          {entry.note && (
                            <p className="text-sm text-muted-foreground mt-1">{entry.note}</p>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6 no-print">
          {/* Status Management */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Status Management
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label htmlFor="status">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending</SelectItem>
                    <SelectItem value="reviewed">Reviewed</SelectItem>
                    <SelectItem value="approved">Approved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground mt-1">
                  Changing status will email the customer when set to Reviewed, Approved, Rejected, or Completed.
                </p>
              </div>
              <div>
                <Label htmlFor="notes">Admin Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Add notes about this request..."
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="mt-1"
                  rows={4}
                />
              </div>
              <Button
                onClick={() => updateRequest()}
                disabled={updating}
                className="w-full"
              >
                {updating ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Updating...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Update Request
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                disabled={updating || status === "approved"}
                onClick={() => updateRequest({ status: "approved" })}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Approve Request
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
                disabled={updating || status === "rejected"}
                onClick={() => setRejectDialogOpen(true)}
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject Request
              </Button>
              <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Reject request</DialogTitle>
                    <DialogDescription>
                      Optionally add a reason for the customer. This will be saved as admin notes and included in the status update email.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="py-2">
                    <Label htmlFor="reject-reason">Reason (optional)</Label>
                    <Textarea
                      id="reject-reason"
                      placeholder="e.g. Unable to fulfill at this time..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      className="mt-1"
                      rows={3}
                    />
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setRejectDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      className="bg-red-600 hover:bg-red-700"
                      disabled={updating}
                      onClick={async () => {
                        const reason = rejectReason.trim();
                        const newNotes = reason ? (adminNotes ? `${adminNotes}\n${reason}` : reason) : adminNotes;
                        await updateRequest({ status: "rejected", adminNotes: newNotes });
                        setAdminNotes(newNotes);
                        setRejectDialogOpen(false);
                        setRejectReason("");
                      }}
                    >
                      Reject
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>

          {/* Resend Email */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MailPlus className="h-5 w-5" />
                Resend Email
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button
                variant="outline"
                className="w-full justify-start"
                disabled={resendType !== null}
                onClick={() => resendEmail("confirmation")}
              >
                {resendType === "confirmation" ? "Sending..." : "Resend confirmation email"}
              </Button>
              <Button
                variant="outline"
                className="w-full justify-start"
                disabled={resendType !== null}
                onClick={() => resendEmail("status")}
              >
                {resendType === "status" ? "Sending..." : "Resend status email"}
              </Button>
            </CardContent>
          </Card>

          {/* Request Info */}
          <Card>
            <CardHeader>
              <CardTitle>Request Info</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Submitted:</span>
                <span>{formatDateEnCA(request.submittedAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Source:</span>
                <span>{request.source}</span>
              </div>
              {request.reviewedAt && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reviewed:</span>
                  <span>{formatDateEnCA(request.reviewedAt)}</span>
                </div>
              )}
              {request.reviewedBy && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Reviewed by:</span>
                  <span>{request.reviewedBy}</span>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
