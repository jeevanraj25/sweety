'use client';

import { useEffect, useMemo, useState } from 'react';
import { LineChart, TrendingUp } from 'lucide-react';
import { apiRequest } from '@/lib/api';
import {
  READING_SLOTS,
  formatDateRange,
  formatDisplayDate,
} from '@/lib/validation';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

const SVG_WIDTH = 720;
const SVG_HEIGHT = 250;
const PAD = { top: 20, right: 24, bottom: 38, left: 48 };

function formatShortDay(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

function sortChronological(readings) {
  return [...readings].sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return READING_SLOTS.indexOf(a.slot) - READING_SLOTS.indexOf(b.slot);
  });
}

export function MonthlyChart({ reports, refreshKey = 0, endpointPrefix = '/readings' }) {
  const [period, setPeriod] = useState('monthToDate');
  const [readings, setReadings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState(null);

  const activeRange =
    period === 'monthToDate' ? reports?.monthToDate : reports?.monthly;
  const startDate = activeRange?.startDate;
  const endDate = activeRange?.endDate;

  useEffect(() => {
    if (!startDate || !endDate) return;
    let cancelled = false;

    async function loadChartReadings() {
      setLoading(true);
      setError('');
      setActiveIndex(null);
      try {
        const page1 = await apiRequest(
          `${endpointPrefix}?from=${encodeURIComponent(startDate)}&to=${encodeURIComponent(
            endDate
          )}&page=1&limit=100`
        );
        let collected = page1.readings || [];

        if (page1.pagination?.hasNextPage) {
          const page2 = await apiRequest(
            `${endpointPrefix}?from=${encodeURIComponent(startDate)}&to=${encodeURIComponent(
              endDate
            )}&page=2&limit=100`
          );
          collected = collected.concat(page2.readings || []);
        }

        if (!cancelled) {
          setReadings(sortChronological(collected));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || 'Could not load chart data.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadChartReadings();
    return () => {
      cancelled = true;
    };
  }, [startDate, endDate, refreshKey, endpointPrefix]);

  const chart = useMemo(() => {
    if (readings.length === 0) return null;

    const plotW = SVG_WIDTH - PAD.left - PAD.right;
    const plotH = SVG_HEIGHT - PAD.top - PAD.bottom;

    const values = readings.map((r) => r.value);
    const rawMin = Math.min(...values);
    const rawMax = Math.max(...values);

    const yMin = Math.max(40, Math.floor((rawMin - 15) / 10) * 10);
    const yMax = Math.min(600, Math.ceil((rawMax + 15) / 10) * 10);
    const safeMax = yMax <= yMin ? Math.min(600, yMin + 40) : yMax;
    const span = safeMax - yMin;

    const points = readings.map((r, idx) => {
      const x =
        readings.length === 1
          ? PAD.left + plotW / 2
          : PAD.left + (idx / (readings.length - 1)) * plotW;
      const y = PAD.top + ((safeMax - r.value) / span) * plotH;
      return { ...r, x, y, idx };
    });

    const linePath = points
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

    const baseY = PAD.top + plotH;
    const areaPath =
      points.length > 1
        ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
        : '';

    const yTicks = [yMin, Math.round(yMin + span / 2), safeMax].map((val) => ({
      val,
      y: PAD.top + ((safeMax - val) / span) * plotH,
    }));

    // Pick up to 6 evenly spaced X-axis labels so they never overlap
    const maxLabels = Math.min(6, points.length);
    const xLabelIndices = new Set();
    if (points.length === 1) {
      xLabelIndices.add(0);
    } else {
      for (let i = 0; i < maxLabels; i++) {
        xLabelIndices.add(Math.round((i / (maxLabels - 1)) * (points.length - 1)));
      }
    }

    return { points, linePath, areaPath, yTicks, xLabelIndices, baseY };
  }, [readings]);

  const activePoint =
    activeIndex !== null && chart ? chart.points[activeIndex] : null;

  const rangeLabel =
    startDate && endDate ? formatDateRange(startDate, endDate) : '—';

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Monthly Glucose Trend</CardTitle>
            </div>
            <CardDescription>
              {rangeLabel} ({readings.length} reading{readings.length === 1 ? '' : 's'})
            </CardDescription>
          </div>

          <div className="inline-flex rounded-lg border border-border bg-muted p-1">
            <button
              type="button"
              onClick={() => setPeriod('monthToDate')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                period === 'monthToDate'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              This Month
            </button>
            <button
              type="button"
              onClick={() => setPeriod('monthly')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                period === 'monthly'
                  ? 'bg-background text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Previous Month
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {error ? (
          <p className="py-8 text-center text-sm text-destructive">{error}</p>
        ) : loading ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Loading monthly chart...
          </p>
        ) : !chart ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border px-4 py-10 text-center">
            <LineChart className="h-6 w-6 text-muted-foreground/70" />
            <p className="mt-2 text-sm font-medium text-foreground">
              No readings to chart
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add readings in this period to see your monthly glucose line chart.
            </p>
          </div>
        ) : (
          <>
            <div className="flex min-h-8 flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5 text-xs">
              {activePoint ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">
                    {formatDisplayDate(activePoint.date)}
                  </span>
                  <Badge variant="outline" className="font-normal">
                    {activePoint.slot}
                  </Badge>
                  <span className="font-semibold text-primary">
                    {activePoint.value} mg/dl
                  </span>
                </div>
              ) : (
                <span className="text-muted-foreground">
                  Hover or tap any point on the chart to inspect a reading.
                </span>
              )}
              <span className="text-muted-foreground">Unit: mg/dl</span>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                className="h-60 w-full min-w-[480px] select-none"
                role="img"
                aria-label="Line chart of blood glucose readings over the month"
              >
                {/* Horizontal gridlines & Y-axis labels */}
                {chart.yTicks.map((tick) => (
                  <g key={tick.val}>
                    <line
                      x1={PAD.left}
                      y1={tick.y}
                      x2={SVG_WIDTH - PAD.right}
                      y2={tick.y}
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                    />
                    <text
                      x={PAD.left - 8}
                      y={tick.y + 4}
                      textAnchor="end"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {tick.val}
                    </text>
                  </g>
                ))}

                {/* Baseline */}
                <line
                  x1={PAD.left}
                  y1={chart.baseY}
                  x2={SVG_WIDTH - PAD.right}
                  y2={chart.baseY}
                  stroke="var(--border)"
                />

                {/* Soft area under line */}
                {chart.areaPath && (
                  <path
                    d={chart.areaPath}
                    fill="var(--primary)"
                    fillOpacity="0.08"
                  />
                )}

                {/* Trend line */}
                {chart.points.length > 1 && (
                  <path
                    d={chart.linePath}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* X-axis labels */}
                {chart.points.map((p) =>
                  chart.xLabelIndices.has(p.idx) ? (
                    <text
                      key={`xlabel-${p.id}`}
                      x={p.x}
                      y={chart.baseY + 20}
                      textAnchor="middle"
                      className="fill-muted-foreground text-[11px]"
                    >
                      {formatShortDay(p.date)}
                    </text>
                  ) : null
                )}

                {/* Data points */}
                {chart.points.map((p) => {
                  const isActive = activeIndex === p.idx;
                  return (
                    <g key={p.id}>
                      {isActive && (
                        <line
                          x1={p.x}
                          y1={PAD.top}
                          x2={p.x}
                          y2={chart.baseY}
                          stroke="var(--primary)"
                          strokeOpacity="0.3"
                          strokeDasharray="3 3"
                        />
                      )}
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isActive ? 6 : 4}
                        fill={isActive ? 'var(--primary)' : 'var(--card)'}
                        stroke="var(--primary)"
                        strokeWidth="2.5"
                        className="cursor-pointer transition-all"
                        onMouseEnter={() => setActiveIndex(p.idx)}
                        onClick={() => setActiveIndex(p.idx)}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
