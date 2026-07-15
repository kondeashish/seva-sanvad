import { chartColors } from '@/components/ui/charts';

export interface TimeSeriesPoint {
  date: string;
  value: number;
  label?: string;
}

export function timeSeriesToLineChart(
  series: TimeSeriesPoint[] | undefined,
  label: string,
  color: string = chartColors.primary
) {
  const points = series ?? [];
  return {
    labels: points.map((p) => p.label ?? new Date(p.date).toLocaleDateString()),
    datasets: [
      {
        label,
        data: points.map((p) => p.value),
        borderColor: color,
        backgroundColor: `${color}20`,
        fill: true,
        tension: 0.4,
      },
    ],
  };
}

export function rowsToBarChart(
  rows: Array<Record<string, unknown>> | undefined,
  labelKey: string,
  valueKey: string,
  label: string,
  color: string = chartColors.primary
) {
  const data = rows ?? [];
  return {
    labels: data.map((r) => String(r[labelKey] ?? '')),
    datasets: [
      {
        label,
        data: data.map((r) => Number(r[valueKey] ?? 0)),
        backgroundColor: color,
      },
    ],
  };
}

export function distributionToDoughnut(
  distribution:
    | {
        labels: string[];
        datasets: Array<{ data: number[]; backgroundColor?: string[] }>;
      }
    | undefined,
  fallbackLabels: string[] = []
) {
  if (distribution?.labels?.length) {
    return {
      labels: distribution.labels,
      datasets: [
        {
          data: distribution.datasets[0]?.data ?? [],
          backgroundColor:
            distribution.datasets[0]?.backgroundColor ??
            chartColors.chart.slice(0, distribution.labels.length),
        },
      ],
    };
  }

  return {
    labels: fallbackLabels,
    datasets: [{ data: fallbackLabels.map(() => 0), backgroundColor: chartColors.chart }],
  };
}
