"use client";

import { useMemo } from "react";

import { DataTable } from "@/components/custom ui/DataTable";
import { useMoney } from "@/components/providers/StoreConfigProvider";
import { CustomerType } from "@/lib/types";
import { getColumns, renderCustomerCard } from "./CustomerColumns";

/**
 * Client boundary for the customers table: the column definitions carry cell
 * renderers, so they have to be built where the store's region is known.
 */
const CustomersTable = ({ data }: { data: CustomerType[] }) => {
  const { region } = useMoney();
  const columns = useMemo(() => getColumns(region), [region]);

  return (
    <DataTable
      columns={columns}
      data={data}
      searchKey="name"
      searchPlaceholder="Search customers..."
      viewStorageKey="customers"
      renderCard={(customer) => renderCustomerCard(customer, region)}
    />
  );
};

export default CustomersTable;
