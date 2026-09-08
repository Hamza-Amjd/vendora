import DashboardPageFrame from "@/components/layout/DashboardPageFrame";
import StoreSettingsClient from "@/components/settings/StoreSettingsClient";

export const dynamic = "force-dynamic";

const StoreSettingsPage = () => {
  return (
    <DashboardPageFrame
      title="Store configuration"
      description="Branding, environment variables, and features for this store."
    >
      <StoreSettingsClient />
    </DashboardPageFrame>
  );
};

export default StoreSettingsPage;
