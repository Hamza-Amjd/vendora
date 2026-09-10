"use client";

import { useEffect, useState, useCallback, use } from "react";

import Loader from "@/components/custom ui/Loader";
import DetailPageShell from "@/components/layout/DetailPageShell";
import CollectionForm from "@/components/collections/CollectionForm";
import Delete from "@/components/custom ui/Delete";
import { CollectionType } from "@/lib/types";

const CollectionDetails = (props: { params: Promise<{ collectionId: string }>}) => {
  const params = use(props.params);
  const [loading, setLoading] = useState(true)
  const [collectionDetails, setCollectionDetails] = useState<CollectionType | null>(null)

  const getCollectionDetails = useCallback(async () => {
    try { 
      const res = await fetch(`/api/collections/${params.collectionId}`, {
        method: "GET"
      })
      const data = await res.json()
      setCollectionDetails(data)
      setLoading(false)
    } catch (err) {
      console.log("[collectionId_GET]", err)
    }
  }, [params.collectionId])

  useEffect(() => {
    getCollectionDetails()
  }, [getCollectionDetails])

  return (
    <DetailPageShell
      title={loading ? "Collection" : collectionDetails?.title ?? "Collection"}
      subtitle={!loading ? "Edit collection details and products." : undefined}
      backHref="/collections"
      actions={
        !loading && collectionDetails ? (
          <Delete item="collection" id={collectionDetails._id} />
        ) : undefined
      }
    >
      {loading ? <Loader /> : <CollectionForm initialData={collectionDetails} />}
    </DetailPageShell>
  );
};

export default CollectionDetails