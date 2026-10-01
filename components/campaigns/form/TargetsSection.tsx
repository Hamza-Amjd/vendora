"use client";

import FormSection from "@/components/layout/FormSection";
import TargetPicker from "./TargetPicker";

/** conditions.targets — which products this campaign's discount applies to. Used by product_discount and volume. */
export default function TargetsSection() {
  return (
    <FormSection title="Applies to" description="Which products this discount applies to.">
      <TargetPicker name="conditions.targets" label="Eligible products" />
    </FormSection>
  );
}
