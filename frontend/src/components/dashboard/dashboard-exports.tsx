'use client';

import dynamic from 'next/dynamic';
import { DashboardSkeleton } from '@/components/dashboard/dashboard-skeleton';

const loadingFallback = <DashboardSkeleton />;

export const VLEDashboard = dynamic(
  () => import('@/components/dashboard/vle-dashboard').then((m) => m.VLEDashboard),
  { loading: () => loadingFallback }
);

export const TahsildarDashboard = dynamic(
  () => import('@/components/dashboard/tahsildar-dashboard').then((m) => m.TahsildarDashboard),
  { loading: () => loadingFallback }
);

export const SDODashboard = dynamic(
  () => import('@/components/dashboard/sdo-dashboard').then((m) => m.SDODashboard),
  { loading: () => loadingFallback }
);

export const CollectorDashboard = dynamic(
  () => import('@/components/dashboard/collector-dashboard').then((m) => m.CollectorDashboard),
  { loading: () => loadingFallback }
);

export const AdminDashboard = dynamic(
  () => import('@/components/dashboard/admin-dashboard').then((m) => m.AdminDashboard),
  { loading: () => loadingFallback }
);
