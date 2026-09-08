"use client";

import { useEffect, useState } from "react";
import { DataTable } from "@/components/custom ui/DataTable";
import Loader from "@/components/custom ui/Loader";
import { columns, LeadType } from "@/components/leads/LeadColumns";
import { Separator } from "@/components/ui/separator";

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

    return loading ? (
        <Loader />
    ) : (
        <div className="px-10 py-5">
            <div className="flex items-center justify-between">
                <p className="text-heading2-bold">Leads & Subscribers</p>
            </div>
            <Separator className="bg-grey-1 my-4" />
            <DataTable columns={columns} data={leads} searchKey="email" />
        </div>
    );
};

export default LeadsPage;
