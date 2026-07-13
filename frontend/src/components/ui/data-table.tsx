'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { cn } from '@/lib/utils';

export interface DataTableColumn<T> {
  id: string;
  header: string;
  accessor: (row: T) => React.ReactNode;
  className?: string;
  sortable?: boolean;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  data: T[];
  // Optional props explicitly include `| undefined` so callers can forward their
  // own optional props through (required under `exactOptionalPropertyTypes`).
  searchPlaceholder?: string | undefined;
  searchFilter?: ((row: T, query: string) => boolean) | undefined;
  pageSize?: number | undefined;
  emptyMessage?: string | undefined;
  className?: string | undefined;
  onRowClick?: ((row: T) => void) | undefined;
  getRowKey: (row: T) => string;
  /** Optional heading shown in a toolbar above the table. */
  title?: string | undefined;
  /** Optional action node (e.g. an "Add" button) shown on the right of the toolbar. */
  headerAction?: React.ReactNode | undefined;
  /** Renders a trailing right-aligned actions column per row (e.g. Edit/Delete). */
  rowActions?: ((row: T) => React.ReactNode) | undefined;
  /** Shows a loading state in the table body. */
  loading?: boolean | undefined;
  /** Header label for the trailing actions column. */
  actionsHeader?: string | undefined;
}

export function DataTable<T>({
  columns,
  data,
  searchPlaceholder = 'Search...',
  searchFilter,
  pageSize = 10,
  emptyMessage = 'No records found.',
  className,
  onRowClick,
  getRowKey,
  title,
  headerAction,
  rowActions,
  loading = false,
  actionsHeader = 'Actions',
}: DataTableProps<T>) {
  const [search, setSearch] = React.useState('');
  const [page, setPage] = React.useState(1);
  const [sortColumn, setSortColumn] = React.useState<string | null>(null);
  const [sortDirection, setSortDirection] = React.useState<'asc' | 'desc'>('asc');

  const filteredData = React.useMemo(() => {
    let rows = data;
    if (search.trim() && searchFilter) {
      rows = rows.filter((row) => searchFilter(row, search.trim().toLowerCase()));
    }

    if (sortColumn) {
      const column = columns.find((col) => col.id === sortColumn);
      if (column) {
        rows = [...rows].sort((a, b) => {
          const aVal = column.accessor(a);
          const bVal = column.accessor(b);
          const aText = typeof aVal === 'string' || typeof aVal === 'number' ? String(aVal) : '';
          const bText = typeof bVal === 'string' || typeof bVal === 'number' ? String(bVal) : '';
          const cmp = aText.localeCompare(bText, undefined, { numeric: true });
          return sortDirection === 'asc' ? cmp : -cmp;
        });
      }
    }

    return rows;
  }, [data, search, searchFilter, sortColumn, sortDirection, columns]);

  const totalPages = Math.max(1, Math.ceil(filteredData.length / pageSize));
  const currentPage = Math.min(page, totalPages);

  const paginatedData = React.useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredData.slice(start, start + pageSize);
  }, [filteredData, currentPage, pageSize]);

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  const handleSort = (columnId: string) => {
    if (sortColumn === columnId) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortColumn(columnId);
      setSortDirection('asc');
    }
  };

  const startEntry = filteredData.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endEntry = Math.min(currentPage * pageSize, filteredData.length);

  const totalColumns = columns.length + (rowActions ? 1 : 0);

  return (
    <div className={cn('space-y-4', className)}>
      {(title || headerAction || searchFilter) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {title ? (
            <h3 className="text-lg font-semibold text-foreground">{title}</h3>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            {searchFilter && (
              <div className="relative w-full max-w-xs">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                  aria-label={searchPlaceholder}
                />
              </div>
            )}
            {headerAction}
          </div>
        </div>
      )}

      <div className="rounded-lg border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-primary hover:bg-primary">
              {columns.map((col) => (
                <TableHead
                  key={col.id}
                  className={cn(
                    'bg-primary text-primary-foreground font-semibold',
                    col.sortable && 'cursor-pointer select-none',
                    col.className
                  )}
                  onClick={col.sortable ? () => handleSort(col.id) : undefined}
                >
                  {col.header}
                  {sortColumn === col.id && (
                    <span className="ml-1">{sortDirection === 'asc' ? '↑' : '↓'}</span>
                  )}
                </TableHead>
              ))}
              {rowActions && (
                <TableHead className="bg-primary text-primary-foreground font-semibold text-right">
                  {actionsHeader}
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={totalColumns} className="h-24 text-center text-muted-foreground">
                  Loading…
                </TableCell>
              </TableRow>
            ) : paginatedData.length === 0 ? (
              <TableRow>
                <TableCell colSpan={totalColumns} className="h-24 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            ) : (
              paginatedData.map((row) => (
                <TableRow
                  key={getRowKey(row)}
                  className={onRowClick ? 'cursor-pointer' : undefined}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                >
                  {columns.map((col) => (
                    <TableCell key={col.id} className={col.className}>
                      {col.accessor(row)}
                    </TableCell>
                  ))}
                  {rowActions && (
                    <TableCell
                      className="text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        {rowActions(row)}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {filteredData.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-muted-foreground">
          <p>
            Showing {startEntry} to {endEntry} of {filteredData.length} entries
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <span className="px-2 font-medium text-foreground">
              {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
              aria-label="Next page"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
