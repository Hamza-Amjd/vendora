"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import { ArrowLeft, Send, Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import toast from "react-hot-toast";

type FilterType = "withOrders" | "topN" | "minSpent";

interface LegacyCustomer {
  _id: string;
  name: string;
  email: string;
  totalOrders: number;
  totalSpent: number;
}

interface SavedCouponItem {
  _id: string;
  title: string;
  description: string;
  code: string;
  createdAt?: string;
  updatedAt?: string;
}

interface PromotionOption {
  id: string;
  code: string;
  description: string;
}

export default function SendCouponsPage() {
  const [filter, setFilter] = useState<FilterType>("withOrders");
  const [topN, setTopN] = useState(50);
  const [minSpent, setMinSpent] = useState("50");
  const [customers, setCustomers] = useState<LegacyCustomer[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [savedCoupons, setSavedCoupons] = useState<SavedCouponItem[]>([]);
  const [stripePromotionCodes, setStripePromotionCodes] = useState<PromotionOption[]>([]);
  const [selectedCodeId, setSelectedCodeId] = useState<string>("");
  const [loadingApply, setLoadingApply] = useState(false);
  const [loadingSend, setLoadingSend] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  // Manage coupons form
  const [couponFormOpen, setCouponFormOpen] = useState(false);
  const [editingCouponId, setEditingCouponId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCode, setFormCode] = useState("");
  const [savingCoupon, setSavingCoupon] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [couponToDelete, setCouponToDelete] = useState<SavedCouponItem | null>(null);

  const loadSavedCoupons = () => {
    fetch("/api/coupons")
      .then((res) => (res.ok ? res.json() : []))
      .then(setSavedCoupons)
      .catch(() => setSavedCoupons([]));
  };

  useEffect(() => {
    loadSavedCoupons();
  }, []);

  useEffect(() => {
    fetch("/api/stripe/promotion-codes")
      .then((res) => (res.ok ? res.json() : []))
      .then(setStripePromotionCodes)
      .catch(() => setStripePromotionCodes([]));
  }, []);

  const applyFilter = async () => {
    setLoadingApply(true);
    try {
      const params = new URLSearchParams({ filter });
      if (filter === "topN") params.set("n", String(topN));
      if (filter === "minSpent") params.set("minSpent", minSpent);
      const res = await fetch(`/api/customers/legacy-eligible?${params}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch");
      setCustomers(Array.isArray(data) ? data : []);
      setSelectedIds(new Set());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to load customers");
      setCustomers([]);
    } finally {
      setLoadingApply(false);
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === customers.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(customers.map((c) => c._id)));
    }
  };

  const isStripeCode = (id: string) => id.startsWith("stripe:");
  const stripeCodeId = (id: string) => (id.startsWith("stripe:") ? id.slice(7) : null);

  const handleSend = async () => {
    if (selectedIds.size === 0 || !selectedCodeId) {
      toast.error("Select at least one customer and a coupon.");
      return;
    }
    setLoadingSend(true);
    setShowConfirm(false);
    try {
      const body: { customerIds: string[]; couponId?: string; promotionCodeId?: string } = {
        customerIds: Array.from(selectedIds),
      };
      if (isStripeCode(selectedCodeId)) {
        body.promotionCodeId = stripeCodeId(selectedCodeId)!;
      } else {
        body.couponId = selectedCodeId;
      }
      const res = await fetch("/api/customers/send-coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      toast.success(`Emails sent: ${data.sent}${data.failed ? ` (${data.failed} failed)` : ""}`);
      if (data.sent > 0) setSelectedIds(new Set());
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to send emails");
    } finally {
      setLoadingSend(false);
    }
  };

  const openAddCoupon = () => {
    setEditingCouponId(null);
    setFormTitle("");
    setFormDescription("");
    setFormCode("");
    setCouponFormOpen(true);
  };

  const openEditCoupon = (c: SavedCouponItem) => {
    setEditingCouponId(c._id);
    setFormTitle(c.title);
    setFormDescription(c.description ?? "");
    setFormCode(c.code);
    setCouponFormOpen(true);
  };

  const saveCoupon = async () => {
    if (!formTitle.trim() || !formCode.trim()) {
      toast.error("Title and code are required.");
      return;
    }
    setSavingCoupon(true);
    try {
      if (editingCouponId) {
        const res = await fetch(`/api/coupons/${editingCouponId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDescription.trim(),
            code: formCode.trim(),
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Update failed");
        toast.success("Coupon updated. It stays saved for future use.");
      } else {
        const res = await fetch("/api/coupons", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formTitle.trim(),
            description: formDescription.trim(),
            code: formCode.trim(),
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Create failed");
        const data = await res.json();
        toast.success("Coupon saved. You can use it in Step 2 now or next time.");
        setSelectedCodeId(data._id);
        loadSavedCoupons();
      }
      setCouponFormOpen(false);
      if (editingCouponId) loadSavedCoupons();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSavingCoupon(false);
    }
  };

  const requestDeleteCoupon = (c: SavedCouponItem) => {
    setCouponToDelete(c);
    setShowDeleteConfirm(true);
  };

  const confirmDeleteCoupon = async () => {
    if (!couponToDelete) return;
    setDeletingId(couponToDelete._id);
    try {
      const res = await fetch(`/api/coupons/${couponToDelete._id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
      toast.success("Coupon removed.");
      if (selectedCodeId === couponToDelete._id) setSelectedCodeId("");
      loadSavedCoupons();
      setShowDeleteConfirm(false);
      setCouponToDelete(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeletingId(null);
    }
  };

  const formatCad = (n: number) =>
    new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", minimumFractionDigits: 2 }).format(n);

  return (
    <div className="px-10 py-5 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/customers">
            <ArrowLeft className="h-5 w-5" />
          </Link>
        </Button>
        <h1 className="text-2xl font-bold">Send coupons to customers</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Step 1 – Select customers</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-6 items-end">
            <div className="space-y-2">
              <Label>Filter</Label>
              <Select value={filter} onValueChange={(v) => setFilter(v as FilterType)}>
                <SelectTrigger className="w-[200px]">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-white">
                  <SelectItem value="withOrders">With orders</SelectItem>
                  <SelectItem value="topN">Top N by total spent</SelectItem>
                  <SelectItem value="minSpent">Spent at least (CAD)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {filter === "topN" && (
              <div className="space-y-2">
                <Label>N</Label>
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={topN}
                  onChange={(e) => setTopN(parseInt(e.target.value, 10) || 50)}
                  className="w-24"
                />
              </div>
            )}
            {filter === "minSpent" && (
              <div className="space-y-2">
                <Label>Min amount (CAD)</Label>
                <Input
                  type="number"
                  min={0}
                  step={0.01}
                  value={minSpent}
                  onChange={(e) => setMinSpent(e.target.value)}
                  className="w-32"
                />
              </div>
            )}
            <Button onClick={applyFilter} disabled={loadingApply}>
              {loadingApply ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading…
                </>
              ) : (
                "Apply"
              )}
            </Button>
          </div>
          {customers.length > 0 && (
            <div className="border rounded-md">
              <div className="flex items-center justify-between px-4 py-2 border-b bg-muted/50">
                <span className="text-sm font-medium">
                  {customers.length} customer{customers.length !== 1 ? "s" : ""} – select who receives the coupon
                </span>
                <Button variant="outline" size="sm" onClick={toggleAll}>
                  {selectedIds.size === customers.length ? "Deselect all" : "Select all"}
                </Button>
              </div>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Select</TableHead>
                    <TableHead>Name</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Orders</TableHead>
                    <TableHead className="text-right">Total spent</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((c) => (
                    <TableRow key={c._id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(c._id)}
                          onChange={() => toggleOne(c._id)}
                          className="h-4 w-4 rounded border-input"
                        />
                      </TableCell>
                      <TableCell>{c.name || "—"}</TableCell>
                      <TableCell>{c.email}</TableCell>
                      <TableCell>{c.totalOrders}</TableCell>
                      <TableCell className="text-right">{formatCad(c.totalSpent ?? 0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 2 – Choose coupon</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2 max-w-md">
            <Label>Coupon</Label>
            <Select value={selectedCodeId || undefined} onValueChange={setSelectedCodeId}>
              <SelectTrigger>
                <SelectValue placeholder="Select a coupon" />
              </SelectTrigger>
              <SelectContent className="bg-white">
                {savedCoupons.length > 0 && (
                  <>
                    <SelectItem value="__saved_header" disabled>
                      — Saved coupons —
                    </SelectItem>
                    {savedCoupons.map((c) => (
                      <SelectItem key={c._id} value={c._id}>
                        {c.title} ({c.code})
                      </SelectItem>
                    ))}
                  </>
                )}
                {stripePromotionCodes.length > 0 && (
                  <>
                    <SelectItem value="__stripe_header" disabled>
                      — Stripe promotion codes —
                    </SelectItem>
                    {stripePromotionCodes.map((pc) => (
                      <SelectItem key={pc.id} value={`stripe:${pc.id}`}>
                        {pc.description || pc.code || pc.id}
                      </SelectItem>
                    ))}
                  </>
                )}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">
              Pick a saved coupon (add them in &quot;Manage coupons&quot; below) or a Stripe code. Saved coupons stay for every future send—no need to re-add each time.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Step 3 – Send</CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            onClick={() => setShowConfirm(true)}
            disabled={selectedIds.size === 0 || !selectedCodeId || loadingSend}
          >
            {loadingSend ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Sending…
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Send coupon emails ({selectedIds.size} customer{selectedIds.size !== 1 ? "s" : ""})
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Manage coupons</CardTitle>
            <Button size="sm" onClick={openAddCoupon}>
              <Plus className="mr-2 h-4 w-4" />
              Add coupon
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Add coupons once with a title, details, and code—they are saved for good. Use them in Step 2 anytime (this send or next). Edit or remove them here when needed.
          </p>
          {savedCoupons.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No saved coupons yet. Click &quot;Add coupon&quot; to create one.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="w-24">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {savedCoupons.map((c) => (
                  <TableRow key={c._id}>
                    <TableCell className="font-medium">{c.title}</TableCell>
                    <TableCell className="text-muted-foreground max-w-xs truncate">{c.description || "—"}</TableCell>
                    <TableCell className="font-mono text-sm">{c.code}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button variant="ghost" size="sm" onClick={() => openEditCoupon(c)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => requestDeleteCoupon(c)}
                          disabled={deletingId === c._id}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={couponFormOpen} onOpenChange={setCouponFormOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>{editingCouponId ? "Edit coupon" : "Add coupon"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="coupon-title">Title</Label>
              <Input
                id="coupon-title"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder="e.g. Legacy 10% off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="coupon-description">Details (optional)</Label>
              <Input
                id="coupon-description"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="e.g. One-time use, 10% off order"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="coupon-code">Code</Label>
              <Input
                id="coupon-code"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="e.g. LEGACY10"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCouponFormOpen(false)}>
              Cancel
            </Button>
            <Button onClick={saveCoupon} disabled={savingCoupon}>
              {savingCoupon ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving…
                </>
              ) : editingCouponId ? (
                "Update"
              ) : (
                "Add"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent className="bg-white">
          <AlertDialogTitle>Send coupon emails?</AlertDialogTitle>
          <AlertDialogDescription>
            This will email the selected coupon code to {selectedIds.size} customer{selectedIds.size !== 1 ? "s" : ""}.
            Each will receive one email with the code. This action cannot be undone.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSend}>Send</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <AlertDialogContent>
          <AlertDialogTitle>Remove coupon?</AlertDialogTitle>
          <AlertDialogDescription>
            {couponToDelete ? (
              <>Remove &quot;{couponToDelete.title}&quot;? This cannot be undone.</>
            ) : (
              "Remove this coupon?"
            )}
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCouponToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteCoupon} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
