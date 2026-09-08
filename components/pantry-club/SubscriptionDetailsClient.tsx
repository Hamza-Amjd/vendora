"use client"

import { useState } from "react"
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
import {
    Phone,
    Mail,
    User,
    Copy,
    Package,
    CreditCard,
    MapPin,
    ListChecks,
    ExternalLink,
    Save,
} from "lucide-react"
import toast from "react-hot-toast"
import { useRouter } from "next/navigation"

interface SubscriptionDetailsClientProps {
    subscription: any
}

const formatCad = (n: number) =>
    new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 }).format(n);

const statusBadgeClass: Record<string, string> = {
    active: "border-green-200 bg-green-50 text-green-800",
    canceled: "border-slate-200 bg-slate-100 text-slate-600",
    past_due: "border-amber-200 bg-amber-50 text-amber-800",
};

export const SubscriptionDetailsClient: React.FC<SubscriptionDetailsClientProps> = ({ subscription }) => {
    const router = useRouter()
    const [loading, setLoading] = useState(false)
    const isManual = subscription.paymentMethod === "manual"

    const [status, setStatus] = useState(subscription.status || "active")
    const [paymentStatus, setPaymentStatus] = useState(subscription.paymentStatus || "Pending")

    const copyToClipboard = (text: string, label: string) => {
        navigator.clipboard.writeText(text).then(
            () => toast.success(`${label} copied`),
            () => toast.error("Failed to copy")
        )
    }

    const handleSave = async () => {
        try {
            setLoading(true)
            const res = await fetch(`/api/subscriptions/${subscription._id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status, paymentStatus }),
            })
            if (res.ok) {
                toast.success("Membership updated")
                router.refresh()
            } else {
                toast.error("Something went wrong")
            }
        } catch (err) {
            console.log("[subscription_update]", err)
            toast.error("Failed to update membership")
        } finally {
            setLoading(false)
        }
    }

    const startedDate = subscription.startDate
        ? new Date(subscription.startDate).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })
        : ""

    const sectionClass = "rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
    const sectionTitle = "text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2"

    const address = subscription.shippingAddress
    const formattedLine2 = address?.line2 && !/^(unit|apt|apartment|suite|ste|#)/i.test(address.line2.trim())
        ? `Unit ${address.line2}`
        : address?.line2
    const addressLines = address
        ? [address.name, address.line1, formattedLine2, `${address.city}, ${address.state} ${address.postalCode}`.trim(), address.country].filter(Boolean)
        : []
    const singleLineAddress = addressLines.join(", ")
    const mapsHref = singleLineAddress
        ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(singleLineAddress)}`
        : undefined

    return (
        <DetailPageShell
            title={
                <span className="flex flex-wrap items-center gap-3">
                    Membership #{subscription._id.slice(-6).toUpperCase()}
                    <Badge variant="secondary" className={statusBadgeClass[status] || ""}>
                        {status}
                    </Badge>
                    <Badge variant="secondary" className="border-slate-200 bg-slate-100 text-slate-600">
                        {isManual ? "Manual" : "Stripe"}
                    </Badge>
                </span>
            }
            subtitle={startedDate ? `Started on ${startedDate}` : undefined}
            backHref="/pantry-club"
            actions={
                isManual ? (
                    <Button onClick={handleSave} disabled={loading} className="bg-slate-900 text-white hover:bg-slate-800">
                        <Save className="h-4 w-4" />
                        {loading ? "Saving..." : "Save changes"}
                    </Button>
                ) : undefined
            }
        >
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <div className="flex flex-col gap-6 lg:col-span-2">
                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><Package className="h-4 w-4 text-slate-400" />Plan</h2>
                        <div className="space-y-3 text-sm text-slate-700">
                            <div className="flex justify-between">
                                <span>Plan</span>
                                <span className="font-medium text-slate-900">{subscription.planName || "Pantry Club"}</span>
                            </div>
                            <div className="flex justify-between">
                                <span>Billing</span>
                                <span className="font-medium text-slate-900">{isManual ? "Manual (e-transfer/bank)" : "Stripe (automatic)"}</span>
                            </div>
                            <Separator />
                            <div className="flex justify-between font-bold text-lg">
                                <span>Monthly amount</span>
                                <span>{formatCad(subscription.planPrice || 0)}</span>
                            </div>
                        </div>
                    </div>

                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><CreditCard className="h-4 w-4 text-slate-400" />Payment details</h2>
                        {isManual ? (
                            <div className="space-y-4 text-sm text-slate-700">
                                <div className="flex justify-between">
                                    <span>Payment status</span>
                                    <Badge
                                        variant="secondary"
                                        className={paymentStatus === "Paid" ? "border-green-200 bg-green-50 text-green-800" : "border-amber-200 bg-amber-50 text-amber-800"}
                                    >
                                        {paymentStatus}
                                    </Badge>
                                </div>
                                {subscription.paymentProofUrl ? (
                                    <div className="pt-3 border-t">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-small-bold text-slate-900">Payment proof</p>
                                            {subscription.paymentProofUploadedAt && (
                                                <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                                                    Uploaded {new Date(subscription.paymentProofUploadedAt).toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" })}
                                                </span>
                                            )}
                                        </div>
                                        <a href={subscription.paymentProofUrl} target="_blank" rel="noreferrer">
                                            <img
                                                src={subscription.paymentProofUrl}
                                                alt="Payment proof uploaded by customer"
                                                className="max-h-64 rounded-lg border border-slate-200 hover:opacity-90 transition-opacity"
                                            />
                                        </a>
                                    </div>
                                ) : (
                                    <p className="text-slate-500 pt-3 border-t">No payment proof uploaded yet.</p>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-3 text-sm text-slate-700">
                                <p className="text-slate-500">Billed and collected automatically by Stripe.</p>
                                {subscription.stripeSubscriptionId && (
                                    <a
                                        href={`https://dashboard.stripe.com/subscriptions/${subscription.stripeSubscriptionId}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 text-blue-1 hover:underline"
                                    >
                                        View in Stripe <ExternalLink className="w-3.5 h-3.5" />
                                    </a>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex flex-col gap-6">
                    {isManual && (
                        <div className={`${sectionClass} no-print`}>
                            <h2 className={sectionTitle}><ListChecks className="h-4 w-4 text-slate-400" />Membership status</h2>
                            <div className="space-y-4">
                                <div className="flex flex-col gap-2">
                                    <label className="text-small-bold">Payment Status</label>
                                    <Select value={paymentStatus} onValueChange={setPaymentStatus}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Status" />
                                        </SelectTrigger>
                                        <SelectContent className="text-small-regular bg-white">
                                            <SelectItem value="Pending">Pending</SelectItem>
                                            <SelectItem value="Paid">Paid</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="flex flex-col gap-2">
                                    <label className="text-small-bold">Membership Status</label>
                                    <Select value={status} onValueChange={setStatus}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Status" />
                                        </SelectTrigger>
                                        <SelectContent className="text-small-regular bg-white">
                                            <SelectItem value="active">Active</SelectItem>
                                            <SelectItem value="past_due">Past due</SelectItem>
                                            <SelectItem value="canceled">Canceled</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className={sectionClass}>
                        <h2 className={sectionTitle}><User className="h-4 w-4 text-slate-400" />Customer</h2>
                        <div className="space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-grey-1 flex items-center justify-center">
                                    <User className="text-white" />
                                </div>
                                <div>
                                    <p className="font-bold">{subscription.customerName || "Unknown"}</p>
                                    <p className="text-small-medium text-grey-2">{subscription.customerEmail || "No Email"}</p>
                                </div>
                            </div>
                            <Separator />
                            <div className="space-y-2">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4 text-grey-500 shrink-0" />
                                    <span className="text-small-medium">{subscription.customerEmail || "N/A"}</span>
                                    {subscription.customerEmail && (
                                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(subscription.customerEmail, "Email")}>
                                            <Copy className="w-3.5 h-3.5" />
                                        </Button>
                                    )}
                                </div>
                                {subscription.phone && (
                                    <div className="flex items-center gap-2">
                                        <Phone className="w-4 h-4 text-grey-500 shrink-0" />
                                        <span className="text-small-medium">{subscription.phone}</span>
                                        <Button type="button" variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => copyToClipboard(subscription.phone, "Phone")}>
                                            <Copy className="w-3.5 h-3.5" />
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className={sectionClass}>
                        <div className="mb-4 flex flex-row flex-wrap items-center justify-between gap-3">
                            <h2 className={sectionTitle + " mb-0"}><MapPin className="h-4 w-4 text-slate-400" />Shipping address</h2>
                            {address && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 gap-1.5 px-2 text-xs text-slate-500"
                                    onClick={() => copyToClipboard(addressLines.join("\n"), "Address")}
                                >
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                </Button>
                            )}
                        </div>
                        {address ? (
                            <div className="space-y-3">
                                <div className="text-sm leading-relaxed text-slate-700">
                                    <p className="font-semibold text-slate-900">{address.name}</p>
                                    <p>{address.line1}</p>
                                    {formattedLine2 && <p className="text-slate-500">{formattedLine2}</p>}
                                    <p className="font-medium text-slate-900">
                                        {address.city}, {address.state} {address.postalCode}
                                    </p>
                                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                                        {address.country}
                                    </p>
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
                            <p className="text-slate-500 text-sm">No shipping address on file — collected by Stripe at checkout.</p>
                        )}
                    </div>
                </div>
            </div>
        </DetailPageShell>
    )
}
