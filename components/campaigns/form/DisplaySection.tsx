"use client";

import { useFormContext } from "react-hook-form";
import Image from "next/image";
import { Megaphone, Sparkles } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import FormSection from "@/components/layout/FormSection";
import ImageUpload from "@/components/custom ui/ImageUpload";
import { ToggleRow } from "@/components/settings/tabs/ui";
import type { CampaignInput } from "@/lib/campaigns/schema";

const selectClass = "flex h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground";

/**
 * Customer-facing presentation: badge/progress/applied copy (shared by
 * whatever the storefront renders for a cart line), an announcement bar,
 * and an email-capture popup. None of this affects pricing — see
 * app/api/campaigns/active/route.ts for how a storefront reads it.
 */
export default function DisplaySection() {
  const { register, watch, setValue } = useFormContext<CampaignInput>();
  const announcementEnabled = watch("display.announcement.enabled");
  const popupEnabled = watch("display.popup.enabled");
  const popupImage = watch("display.popup.image");
  const title = watch("title") || "this offer";

  return (
    <>
      <FormSection title="Cart messaging" description="Shown wherever the storefront surfaces campaign progress (e.g. a cart sidebar).">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium text-foreground">Badge</label>
            <Input placeholder="e.g. First order perk" className="mt-1.5" {...register("display.badge")} />
          </div>
          <div className="flex items-end">
            <ToggleRow label="Show a progress bar" checked={watch("display.showProgressBar")} onChange={(v) => setValue("display.showProgressBar", v, { shouldDirty: true })} />
          </div>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Progress message</label>
          <Input placeholder={`Add {remaining} more for ${title}`} className="mt-1.5" {...register("display.progressMessage")} />
          <p className="mt-1 text-xs text-muted-foreground">Use {"{remaining}"} and {"{threshold}"} — the storefront fills them in.</p>
        </div>
        <div>
          <label className="text-sm font-medium text-foreground">Applied message</label>
          <Input placeholder={`${title} applied!`} className="mt-1.5" {...register("display.appliedMessage")} />
        </div>
      </FormSection>

      <FormSection title="Announcement bar" description="A site-wide banner while this campaign is live.">
        <ToggleRow label="Show an announcement bar" checked={announcementEnabled} onChange={(v) => setValue("display.announcement.enabled", v, { shouldDirty: true })} />
        {announcementEnabled && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-medium text-foreground">Text</label>
              <Input placeholder="Free shipping on your first order!" className="mt-1.5" {...register("display.announcement.text")} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Link (optional)</label>
              <Input placeholder="/products" className="mt-1.5" {...register("display.announcement.link")} />
            </div>
            <div className="sm:col-span-2">
              <ToggleRow
                label="Show a countdown to the end date"
                hint="Only shows if this campaign has an end date set, under Schedule."
                checked={watch("display.announcement.showCountdown")}
                onChange={(v) => setValue("display.announcement.showCountdown", v, { shouldDirty: true })}
              />
            </div>
          </div>
        )}
      </FormSection>

      <FormSection title="Popup" description="An email-capture popup — this is what powers a 'first order' campaign's welcome popup.">
        <ToggleRow label="Show a popup" checked={popupEnabled} onChange={(v) => setValue("display.popup.enabled", v, { shouldDirty: true })} />
        {popupEnabled && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-foreground">Headline</label>
                <Input placeholder="Get free shipping on your first order" className="mt-1.5" {...register("display.popup.headline")} />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">CTA button label</label>
                <Input placeholder="Unlock my perk" className="mt-1.5" {...register("display.popup.ctaLabel")} />
              </div>
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Body</label>
              <Textarea rows={2} placeholder="Join our list and we'll cover shipping on your first order." className="mt-1.5" {...register("display.popup.body")} />
            </div>
            <div>
              <label className="text-sm font-medium text-foreground">Image (optional)</label>
              <div className="mt-1.5">
                <ImageUpload
                  value={popupImage ? [popupImage] : []}
                  onChange={(url) => setValue("display.popup.image", url, { shouldDirty: true })}
                  onRemove={() => setValue("display.popup.image", "", { shouldDirty: true })}
                />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-sm font-medium text-foreground">Delay (seconds)</label>
                <Input type="number" min={0} max={120} className="mt-1.5" {...register("display.popup.delaySeconds", { valueAsNumber: true })} />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Show again</label>
                <select className={`${selectClass} mt-1.5`} {...register("display.popup.frequency")}>
                  <option value="once">Once ever</option>
                  <option value="session">Once per visit</option>
                  <option value="daily">Once per day</option>
                </select>
              </div>
              <div className="flex items-end">
                <ToggleRow
                  label="Ask for consent"
                  checked={Boolean(watch("display.popup.captureEmail"))}
                  onChange={(v) => setValue("display.popup.captureEmail", v, { shouldDirty: true })}
                />
              </div>
            </div>
            {watch("display.popup.captureEmail") && (
              <div>
                <label className="text-sm font-medium text-foreground">Consent text</label>
                <Input placeholder="I'd like to receive emails and offers." className="mt-1.5" {...register("display.popup.consentText")} />
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-sm font-medium text-foreground">Success headline</label>
                <Input placeholder="You're in!" className="mt-1.5" {...register("display.popup.successHeadline")} />
              </div>
              <div>
                <label className="text-sm font-medium text-foreground">Success body</label>
                <Input placeholder="Your perk is applied at checkout." className="mt-1.5" {...register("display.popup.successBody")} />
              </div>
            </div>

            <div className="rounded-xl border border-dashed border-border bg-muted/30 p-4">
              <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5" /> Preview
              </p>
              <div className="mx-auto max-w-xs rounded-2xl border border-border bg-card p-4 text-center shadow-sm">
                {popupImage && (
                  <div className="relative mb-3 h-24 w-full overflow-hidden rounded-lg">
                    <Image src={popupImage} alt="" fill className="object-cover" sizes="320px" />
                  </div>
                )}
                <p className="font-semibold text-foreground">{watch("display.popup.headline") || "Headline"}</p>
                <p className="mt-1 text-sm text-muted-foreground">{watch("display.popup.body") || "Popup body text."}</p>
                <div className="mt-3 rounded-lg bg-primary py-2 text-sm font-medium text-primary-foreground">
                  {watch("display.popup.ctaLabel") || "Continue"}
                </div>
              </div>
            </div>
          </>
        )}
      </FormSection>

      {announcementEnabled && (
        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-2.5 text-sm text-foreground">
          <Megaphone className="h-4 w-4 shrink-0 text-muted-foreground" />
          {watch("display.announcement.text") || "Announcement text"}
        </div>
      )}
    </>
  );
}
