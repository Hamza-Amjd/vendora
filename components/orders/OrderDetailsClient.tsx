"use client"

import { useState, useEffect, useMemo } from "react"
import { DataTable } from "@/components/custom ui/DataTable"
import { getColumns } from "@/components/orderItems/OrderItemsColums"
import { useMoney } from "@/components/providers/StoreConfigProvider"
import DetailPageShell from "@/components/layout/DetailPageShell"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { Badge } from "@/components/ui/badge"
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
    Phone,
    Mail,
    Truck,
    Printer,
    Download,
    Save,
    User,
    AlertCircle,
    Copy,
    Package,
    CreditCard,
    MapPin,
    FileText,
    ExternalLink,
    ListChecks,
    Check,
} from "lucide-react"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"
import { itemsSubtotal, resolveShippingAmount } from "@/lib/orderTotals"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog"

interface OrderDetailsClientProps {
    orderDetails: any
    customer: any
}


const hasAddressValue = (value?: string) => {
    const trimmed = value?.trim();
    if (!trimmed) return false;
    return trimmed.toUpperCase() !== "N/A";
};

const AddressField = ({ label, value }: { label: string; value?: string }) => {
    if (!hasAddressValue(value)) return null;
    return (
        <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-start gap-x-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground pt-0.5">{label}</p>
            <p className="text-sm text-foreground break-words">{value}</p>
        </div>
    );
};

export const OrderDetailsClient: React.FC<OrderDetailsClientProps> = ({ orderDetails, customer }) => {
    const router = useRouter()
    const { region, money: formatCad, date } = useMoney()
    const itemColumns = useMemo(() => getColumns(region), [region])
    const [loading, setLoading] = useState(false)

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text).then(
            () => toast.success(`${label} copied`),
            () => toast.error("Failed to copy")
        )
    }
    const [status, setStatus] = useState(orderDetails.status || "Pending")
    const [paymentStatus, setPaymentStatus] = useState(orderDetails.paymentStatus || "Pending")
    const [trackingInfo, setTrackingInfo] = useState({
        carrier: orderDetails.trackingInfo?.carrier || "",
        trackingNumber: orderDetails.trackingInfo?.trackingNumber || "",
        trackingUrl: orderDetails.trackingInfo?.trackingUrl || ""
    })
    const [notes, setNotes] = useState("")
    const [reason, setReason] = useState(orderDetails.reason || "")
    const [isReasonModalOpen, setIsReasonModalOpen] = useState(false)
    const [pendingStatus, setPendingStatus] = useState({ type: "", value: "" })
    const [isMounted, setIsMounted] = useState(false)

    useEffect(() => {
        setIsMounted(true)
    }, [])

    const handleStatusChange = (value: string) => {
        if (["Cancelled", "Returned"].includes(value)) {
            setPendingStatus({ type: "fulfillment", value })
            setIsReasonModalOpen(true)
        } else {
            setStatus(value)
        }
    }

    const handlePaymentStatusChange = (value: string) => {
        if (value === "Refunded") {
            setPendingStatus({ type: "payment", value })
            setIsReasonModalOpen(true)
        } else {
            setPaymentStatus(value)
        }
    }

    const confirmStatusChange = () => {
        if (pendingStatus.type === "fulfillment") {
            setStatus(pendingStatus.value)
        } else if (pendingStatus.type === "payment") {
            setPaymentStatus(pendingStatus.value)
        }
        setIsReasonModalOpen(false)
    }

    const handleUpdateOrder = async () => {
        try {
            setLoading(true)
            const res = await fetch(`/api/orders/${orderDetails._id}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    status,
                    paymentStatus,
                    trackingInfo,
                    reason
                }),
            })

            if (res.ok) {
                toast.success("Order updated successfully")
                router.refresh()
            } else {
                toast.error("Something went wrong")
            }
        } catch (err) {
            console.log("[order_update]", err)
            toast.error("Failed to update order")
        } finally {
            setLoading(false)
        }
    }

    const handleQuickVerifyPayment = async () => {
        setLoading(true)
        try {
            const nextStatus = status === "Pending" ? "Processing" : status
            const res = await fetch(`/api/orders/${orderDetails._id}`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    paymentStatus: "Paid",
                    status: nextStatus,
                }),
            })

            if (res.ok) {
                setPaymentStatus("Paid")
                setStatus(nextStatus)
                toast.success("Payment verified and marked as Paid!")
                router.refresh()
            } else {
                toast.error("Failed to verify payment")
            }
        } catch (err) {
            console.error("[verify_payment]", err)
            toast.error("Failed to verify payment")
        } finally {
            setLoading(false)
        }
    }

    const placedDate = isMounted && orderDetails.createdAt
        ? date(orderDetails.createdAt, { dateStyle: "medium", timeStyle: "short" })
        : "";

    const sectionClass = "rounded-xl border border-border bg-card p-5 shadow-sm"
    const sectionTitle = "text-lg font-semibold text-foreground mb-4 flex items-center gap-2"

    const address = orderDetails.shippingAddress
    const addressFields = address
        ? [
            { label: "Name", value: address.name },
            { label: "Street", value: address.line1 },
            { label: "Apt / Unit", value: address.line2 },
            { label: "City", value: address.city },
            { label: "Province / State", value: address.state },
            { label: "Postal code", value: address.postalCode },
            { label: "Country", value: address.country },
            { label: "Phone", value: address.phone },
        ].filter((field) => hasAddressValue(field.value))
        : []
    const copyAddressText = addressFields.map((field) => `${field.label}: ${field.value}`).join("\n")
    const mapsQuery = [
        address?.line1,
        address?.line2,
        address?.city,
        address?.state,
        address?.postalCode,
        address?.country,
    ].filter(hasAddressValue).join(", ")
    const mapsHref = mapsQuery
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapsQuery)}`
        : undefined
    const shippingPhoneDiffersFromCustomer =
        address?.phone && address.phone !== customer?.phone

    const subtotal = itemsSubtotal(orderDetails.products)
    const shippingAmount = resolveShippingAmount(orderDetails)
    const itemCount = orderDetails.products.reduce(
        (sum: number, item: { quantity?: number }) => sum + (item.quantity || 0),
        0
    )

    return (
        <DetailPageShell
            title={
                <span className="flex flex-wrap items-center gap-3">
                    Order #{orderDetails._id.slice(-6).toUpperCase()}
                    <Badge
                        variant="secondary"
                        className={
                            status === "Delivered" || status === "Shipped"
                                ? "border-green-200 bg-green-50 text-green-800"
                                : "border-border bg-muted text-foreground"
                        }
                    >
                        {status}
                    </Badge>
                </span>
            }
            subtitle={placedDate ? `Placed on ${placedDate}` : undefined}
            backHref="/orders"
            actions={
                <div className="flex flex-wrap gap-2 no-print">
                    <Button variant="outline" onClick={() => window.print()} className="flex gap-2">
                        <Printer className="h-4 w-4" /> Print
                    </Button>
                    <Button onClick={handleUpdateOrder} disabled={loading}>
                        <Save className="h-4 w-4" />
                        {loading ? "Saving..." : "Save changes"}
                    </Button>
                </div>
            }
        >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="flex flex-col gap-6 lg:col-span-2">
                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><Package className="h-4 w-4 text-muted-foreground" />Order items</h2>
                        <DataTable
                          columns={itemColumns}
                          data={orderDetails.products}
                          searchKey="product"
                          hideSearch={orderDetails.products.length <= 5}
                          hideViewToggle
                          viewStorageKey="order-items"
                        />
                    </div>

                    <div className={sectionClass}>
                        <div className="mb-4 flex flex-row flex-wrap items-center justify-between gap-3">
                            <h2 className={sectionTitle + " mb-0"}><CreditCard className="h-4 w-4 text-muted-foreground" />Payment details</h2>
                            {orderDetails.invoiceUrl && (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="flex gap-2 text-blue-1 border-blue-1 hover:bg-blue-50"
                                    onClick={() => window.open(orderDetails.invoiceUrl, "_blank")}
                                >
                                    <Download className="w-4 h-4" /> View Stripe Invoice
                                </Button>
                            )}
                        </div>
                        <div className="space-y-4 text-sm text-foreground">
                            <div className="flex justify-between">
                                <span>Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})</span>
                                <span>{formatCad(subtotal)}</span>
                            </div>
                            {orderDetails.discountAmount > 0 && (
                                <div className="flex justify-between text-green-600">
                                    <span>Discount</span>
                                    <span>- {formatCad(orderDetails.discountAmount)}</span>
                                </div>
                            )}
                            {Array.isArray(orderDetails.appliedCampaigns) && orderDetails.appliedCampaigns.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <span className="text-xs font-medium text-muted-foreground">Campaigns applied</span>
                                    <div className="flex flex-wrap gap-1.5">
                                        {orderDetails.appliedCampaigns.map((c: any, i: number) => (
                                            <Badge key={i} variant="outline" className="text-xs font-normal">
                                                {c.title}
                                                {c.code ? ` · ${c.code}` : ""}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {Array.isArray(orderDetails.tags) &&
                                orderDetails.tags.some((t: string) => t === "campaign-review" || t === "repeat-customer-suspect") && (
                                    <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-200">
                                        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                        <div>
                                            {orderDetails.tags.includes("repeat-customer-suspect") && (
                                                <p>
                                                    This order&apos;s phone or address matches a different email&apos;s past order — double-check
                                                    before honoring a first-order perk.
                                                </p>
                                            )}
                                            {orderDetails.tags.includes("campaign-review") && (
                                                <p>The email used at checkout differs from the one that qualified for a campaign — review before fulfilling.</p>
                                            )}
                                        </div>
                                    </div>
                                )}
                            {orderDetails.taxAmount > 0 && (
                                <div className="flex justify-between">
                                    <span>Tax</span>
                                    <span>{formatCad(orderDetails.taxAmount)}</span>
                                </div>
                            )}
                            <div className="flex justify-between">
                                <span>Shipping</span>
                                <span>{formatCad(shippingAmount)}</span>
                            </div>
                            <Separator />
                            <div className="flex justify-between font-bold text-lg">
                                <span>Total Paid</span>
                                <span>{formatCad(orderDetails.totalAmount)}</span>
                            </div>

                            <div className="mt-4 pt-4 border-t space-y-3">
                                <div className="flex items-center justify-between text-xs">
                                    <span className="text-muted-foreground font-medium">Payment Method:</span>
                                    <span className="font-semibold text-foreground px-2 py-0.5 rounded bg-muted border border-border">
                                        {orderDetails.paymentMethod || "Stripe"}
                                    </span>
                                </div>

                                {orderDetails.paymentIntentId && (
                                    <div className="text-xs text-muted-foreground space-y-1">
                                        <p>Stripe Payment ID: <span className="font-mono">{orderDetails.paymentIntentId}</span></p>
                                        {orderDetails.stripeSessionId && <p>Stripe Session: {orderDetails.stripeSessionId}</p>}
                                    </div>
                                )}

                                {paymentStatus !== "Paid" && (
                                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                        <div>
                                            <p className="font-semibold text-amber-900 dark:text-amber-200">
                                                Awaiting Payment Verification
                                            </p>
                                            <p className="text-amber-800 dark:text-amber-300 text-[11px]">
                                                {orderDetails.paymentProofUrl
                                                    ? "Customer uploaded payment proof. Review below and verify."
                                                    : "Awaiting customer e-transfer / bank payment."}
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={loading}
                                            onClick={handleQuickVerifyPayment}
                                            className="bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 text-xs h-8"
                                        >
                                            <Check className="w-3.5 h-3.5 mr-1" /> Mark as Paid
                                        </Button>
                                    </div>
                                )}
                            </div>

                            {orderDetails.paymentProofUrl && (
                                <div className="mt-4 pt-4 border-t">
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-small-bold text-foreground">Payment proof receipt</p>
                                        {orderDetails.paymentProofUploadedAt && (
                                            <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800">
                                                Uploaded {date(orderDetails.paymentProofUploadedAt, { dateStyle: "medium", timeStyle: "short" })}
                                            </span>
                                        )}
                                    </div>
                                    <a
                                        href={orderDetails.paymentProofUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="group relative block overflow-hidden rounded-xl border border-border"
                                    >
                                        <img
                                            src={orderDetails.paymentProofUrl}
                                            alt="Payment proof uploaded by customer"
                                            className="max-h-72 w-full object-contain bg-muted/40 transition-transform group-hover:scale-[1.01]"
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition-opacity group-hover:opacity-100">
                                            <span className="rounded-lg bg-white/90 px-3 py-1.5 text-xs font-semibold text-black shadow">
                                                Click to view full image ↗
                                            </span>
                                        </div>
                                    </a>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><Truck className="h-4 w-4 text-muted-foreground" />Fulfillment &amp; tracking</h2>
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="flex flex-col gap-2">
                                    <label className="text-small-bold">Carrier</label>
                                    <Input
                                        placeholder="FedEx, UPS, DHL..."
                                        value={trackingInfo.carrier}
                                        onChange={(e) => setTrackingInfo({ ...trackingInfo, carrier: e.target.value })}
                                    />
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-small-bold">Tracking Number</label>
                                    <Input
                                        placeholder="Tracking ID"
                                        value={trackingInfo.trackingNumber}
                                        onChange={(e) => setTrackingInfo({ ...trackingInfo, trackingNumber: e.target.value })}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    <div className={`${sectionClass} no-print`}>
                        <h2 className={sectionTitle}><ListChecks className="h-4 w-4 text-muted-foreground" />Order status</h2>
                        <div className="space-y-4">
                            <div className="flex flex-col gap-2">
                                <label className="text-small-bold">Payment Status</label>
                                <Select value={paymentStatus} onValueChange={handlePaymentStatusChange}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Status" />
                                    </SelectTrigger>
                                    <SelectContent className="text-small-regular">
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="Paid">Paid</SelectItem>
                                        <SelectItem value="Failed">Failed</SelectItem>
                                        <SelectItem value="Refunded">Refunded</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="flex flex-col gap-2">
                                <label className="text-small-bold">Fulfillment Status</label>
                                <Select value={status} onValueChange={handleStatusChange}>
                                    <SelectTrigger>
                                        <SelectValue placeholder="Select Status" />
                                    </SelectTrigger>
                                    <SelectContent className="text-small-regular">
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="Processing">Processing</SelectItem>
                                        <SelectItem value="Shipped">Shipped</SelectItem>
                                        <SelectItem value="Delivered">Delivered</SelectItem>
                                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                                        <SelectItem value="Returned">Returned</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>

                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><User className="h-4 w-4 text-muted-foreground" />Customer</h2>
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-grey-1 flex items-center justify-center">
                                    <User className="text-white" />
                                </div>
                                <div>
                                    <p className="font-bold">{customer ? customer.name : "Unknown"}</p>
                                    <p className="text-xs text-muted-foreground">{customer ? customer.email : "No Email"}</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                                    <span className="text-small-medium">{customer ? customer.email : "N/A"}</span>
                                    {customer?.email && (
                                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(customer.email, "Email")}>
                                            <Copy className="w-3.5 h-3.5" />
                                        </Button>
                                    )}
                                </div>
                                {customer?.phone && (
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-4 h-4 text-muted-foreground shrink-0" />
                                        <span className="text-small-medium">{customer.phone}</span>
                                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(customer.phone, "Phone")}>
                                            <Copy className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                )}
                                {shippingPhoneDiffersFromCustomer && (
                                    <div className="flex items-center gap-2">
                                        <Truck className="w-4 h-4 text-muted-foreground shrink-0" />
                                        <span className="text-small-medium">{address.phone} (Shipping)</span>
                                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(address.phone, "Shipping phone")}>
                                            <Copy className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className={sectionClass}>
                        <div className="mb-4 flex flex-row flex-wrap items-center justify-between gap-3">
                            <h2 className={sectionTitle + " mb-0"}><MapPin className="h-4 w-4 text-muted-foreground" />Shipping address</h2>
                            {addressFields.length > 0 && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
                                    onClick={() => copyToClipboard(copyAddressText, "Address")}
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                </Button>
                            )}
                        </div>
                        {addressFields.length > 0 ? (
                            <div className="space-y-3">
                                <div className="divide-y divide-border">
                                    {addressFields.map((field) => (
                                        <AddressField key={field.label} label={field.label} value={field.value} />
                                    ))}
                                </div>
                                {mapsHref && (
                                    <a
                                        href={mapsHref}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-1 hover:underline"
                                    >
                                        <MapPin className="w-3.5 h-3.5" /> View on map <ExternalLink className="w-3 h-3" />
                                    </a>
                                )}
                            </div>
                        ) : (
                            <p className="text-muted-foreground text-sm">No shipping address provided</p>
                        )}
                    </div>

                    <div className={`${sectionClass} no-print`}>
                        <h2 className={sectionTitle}><FileText className="h-4 w-4 text-muted-foreground" />Internal notes</h2>
                        <div>
                            <div className="flex flex-col gap-2">
                                <label className="text-small-bold">Status Update Reason</label>
                                <Textarea
                                    placeholder="Explain the reason for status change (will be sent to customer)..."
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    className="min-h-[100px]"
                                />
                            </div>
                            <Separator className="my-4" />
                            <label className="text-small-bold">General Notes</label>
                            <Textarea
                                placeholder="Add internal-only comments..."
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />
                            <Button variant="ghost" size="sm" className="mt-2 text-muted-foreground">Post comment</Button>
                        </div>
                    </div>
                </div>
            </div>

            <Dialog open={isReasonModalOpen} onOpenChange={setIsReasonModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2 text-orange-600">
                            <AlertCircle className="w-5 h-5" />
                            Action Required: Status Change
                        </DialogTitle>
                        <DialogDescription>
                            You are changing the order status to <span className="font-bold text-black">{pendingStatus.value}</span>.
                            Please provide a reason. This will be included in the email sent to the customer.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <Textarea
                            placeholder="Reason for cancellation, refund, or return..."
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            className="min-h-[100px]"
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsReasonModalOpen(false)}>Cancel</Button>
                        <Button onClick={confirmStatusChange} className="bg-blue-1 text-white">Confirm Change</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </DetailPageShell>
    )
}
