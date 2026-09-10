"use client";

import { useEffect, useState } from "react";
import { DataTable } from "@/components/custom ui/DataTable";
import Loader from "@/components/custom ui/Loader";
import { columns, LeadType, renderLeadCard } from "@/components/leads/LeadColumns";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const LeadsPage = () => {
  const [loading, setLoading] = useState(true);
  const [leads, setLeads] = useState<LeadType[]>([]);

  const getLeads = async () => {
    try {
      const res = await fetch("/api/leads", {
        method: "GET",
      });
      const data = await res.json();
      setLeads(data);
      setLoading(false);
    } catch (err) {
      console.log("[leads_GET]", err);
    }
  };

  useEffect(() => {
    getLeads();
  }, []);

  return (
    <DashboardPageFrame
      title="Leads & Subscribers"
      description="Newsletter and loyalty program signups."
    >
      {loading ? (
        <Loader />
      ) : (
        <DataTable
          columns={columns}
          data={leads}
          searchKey="email"
          searchPlaceholder="Search leads..."
          viewStorageKey="leads"
          renderCard={renderLeadCard}
        />
      )}
    </DashboardPageFrame>
  );
};

export default LeadsPage;
