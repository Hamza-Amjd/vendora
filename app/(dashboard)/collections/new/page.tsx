import DetailPageShell from "@/components/layout/DetailPageShell";
import CollectionForm from "@/components/collections/CollectionForm";

const CreateCollection = () => {
  return (
    <DetailPageShell
      title="New collection"
      subtitle="Create a collection to group products."
      backHref="/collections"
    >
      <CollectionForm />
    </DetailPageShell>
  );
};

export default CreateCollection;