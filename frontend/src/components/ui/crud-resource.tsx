'use client';

import * as React from 'react';
import { useForm, type UseFormReturn, type DefaultValues, type FieldValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodType } from 'zod';
import { Pencil, Trash2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Form } from '@/components/ui/form';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';

/** Minimal shape every CRUD handler resolves to (matches the app's ApiResponse). */
export interface CrudMutationResult {
  success: boolean;
  error?: { message?: string } | null;
}

export interface CrudResourceProps<T, F extends FieldValues> {
  /** Plural heading shown above the table, e.g. "Districts". */
  title: string;
  data: T[];
  loading?: boolean;

  // Table
  columns: DataTableColumn<T>[];
  getRowKey: (row: T) => string;
  searchFilter?: (row: T, query: string) => boolean;
  searchPlaceholder?: string;
  pageSize?: number;
  emptyMessage?: string;

  // Form
  schema: ZodType<F>;
  defaultValues: DefaultValues<F>;
  /** Map an existing row into form values when editing. */
  toFormValues: (row: T) => F;
  /** Render the form fields; receives the react-hook-form instance. */
  renderFields: (form: UseFormReturn<F>) => React.ReactNode;

  // CRUD handlers (resolve to the app's { success, error } shape)
  onCreate: (values: F) => Promise<CrudMutationResult>;
  onUpdate: (row: T, values: F) => Promise<CrudMutationResult>;
  onDelete: (row: T) => Promise<CrudMutationResult>;
  /** Reload the list after a successful mutation. */
  onChanged: () => void;

  // Labels & permissions
  addLabel?: string;
  createTitle?: string;
  editTitle?: string;
  formDescription?: string;
  deleteTitle?: string;
  deleteDescription?: (row: T) => React.ReactNode;
  canCreate?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
}

/**
 * Reusable "dynamic" CRUD section: a themed DataTable (search, pagination, scroll,
 * sortable headers) with an "Add" toolbar button, per-row Edit/Delete actions, a
 * create/edit Dialog wrapping a validated react-hook-form, and a delete ConfirmDialog.
 *
 * Each consumer supplies columns, a Zod schema + default values, a `renderFields`
 * render-prop for the form body, and the create/update/delete handlers. This keeps
 * every entity's table + form consistent in structure and theme across the app.
 */
export function CrudResource<T, F extends FieldValues>({
  title,
  data,
  loading,
  columns,
  getRowKey,
  searchFilter,
  searchPlaceholder,
  pageSize,
  emptyMessage,
  schema,
  defaultValues,
  toFormValues,
  renderFields,
  onCreate,
  onUpdate,
  onDelete,
  onChanged,
  addLabel = 'Add',
  createTitle,
  editTitle,
  formDescription,
  deleteTitle,
  deleteDescription,
  canCreate = true,
  canEdit = true,
  canDelete = true,
}: CrudResourceProps<T, F>) {
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<T | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<T | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const form = useForm<F>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const openCreate = () => {
    setEditing(null);
    form.reset(defaultValues);
    setDialogOpen(true);
  };

  const openEdit = (row: T) => {
    setEditing(row);
    form.reset(toFormValues(row));
    setDialogOpen(true);
  };

  const handleDialogChange = (open: boolean) => {
    setDialogOpen(open);
    if (!open) setEditing(null);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    const res = editing ? await onUpdate(editing, values) : await onCreate(values);
    if (res.success) {
      toast.success(editing ? `${title} updated` : `${title} created`);
      setDialogOpen(false);
      setEditing(null);
      onChanged();
    } else {
      toast.error(res.error?.message || 'Operation failed');
    }
  });

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await onDelete(deleteTarget);
    setDeleting(false);
    if (res.success) {
      toast.success(`${title} deleted`);
      setDeleteTarget(null);
      onChanged();
    } else {
      toast.error(res.error?.message || 'Delete failed');
    }
  };

  const showRowActions = canEdit || canDelete;

  return (
    <>
      <DataTable
        title={title}
        data={data}
        columns={columns}
        getRowKey={getRowKey}
        loading={loading}
        searchFilter={searchFilter}
        searchPlaceholder={searchPlaceholder}
        pageSize={pageSize}
        emptyMessage={emptyMessage}
        headerAction={
          canCreate ? (
            <Button onClick={openCreate} icon={<Plus className="h-4 w-4" />}>
              {addLabel}
            </Button>
          ) : undefined
        }
        rowActions={
          showRowActions
            ? (row) => (
                <>
                  {canEdit && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEdit(row)}
                      aria-label="Edit"
                      title="Edit"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeleteTarget(row)}
                      aria-label="Delete"
                      title="Delete"
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </>
              )
            : undefined
        }
      />

      <Dialog open={dialogOpen} onOpenChange={handleDialogChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? editTitle || `Edit ${title}` : createTitle || addLabel}
            </DialogTitle>
            {formDescription && <DialogDescription>{formDescription}</DialogDescription>}
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              {renderFields(form)}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => handleDialogChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" loading={form.formState.isSubmitting}>
                  {editing ? 'Save changes' : addLabel}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title={deleteTitle || `Delete ${title}?`}
        description={
          deleteTarget && deleteDescription
            ? deleteDescription(deleteTarget)
            : 'This record will be removed from the list. This action cannot be undone.'
        }
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        loading={deleting}
        destructive
      />
    </>
  );
}
