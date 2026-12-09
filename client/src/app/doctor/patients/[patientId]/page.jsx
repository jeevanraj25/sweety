'use client';

import { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ArrowLeft, Calendar, Mail, User } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatDisplayDate, getTodayDateString } from '@/lib/validation';
import { Navbar } from '@/components/Navbar';
import { SessionLoader } from '@/components/SessionLoader';
import { ReportsSection } from '@/components/ReportsSection';
import { MonthlyChart } from '@/components/MonthlyChart';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function DoctorPatientProfilePage({ params }) {
  const { patientId } = use(params);
  const router = useRouter();
  const { user, loading } = useAuth();

  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [patient, setPatient] = useState(null);
  const [reports, setReports] = useState(null);
  const [loadingReports, setLoadingReports] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && user.role !== 'doctor') {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  const fetchPatientReports = useCallback(
    async (targetDate) => {
      if (!user || user.role !== 'doctor' || !patientId) return;
      setLoadingReports(true);
      setError('');
      try {
        const data = await apiRequest(
          `/doctor/patients/${encodeURIComponent(patientId)}/reports?date=${encodeURIComponent(
            targetDate
          )}`
        );
        setPatient(data.patient || null);
        setReports(data.reports || null);
      } catch (err) {
        setError(err.message || 'Could not load patient profile and reports.');
        setReports(null);
      } finally {
        setLoadingReports(false);
      }
    },
    [user, patientId]
  );

  useEffect(() => {
    fetchPatientReports(selectedDate);
  }, [fetchPatientReports, selectedDate]);

  if (loading || !user || user.role !== 'doctor') {
    return <SessionLoader message="Checking session..." />;
  }

  const today = getTodayDateString();
  const assignedLabel = patient?.assignedAt
    ? formatDisplayDate(String(patient.assignedAt).slice(0, 10))
    : null;

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/doctor">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Patients
              </Link>
            </Button>
            <h1 className="text-2xl font-bold tracking-tight">
              {patient ? patient.name : 'Patient Profile'}
            </h1>
            <p className="text-sm text-muted-foreground">
              Viewing blood glucose reports for {formatDisplayDate(selectedDate)}
            </p>
          </div>

          <div className="flex items-end gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="patient-report-date" className="flex items-center gap-1.5 text-xs">
                <Calendar className="h-3.5 w-3.5" />
                Selected Date
              </Label>
              <Input
                id="patient-report-date"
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

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {patient && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <User className="h-4 w-4" />
                  </span>
                  <div>
                    <CardTitle className="text-base">{patient.name}</CardTitle>
                    <CardDescription className="flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5" />
                      {patient.email}
                    </CardDescription>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {assignedLabel && (
                    <Badge variant="secondary">Assigned {assignedLabel}</Badge>
                  )}
                  <Badge variant="outline">Read-only</Badge>
                </div>
              </div>
            </CardHeader>
          </Card>
        )}

        {!error && (
          <>
            <ReportsSection reports={reports} loadingReports={loadingReports} />
            <MonthlyChart
              reports={reports}
              endpointPrefix={`/doctor/patients/${encodeURIComponent(patientId)}/readings`}
            />
          </>
        )}
      </main>
    </div>
  );
}
