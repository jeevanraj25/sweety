'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Calendar } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatDisplayDate, getTodayDateString } from '@/lib/validation';
import { Navbar } from '@/components/Navbar';
import { SessionLoader } from '@/components/SessionLoader';
import { ReadingForm } from '@/components/ReadingForm';
import { ReadingsList } from '@/components/ReadingsList';
import { ReportsSection } from '@/components/ReportsSection';
import { MonthlyChart } from '@/components/MonthlyChart';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

const PAGE_LIMIT = 20;

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [dayReadings, setDayReadings] = useState([]);
  const [allReadings, setAllReadings] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState(null);
  const [loadingReadings, setLoadingReadings] = useState(true);
  const [reports, setReports] = useState(null);
  const [loadingReports, setLoadingReports] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [editingReading, setEditingReading] = useState(null);
  const [chartRefreshKey, setChartRefreshKey] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user?.role === 'doctor') {
      router.replace('/doctor');
    }
  }, [user, loading, router]);

  const fetchDayReadings = useCallback(
    async (targetDate) => {
      if (!user) return;
      try {
        const data = await apiRequest(
          `/readings?date=${encodeURIComponent(targetDate)}&page=1&limit=20`
        );
        setDayReadings(data.readings || []);
      } catch (err) {
        setLoadError(err.message || 'Failed to load daily readings.');
      }
    },
    [user]
  );

  const fetchAllReadings = useCallback(
    async (targetPage) => {
      if (!user) return;
      setLoadingReadings(true);
      setLoadError('');
      try {
        const data = await apiRequest(
          `/readings?page=${targetPage}&limit=${PAGE_LIMIT}`
        );
        setAllReadings(data.readings || []);
        setPagination(data.pagination || null);
      } catch (err) {
        setLoadError(err.message || 'Failed to load readings.');
      } finally {
        setLoadingReadings(false);
      }
    },
    [user]
  );

  const fetchReports = useCallback(
    async (targetDate) => {
      if (!user) return;
      setLoadingReports(true);
      try {
        const data = await apiRequest(`/reports?date=${encodeURIComponent(targetDate)}`);
        setReports(data.reports || null);
      } catch (err) {
        setLoadError(err.message || 'Failed to load reports.');
      } finally {
        setLoadingReports(false);
      }
    },
    [user]
  );

  useEffect(() => {
    fetchDayReadings(selectedDate);
    fetchReports(selectedDate);
  }, [fetchDayReadings, fetchReports, selectedDate]);

  useEffect(() => {
    fetchAllReadings(page);
  }, [fetchAllReadings, page]);

  async function handleSubmitReading({ id, date, slot, value }) {
    if (id) {
      await apiRequest(`/readings/${id}`, {
        method: 'PUT',
        body: { date, slot, value },
      });
    } else {
      await apiRequest('/readings', {
        method: 'POST',
        body: { date, slot, value },
      });
    }
    setSelectedDate(date);
    setChartRefreshKey((k) => k + 1);
    await Promise.all([
      fetchDayReadings(date),
      fetchAllReadings(page),
      fetchReports(date),
    ]);
  }

  async function handleDeleteReading(id) {
    setLoadError('');
    try {
      await apiRequest(`/readings/${id}`, { method: 'DELETE' });
      if (editingReading?.id === id) {
        setEditingReading(null);
      }
      const nextPage = allReadings.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      }
      setChartRefreshKey((k) => k + 1);
      await Promise.all([
        fetchDayReadings(selectedDate),
        fetchAllReadings(nextPage),
        fetchReports(selectedDate),
      ]);
    } catch (err) {
      setLoadError(err.message || 'Failed to delete reading.');
    }
  }

  if (loading || !user || user.role === 'doctor') {
    return <SessionLoader message="Checking session..." />;
  }

  const today = getTodayDateString();

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Blood Glucose Tracker</h1>
            <p className="text-sm text-muted-foreground">
              Viewing {formatDisplayDate(selectedDate)}
            </p>
          </div>

          <div className="flex items-end gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="dashboard-date" className="flex items-center gap-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5" />
                Selected Date
              </Label>
              <Input
                id="dashboard-date"
                type="date"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="w-44"
              />
            </div>
            {selectedDate !== today && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedDate(today)}
              >
                Today
              </Button>
            )}
          </div>
        </div>

        {loadError && (
          <Alert variant="destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <AlertDescription>{loadError}</AlertDescription>
          </Alert>
        )}

        <ReadingForm
          selectedDate={selectedDate}
          editingReading={editingReading}
          onCancelEdit={() => setEditingReading(null)}
          onSubmitReading={handleSubmitReading}
        />

        <ReadingsList
          readings={dayReadings}
          allReadings={allReadings}
          pagination={pagination}
          selectedDate={selectedDate}
          loadingReadings={loadingReadings}
          onPageChange={(nextPage) => setPage(nextPage)}
          onSelectDate={(date) => setSelectedDate(date)}
          onEdit={(reading) => {
            setSelectedDate(reading.date);
            setEditingReading(reading);
          }}
          onDelete={handleDeleteReading}
        />

        <ReportsSection reports={reports} loadingReports={loadingReports} />

        <MonthlyChart reports={reports} refreshKey={chartRefreshKey} />
      </main>
    </div>
  );
}
