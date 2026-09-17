"use client";

import { ReactNode, useMemo, useState } from "react";
import {
  ColumnDef,
  ColumnFiltersState,
  RowSelectionState,
  SortingState,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  Row,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, LayoutGrid, List, Search, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useEntityView } from "@/lib/hooks/useEntityView";
import { cn } from "@/lib/utils";

export interface EntityListProps<TData, TValue> {
  columns: ColumnDef<TData, TValue>[];
  data: TData[];
  searchKey?: string;
  hideSearch?: boolean;
  searchPlaceholder?: string;
  viewStorageKey: string;
  renderCard?: (row: TData) => ReactNode;
  toolbar?: ReactNode;
  emptyMessage?: string;
  hideViewToggle?: boolean;
  pageSize?: number;
  /** Row checkboxes + a bulk-action bar that appears once >=1 row is
   * selected. Off by default so existing callers are unaffected. */
  enableRowSelection?: boolean;
  /** Stable id per row (e.g. `(row) => row._id`) - without it, selection is
   * keyed by row index and can point at the wrong row after a refetch. */
  getRowId?: (row: TData) => string;
  /** Rendered inside the bulk-action bar. Receives the selected rows and a
   * function to clear the selection (call it after the action completes). */
  bulkActions?: (selected: TData[], clearSelection: () => void) => ReactNode;
}

const columnVisibilityClass = <TData, TValue>(
  column: ColumnDef<TData, TValue>,
  extra?: string
) =>
  cn(
    column.meta?.hideOnMobile && "hidden lg:table-cell",
    column.meta?.sticky && "sticky left-0 z-10 bg-card",
    extra
  );

export function EntityList<TData, TValue>({
  columns,
  data,
  searchKey,
  hideSearch,
  searchPlaceholder = "Search...",
  viewStorageKey,
  renderCard,
  toolbar,
  emptyMessage = "No results.",
  hideViewToggle,
  pageSize = 10,
  enableRowSelection = false,
  getRowId,
  bulkActions,
}: EntityListProps<TData, TValue>) {
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const { view, setView, showToggle } = useEntityView(viewStorageKey);

  const effectiveColumns = useMemo<ColumnDef<TData, TValue>[]>(() => {
    if (!enableRowSelection) return columns;
    const selectColumn: ColumnDef<TData, TValue> = {
      id: "__select",
      size: 36,
      header: ({ table }) => (
        <Checkbox
          checked={
            table.getIsAllPageRowsSelected() ||
            (table.getIsSomePageRowsSelected() && "indeterminate")
          }
          onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
          aria-label="Select all rows on this page"
        />
      ),
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          onClick={(e) => e.stopPropagation()}
          aria-label="Select row"
        />
      ),
      enableSorting: false,
    };
    return [selectColumn, ...columns];
  }, [columns, enableRowSelection]);

  const table = useReactTable({
    data,
    columns: effectiveColumns,
    getCoreRowModel: getCoreRowModel(),
    onColumnFiltersChange: setColumnFilters,
    getPaginationRowModel: getPaginationRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onSortingChange: setSorting,
    onRowSelectionChange: enableRowSelection ? setRowSelection : undefined,
    getRowId: getRowId ? (row) => getRowId(row) : undefined,
    enableRowSelection,
    initialState: {
      pagination: { pageSize },
    },
    state: {
      columnFilters,
      sorting,
      rowSelection: enableRowSelection ? rowSelection : {},
    },
  });

  const filteredCount = table.getFilteredRowModel().rows.length;
  const pageIndex = table.getState().pagination.pageIndex;
  const currentPageSize = table.getState().pagination.pageSize;
  const rangeStart = filteredCount === 0 ? 0 : pageIndex * currentPageSize + 1;
  const rangeEnd = Math.min(filteredCount, (pageIndex + 1) * currentPageSize);
  const showSearch = !hideSearch && Boolean(searchKey);
  const showCards = view === "card";
  const selectedRows = enableRowSelection ? table.getFilteredSelectedRowModel().rows : [];

  const fallbackCard = (row: Row<TData>) => {
    const cells = row.getVisibleCells().slice(0, 4);
    return (
      <div className="space-y-2">
        {cells.map((cell) => (
          <div key={cell.id} className="min-w-0 text-sm text-foreground">
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {(showSearch || toolbar || (showToggle && !hideViewToggle)) && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            {showSearch && searchKey ? (
              <div className="relative w-full max-w-sm">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={searchPlaceholder}
                  value={(table.getColumn(searchKey)?.getFilterValue() as string) ?? ""}
                  onChange={(event) =>
                    table.getColumn(searchKey)?.setFilterValue(event.target.value)
                  }
                  className="h-10 pl-9"
                />
              </div>
            ) : null}
            {toolbar}
          </div>

          {showToggle && !hideViewToggle ? (
            <div className="hidden items-center rounded-lg border border-border p-0.5 lg:inline-flex">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setView("table")}
                className={cn(
                  "h-8 gap-1.5 px-3",
                  view === "table" && "bg-accent text-accent-foreground hover:bg-accent"
                )}
                aria-pressed={view === "table"}
              >
                <List className="h-4 w-4" />
                List
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setView("card")}
                className={cn(
                  "h-8 gap-1.5 px-3",
                  view === "card" && "bg-accent text-accent-foreground hover:bg-accent"
                )}
                aria-pressed={view === "card"}
              >
                <LayoutGrid className="h-4 w-4" />
                Cards
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {enableRowSelection && selectedRows.length > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/20 bg-primary/5 px-4 py-2.5">
          <span className="text-sm font-medium text-foreground">
            {selectedRows.length} selected
          </span>
          <div className="flex flex-1 flex-wrap items-center gap-2">
            {bulkActions?.(
              selectedRows.map((r) => r.original),
              () => setRowSelection({})
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1 px-2 text-xs text-muted-foreground"
            onClick={() => setRowSelection({})}
          >
            <X className="h-3.5 w-3.5" />
            Clear
          </Button>
        </div>
      ) : null}

      {showCards ? (
        <div className="space-y-3">
          {table.getRowModel().rows.length ? (
            table.getRowModel().rows.map((row) => (
              <div
                key={row.id}
                className="rounded-xl border border-border bg-card p-4 shadow-sm"
              >
                {renderCard ? renderCard(row.original) : fallbackCard(row)}
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
              {emptyMessage}
            </div>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border">
          <Table>
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => {
                    const canSort = header.column.getCanSort();
                    const sortDirection = header.column.getIsSorted();
                    return (
                      <TableHead
                        key={header.id}
                        className={columnVisibilityClass(header.column.columnDef)}
                      >
                        {header.isPlaceholder ? null : canSort ? (
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 text-left transition-colors hover:text-foreground"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sortDirection === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" />
                            ) : sortDirection === "desc" ? (
                              <ArrowDown className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody>
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                    {row.getVisibleCells().map((cell) => (
                      <TableCell
                        key={cell.id}
                        className={columnVisibilityClass(cell.column.columnDef)}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={effectiveColumns.length} className="h-24 text-center">
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}

      {table.getPageCount() > 1 && (
        <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            Showing {rangeStart}–{rangeEnd} of {filteredCount}
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
