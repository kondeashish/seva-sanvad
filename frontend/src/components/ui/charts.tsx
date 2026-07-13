'use client';

import React from 'react';
import {
  BarChart as RechartsBar,
  Bar,
  LineChart as RechartsLine,
  Line,
  AreaChart as RechartsArea,
  Area,
  PieChart as RechartsPie,
  Pie,
  Cell,
  RadialBarChart as RechartsRadial,
  RadialBar,
  ComposedChart as RechartsComposed,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PolarAngleAxis,
  Label,
} from 'recharts';
import { cn } from '@/lib/utils';

/**
 * Modern chart palette. Tuned to complement the app's purple primary
 * (--primary: 262 83% 58%). Vibrant, accessible, consistent across charts.
 */
export const chartColors = {
  primary: '#7c3aed',
  secondary: '#f59e0b',
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#0ea5e9',
  chart: ['#7c3aed', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9', '#ec4899', '#14b8a6', '#f97316'],
  gray: '#94a3b8',
};

const AXIS_TICK = { fontSize: 12, fill: '#64748b' };
const GRID_STROKE = '#eef2f7';

/** Always returns a defined color from the palette (safe under noUncheckedIndexedAccess). */
function paletteColor(i: number): string {
  return chartColors.chart[i % chartColors.chart.length] ?? chartColors.primary;
}

/** Stable series identifier — falls back to an index key when a dataset has no label
 * (distribution datasets from the API are label-less). Used for React keys + dataKey. */
function seriesKey(label: string | undefined, i: number): string {
  return label && label.length ? label : `series-${i}`;
}

interface ChartProps {
  className?: string;
  height?: number;
}

// ---------------------------------------------------------------------------
// Shared modern tooltip
// ---------------------------------------------------------------------------
interface TooltipPayloadItem {
  name?: string | number;
  value?: string | number;
  color?: string;
  payload?: Record<string, unknown>;
}

function ModernTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
  label?: string | number;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="rounded-xl border border-gray-100 bg-white/95 px-3 py-2 shadow-lg backdrop-blur-sm">
      {label != null && label !== '' && (
        <p className="mb-1 text-xs font-semibold text-gray-700">{label}</p>
      )}
      <div className="space-y-1">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center gap-2 text-xs">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: entry.color ?? chartColors.primary }}
            />
            <span className="text-gray-500">{entry.name}</span>
            <span className="ml-auto font-semibold text-gray-900">
              {typeof entry.value === 'number'
                ? Number(entry.value).toLocaleString(undefined, { maximumFractionDigits: 2 })
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ModernLegend({ payload }: { payload?: Array<{ value?: string; color?: string }> }) {
  if (!payload) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
      {payload.map((entry, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: entry.color ?? chartColors.chart[i % chartColors.chart.length] }}
          />
          <span className="text-xs font-medium text-gray-600">{entry.value}</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Bar chart
// ---------------------------------------------------------------------------
interface BarChartProps extends ChartProps {
  data: {
    labels: string[];
    datasets: Array<{
      label?: string;
      data: number[];
      backgroundColor?: string | string[];
    }>;
  };
  title?: string;
  showLegend?: boolean;
  horizontal?: boolean;
  /** Color each bar individually using the chart palette (single-series only). */
  colorByPoint?: boolean;
}

function toSeriesData(data: { labels: string[]; datasets: Array<{ label?: string; data: number[] }> }) {
  return data.labels.map((label, i) => {
    const point: Record<string, string | number> = { name: label };
    data.datasets.forEach((ds, idx) => {
      point[seriesKey(ds.label, idx)] = ds.data[i] ?? 0;
    });
    return point;
  });
}

export function BarChart({
  data,
  title,
  showLegend = true,
  horizontal = false,
  colorByPoint = false,
  className,
  height = 300,
}: BarChartProps) {
  const chartData = toSeriesData(data);
  const colors = data.datasets.map((_, i) => paletteColor(i));
  const singleSeries = data.datasets.length === 1;

  return (
    <div className={cn('w-full', className)} style={{ height }}>
      {title && <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>}
      <ResponsiveContainer width="100%" height="100%">
        <RechartsBar
          data={chartData}
          layout={horizontal ? 'vertical' : 'horizontal'}
          margin={{ top: 8, right: 16, left: horizontal ? 8 : 0, bottom: 4 }}
          barCategoryGap={horizontal ? '20%' : '25%'}
        >
          <defs>
            {colors.map((c, i) => (
              <linearGradient key={i} id={`barGrad-${i}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={c} stopOpacity={0.95} />
                <stop offset="100%" stopColor={c} stopOpacity={0.65} />
              </linearGradient>
            ))}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={horizontal} horizontal={!horizontal} />
          {horizontal ? (
            <>
              <XAxis type="number" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} width={110} />
            </>
          ) : (
            <>
              <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
              <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
            </>
          )}
          <Tooltip content={<ModernTooltip />} cursor={{ fill: 'rgba(124,58,237,0.06)' }} />
          {showLegend && data.datasets.length > 1 && <Legend content={<ModernLegend />} />}
          {data.datasets.map((ds, i) => {
            const key = seriesKey(ds.label, i);
            return (
              <Bar
                key={key}
                dataKey={key}
                fill={`url(#barGrad-${i})`}
                radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]}
                maxBarSize={horizontal ? 26 : 48}
                isAnimationActive
                animationDuration={700}
              >
                {colorByPoint && singleSeries
                  ? chartData.map((_, idx) => (
                      <Cell key={idx} fill={paletteColor(idx)} />
                    ))
                  : null}
              </Bar>
            );
          })}
        </RechartsBar>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Line chart
// ---------------------------------------------------------------------------
interface LineChartProps extends ChartProps {
  data: {
    labels: string[];
    datasets: Array<{ label: string; data: number[]; borderColor?: string; backgroundColor?: string }>;
  };
  title?: string;
  showLegend?: boolean;
  smooth?: boolean;
}

export function LineChart({ data, title, showLegend = true, smooth = true, className, height = 300 }: LineChartProps) {
  const chartData = toSeriesData(data);

  return (
    <div className={cn('w-full', className)} style={{ height }}>
      {title && <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>}
      <ResponsiveContainer width="100%" height="100%">
        <RechartsLine data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip content={<ModernTooltip />} />
          {showLegend && data.datasets.length > 1 && <Legend content={<ModernLegend />} />}
          {data.datasets.map((ds, i) => {
            const color = ds.borderColor ?? paletteColor(i);
            const key = seriesKey(ds.label, i);
            return (
              <Line
                key={key}
                type={smooth ? 'monotone' : 'linear'}
                dataKey={key}
                stroke={color}
                strokeWidth={2.5}
                dot={{ r: 3, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                isAnimationActive
                animationDuration={800}
              />
            );
          })}
        </RechartsLine>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Area chart (new) — gradient filled
// ---------------------------------------------------------------------------
interface AreaChartProps extends ChartProps {
  data: {
    labels: string[];
    datasets: Array<{ label: string; data: number[]; borderColor?: string }>;
  };
  title?: string;
  showLegend?: boolean;
  smooth?: boolean;
}

export function AreaChart({ data, title, showLegend = true, smooth = true, className, height = 300 }: AreaChartProps) {
  const chartData = toSeriesData(data);

  return (
    <div className={cn('w-full', className)} style={{ height }}>
      {title && <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>}
      <ResponsiveContainer width="100%" height="100%">
        <RechartsArea data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
          <defs>
            {data.datasets.map((ds, i) => {
              const color = ds.borderColor ?? paletteColor(i);
              return (
                <linearGradient key={i} id={`areaGrad-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={color} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={color} stopOpacity={0.02} />
                </linearGradient>
              );
            })}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <Tooltip content={<ModernTooltip />} />
          {showLegend && data.datasets.length > 1 && <Legend content={<ModernLegend />} />}
          {data.datasets.map((ds, i) => {
            const color = ds.borderColor ?? paletteColor(i);
            const key = seriesKey(ds.label, i);
            return (
              <Area
                key={key}
                type={smooth ? 'monotone' : 'linear'}
                dataKey={key}
                stroke={color}
                strokeWidth={2.5}
                fill={`url(#areaGrad-${i})`}
                dot={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                isAnimationActive
                animationDuration={800}
              />
            );
          })}
        </RechartsArea>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Composed chart (new) — bars + line overlay with dual axes
// ---------------------------------------------------------------------------
interface ComposedChartProps extends ChartProps {
  data: {
    labels: string[];
    bars: Array<{ label: string; data: number[]; color?: string }>;
    lines: Array<{ label: string; data: number[]; color?: string }>;
  };
  title?: string;
  showLegend?: boolean;
}

export function ComposedChart({ data, title, showLegend = true, className, height = 300 }: ComposedChartProps) {
  const chartData = data.labels.map((label, i) => {
    const point: Record<string, string | number> = { name: label };
    data.bars.forEach((b) => { point[b.label] = b.data[i] ?? 0; });
    data.lines.forEach((l) => { point[l.label] = l.data[i] ?? 0; });
    return point;
  });

  return (
    <div className={cn('w-full', className)} style={{ height }}>
      {title && <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>}
      <ResponsiveContainer width="100%" height="100%">
        <RechartsComposed data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
          <defs>
            {data.bars.map((b, i) => {
              const color = b.color ?? paletteColor(i);
              return (
                <linearGradient key={i} id={`composedBar-${i}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={color} stopOpacity={0.95} />
                  <stop offset="100%" stopColor={color} stopOpacity={0.6} />
                </linearGradient>
              );
            })}
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
          <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis yAxisId="left" tick={AXIS_TICK} axisLine={false} tickLine={false} />
          <YAxis yAxisId="right" orientation="right" tick={AXIS_TICK} axisLine={false} tickLine={false} domain={[0, 5]} />
          <Tooltip content={<ModernTooltip />} cursor={{ fill: 'rgba(124,58,237,0.06)' }} />
          {showLegend && <Legend content={<ModernLegend />} />}
          {data.bars.map((b, i) => (
            <Bar
              key={b.label}
              yAxisId="left"
              dataKey={b.label}
              fill={`url(#composedBar-${i})`}
              radius={[6, 6, 0, 0]}
              maxBarSize={44}
              isAnimationActive
              animationDuration={700}
            />
          ))}
          {data.lines.map((l) => {
            const color = l.color ?? chartColors.secondary;
            return (
              <Line
                key={l.label}
                yAxisId="right"
                type="monotone"
                dataKey={l.label}
                stroke={color}
                strokeWidth={2.5}
                dot={{ r: 3, fill: color, strokeWidth: 0 }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
                isAnimationActive
                animationDuration={800}
              />
            );
          })}
        </RechartsComposed>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Doughnut / Pie chart
// ---------------------------------------------------------------------------
interface DoughnutChartProps extends ChartProps {
  data: {
    labels: string[];
    datasets: Array<{ data: number[]; backgroundColor?: string[] }>;
  };
  title?: string;
  centerText?: string;
  centerLabel?: string;
  showLegend?: boolean;
}

export function DoughnutChart({
  data,
  title,
  centerText,
  centerLabel,
  showLegend = true,
  className,
  height = 300,
}: DoughnutChartProps) {
  const pieData = data.labels.map((label, i) => ({
    name: label,
    value: data.datasets[0]?.data[i] ?? 0,
  }));
  const colors = data.datasets[0]?.backgroundColor ?? chartColors.chart;

  return (
    <div className={cn('relative w-full', className)} style={{ height }}>
      {title && <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>}
      <ResponsiveContainer width="100%" height={title ? '90%' : '100%'}>
        <RechartsPie>
          <Pie
            data={pieData}
            cx="50%"
            cy="50%"
            innerRadius={centerText ? 62 : 0}
            outerRadius={92}
            dataKey="value"
            paddingAngle={2}
            stroke="#fff"
            strokeWidth={2}
            isAnimationActive
            animationDuration={700}
          >
            {pieData.map((_, i) => (
              <Cell key={i} fill={colors[i % colors.length] ?? chartColors.primary} />
            ))}
            {centerText && (
              <Label
                content={({ viewBox }) => {
                  // recharts hands a polar viewBox ({cx,cy,...}) when no `position`
                  // is set, or a cartesian one ({x,y,width,height}) otherwise.
                  // Support both so the text always lands in the donut hole.
                  const vb = (viewBox ?? {}) as {
                    cx?: number; cy?: number; x?: number; y?: number; width?: number; height?: number;
                  };
                  const cx = vb.cx ?? (vb.x ?? 0) + (vb.width ?? 0) / 2;
                  const cy = vb.cy ?? (vb.y ?? 0) + (vb.height ?? 0) / 2;
                  return (
                    <g>
                      <text x={cx} y={cy - 6} textAnchor="middle" dominantBaseline="middle" fontSize={22} fontWeight={700} fill="#111827">
                        {centerText}
                      </text>
                      {centerLabel && (
                        <text x={cx} y={cy + 16} textAnchor="middle" dominantBaseline="middle" fontSize={11} fontWeight={500} fill="#6b7280">
                          {centerLabel}
                        </text>
                      )}
                    </g>
                  );
                }}
              />
            )}
          </Pie>
          <Tooltip content={<ModernTooltip />} />
          {showLegend && <Legend content={<ModernLegend />} />}
        </RechartsPie>
      </ResponsiveContainer>
    </div>
  );
}

interface PieChartProps extends ChartProps {
  data: {
    labels: string[];
    datasets: Array<{ data: number[]; backgroundColor?: string[] }>;
  };
  title?: string;
  showLegend?: boolean;
}

export function PieChart({ data, title, showLegend = true, className, height = 300 }: PieChartProps) {
  return (
    <DoughnutChart
      data={data}
      {...(title ? { title } : {})}
      showLegend={showLegend}
      {...(className ? { className } : {})}
      height={height}
    />
  );
}

// ---------------------------------------------------------------------------
// Radial gauge (new) — single 0-100 metric as a circular gauge
// ---------------------------------------------------------------------------
interface RadialChartProps extends ChartProps {
  value: number; // 0 - 100
  label?: string;
  color?: string;
  suffix?: string;
}

export function RadialChart({ value, label, color, suffix = '%', className, height = 200 }: RadialChartProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const fill = color ?? (clamped >= 75 ? chartColors.success : clamped >= 50 ? chartColors.warning : chartColors.error);
  const data = [{ name: label ?? 'value', value: clamped, fill }];

  return (
    <div className={cn('relative w-full', className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <RechartsRadial
          innerRadius="70%"
          outerRadius="100%"
          data={data}
          startAngle={90}
          endAngle={-270}
          barSize={12}
        >
          <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
          <RadialBar background={{ fill: '#f1f5f9' }} dataKey="value" cornerRadius={12} angleAxisId={0} isAnimationActive animationDuration={800} />
        </RechartsRadial>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-2xl font-bold text-gray-900">
          {clamped.toLocaleString(undefined, { maximumFractionDigits: 1 })}
          <span className="text-sm">{suffix}</span>
        </div>
        {label && <div className="mt-0.5 text-xs font-medium text-gray-500">{label}</div>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Stats card (redesigned)
// ---------------------------------------------------------------------------
interface StatsCardProps {
  title: string;
  value: string | number;
  change?: { value: number; type: 'increase' | 'decrease'; period: string };
  icon?: React.ReactNode;
  className?: string;
  /** Optional accent color for the icon chip background gradient. */
  accent?: 'primary' | 'success' | 'warning' | 'error' | 'info';
  subtitle?: string;
}

const ACCENT_BG: Record<NonNullable<StatsCardProps['accent']>, string> = {
  primary: 'from-violet-500/15 to-violet-500/5 text-violet-600',
  success: 'from-emerald-500/15 to-emerald-500/5 text-emerald-600',
  warning: 'from-amber-500/15 to-amber-500/5 text-amber-600',
  error: 'from-red-500/15 to-red-500/5 text-red-600',
  info: 'from-sky-500/15 to-sky-500/5 text-sky-600',
};

export function StatsCard({ title, value, change, icon, className, accent = 'primary', subtitle }: StatsCardProps) {
  return (
    <div
      className={cn(
        'group rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md',
        className
      )}
    >
      <div className="flex items-start justify-between">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-gray-900">{value}</p>
          {subtitle && <p className="mt-0.5 text-xs text-gray-400">{subtitle}</p>}
          {change && (
            <div className="mt-2 flex items-center gap-1">
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-1.5 py-0.5 text-xs font-semibold',
                  change.type === 'increase' ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                )}
              >
                {change.type === 'increase' ? '▲' : '▼'} {Math.abs(change.value)}%
              </span>
              <span className="text-xs text-gray-400">{change.period}</span>
            </div>
          )}
        </div>
        {icon && (
          <div className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br', ACCENT_BG[accent])}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}

export function DashboardGrid({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4', className)}>
      {children}
    </div>
  );
}

export function ChartContainer({
  title,
  subtitle,
  children,
  className,
  actions,
}: {
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className={cn('rounded-2xl border border-gray-100 bg-white p-5 shadow-sm', className)}>
      {(title || actions) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            {title && <h3 className="text-base font-semibold text-gray-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
