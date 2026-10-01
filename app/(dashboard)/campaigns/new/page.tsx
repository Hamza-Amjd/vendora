"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";

import DetailPageShell from "@/components/layout/DetailPageShell";
import CampaignForm from "@/components/campaigns/CampaignForm";
import { Button } from "@/components/ui/button";
import { CAMPAIGN_TEMPLATES, type CampaignTemplate } from "@/lib/campaigns/templates";

const NewCampaignPage = () => {
  const [template, setTemplate] = useState<CampaignTemplate | null | undefined>(undefined);

  if (template === undefined) {
    return (
      <DetailPageShell title="New campaign" subtitle="Start from a template, or build one from scratch." backHref="/campaigns">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CAMPAIGN_TEMPLATES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTemplate(t)}
              className="flex flex-col items-start rounded-2xl border border-border bg-card p-5 text-left transition hover:border-primary/50 hover:shadow-md"
            >
              <p className="font-semibold text-foreground">{t.label}</p>
              <p className="mt-1.5 text-sm text-muted-foreground">{t.description}</p>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTemplate(null)}
            className="flex flex-col items-start rounded-2xl border border-dashed border-border bg-muted/30 p-5 text-left transition hover:border-primary/50"
          >
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <Sparkles className="h-4 w-4" /> Start from scratch
            </p>
            <p className="mt-1.5 text-sm text-muted-foreground">Build a custom campaign with no preset values.</p>
          </button>
        </div>
      </DetailPageShell>
    );
  }

  return (
    <DetailPageShell
      title={template ? `New campaign — ${template.label}` : "New campaign"}
      subtitle="Everything here is editable before you save."
      backHref="/campaigns"
      actions={
        <Button type="button" variant="ghost" size="sm" onClick={() => setTemplate(undefined)}>
          Choose a different template
        </Button>
      }
    >
      <CampaignForm template={template} />
    </DetailPageShell>
  );
};

export default NewCampaignPage;
