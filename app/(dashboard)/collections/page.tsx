"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";

import { columns, renderCollectionCard } from "@/components/collections/CollectionColumns";
import { DataTable } from "@/components/custom ui/DataTable";
import { Button } from "@/components/ui/button";
import Loader from "@/components/custom ui/Loader";
import DashboardPageFrame from "@/components/layout/DashboardPageFrame";

const Collections = () => {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [collections, setCollections] = useState([]);

  const getCollections = async () => {
    try {
      const res = await fetch("/api/collections", {
        method: "GET",
      });
      const data = await res.json();
      setCollections(data);
      setLoading(false);
    } catch (err) {
      console.log("[collections_GET]", err);
    }
  };

  useEffect(() => {
    getCollections();
  }, []);

  return (
    <DashboardPageFrame
      title="Collections"
      description="Curate and organize product collections."
      action={
        <Button className="bg-blue-1 text-white" onClick={() => router.push("/collections/new")}>
          <Plus className="h-4 w-4 mr-2" />
          Create Collection
        </Button>
      }
    >
      {loading ? (
        <Loader />
      ) : (
        <DataTable
          columns={columns}
          data={collections}
          searchKey="title"
          searchPlaceholder="Search collections..."
          viewStorageKey="collections"
          renderCard={renderCollectionCard}
        />
      )}
    </DashboardPageFrame>
  );
};

export default Collections;
