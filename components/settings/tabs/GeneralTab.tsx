"use client";

import { Input } from "@/components/ui/input";
import { Field, Section, ToggleRow } from "./ui";
import type { TabProps } from "./types";

const GeneralTab = ({ settings, update }: TabProps) => (
  <div className="space-y-4">
    <Section
      title="Announcement banner"
      description="Shown across the top of the storefront. Use it for holidays, delays or site-wide notices."
    >
      <ToggleRow
        label="Show banner"
        hint="Changes reflect on the storefront immediately."
        checked={settings.showBanner}
        onChange={(showBanner) => update({ showBanner })}
      />
      <Field label="Banner message" htmlFor="bannerMessage">
        <Input
          id="bannerMessage"
          placeholder="Enter message for the banner"
          value={settings.bannerMessage}
          onChange={(e) => update({ bannerMessage: e.target.value })}
        />
      </Field>
    </Section>

    <Section
      title="Pre-order message"
      description="Default dispatch estimate shown on pre-order products."
    >
      <Field label="Default message" htmlFor="expectedShipDateDefault">
        <Input
          id="expectedShipDateDefault"
          placeholder="e.g. Ships within 14 business days"
          value={settings.expectedShipDateDefault}
          onChange={(e) => update({ expectedShipDateDefault: e.target.value })}
        />
      </Field>
    </Section>

    <Section
      title="Site-wide rating"
      description="Shown on the homepage trust bar until a live review platform is connected."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Rating (0–5)" htmlFor="siteRating">
          <Input
            id="siteRating"
            type="number"
            min={0}
            max={5}
            step={0.1}
            value={settings.siteRating}
            onChange={(e) => update({ siteRating: Number(e.target.value) })}
          />
        </Field>
        <Field label="Review count" htmlFor="siteReviewCount">
          <Input
            id="siteReviewCount"
            type="number"
            min={0}
            value={settings.siteReviewCount}
            onChange={(e) => update({ siteReviewCount: Number(e.target.value) })}
          />
        </Field>
      </div>
    </Section>
  </div>
);

export default GeneralTab;
