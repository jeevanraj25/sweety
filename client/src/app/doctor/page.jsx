'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, ChevronRight, Stethoscope, Users } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { formatDisplayDate } from '@/lib/validation';
import { Navbar } from '@/components/Navbar';
import { SessionLoader } from '@/components/SessionLoader';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

export default function DoctorPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  const [patients, setPatients] = useState([]);
  const [loadingPatients, setLoadingPatients] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    } else if (!loading && user && user.role !== 'doctor') {
      router.replace('/dashboard');
    }
  }, [user, loading, router]);

  const fetchPatients = useCallback(async () => {
    if (!user || user.role !== 'doctor') return;
    setLoadingPatients(true);
    setError('');
    try {
      const data = await apiRequest('/doctor/patients');
      setPatients(data.patients || []);
    } catch (err) {
      setError(err.message || 'Could not load assigned patients.');
    } finally {
      setLoadingPatients(false);
    }
  }, [user]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  if (loading || !user || user.role !== 'doctor') {
    return <SessionLoader message="Checking session..." />;
  }

  return (
    <div className="min-h-screen">
      <Navbar />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div>
          <div className="flex items-center gap-2">
            <Stethoscope className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">Doctor Portal</h1>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Select an assigned patient below to open their profile and blood glucose reports.
          </p>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-4 w-4 text-primary" />
                  Assigned Patients
                </CardTitle>
                <CardDescription>
                  Click any patient to view their details, Daily, Month-to-Date, and Monthly reports.
                </CardDescription>
              </div>
              <Badge variant="secondary">
                {patients.length} patient{patients.length === 1 ? '' : 's'}
              </Badge>
            </div>
          </CardHeader>

          <CardContent>
            {loadingPatients ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading assigned patients...
              </p>
            ) : patients.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border py-10 text-center">
                <p className="text-sm font-medium text-foreground">
                  No patients assigned yet
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Patients assigned to your account in the database will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border">
                {patients.map((patient) => (
                  <Link
                    key={patient.id}
                    href={`/doctor/patients/${patient.id}`}
                    className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-muted/50 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-foreground">{patient.name}</p>
                        <Badge variant="outline" className="text-xs font-normal">
                          {patient.totalReadings} reading
                          {patient.totalReadings === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{patient.email}</p>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="text-left text-xs text-muted-foreground sm:text-right">
                        <p>
                          Latest reading:{' '}
                          <span className="font-medium text-foreground">
                            {patient.latestReadingDate
                              ? formatDisplayDate(patient.latestReadingDate)
                              : 'None yet'}
                          </span>
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                        View profile
                        <ChevronRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
