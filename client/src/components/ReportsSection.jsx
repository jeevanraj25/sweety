'use client';

import { Activity, CalendarDays, CalendarRange, Inbox } from 'lucide-react';
import { formatDateRange } from '@/lib/validation';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

function StatBox({ label, value }) {
  return (
    <div className="rounded-lg border border-border bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold text-foreground">{value}</p>
    </div>
  );
}

function ReportCard({ title, icon: Icon, report, emptyMessage, children }) {
  const rangeLabel = report
    ? formatDateRange(report.startDate, report.endDate)
    : '—';

  return (
    <Card className="flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base">{title}</CardTitle>
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" />
          </span>
        </div>
        <CardDescription>{rangeLabel}</CardDescription>
      </CardHeader>

      <CardContent className="flex-1 space-y-4">
        {!report || report.isEmpty ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-8 text-center">
            <Inbox className="h-6 w-6 text-muted-foreground/70" />
            <p className="mt-2 text-sm font-medium text-foreground">No readings yet</p>
            <p className="mt-1 text-xs text-muted-foreground">{emptyMessage}</p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5">
              <StatBox label="Highest" value={`${report.highest} mg/dl`} />
              <StatBox label="Lowest" value={`${report.lowest} mg/dl`} />
              <StatBox
                label="Average"
                value={`${Number(report.average).toFixed(1)} mg/dl`}
              />
              <StatBox label="Readings" value={report.count} />
            </div>
            {children}
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function ReportsSection({ reports, loadingReports }) {
  if (loadingReports && !reports) {
    return (
      <section className="space-y-3">
        <h2 className="text-lg font-semibold tracking-tight">Reports</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {['Daily', 'Month-to-date', 'Monthly'].map((name) => (
            <Card key={name}>
              <CardHeader>
                <CardTitle className="text-base">{name}</CardTitle>
                <CardDescription>Loading report...</CardDescription>
              </CardHeader>
              <CardContent className="py-8 text-center text-xs text-muted-foreground">
                Calculating stats...
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    );
  }

  const daily = reports?.daily;
  const monthToDate = reports?.monthToDate;
  const monthly = reports?.monthly;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Reports</h2>
          <p className="text-xs text-muted-foreground">
            Summary stats (highest, lowest, average, and count) based on your selected date.
          </p>
        </div>
        {loadingReports && (
          <span className="text-xs text-muted-foreground">Updating...</span>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <ReportCard
          title="Daily Report"
          icon={Activity}
          report={daily}
          emptyMessage="No blood glucose readings were logged on this date."
        >
          {daily?.readings?.length > 0 && (
            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs font-medium text-muted-foreground">
                Readings by slot
              </p>
              <ul className="space-y-2">
                {daily.readings.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 text-sm"
                  >
                    <Badge variant="outline" className="font-normal">
                      {item.slot}
                    </Badge>
                    <span className="font-medium text-foreground">
                      {item.value} mg/dl
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </ReportCard>

        <ReportCard
          title="Month-to-Date"
          icon={CalendarDays}
          report={monthToDate}
          emptyMessage="No readings logged from the 1st of this month through the selected date."
        />

        <ReportCard
          title="Monthly (Previous Month)"
          icon={CalendarRange}
          report={monthly}
          emptyMessage="No readings were logged during the previous calendar month."
        />
      </div>
    </section>
  );
}
