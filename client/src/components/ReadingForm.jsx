'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Save, X } from 'lucide-react';
import {
  READING_SLOTS,
  validateReadingDate,
  validateReadingSlot,
  validateReadingValue,
} from '@/lib/validation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function ReadingForm({
  selectedDate,
  editingReading,
  onCancelEdit,
  onSubmitReading,
}) {
  const [date, setDate] = useState(selectedDate);
  const [slot, setSlot] = useState(READING_SLOTS[0]);
  const [value, setValue] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ date: '', slot: '', value: '' });
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (editingReading) {
      setDate(editingReading.date);
      setSlot(editingReading.slot);
      setValue(String(editingReading.value));
      setFieldErrors({ date: '', slot: '', value: '' });
      setServerError('');
      setSuccessMessage('');
    } else {
      setDate(selectedDate);
      setSlot(READING_SLOTS[0]);
      setValue('');
      setFieldErrors({ date: '', slot: '', value: '' });
      setServerError('');
    }
  }, [editingReading, selectedDate]);

  function handleDateChange(nextDate) {
    setDate(nextDate);
    setServerError('');
    setSuccessMessage('');
    setFieldErrors((prev) => ({ ...prev, date: validateReadingDate(nextDate) }));
  }

  function handleSlotChange(nextSlot) {
    setSlot(nextSlot);
    setServerError('');
    setSuccessMessage('');
    setFieldErrors((prev) => ({ ...prev, slot: validateReadingSlot(nextSlot) }));
  }

  function handleValueChange(nextValue) {
    setValue(nextValue);
    setServerError('');
    setSuccessMessage('');
    setFieldErrors((prev) => ({ ...prev, value: validateReadingValue(nextValue) }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setServerError('');
    setSuccessMessage('');

    const nextErrors = {
      date: validateReadingDate(date),
      slot: validateReadingSlot(slot),
      value: validateReadingValue(value),
    };
    setFieldErrors(nextErrors);

    if (nextErrors.date || nextErrors.slot || nextErrors.value) {
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReading({
        id: editingReading?.id ?? null,
        date,
        slot,
        value: Number(String(value).trim()),
      });

      if (editingReading) {
        setSuccessMessage('Reading updated.');
        onCancelEdit();
      } else {
        setValue('');
        setFieldErrors({ date: '', slot: '', value: '' });
        setSuccessMessage('Reading added.');
      }
    } catch (err) {
      setServerError(err.message || 'Could not save reading.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle>{editingReading ? 'Edit Reading' : 'Add Glucose Reading'}</CardTitle>
            <CardDescription>
              Record up to 4 readings per day (40–600 mg/dl).
            </CardDescription>
          </div>
          {editingReading && (
            <Button type="button" variant="ghost" size="sm" onClick={onCancelEdit}>
              <X className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {serverError && (
            <Alert variant="destructive">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}

          {successMessage && (
            <Alert className="border-emerald-200 bg-emerald-50 text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <AlertDescription>{successMessage}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="reading-date">Date</Label>
              <Input
                id="reading-date"
                type="date"
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
                onBlur={() =>
                  setFieldErrors((prev) => ({ ...prev, date: validateReadingDate(date) }))
                }
                aria-invalid={Boolean(fieldErrors.date)}
                className={
                  fieldErrors.date
                    ? 'border-destructive focus-visible:ring-destructive'
                    : ''
                }
              />
              {fieldErrors.date && (
                <p className="text-xs text-destructive">{fieldErrors.date}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-slot">Time Slot</Label>
              <select
                id="reading-slot"
                value={slot}
                onChange={(e) => handleSlotChange(e.target.value)}
                aria-invalid={Boolean(fieldErrors.slot)}
                className={`flex h-9 w-full rounded-md border bg-background px-3 py-1 text-sm shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                  fieldErrors.slot
                    ? 'border-destructive focus-visible:ring-destructive'
                    : 'border-input focus-visible:ring-ring'
                }`}
              >
                {READING_SLOTS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              {fieldErrors.slot && (
                <p className="text-xs text-destructive">{fieldErrors.slot}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reading-value">Glucose (mg/dl)</Label>
              <Input
                id="reading-value"
                type="text"
                inputMode="numeric"
                placeholder="e.g. 115"
                value={value}
                onChange={(e) => handleValueChange(e.target.value)}
                onBlur={() =>
                  setFieldErrors((prev) => ({ ...prev, value: validateReadingValue(value) }))
                }
                aria-invalid={Boolean(fieldErrors.value)}
                className={
                  fieldErrors.value
                    ? 'border-destructive focus-visible:ring-destructive'
                    : ''
                }
              />
              {fieldErrors.value && (
                <p className="text-xs text-destructive">{fieldErrors.value}</p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            {editingReading && (
              <Button type="button" variant="outline" onClick={onCancelEdit}>
                Cancel
              </Button>
            )}
            <Button type="submit" disabled={submitting}>
              {editingReading ? (
                <>
                  <Save className="h-4 w-4" />
                  {submitting ? 'Saving...' : 'Save changes'}
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  {submitting ? 'Adding...' : 'Add reading'}
                </>
              )}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
