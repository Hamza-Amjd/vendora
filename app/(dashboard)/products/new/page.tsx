import DetailPageShell from "@/components/layout/DetailPageShell";
import ProductForm from "@/components/products/ProductForm";

const CreateProduct = () => {
  return (
    <DetailPageShell title="New product" subtitle="Add a new product to your catalog." backHref="/products">
      <ProductForm />
    </DetailPageShell>
  );
};

export default CreateProduct;