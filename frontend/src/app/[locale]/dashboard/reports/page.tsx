'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { StatsCard, DashboardGrid } from '@/components/ui/charts';
import { reportService, adminService, type ReportType, type ReportFormat } from '@/services/data-service';
import { UserRole } from '@seva-sanvad/shared';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import {
  Download,
  ChevronDown,
  FileText,
  FileSpreadsheet,
  FileType,
  ShieldCheck,
  BarChart3,
  ClipboardList,
  Loader2,
  MessageSquare,
  Clock,
  CheckCircle,
  Star,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type AnyRec = Record<string, any>;

const ALLOWED_ROLES: UserRole[] = [UserRole.COLLECTOR, UserRole.DY_COLLECTOR, UserRole.SDO, UserRole.ADMIN];

function normalizeRole(role: string): UserRole {
  return role.toUpperCase() as UserRole;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);
const num = (v: unknown) => Number(v) || 0;
const fmtRating = (v: unknown) => (v == null || v === '' ? '—' : Number(v).toFixed(1));

const KNOWN_STATUSES = ['submitted', 'acknowledged', 'in_progress', 'resolved', 'escalated', 'closed'];

const STATUS_PILL_STYLES: Record<string, string> = {
  submitted: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  acknowledged: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  in_progress: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  escalated: 'bg-red-50 text-red-700 ring-red-600/20',
  closed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

/** Renders a 1–5 rating as filled/empty stars. */
function RatingStars({ value }: { value: number }) {
  const n = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${n} / 5`} title={`${n} / 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn('h-4 w-4', i <= n ? 'fill-amber-400 text-amber-400' : 'fill-transparent text-muted-foreground/30')}
        />
      ))}
    </span>
  );
}

/** Renders a status as a coloured, capitalised pill. */
function StatusPill({ status, label }: { status: string; label: string }) {
  const cls = STATUS_PILL_STYLES[status.toLowerCase()] ?? 'bg-slate-100 text-slate-600 ring-slate-500/20';
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset', cls)}>
      {label}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Reusable per-report export menu (CSV / Excel / PDF)
// ---------------------------------------------------------------------------
function ExportMenu({
  type,
  busyFormat,
  onExport,
}: {
  type: ReportType;
  busyFormat: ReportFormat | null;
  onExport: (type: ReportType, format: ReportFormat) => void;
}) {
  const t = useTranslations('dashboard.reports');
  const busy = busyFormat !== null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          {t('export.button')}
          <ChevronDown className="ml-1 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => onExport(type, 'csv')}>
          <FileText className="mr-2 h-4 w-4" /> {t('export.csv')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport(type, 'xlsx')}>
          <FileSpreadsheet className="mr-2 h-4 w-4" /> {t('export.excel')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExport(type, 'pdf')}>
          <FileType className="mr-2 h-4 w-4" /> {t('export.pdf')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function ReportsPage() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.reports');

  const isAdmin = user ? normalizeRole(user.role) === UserRole.ADMIN : false;

  // ---- Filters ----
  const [dateFrom, setDateFrom] = useState(iso(new Date(Date.now() - 30 * 86400000)));
  const [dateTo, setDateTo] = useState(iso(new Date()));
  const [district, setDistrict] = useState('all');
  const [taluka, setTaluka] = useState('all');
  const [districts, setDistricts] = useState<AnyRec[]>([]);
  const [talukas, setTalukas] = useState<AnyRec[]>([]);

  // ---- Data ----
  const [analytics, setAnalytics] = useState<AnyRec | null>(null);
  const [sla, setSla] = useState<AnyRec | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<string | null>(null); // `${type}:${format}`

  const params = useMemo(() => {
    const p: Record<string, string> = {};
    if (dateFrom) p.date_from = dateFrom;
    if (dateTo) p.date_to = dateTo;
    if (isAdmin && district !== 'all') p.district_id = district;
    if (isAdmin && taluka !== 'all') p.taluka_id = taluka;
    return p;
  }, [dateFrom, dateTo, district, taluka, isAdmin]);

  // Auth + role guard
  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    if (user && !ALLOWED_ROLES.includes(normalizeRole(user.role))) {
      router.push('/dashboard');
    }
  }, [isAuthenticated, user, router]);

  // Admin: load districts once
  useEffect(() => {
    if (!isAdmin) return;
    adminService.listDistricts().then((res) => {
      if (res.success) setDistricts((res.data as AnyRec[]) ?? []);
    });
  }, [isAdmin]);

  // Admin: load talukas when district changes
  useEffect(() => {
    if (!isAdmin || district === 'all') {
      setTalukas([]);
      return;
    }
    adminService.listTalukas(district).then((res) => {
      if (res.success) setTalukas((res.data as AnyRec[]) ?? []);
    });
  }, [isAdmin, district]);

  // Load report data whenever filters change
  useEffect(() => {
    if (!isAuthenticated || !user || !ALLOWED_ROLES.includes(normalizeRole(user.role))) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [a, s] = await Promise.all([
        reportService.getAnalytics(params),
        reportService.getSlaCompliance(params),
      ]);
      if (cancelled) return;
      setAnalytics(a.success ? (a.data as AnyRec) : null);
      setSla(s.success ? (s.data as AnyRec) : null);
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [params, isAuthenticated, user]);

  const handleExport = async (type: ReportType, format: ReportFormat) => {
    const key = `${type}:${format}`;
    setExporting(key);
    const label = t(`export.${format === 'xlsx' ? 'excel' : format}`);
    const tid = toast.loading(t('export.preparing', { format: label }));
    const ok = await reportService.exportReport(type, format, params);
    if (ok) toast.success(t('export.success', { format: label }), { id: tid });
    else toast.error(t('export.failed'), { id: tid });
    setExporting(null);
  };

  const busyFor = (type: ReportType): ReportFormat | null => {
    if (!exporting) return null;
    const [t0, f0] = exporting.split(':');
    return t0 === type ? (f0 as ReportFormat) : null;
  };

  const summary = (analytics?.summary as AnyRec) ?? {};
  const byTaluka = (analytics?.by_taluka as AnyRec[]) ?? [];
  const byRating = (analytics?.by_rating as AnyRec[]) ?? [];
  const byStatus = (analytics?.by_status as AnyRec[]) ?? [];

  const statusLabel = (s: string) => {
    const key = s.toLowerCase();
    return KNOWN_STATUSES.includes(key)
      ? t(`status.${key}`)
      : key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <DashboardLayout title={t('title')} subtitle={t('subtitle')}>
      {/* Parameter bar */}
      <Card className="mb-6">
        <CardContent className="flex flex-wrap items-end gap-3 p-4">
          <div>
            <Label className="text-xs text-muted-foreground">{t('params.from')}</Label>
            <Input type="date" value={dateFrom} max={dateTo} onChange={(e) => setDateFrom(e.target.value)} className="mt-1 w-40" />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground">{t('params.to')}</Label>
            <Input type="date" value={dateTo} min={dateFrom} onChange={(e) => setDateTo(e.target.value)} className="mt-1 w-40" />
          </div>
          {isAdmin && (
            <>
              <div>
                <Label className="text-xs text-muted-foreground">{t('params.district')}</Label>
                <Select value={district} onValueChange={(v) => { setDistrict(v); setTaluka('all'); }}>
                  <SelectTrigger className="mt-1 w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('params.allDistricts')}</SelectItem>
                    {districts.map((d) => (
                      <SelectItem key={d.id} value={d.id}>{pickLocalized(locale, d.name, d.name_mr)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('params.taluka')}</Label>
                <Select value={taluka} onValueChange={setTaluka} disabled={district === 'all'}>
                  <SelectTrigger className="mt-1 w-44"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('params.allTalukas')}</SelectItem>
                    {talukas.map((tk) => (
                      <SelectItem key={tk.id} value={tk.id}>{pickLocalized(locale, tk.name, tk.name_mr)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}
          {loading && <Loader2 className="mb-2 h-4 w-4 animate-spin text-muted-foreground" />}
        </CardContent>
      </Card>

      <div className="space-y-6">
        {/* SLA Compliance Report */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                {t('sla.title')}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{t('sla.description')}</p>
            </div>
            <ExportMenu type="sla" busyFormat={busyFor('sla')} onExport={handleExport} />
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              <Metric label={t('sla.complianceRate')} value={sla ? `${num(sla.compliance_rate)}%` : '—'} highlight />
              <Metric label={t('sla.withinSla')} value={sla ? num(sla.within_sla) : '—'} />
              <Metric label={t('sla.overdue')} value={sla ? num(sla.overdue) : '—'} tone="danger" />
              <Metric label={t('sla.breached')} value={sla ? num(sla.breached) : '—'} tone="danger" />
              <Metric label={t('sla.total')} value={sla ? num(sla.total_low_rating) : '—'} />
            </div>
          </CardContent>
        </Card>

        {/* Performance Summary Report */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                {t('performance.title')}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{t('performance.description')}</p>
            </div>
            <ExportMenu type="performance" busyFormat={busyFor('performance')} onExport={handleExport} />
          </CardHeader>
          <CardContent className="space-y-6">
            <DashboardGrid>
              <StatsCard title={t('performance.total')} value={num(summary.total).toLocaleString()} accent="primary" icon={<MessageSquare className="h-5 w-5" />} />
              <StatsCard title={t('performance.avgRating')} value={fmtRating(summary.avg_rating)} accent="info" icon={<Star className="h-5 w-5" />} />
              <StatsCard title={t('performance.pending')} value={num(summary.pending).toLocaleString()} accent="warning" icon={<Clock className="h-5 w-5" />} />
              <StatsCard title={t('performance.resolved')} value={num(summary.resolved).toLocaleString()} accent="success" icon={<CheckCircle className="h-5 w-5" />} />
            </DashboardGrid>

            <div>
              <h3 className="mb-2 text-sm font-semibold text-foreground">{t('performance.byTaluka')}</h3>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('performance.colTaluka')}</TableHead>
                      <TableHead className="text-right">{t('performance.colCount')}</TableHead>
                      <TableHead className="text-right">{t('performance.colAvg')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {byTaluka.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">{t('noData')}</TableCell>
                      </TableRow>
                    ) : (
                      byTaluka.map((r, i) => (
                        <TableRow key={i}>
                          <TableCell className="font-medium">{r.taluka ?? '—'}</TableCell>
                          <TableCell className="text-right">{num(r.count).toLocaleString()}</TableCell>
                          <TableCell className="text-right">{fmtRating(r.avg_rating)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <BreakdownTable
                title={t('performance.byRating')}
                keyLabel={t('performance.colRating')}
                valueLabel={t('performance.count')}
                rows={byRating}
                keyField="rating"
                emptyLabel={t('noData')}
                renderKey={(v) => <RatingStars value={Number(v)} />}
              />
              <BreakdownTable
                title={t('performance.byStatus')}
                keyLabel={t('performance.colStatus')}
                valueLabel={t('performance.count')}
                rows={byStatus}
                keyField="status"
                emptyLabel={t('noData')}
                renderKey={(v) => <StatusPill status={String(v)} label={statusLabel(String(v))} />}
              />
            </div>
          </CardContent>
        </Card>

        {/* Feedback Data Export */}
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
            <div>
              <CardTitle className="flex items-center gap-2">
                <ClipboardList className="h-5 w-5 text-primary" />
                {t('feedback.title')}
              </CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{t('feedback.description')}</p>
            </div>
            <ExportMenu type="feedback" busyFormat={busyFor('feedback')} onExport={handleExport} />
          </CardHeader>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function Metric({ label, value, tone, highlight }: { label: string; value: React.ReactNode; tone?: 'danger'; highlight?: boolean }) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p
        className={
          'mt-1 text-xl font-bold ' +
          (tone === 'danger' ? 'text-red-600' : highlight ? 'text-primary' : 'text-foreground')
        }
      >
        {value}
      </p>
    </div>
  );
}

function BreakdownTable({
  title,
  keyLabel,
  valueLabel,
  rows,
  keyField,
  emptyLabel,
  renderKey,
}: {
  title: string;
  keyLabel: string;
  valueLabel: string;
  rows: AnyRec[];
  keyField: string;
  emptyLabel: string;
  renderKey?: (value: unknown) => React.ReactNode;
}) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{keyLabel}</TableHead>
              <TableHead className="text-right">{valueLabel}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={2} className="h-20 text-center text-muted-foreground">{emptyLabel}</TableCell>
              </TableRow>
            ) : (
              rows.map((r, i) => (
                <TableRow key={i}>
                  <TableCell className="font-medium">
                    {renderKey ? renderKey(r[keyField]) : String(r[keyField] ?? '—')}
                  </TableCell>
                  <TableCell className="text-right">{(Number(r.count) || 0).toLocaleString()}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
