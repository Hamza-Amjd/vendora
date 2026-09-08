"use client";

import { useEffect, useState } from "react";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import toast from "react-hot-toast";
import Loader from "@/components/custom ui/Loader";

const SettingsPage = () => {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [settings, setSettings] = useState({
        bannerMessage: "",
        showBanner: false,
        expectedShipDateDefault: "",
        siteRating: 4.9,
        siteReviewCount: 120,
        checkoutMethod: "stripe",
        manualPaymentInstructions: "",
        pantryClubPlanName: "Pantry Club",
        pantryClubPrice: 0,
    });

    const getSettings = async () => {
        try {
            const res = await fetch("/api/settings");
            const data = await res.json();
            setSettings(data);
            setLoading(false);
        } catch (err) {
            console.log("[settings_GET]", err);
            toast.error("Failed to load settings");
        }
    };

    useEffect(() => {
        getSettings();
    }, []);

    const handleSave = async () => {
        setSaving(true);
        try {
            const res = await fetch("/api/settings", {
                method: "POST",
                body: JSON.stringify(settings),
            });
            if (res.ok) {
                toast.success("Settings updated");
            } else {
                toast.error("Failed to update settings");
            }
        } catch (err) {
            console.log("[settings_POST]", err);
            toast.error("Something went wrong");
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <Loader />;

    return (
        <div className="p-10 space-y-8">
            <div>
                <p className="text-heading2-bold">Global Settings</p>
                <p className="text-muted-foreground">Manage site-wide configurations and announcements.</p>
            </div>
            <Separator className="bg-grey-1" />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-10 max-w-4xl">
                <div className="space-y-6">
                    <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base">Announcement Banner</Label>
                                <p className="text-sm text-muted-foreground">Show or hide the banner at the top of the store.</p>
                            </div>
                            <Switch
                                checked={settings.showBanner}
                                onCheckedChange={(val) => setSettings({ ...settings, showBanner: val })}
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="bannerMessage">Banner Message</Label>
                            <Input
                                id="bannerMessage"
                                placeholder="Enter message for the banner"
                                value={settings.bannerMessage}
                                onChange={(e) => setSettings({ ...settings, bannerMessage: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="space-y-0.5">
                                <Label className="text-base">Checkout Method</Label>
                                <p className="text-sm text-muted-foreground">Choose how customers pay at checkout, store-wide.</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setSettings({ ...settings, checkoutMethod: "stripe" })}
                                className={`rounded-xl border-2 p-4 text-left transition-colors ${settings.checkoutMethod === "stripe" ? "border-[#6D4C41] bg-[#6D4C41]/5" : "border-grey-1 hover:border-grey-2"}`}
                            >
                                <p className="font-medium text-sm">Stripe</p>
                                <p className="text-xs text-muted-foreground mt-1">Instant card payment, auto-confirmed.</p>
                            </button>
                            <button
                                type="button"
                                onClick={() => setSettings({ ...settings, checkoutMethod: "manual" })}
                                className={`rounded-xl border-2 p-4 text-left transition-colors ${settings.checkoutMethod === "manual" ? "border-[#6D4C41] bg-[#6D4C41]/5" : "border-grey-1 hover:border-grey-2"}`}
                            >
                                <p className="font-medium text-sm">E-Transfer / Bank</p>
                                <p className="text-xs text-muted-foreground mt-1">Manual payment, verified by you.</p>
                            </button>
                        </div>

                        {settings.checkoutMethod === "manual" && (
                            <div className="space-y-2 pt-2">
                                <Label htmlFor="manualPaymentInstructions">Payment instructions shown to customers</Label>
                                <Textarea
                                    id="manualPaymentInstructions"
                                    placeholder={"e.g.\nE-Transfer to: payments@trulydidas.com\n\nOr bank deposit:\nBank: Example Bank\nAccount name: Truly Dida's\nAccount #: 000000000\nTransit #: 00000\nInstitution #: 000"}
                                    rows={7}
                                    value={settings.manualPaymentInstructions}
                                    onChange={(e) => setSettings({ ...settings, manualPaymentInstructions: e.target.value })}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Shown exactly as written on the customer&apos;s order confirmation page. Include everything they need: e-transfer email, bank details, or both.
                                </p>
                            </div>
                        )}

                        {settings.checkoutMethod === "manual" && (
                            <div className="pt-4 mt-2 border-t space-y-3">
                                <div className="space-y-0.5">
                                    <Label className="text-sm">Pantry Club (manual mode)</Label>
                                    <p className="text-xs text-muted-foreground">
                                        Joining Pantry Club also uses e-transfer/bank instructions in manual mode. Set the plan name and
                                        monthly price shown to customers — you&apos;ll collect renewals yourself each cycle.
                                    </p>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="pantryClubPlanName">Plan name</Label>
                                        <Input
                                            id="pantryClubPlanName"
                                            value={settings.pantryClubPlanName}
                                            onChange={(e) => setSettings({ ...settings, pantryClubPlanName: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="pantryClubPrice">Monthly price ($)</Label>
                                        <Input
                                            id="pantryClubPrice"
                                            type="number"
                                            min={0}
                                            step={0.01}
                                            value={settings.pantryClubPrice}
                                            onChange={(e) => setSettings({ ...settings, pantryClubPrice: Number(e.target.value) })}
                                        />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
                        <div className="space-y-0.5">
                            <Label className="text-base">Default Pre-order Message</Label>
                            <p className="text-sm text-muted-foreground">Global dispatch estimate for pre-order products.</p>
                        </div>
                        <div className="space-y-2">
                            <Input
                                placeholder="e.g. Ships within 14 business days"
                                value={settings.expectedShipDateDefault}
                                onChange={(e) => setSettings({ ...settings, expectedShipDateDefault: e.target.value })}
                            />
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-2xl border shadow-sm space-y-4">
                        <div className="space-y-0.5">
                            <Label className="text-base">Site-wide Star Rating</Label>
                            <p className="text-sm text-muted-foreground">Shown on the homepage trust bar until a live review platform is connected.</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="siteRating">Rating (0–5)</Label>
                                <Input
                                    id="siteRating"
                                    type="number"
                                    min={0}
                                    max={5}
                                    step={0.1}
                                    value={settings.siteRating ?? 4.9}
                                    onChange={(e) => setSettings({ ...settings, siteRating: Number(e.target.value) })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label htmlFor="siteReviewCount">Review count</Label>
                                <Input
                                    id="siteReviewCount"
                                    type="number"
                                    min={0}
                                    value={settings.siteReviewCount ?? 120}
                                    onChange={(e) => setSettings({ ...settings, siteReviewCount: Number(e.target.value) })}
                                />
                            </div>
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <div className="bg-amber-50 p-6 rounded-2xl border border-amber-200 text-amber-900 space-y-2">
                        <p className="font-semibold flex items-center gap-2">
                            💡 Tip
                        </p>
                        <p className="text-sm leading-relaxed">
                            Use the announcement banner to notify customers about holidays, delays, or site-wide updates.
                            Do not advertise free shipping unless Humaira explicitly offers it. Changes reflect instantly on the storefront.
                        </p>
                    </div>

                    <Button
                        onClick={handleSave}
                        disabled={saving}
                        className="w-full h-12 text-lg bg-[#6D4C41] hover:bg-[#4E342E]"
                    >
                        {saving ? "Saving..." : "Save Changes"}
                    </Button>
                </div>
            </div>
        </div>
    );
};

export default SettingsPage;
