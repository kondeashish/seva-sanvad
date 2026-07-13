'use client';

import { useState, useCallback } from 'react';
import { useQuery } from 'react-query';
import { useDebouncedCallback } from 'use-debounce';
import { feedbackService, type FeedbackFilters } from '@/services/feedback-service';
import type { FeedbackRow } from '@/components/dashboard/shared';

function mapApiToRow(item: Record<string, unknown>): FeedbackRow {
  const row: FeedbackRow = {
    // UUID primary key — used for API calls (getById, addAction)
    uuid: String(item.id || item.feedback_id),
    // Human-readable reference (e.g. FB-2024-000001) — shown in the UI
    id: String(item.feedback_id || item.id),
    applicantName: String(item.citizen_name || ''),
    status: String(item.status || 'submitted'),
    escalated: item.status === 'escalated',
  };
  if (item.citizen_mobile) row.mobile = String(item.citizen_mobile);
  if (item.vle_name) row.vle = String(item.vle_name);
  if (item.kiosk_id) row.kioskId = String(item.kiosk_id);
  if (item.rating != null) row.rating = Number(item.rating);
  if (item.aging_days != null) row.agingDays = Number(item.aging_days);
  if (item.village_name) row.village = String(item.village_name);
  if (item.service_name) row.serviceName = String(item.service_name);
  if (item.resolution_days != null) row.resolutionDays = Number(item.resolution_days);
  return row;
}

export function useFeedbackList(initialFilters: FeedbackFilters = {}) {
  const [filters, setFilters] = useState<FeedbackFilters>(initialFilters);
  const [search, setSearch] = useState('');

  const debouncedSearch = useDebouncedCallback((value: string) => {
    setFilters((prev) => {
      const next = { ...prev, page: 1 };
      if (value) next.search_query = value;
      else delete next.search_query;
      return next;
    });
  }, 400);

  const { data, isLoading, error, refetch } = useQuery(
    ['feedback-list', filters],
    async () => {
      const response = await feedbackService.list(filters);
      if (!response.success) throw new Error('Failed to load feedback');
      return {
        rows: (response.data as Record<string, unknown>[]).map(mapApiToRow),
        pagination: response.pagination,
      };
    },
    { keepPreviousData: true }
  );

  const updateFilter = useCallback((key: keyof FeedbackFilters, value: unknown) => {
    setFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  }, []);

  const handleSearch = useCallback((value: string) => {
    setSearch(value);
    debouncedSearch(value);
  }, [debouncedSearch]);

  return {
    rows: data?.rows ?? [],
    pagination: data?.pagination,
    isLoading,
    error,
    refetch,
    filters,
    search,
    updateFilter,
    handleSearch,
    setPage: (page: number) => setFilters((prev) => ({ ...prev, page })),
  };
}
