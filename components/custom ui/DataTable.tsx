"use client";

import { ReactNode } from "react";
import { ColumnDef } from "@tanstack/react-table";

import { EntityList } from "./EntityList";

interface DataTableProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey: string;
  /** Hide the search box — useful for small, fixed lists (e.g. line items on a single order). */
  hideSearch?: boolean;
  searchPlaceholder?: string;
  viewStorageKey?: string;
  renderCard?: (row: TData) => ReactNode;
  toolbar?: ReactNode;
  emptyMessage?: string;
  hideViewToggle?: boolean;
  /** Row checkboxes + a bulk-action bar. Off by default. */
  enableRowSelection?: boolean;
  getRowId?: (row: TData) => string;
  bulkActions?: (selected: TData[], clearSelection: () => void) => ReactNode;
}

export function DataTable<TData, TValue>({
  columns,
  data,
  searchKey,
  hideSearch,
  searchPlaceholder,
  viewStorageKey,
  renderCard,
  toolbar,
  emptyMessage,
  hideViewToggle,
  enableRowSelection,
  getRowId,
  bulkActions,
}: DataTableProps<TData, TValue>) {
  return (
    <EntityList
      columns={columns}
      data={data}
      searchKey={searchKey}
      hideSearch={hideSearch}
      searchPlaceholder={searchPlaceholder}
      viewStorageKey={viewStorageKey ?? searchKey}
      renderCard={renderCard}
      toolbar={toolbar}
      emptyMessage={emptyMessage}
      hideViewToggle={hideViewToggle}
      enableRowSelection={enableRowSelection}
      getRowId={getRowId}
      bulkActions={bulkActions}
    />
  );
}
