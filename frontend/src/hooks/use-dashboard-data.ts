'use client';

import { useQuery } from 'react-query';
import { dashboardService } from '@/services/data-service';

export function useDashboardData(params?: Record<string, string>) {
  return useQuery(
    ['dashboard', params],
    async () => {
      const res = await dashboardService.getDashboard();
      if (!res.success) throw new Error('Failed to load dashboard');
      const payload = res.data as Record<string, unknown>;
      return (payload.dashboard ?? payload) as Record<string, unknown>;
    },
    { staleTime: 60_000 }
  );
}

export function useDashboardStats(params?: Record<string, string>) {
  return useQuery(
    ['dashboard-stats', params],
    async () => {
      const res = await dashboardService.getChartStats(params);
      if (!res.success) throw new Error('Failed to load stats');
      return res.data as Record<string, unknown>;
    },
    { staleTime: 60_000 }
  );
}
