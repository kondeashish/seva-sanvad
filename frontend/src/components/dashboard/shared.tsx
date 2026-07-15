'use client';

import * as React from 'react';
import { useMemo, useState } from 'react';
import { Star, Search, Loader2, MapPin, Phone, User, MessageSquare, ClipboardList, FileText, ArrowLeft } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { useQuery } from 'react-query';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { Input } from '@/components/ui/input';
import { useFeedbackList } from '@/hooks/use-feedback-list';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { StatsCard, DashboardGrid } from '@/components/ui/charts';
import { SkeletonTable, SkeletonStatCard } from '@/components/ui/skeletons';
import { PageHeader } from '@/components/ui/page-header';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { feedbackService } from '@/services/feedback-service';
import { formatDateTime } from '@/lib/utils';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/auth-context';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export interface FeedbackStatItem {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  change?: {
    value: number;
    type: 'increase' | 'decrease';
    period: string;
  };
}

export interface FeedbackRow {
  /** Human-readable reference shown in the UI (e.g. FB-2024-000001). */
  id: string;
  /** UUID primary key, used for API lookups. Falls back to id when absent. */
  uuid?: string;
  applicantName: string;
  mobile?: string;
  vle?: string;
  kioskId?: string;
  escalated?: boolean;
  rating?: number;
  status: string;
  agingDays?: number;
  village?: string;
  serviceName?: string;
  resolutionDays?: number;
}

export const MOCK_FEEDBACK_ROWS: FeedbackRow[] = [
  {
    id: 'FB001',
    applicantName: 'Gouri Deshmukh',
    mobile: '9326237715',
    vle: 'Ram Patil',
    kioskId: 'ASSK001',
    escalated: false,
    rating: 5,
    status: 'resolved',
  },
  {
    id: 'FB002',
    applicantName: 'Rajesh Kumar',
    mobile: '9876543210',
    vle: 'Sunita Sharma',
    kioskId: 'ASSK002',
    escalated: true,
    rating: 2,
    status: 'pending',
  },
  {
    id: 'FB003',
    applicantName: 'Meera Joshi',
    mobile: '9123456789',
    vle: 'Ram Patil',
    kioskId: 'ASSK001',
    escalated: false,
    rating: 4,
    status: 'in_progress',
  },
  {
    id: 'FB004',
    applicantName: 'Vikram Shinde',
    mobile: '9988776655',
    vle: 'Amit Kumar',
    kioskId: 'ASSK003',
    escalated: false,
    rating: 3,
    status: 'resolved',
  },
  {
    id: 'FB005',
    applicantName: 'Sneha More',
    mobile: '9765432109',
    vle: 'Sunita Sharma',
    kioskId: 'ASSK002',
    escalated: true,
    rating: 1,
    status: 'escalated',
  },
  {
    id: 'FB006',
    applicantName: 'Anil Wagh',
    mobile: '9012345678',
    vle: 'Ram Patil',
    kioskId: 'ASSK001',
    escalated: false,
    rating: 4,
    status: 'in_progress',
  },
  {
    id: 'FB007',
    applicantName: 'Kavita Nair',
    mobile: '8899776655',
    vle: 'Amit Kumar',
    kioskId: 'ASSK003',
    escalated: false,
    rating: 5,
    status: 'resolved',
  },
];

export function filterFeedbackRows(
  rows: FeedbackRow[],
  statusFilter: string,
  ratingFilter: string,
  vleFilter: string
): FeedbackRow[] {
  return rows.filter((row) => {
    if (statusFilter !== 'all' && row.status !== statusFilter) return false;
    if (ratingFilter !== 'all') {
      const minRating = parseInt(ratingFilter, 10);
      if (!row.rating || row.rating < minRating) return false;
    }
    if (vleFilter !== 'all' && row.vle !== vleFilter) return false;
    return true;
  });
}

export function getVleFilterOptions(
  rows: FeedbackRow[],
  allLabel: string
): { value: string; label: string }[] {
  const vles = [...new Set(rows.map((r) => r.vle).filter(Boolean))] as string[];
  return [{ value: 'all', label: allLabel }, ...vles.map((v) => ({ value: v, label: v }))];
}

export function DashboardStatsGrid({
  stats,
  loading = false,
}: {
  stats: FeedbackStatItem[];
  loading?: boolean;
}) {
  if (loading) {
    return (
      <DashboardGrid>
        {Array.from({ length: stats.length || 4 }).map((_, i) => (
          <SkeletonStatCard key={i} />
        ))}
      </DashboardGrid>
    );
  }

  return (
    <DashboardGrid>
      {stats.map((stat) => (
        <StatsCard
          key={stat.label}
          title={stat.label}
          value={stat.value}
          icon={stat.icon}
          {...(stat.change ? { change: stat.change } : {})}
        />
      ))}
    </DashboardGrid>
  );
}

export function DashboardFilters({
  statusFilter,
  ratingFilter,
  vleFilter,
  kioskFilter,
  villageFilter,
  serviceFilter,
  searchValue,
  onSearchChange,
  onStatusChange,
  onRatingChange,
  onVleChange,
  onKioskChange,
  onVillageChange,
  onServiceChange,
  statusOptions,
  ratingOptions,
  vleOptions,
  showExtended = false,
}: {
  statusFilter: string;
  ratingFilter: string;
  vleFilter: string;
  kioskFilter?: string;
  villageFilter?: string;
  serviceFilter?: string;
  searchValue?: string;
  onSearchChange?: (v: string) => void;
  onStatusChange: (v: string) => void;
  onRatingChange: (v: string) => void;
  onVleChange: (v: string) => void;
  onKioskChange?: (v: string) => void;
  onVillageChange?: (v: string) => void;
  onServiceChange?: (v: string) => void;
  statusOptions?: { value: string; label: string }[];
  ratingOptions?: { value: string; label: string }[];
  vleOptions?: { value: string; label: string }[];
  showExtended?: boolean;
}) {
  const t = useTranslations('dashboard.shared');

  const resolvedStatusOptions = statusOptions ?? [
    { value: 'all', label: t('allStatus') },
    { value: 'pending', label: t('pending') },
    { value: 'in_progress', label: t('inProgress') },
    { value: 'escalated', label: t('escalated') },
    { value: 'resolved', label: t('resolved') },
  ];

  const resolvedRatingOptions = ratingOptions ?? [
    { value: 'all', label: t('allRatings') },
    { value: '5', label: t('fiveStars') },
    { value: '4', label: t('fourPlusStars') },
  ];

  const resolvedVleOptions = vleOptions ?? [{ value: 'all', label: t('allVle') }];

  return (
    <div className="flex flex-col gap-3 rounded-lg border bg-card p-4">
      {onSearchChange && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder={t('searchFeedback')}
            value={searchValue ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Select value={statusFilter} onValueChange={onStatusChange}>
        <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('filterByStatus')}>
          <SelectValue placeholder={t('statusLabel')} />
        </SelectTrigger>
        <SelectContent>
          {resolvedStatusOptions.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={ratingFilter} onValueChange={onRatingChange}>
        <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('filterByRating')}>
          <SelectValue placeholder={t('rating')} />
        </SelectTrigger>
        <SelectContent>
          {resolvedRatingOptions.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select value={vleFilter} onValueChange={onVleChange}>
        <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('filterByVle')}>
          <SelectValue placeholder={t('vleLabel')} />
        </SelectTrigger>
        <SelectContent>
          {resolvedVleOptions.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {showExtended && onKioskChange && (
        <Input className="w-full sm:w-[160px]" placeholder={t('kioskId')} value={kioskFilter ?? ''} onChange={(e) => onKioskChange(e.target.value)} />
      )}
      {showExtended && onVillageChange && (
        <Input className="w-full sm:w-[160px]" placeholder={t('village')} value={villageFilter ?? ''} onChange={(e) => onVillageChange(e.target.value)} />
      )}
      {showExtended && onServiceChange && (
        <Input className="w-full sm:w-[160px]" placeholder={t('serviceName')} value={serviceFilter ?? ''} onChange={(e) => onServiceChange(e.target.value)} />
      )}
      </div>
    </div>
  );
}

/** Color-grades a star rating: 5=emerald, 4=lime, 3=amber, 2=orange, 1=red. */
function ratingColor(r?: number): string {
  if (!r) return 'text-muted-foreground';
  if (r >= 5) return 'fill-emerald-500 text-emerald-600';
  if (r === 4) return 'fill-lime-500 text-lime-600';
  if (r === 3) return 'fill-amber-400 text-amber-500';
  if (r === 2) return 'fill-orange-500 text-orange-600';
  return 'fill-red-500 text-red-600';
}

/** Renders a rating as a color-graded star + value. */
function RatingStars({ rating }: { rating?: number | undefined }) {
  if (!rating) return <>—</>;
  const color = ratingColor(rating);
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${color}`}>
      <Star className={`h-4 w-4 ${color}`} aria-hidden />
      {rating}
    </span>
  );
}

/** Uppercases a status and turns snake_case into spaced words: in_progress -> IN PROGRESS. */
function formatStatusLabel(status: string): string {
  return status.replace(/_/g, ' ').toUpperCase();
}

export function FeedbackDataTable({
  data,
  onViewDetails,
  onTakeAction,
  searchPlaceholder,
  showAging = false,
  hideCitizenPii = false,
}: {
  data: FeedbackRow[];
  onViewDetails?: (row: FeedbackRow) => void;
  onTakeAction?: (row: FeedbackRow) => void;
  searchPlaceholder?: string;
  showAging?: boolean;
  hideCitizenPii?: boolean;
}) {
  const t = useTranslations('dashboard.shared');
  const placeholder = searchPlaceholder ?? t('searchFeedback');

  const columns: DataTableColumn<FeedbackRow>[] = [
    {
      id: 'index',
      header: '#',
      accessor: (row) => {
        const idx = data.findIndex((r) => r.id === row.id);
        return idx >= 0 ? idx + 1 : '—';
      },
      className: 'w-12',
    },
    {
      id: 'name',
      header: hideCitizenPii ? t('feedbackId') : t('applicantName'),
      accessor: (row) => (hideCitizenPii ? row.id : row.applicantName),
      sortable: true,
    },
    ...(!hideCitizenPii
      ? [{
      id: 'mobile',
      header: t('mobileNumber'),
      accessor: (row: FeedbackRow) => row.mobile ?? '—',
    }]
      : []),
    {
      id: 'vle',
      header: t('vleLabel'),
      accessor: (row) => row.vle ?? '—',
    },
    {
      id: 'kiosk',
      header: t('kioskId'),
      accessor: (row) =>
        row.kioskId ? (
          <span className="inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-mono text-xs">
            {row.kioskId}
          </span>
        ) : (
          '—'
        ),
    },
    {
      id: 'rating',
      header: t('rating'),
      accessor: (row) => <RatingStars rating={row.rating} />,
    },
    ...(showAging ? [{
      id: 'aging',
      header: t('agingDays'),
      accessor: (row: FeedbackRow) => row.agingDays != null ? `${row.agingDays}d` : '—',
    }] : []),
    {
      id: 'status',
      header: t('statusLabel'),
      accessor: (row) => (
        <StatusBadge status={getStatusVariant(row.status)} label={formatStatusLabel(row.status)} />
      ),
    },
    {
      id: 'actions',
      header: t('action'),
      accessor: (row) => (
        <div className="flex justify-end gap-2">
          {onTakeAction && (row.rating ?? 5) <= 2 && row.status !== 'resolved' && (
            <Button variant="default" size="sm" onClick={() => onTakeAction(row)}>
              {t('takeAction')}
            </Button>
          )}
          {onViewDetails && (
            <Button variant="outline" size="sm" onClick={() => onViewDetails(row)}>
              {t('details')}
            </Button>
          )}
        </div>
      ),
      className: 'text-right',
    },
  ];

  // NOTE: search is handled by the parent's DashboardFilters bar, so we
  // intentionally do not pass searchFilter here (that would render a second,
  // duplicate search box inside the table).
  void placeholder;
  return (
    <DataTable
      columns={columns}
      data={data}
      getRowKey={(row) => row.uuid ?? row.id}
    />
  );
}

interface FeedbackDetail {
  feedback_id?: string;
  citizen_name?: string;
  citizen_mobile?: string;
  citizen_email?: string;
  rating?: number;
  status?: string;
  priority?: string;
  comments?: string;
  service_name?: string;
  has_availed_service?: boolean;
  submitted_at?: string;
  acknowledged_at?: string;
  resolved_at?: string;
  assk_center_name?: string;
  kiosk_id?: string;
  assk_address?: string;
  village_name?: string;
  taluka_name?: string;
  district_name?: string;
  assigned_to_name?: string;
  assigned_to_designation?: string;
  question_responses?: Array<{
    question_order?: number;
    question_en: string;
    question_mr?: string;
    question_type?: string;
    response_value?: string;
  }>;
  actions?: Array<{
    id: string;
    action_type?: string;
    title?: string;
    description?: string;
    status?: string;
    created_at?: string;
    created_by_name?: string;
    assigned_to_name?: string;
  }>;
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
}

function formatResponseValue(value?: string): string {
  if (value == null || value === '') return '—';
  const v = String(value).trim().toLowerCase();
  if (v === 'true' || v === 'yes') return 'Yes';
  if (v === 'false' || v === 'no') return 'No';
  return String(value);
}

/**
 * Presentational body for a single feedback's full details (fetches on mount).
 * Shared by both the modal (FeedbackDetailDialog) and the inline page (FeedbackDetailView).
 */
function FeedbackDetailBody({
  feedback,
  hideCitizenPii = false,
}: {
  feedback: FeedbackRow | null;
  hideCitizenPii?: boolean;
}) {
  const t = useTranslations('dashboard.shared');
  const tCommon = useTranslations('common');
  const locale = useLocale() as AppLocale;

  const lookupId = feedback?.uuid ?? feedback?.id;

  const { data: detail, isLoading } = useQuery(
    ['feedback-detail', lookupId],
    async () => {
      const res = await feedbackService.getById(lookupId!);
      if (!res.success) throw new Error('Failed to load feedback details');
      return res.data as FeedbackDetail;
    },
    { enabled: !!lookupId, staleTime: 30_000 }
  );

  const rating = detail?.rating ?? feedback?.rating;
  const status = detail?.status ?? feedback?.status ?? 'submitted';
  const responses = detail?.question_responses ?? [];
  const actions = detail?.actions ?? [];
  const location = [detail?.village_name, detail?.taluka_name, detail?.district_name]
    .filter(Boolean)
    .join(', ');

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {t('loading')}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Overview */}
      <section className="rounded-xl border bg-card p-4">
        <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900">
          <User className="h-4 w-4 text-primary" /> {t('feedbackDetails')}
        </h4>
        <dl className="grid grid-cols-1 gap-x-8 text-sm sm:grid-cols-2">
          {!hideCitizenPii && (
            <>
              <DetailRow label={t('applicantName')}>
                {detail?.citizen_name ?? feedback?.applicantName ?? '—'}
              </DetailRow>
              <DetailRow label={t('mobileNumber')}>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5 text-muted-foreground" />
                  {detail?.citizen_mobile ?? feedback?.mobile ?? '—'}
                </span>
              </DetailRow>
            </>
          )}
          <DetailRow label={t('vleLabel')}>{feedback?.vle ?? '—'}</DetailRow>
          <DetailRow label={t('kioskId')}>
            <span className="font-mono text-xs">{detail?.kiosk_id ?? feedback?.kioskId ?? '—'}</span>
          </DetailRow>
          <DetailRow label={t('serviceName')}>{detail?.service_name ?? feedback?.serviceName ?? '—'}</DetailRow>
          <DetailRow label={t('rating')}>
            <RatingStars rating={rating} />
          </DetailRow>
          <DetailRow label={t('statusLabel')}>
            <StatusBadge status={getStatusVariant(status)} label={formatStatusLabel(status)} />
          </DetailRow>
          <DetailRow label={t('escalatedLabel')}>
            {status === 'escalated' || feedback?.escalated ? tCommon('yes') : tCommon('no')}
          </DetailRow>
          {location && (
            <DetailRow label={t('locationLabel')}>
              <span className="inline-flex items-center gap-1 text-right">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                {location}
              </span>
            </DetailRow>
          )}
          {detail?.submitted_at && (
            <DetailRow label={t('submittedAt')}>{formatDateTime(detail.submitted_at)}</DetailRow>
          )}
          {detail?.resolved_at && (
            <DetailRow label={t('resolvedAt')}>{formatDateTime(detail.resolved_at)}</DetailRow>
          )}
        </dl>
      </section>

      {/* Citizen comments */}
      {detail?.comments && (
        <section className="rounded-xl border bg-card p-4">
          <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-900">
            <MessageSquare className="h-4 w-4 text-primary" /> {t('commentsLabel')}
          </h4>
          <p className="whitespace-pre-wrap text-sm text-gray-700">{detail.comments}</p>
        </section>
      )}

      {/* Questionnaire responses */}
      <section className="rounded-xl border bg-card p-4">
        <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900">
          <ClipboardList className="h-4 w-4 text-primary" /> {t('questionnaireResponses')}
        </h4>
        {responses.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('noResponses')}</p>
        ) : (
          <ol className="space-y-2.5">
            {responses.map((r, i) => (
              <li key={i} className="flex items-start justify-between gap-4 border-b border-dashed pb-2 last:border-0 last:pb-0">
                <span className="text-sm text-gray-700">
                  <span className="mr-1 font-medium text-gray-400">{r.question_order ?? i + 1}.</span>
                  {pickLocalized(locale, r.question_en, r.question_mr)}
                </span>
                <span className="shrink-0 rounded-md bg-primary/10 px-2 py-0.5 text-sm font-semibold text-primary">
                  {formatResponseValue(r.response_value)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Official actions */}
      {actions.length > 0 && (
        <section className="rounded-xl border bg-card p-4">
          <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-gray-900">
            <FileText className="h-4 w-4 text-primary" /> {t('officialActions')}
          </h4>
          <ul className="space-y-3">
            {actions.map((a) => (
              <li key={a.id} className="rounded-lg bg-muted/50 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-gray-900">{a.title ?? a.action_type ?? '—'}</span>
                  {a.created_at && (
                    <span className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</span>
                  )}
                </div>
                {a.description && <p className="mt-1 text-sm text-gray-700">{a.description}</p>}
                {(a.created_by_name || a.assigned_to_name) && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {a.created_by_name ?? a.assigned_to_name}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function FeedbackDetailDialog({
  feedback,
  open,
  onOpenChange,
  hideCitizenPii = false,
}: {
  feedback: FeedbackRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hideCitizenPii?: boolean;
}) {
  const t = useTranslations('dashboard.shared');
  const displayRef = feedback?.id ?? '—';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {t('feedbackDetails')}
            <span className="ml-1 rounded-md bg-muted px-2 py-0.5 font-mono text-sm font-normal text-muted-foreground">
              {displayRef}
            </span>
          </DialogTitle>
        </DialogHeader>
        <FeedbackDetailBody feedback={feedback} hideCitizenPii={hideCitizenPii} />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Full-page feedback detail view that replaces the list in-place, with a Back button.
 */
export function FeedbackDetailView({
  feedback,
  onBack,
  hideCitizenPii = false,
}: {
  feedback: FeedbackRow | null;
  onBack: () => void;
  hideCitizenPii?: boolean;
}) {
  const t = useTranslations('dashboard.shared');
  const tCommon = useTranslations('common');
  const displayRef = feedback?.id ?? '—';

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            {t('feedbackDetails')}
            <span className="ml-1 rounded-md bg-muted px-2 py-0.5 font-mono text-sm font-normal text-muted-foreground">
              {displayRef}
            </span>
          </CardTitle>
          <Button variant="outline" size="sm" onClick={onBack}>
            <ArrowLeft className="mr-2 h-4 w-4" /> {tCommon('back')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <FeedbackDetailBody feedback={feedback} hideCitizenPii={hideCitizenPii} />
      </CardContent>
    </Card>
  );
}

function FeedbackActionDialog({
  feedback,
  open,
  onOpenChange,
  onSuccess,
  currentUserId,
}: {
  feedback: FeedbackRow | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  currentUserId?: string;
}) {
  const t = useTranslations('dashboard.shared');
  const tCommon = useTranslations('common');
  const tv = useTranslations('validation');
  const [remarks, setRemarks] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!feedback) return;
    if (remarks.trim().length < 10) {
      setError(tv('remarksMin'));
      return;
    }
    if (file && file.type !== 'application/pdf') {
      setError(tv('pdfOnly'));
      return;
    }
    if (file && file.size > 10 * 1024 * 1024) {
      setError(tv('fileTooLarge'));
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await feedbackService.addAction(
        feedback.uuid ?? feedback.id,
        {
          action_type: 'resolution',
          title: 'Tahsildar action taken',
          description: remarks.trim(),
          remarks: remarks.trim(),
          status: 'resolved',
          assigned_to: currentUserId,
        },
        file ?? undefined
      );
      if (res.success) {
        toast.success('Action submitted successfully');
        setRemarks('');
        setFile(null);
        setError(null);
        onOpenChange(false);
        onSuccess?.();
      } else {
        toast.error('error' in res ? res.error?.message : 'Failed to submit action');
      }
    } catch {
      toast.error(tCommon('error'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('takeAction')}</DialogTitle>
        </DialogHeader>
        {feedback && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {t('feedbackId')}: <strong>{feedback.id}</strong> — {feedback.applicantName}
            </p>
            <div>
              <Label htmlFor="action-remarks">{t('remarks')}</Label>
              <Textarea
                id="action-remarks"
                value={remarks}
                onChange={(e) => { setRemarks(e.target.value); if (error) setError(null); }}
                placeholder={t('remarksPlaceholder')}
                maxLength={1000}
                rows={5}
                className="mt-1"
                error={!!error && remarks.trim().length < 10}
              />
              <p className="mt-1 text-xs text-muted-foreground">{remarks.length}/1000</p>
            </div>
            <div>
              <Label htmlFor="action-pdf">{t('uploadPdf')} ({tCommon('optional')})</Label>
              <Input
                id="action-pdf"
                type="file"
                accept="application/pdf"
                className="mt-1"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); if (error) setError(null); }}
              />
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>{tCommon('cancel')}</Button>
              <Button onClick={handleSubmit} disabled={submitting}>
                {submitting ? tCommon('loading') : t('submitAction')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function FeedbackManagementSection({
  data,
  title,
  icon,
  onViewDetails,
  useLiveData = false,
  ratingBand,
  ratingFilterMode = 'stars',
  showExtendedFilters = false,
  allowActions = false,
  hideCitizenPii = false,
  suppressDetailDialog = false,
}: {
  data?: FeedbackRow[];
  title?: string;
  icon?: React.ReactNode;
  onViewDetails?: (row: FeedbackRow) => void;
  useLiveData?: boolean;
  ratingBand?: 'low' | 'high';
  /** 'stars' = "5 Stars"/"4+ Stars" (default); 'bands' = "3-5"/"1-2"; 'lowIndividual' = separate "1"/"2"/"3" options. */
  ratingFilterMode?: 'stars' | 'bands' | 'lowIndividual';
  showExtendedFilters?: boolean;
  allowActions?: boolean;
  hideCitizenPii?: boolean;
  /** When true, "Details" only fires onViewDetails (parent renders the view); the internal modal is not used. */
  suppressDetailDialog?: boolean;
}) {
  const t = useTranslations('dashboard.shared');
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState('all');
  const [ratingFilter, setRatingFilter] = useState('all');
  const [vleFilter, setVleFilter] = useState('all');
  const [kioskFilter, setKioskFilter] = useState('');
  const [villageFilter, setVillageFilter] = useState('');
  const [serviceFilter, setServiceFilter] = useState('');
  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackRow | null>(null);
  const [actionFeedback, setActionFeedback] = useState<FeedbackRow | null>(null);
  const [staticSearch, setStaticSearch] = useState('');

  // Maps a rating filter selection to the API rating list.
  // Bands: 'high' -> [3,4,5], 'low' -> [1,2]. Stars: "4+" -> [4,5], "5" -> [5], else exact.
  const ratingToValues = (v: string): number[] | undefined => {
    if (v === 'all') return undefined;
    if (v === 'high') return [3, 4, 5];
    if (v === 'low') return [1, 2];
    if (v === '4') return [4, 5];
    return [parseInt(v, 10)];
  };

  const ratingOptions = ratingFilterMode === 'bands'
    ? [
        { value: 'all', label: t('allRatings') },
        { value: 'high', label: t('ratingHigh') },
        { value: 'low', label: t('ratingLow') },
      ]
    : ratingFilterMode === 'lowIndividual'
    ? [
        { value: 'all', label: t('allRatings') },
        { value: '1', label: '1' },
        { value: '2', label: '2' },
        { value: '3', label: '3' },
      ]
    : undefined;

  const initialRatingValues = ratingToValues(ratingFilter);
  const live = useFeedbackList({
    ...(ratingBand ? { rating_band: ratingBand } : {}),
    limit: 50,
    ...(statusFilter !== 'all' ? { status: [statusFilter] } : {}),
    ...(initialRatingValues ? { rating: initialRatingValues } : {}),
    ...(vleFilter !== 'all' ? { vle_name: vleFilter } : {}),
    ...(kioskFilter ? { kiosk_id: kioskFilter } : {}),
    ...(villageFilter ? { village_name: villageFilter } : {}),
    ...(serviceFilter ? { service_name: serviceFilter } : {}),
  });

  const staticData = data ?? MOCK_FEEDBACK_ROWS;
  const filteredStaticData = useMemo(() => {
    const byFilters = filterFeedbackRows(staticData, statusFilter, ratingFilter, vleFilter);
    const q = staticSearch.trim().toLowerCase();
    if (!q) return byFilters;
    return byFilters.filter(
      (row) =>
        row.applicantName.toLowerCase().includes(q) ||
        row.id.toLowerCase().includes(q) ||
        (row.mobile?.includes(q) ?? false) ||
        (row.vle?.toLowerCase().includes(q) ?? false) ||
        (row.kioskId?.toLowerCase().includes(q) ?? false)
    );
  }, [staticData, statusFilter, ratingFilter, vleFilter, staticSearch]);
  const displayData = useLiveData ? live.rows : filteredStaticData;

  const vleOptions = useMemo(
    () => getVleFilterOptions(useLiveData ? live.rows : staticData, t('allVle')),
    [useLiveData, live.rows, staticData, t]
  );

  const handleViewDetails = (row: FeedbackRow) => {
    if (!suppressDetailDialog) setSelectedFeedback(row);
    onViewDetails?.(row);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {icon}
            <span>{title ?? t('feedbackManagement')}</span>
            {useLiveData && live.isLoading && <span className="text-sm text-muted-foreground">({t('loading')})</span>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DashboardFilters
            statusFilter={statusFilter}
            ratingFilter={ratingFilter}
            vleFilter={vleFilter}
            kioskFilter={kioskFilter}
            villageFilter={villageFilter}
            serviceFilter={serviceFilter}
            searchValue={useLiveData ? live.search ?? '' : staticSearch}
            onSearchChange={useLiveData ? live.handleSearch : setStaticSearch}
            onStatusChange={(v) => { setStatusFilter(v); if (useLiveData) live.updateFilter('status', v !== 'all' ? [v] : undefined); }}
            onRatingChange={(v) => { setRatingFilter(v); if (useLiveData) live.updateFilter('rating', ratingToValues(v)); }}
            onVleChange={(v) => { setVleFilter(v); if (useLiveData) live.updateFilter('vle_name', v !== 'all' ? v : undefined); }}
            onKioskChange={(v) => { setKioskFilter(v); if (useLiveData) live.updateFilter('kiosk_id', v || undefined); }}
            onVillageChange={(v) => { setVillageFilter(v); if (useLiveData) live.updateFilter('village_name', v || undefined); }}
            onServiceChange={(v) => { setServiceFilter(v); if (useLiveData) live.updateFilter('service_name', v || undefined); }}
            vleOptions={vleOptions}
            {...(ratingOptions ? { ratingOptions } : {})}
            showExtended={showExtendedFilters}
          />
          {useLiveData && live.isLoading && displayData.length === 0 ? (
            <SkeletonTable rows={5} columns={6} />
          ) : (
            <FeedbackDataTable
              data={displayData}
              onViewDetails={handleViewDetails}
              showAging={showExtendedFilters}
              hideCitizenPii={hideCitizenPii}
              {...(allowActions ? { onTakeAction: (row: FeedbackRow) => setActionFeedback(row) } : {})}
            />
          )}
        </CardContent>
      </Card>
      {!suppressDetailDialog && (
        <FeedbackDetailDialog
          feedback={selectedFeedback}
          open={!!selectedFeedback}
          onOpenChange={(open) => !open && setSelectedFeedback(null)}
          hideCitizenPii={hideCitizenPii}
        />
      )}
      <FeedbackActionDialog
        feedback={actionFeedback}
        open={!!actionFeedback}
        onOpenChange={(open) => !open && setActionFeedback(null)}
        onSuccess={() => { if (useLiveData) void live.refetch(); }}
        {...(user?.id ? { currentUserId: user.id } : {})}
      />
    </>
  );
}

export { PageHeader };
