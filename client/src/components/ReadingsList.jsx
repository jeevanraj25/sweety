'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react';
import { formatDisplayDate } from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

export function ReadingsList({
  readings,
  allReadings,
  pagination,
  selectedDate,
  loadingReadings,
  onPageChange,
  onSelectDate,
  onEdit,
  onDelete,
}) {
  const [viewMode, setViewMode] = useState('day');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const visibleReadings = viewMode === 'day' ? readings : allReadings;
  const totalAll = pagination?.total ?? allReadings.length;

  async function handleConfirmDelete(id) {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>
              {viewMode === 'day'
                ? `Readings for ${formatDisplayDate(selectedDate)}`
                : 'All Readings'}
            </CardTitle>
            <CardDescription>
              {viewMode === 'day'
                ? `${readings.length} of 4 daily slots recorded`
                : `${totalAll} total reading${totalAll === 1 ? '' : 's'} recorded`}
            </CardDescription>
          </div>

          <div className="inline-flex rounded-lg border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'day'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Selected Day ({readings.length}/4)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'all'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              All ({totalAll})
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {loadingReadings ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Loading readings...
          </p>
        ) : visibleReadings.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border py-8 text-center">
            <p className="text-sm font-medium text-foreground">No readings yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {viewMode === 'day'
                ? `No blood glucose readings recorded for ${formatDisplayDate(selectedDate)}.`
                : 'Use the form above to add your first reading.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {visibleReadings.map((reading) => (
              <div
                key={reading.id}
                className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  {viewMode === 'all' && (
                    <button
                      type="button"
                      onClick={() => onSelectDate(reading.date)}
                      className="text-xs font-medium text-primary hover:underline cursor-pointer"
                    >
                      {formatDisplayDate(reading.date)}
                    </button>
                  )}
                  <Badge variant="secondary">{reading.slot}</Badge>
                  <span className="text-base font-semibold text-foreground">
                    {reading.value}{' '}
                    <span className="text-xs font-normal text-muted-foreground">mg/dl</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {confirmDeleteId === reading.id ? (
                    <>
                      <span className="text-xs text-muted-foreground">Delete?</span>
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={deletingId === reading.id}
                        onClick={() => handleConfirmDelete(reading.id)}
                      >
                        {deletingId === reading.id ? 'Deleting...' : 'Confirm'}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(reading)}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setConfirmDeleteId(reading.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {viewMode === 'all' && pagination && pagination.total > 0 && (
          <div className="flex flex-col items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground sm:flex-row">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!pagination.hasPrevPage || loadingReadings}
                onClick={() => onPageChange(pagination.page - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Previous
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!pagination.hasNextPage || loadingReadings}
                onClick={() => onPageChange(pagination.page + 1)}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
