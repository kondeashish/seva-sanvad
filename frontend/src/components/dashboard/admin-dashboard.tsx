'use client';

import React, { useMemo, useState } from 'react';
import {
  Shield,
  Users,
  Database,
  Activity,
  Settings,
  Lock,
  UserPlus,
  Eye,
  Edit,
  Download,
  Upload,
  Monitor,
  Zap,
  FileText,
  Globe,
  Search,
  Filter,
  MoreVertical,
  MessageSquare,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  Clock,
  CheckCircle,
  AlertTriangle,
  Star,
  Server,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DataTable, type DataTableColumn } from '@/components/ui/data-table';
import { DashboardLayout } from './dashboard-layout';
import { FeedbackManagementSection, FeedbackDetailView, type FeedbackRow } from './shared';
import {
  StatsCard,
  DashboardGrid,
  BarChart,
  DoughnutChart,
  AreaChart,
  ComposedChart,
  RadialChart,
  ChartContainer,
  chartColors,
} from '@/components/ui/charts';
import { useTranslations, useLocale } from 'next-intl';
import { useAuth } from '@/contexts/auth-context';
import { adminService, userManagementService } from '@/services/data-service';
import { feedbackService } from '@/services/feedback-service';
import { useDashboardData, useDashboardStats } from '@/hooks/use-dashboard-data';
import { useQuery } from 'react-query';
import { useDebouncedCallback } from 'use-debounce';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { formatDateTime } from '@/lib/utils';
import { toast } from 'sonner';

// ---------------------------------------------------------------------------
// Types & helpers
// ---------------------------------------------------------------------------
type UserRow = Record<string, any>;
type AnyRec = Record<string, any>;

const ROLE_OPTIONS = ['VLE', 'TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR', 'ADMIN'] as const;

const emptyChart = { labels: [] as string[], datasets: [] as any[] };

function chartFrom(raw: AnyRec | undefined): { labels: string[]; datasets: any[] } {
  const cd = (raw as AnyRec)?.chart_data;
  if (cd && Array.isArray(cd.labels)) return cd as { labels: string[]; datasets: any[] };
  return emptyChart;
}

function timeSeriesToArea(series: AnyRec[] | undefined, label: string, color: string) {
  const arr = Array.isArray(series) ? series : [];
  return {
    labels: arr.map((d) => d.label ?? new Date(d.date).toLocaleDateString()),
    datasets: [{ label, data: arr.map((d) => Number(d.value) || 0), borderColor: color }],
  };
}

function initials(name?: string): string {
  if (!name) return '?';
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function fmt(value: unknown, fallback = '—'): string {
  if (value == null || value === '') return fallback;
  return String(value);
}

function csvCell(value: unknown): string {
  const s = value == null ? '' : String(value);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function downloadFile(content: string, filename: string, type = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const ROLE_BADGE_VARIANTS: Record<string, 'destructive' | 'secondary' | 'outline' | 'default'> = {
  ADMIN: 'destructive',
  COLLECTOR: 'secondary',
  DY_COLLECTOR: 'secondary',
  SDO: 'secondary',
  TAHSILDAR: 'outline',
  VLE: 'outline',
};

function RoleBadge({ role }: { role: string }) {
  const tRoles = useTranslations('roles');
  const label = ROLE_OPTIONS.includes(role as (typeof ROLE_OPTIONS)[number]) ? tRoles(role) : role;
  return <Badge variant={ROLE_BADGE_VARIANTS[role] ?? 'default'}>{label}</Badge>;
}

// ---------------------------------------------------------------------------
// User dialogs
// ---------------------------------------------------------------------------
function AddUserDialog({
  open,
  onOpenChange,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  const tRoles = useTranslations('roles');
  const [form, setForm] = useState({ name: '', email: '', mobile: '', role: 'VLE', password: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const reset = () => {
    setForm({ name: '', email: '', mobile: '', role: 'VLE', password: '' });
    setError(null);
  };

  const submit = async () => {
    if (form.name.trim().length < 2) return setError(t('addUserDialog.errNameMin'));
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email)) return setError(t('addUserDialog.errEmail'));
    if (!/^[0-9]{10}$/.test(form.mobile)) return setError(t('addUserDialog.errMobile'));
    if (form.password && form.password.length < 8)
      return setError(t('addUserDialog.errPassword'));
    setError(null);
    setSubmitting(true);
    try {
      const payload: AnyRec = {
        name: form.name.trim(),
        email: form.email.trim(),
        mobile: form.mobile.trim(),
        role: form.role,
      };
      if (form.password) payload.password = form.password;
      const res = await userManagementService.createUser(payload);
      if (res.success) {
        toast.success(t('addUserDialog.created'));
        reset();
        onOpenChange(false);
        onSuccess();
      } else {
        toast.error(('error' in res && res.error?.message) || t('addUserDialog.createFailed'));
      }
    } catch {
      toast.error(t('addUserDialog.createFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" /> {t('addUserDialog.title')}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="au-name">{t('addUserDialog.fullName')}</Label>
              <Input id="au-name" value={form.name} onChange={(e) => set('name', e.target.value)} className="mt-1" placeholder={t('addUserDialog.namePlaceholder')} />
            </div>
            <div>
              <Label htmlFor="au-mobile">{t('addUserDialog.mobile')}</Label>
              <Input id="au-mobile" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} className="mt-1" placeholder={t('addUserDialog.mobilePlaceholder')} maxLength={10} />
            </div>
          </div>
          <div>
            <Label htmlFor="au-email">{t('addUserDialog.email')}</Label>
            <Input id="au-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} className="mt-1" placeholder={t('addUserDialog.emailPlaceholder')} />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="au-role">{t('addUserDialog.role')}</Label>
              <Select value={form.role} onValueChange={(v) => set('role', v)}>
                <SelectTrigger id="au-role" className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map((r) => (
                    <SelectItem key={r} value={r}>{tRoles(r)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="au-pass">{t('addUserDialog.password')}</Label>
              <Input id="au-pass" type="password" value={form.password} onChange={(e) => set('password', e.target.value)} className="mt-1" placeholder={t('addUserDialog.passwordPlaceholder')} />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {t('addUserDialog.passwordHint')}
          </p>
          {error && <p className="text-sm font-medium text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{tc('cancel')}</Button>
            <Button onClick={submit} disabled={submitting}>
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}
              {t('addUserDialog.create')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function ViewUserDialog({ user, open, onOpenChange }: { user: UserRow | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" /> {t('viewUserDialog.title')}
          </DialogTitle>
        </DialogHeader>
        {user && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-base font-semibold text-primary">
                {initials(user.name)}
              </div>
              <div>
                <p className="font-semibold text-gray-900">{fmt(user.name)}</p>
                <p className="text-sm text-muted-foreground">{fmt(user.email)}</p>
              </div>
            </div>
            <dl className="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              {[
                [t('viewUserDialog.role'), user.role],
                [t('viewUserDialog.status'), user.status],
                [t('viewUserDialog.mobile'), user.mobile],
                [t('viewUserDialog.district'), user.district_name],
                [t('viewUserDialog.taluka'), user.taluka_name],
                [t('viewUserDialog.designation'), user.designation],
                [t('viewUserDialog.loginCount'), user.login_count],
                [t('viewUserDialog.lastLogin'), user.last_login_at ? formatDateTime(user.last_login_at) : '—'],
                [t('viewUserDialog.created'), user.created_at ? formatDateTime(user.created_at) : '—'],
                [t('viewUserDialog.emailVerified'), user.is_email_verified ? tc('yes') : tc('no')],
              ].map(([label, value]) => (
                <div key={label as string} className="flex justify-between gap-4 border-b border-dashed py-1.5">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium">{fmt(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditUserDialog({
  user,
  open,
  onOpenChange,
  onSuccess,
}: {
  user: UserRow | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onSuccess: () => void;
}) {
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  const tRoles = useTranslations('roles');
  const [form, setForm] = useState({ name: '', email: '', mobile: '', role: 'VLE', status: 'active' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (user) {
      setForm({
        name: user.name ?? '',
        email: user.email ?? '',
        mobile: user.mobile ?? '',
        role: user.role ?? 'VLE',
        status: user.status ?? 'active',
      });
      setError(null);
    }
  }, [user]);

  const set = (k: string, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!user) return;
    if (form.name.trim().length < 2) return setError(t('editUserDialog.errNameMin'));
    setError(null);
    setSubmitting(true);
    try {
      const res = await userManagementService.updateUser(user.id, {
        name: form.name.trim(),
        mobile: form.mobile.trim(),
        role: form.role,
        status: form.status,
      });
      if (res.success) {
        toast.success(t('editUserDialog.updated'));
        onOpenChange(false);
        onSuccess();
      } else {
        toast.error(('error' in res && res.error?.message) || t('editUserDialog.updateFailed'));
      }
    } catch {
      toast.error(t('editUserDialog.updateFailed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit className="h-5 w-5 text-primary" /> {t('editUserDialog.title')}
          </DialogTitle>
        </DialogHeader>
        {user && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="eu-name">{t('addUserDialog.fullName')}</Label>
                <Input id="eu-name" value={form.name} onChange={(e) => set('name', e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="eu-mobile">{t('addUserDialog.mobile')}</Label>
                <Input id="eu-mobile" value={form.mobile} onChange={(e) => set('mobile', e.target.value)} className="mt-1" maxLength={10} />
              </div>
            </div>
            <div>
              <Label htmlFor="eu-email">{t('addUserDialog.email')}</Label>
              <Input id="eu-email" value={form.email} disabled className="mt-1 opacity-70" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="eu-role">{t('addUserDialog.role')}</Label>
                <Select value={form.role} onValueChange={(v) => set('role', v)}>
                  <SelectTrigger id="eu-role" className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLE_OPTIONS.map((r) => <SelectItem key={r} value={r}>{tRoles(r)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="eu-status">{t('viewUserDialog.status')}</Label>
                <Select value={form.status} onValueChange={(v) => set('status', v)}>
                  <SelectTrigger id="eu-status" className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">{t('userStatus.active')}</SelectItem>
                    <SelectItem value="inactive">{t('userStatus.inactive')}</SelectItem>
                    <SelectItem value="suspended">{t('userStatus.suspended')}</SelectItem>
                    <SelectItem value="pending">{t('userStatus.pending')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {error && <p className="text-sm font-medium text-destructive">{error}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>{tc('cancel')}</Button>
              <Button onClick={submit} disabled={submitting}>
                {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle className="mr-2 h-4 w-4" />}
                {t('editUserDialog.save')}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Generic / settings dialogs
// ---------------------------------------------------------------------------
function InfoDialog({
  open,
  onOpenChange,
  title,
  icon,
  rows,
  footer,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  icon: React.ReactNode;
  rows: Array<[string, React.ReactNode]>;
  footer?: React.ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">{icon}{title}</DialogTitle>
        </DialogHeader>
        <dl className="space-y-1 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-4 border-b border-dashed py-2 last:border-0">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {footer && <div className="mt-2 flex justify-end gap-2">{footer}</div>}
      </DialogContent>
    </Dialog>
  );
}

function SystemLogsDialog({ open, onOpenChange, activity }: { open: boolean; onOpenChange: (o: boolean) => void; activity: UserRow[] }) {
  const t = useTranslations('dashboard.admin');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[80vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> {t('systemLogs.title')}
          </DialogTitle>
        </DialogHeader>
        {activity.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground">{t('systemLogs.empty')}</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/60 text-left">
                  <th className="px-3 py-2 font-medium text-gray-600">{t('systemLogs.colUser')}</th>
                  <th className="px-3 py-2 font-medium text-gray-600">{t('systemLogs.colRole')}</th>
                  <th className="px-3 py-2 font-medium text-gray-600">{t('systemLogs.colActions')}</th>
                  <th className="px-3 py-2 font-medium text-gray-600">{t('systemLogs.colLastLogin')}</th>
                </tr>
              </thead>
              <tbody>
                {activity.map((u, i) => (
                  <tr key={u.id ?? i} className="border-t">
                    <td className="px-3 py-2">
                      <div className="font-medium text-gray-900">{fmt(u.name)}</div>
                      <div className="text-xs text-muted-foreground">{fmt(u.email)}</div>
                    </td>
                    <td className="px-3 py-2"><RoleBadge role={u.role} /></td>
                    <td className="px-3 py-2 font-semibold">{fmt(u.recent_actions ?? u.login_count ?? 0)}</td>
                    <td className="px-3 py-2 text-muted-foreground">{u.last_login_at ? formatDateTime(u.last_login_at) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SecurityAuditDialog({
  open,
  onOpenChange,
  security,
  health,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  security: AnyRec;
  health: AnyRec;
}) {
  const t = useTranslations('dashboard.admin');
  const score = Number(security.security_score ?? 0);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> {t('securityAudit.title')}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center justify-center">
            <RadialChart value={score} label={t('securityAudit.score')} height={170} color={chartColors.success} />
          </div>
          <dl className="space-y-1 text-sm">
            {[
              [t('securityAudit.failedAccounts'), health.security_alerts ?? security.failed_login_attempts ?? 0],
              [t('securityAudit.suspicious'), security.suspicious_activities ?? 0],
              [t('securityAudit.blocked'), security.blocked_requests ?? 0],
              [t('securityAudit.criticalUnresolved'), health.critical_feedback ?? 0],
              [t('securityAudit.overdue24h'), health.overdue_feedback ?? 0],
            ].map(([label, value]) => (
              <div key={label as string} className="flex justify-between border-b border-dashed py-2 last:border-0">
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-semibold">{fmt(value)}</dd>
              </div>
            ))}
          </dl>
          <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">
            {score >= 90 ? t('securityAudit.excellent') : t('securityAudit.review')}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function BackupDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  const [running, setRunning] = useState(false);
  const run = async () => {
    setRunning(true);
    const id = toast.loading(t('backupDialog.running'));
    try {
      const ok = await adminService.downloadBackup();
      if (ok) {
        toast.success(t('backupDialog.downloaded'), { id });
        onOpenChange(false);
      } else {
        toast.error(t('backupDialog.failed'), { id });
      }
    } catch {
      toast.error(t('backupDialog.failed'), { id });
    } finally {
      setRunning(false);
    }
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Download className="h-5 w-5 text-primary" /> {t('backupDialog.title')}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">{t('backupDialog.info')}</p>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between border-b border-dashed py-2">
              <dt className="text-muted-foreground">{t('backupDialog.lastBackup')}</dt>
              <dd className="font-medium">{t('backupDialog.lastBackupValue')}</dd>
            </div>
            <div className="flex justify-between border-b border-dashed py-2">
              <dt className="text-muted-foreground">{t('backupDialog.backupType')}</dt>
              <dd className="font-medium">{t('backupDialog.fullType')}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">{t('backupDialog.status')}</dt>
              <dd><Badge variant="success">{t('backupDialog.healthy')}</Badge></dd>
            </div>
          </dl>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{tc('close')}</Button>
            <Button onClick={run} disabled={running}>
              {running ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              {t('backupDialog.initiate')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EmergencyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <AlertTriangle className="h-5 w-5" /> {t('emergencyDialog.title')}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {t('emergencyDialog.warning')}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{tc('cancel')}</Button>
            <Button
              variant="destructive"
              onClick={() => {
                toast.error(t('emergencyDialog.activated'));
                onOpenChange(false);
              }}
            >
              <Zap className="mr-2 h-4 w-4" /> {t('emergencyDialog.activate')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------
export function AdminDashboard() {
  const { user } = useAuth();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('dashboard.admin');
  const tc = useTranslations('common');
  const tRoles = useTranslations('roles');

  const [activeTab, setActiveTab] = useState('overview');
  // Feedback tab: when set, the in-tab detail page replaces the list+filters.
  const [feedbackDetail, setFeedbackDetail] = useState<FeedbackRow | null>(null);

  // Top-level overview stats (real)
  const { data: overview } = useQuery('admin-overview', async () => {
    const res = await adminService.getOverview();
    if (!res.success) throw new Error('Failed');
    return res.data as Record<string, number>;
  });

  // Full admin dashboard payload (real)
  const { data: dashboardData, isLoading: dashLoading } = useDashboardData();
  const dash = (dashboardData as AnyRec) ?? {};
  const systemHealth: AnyRec = useMemo(() => dash.system_health ?? {}, [dash.system_health]);
  const perfMetrics: AnyRec = dash.performance_metrics ?? {};
  const securityMetrics: AnyRec = dash.security_metrics ?? {};
  const systemOverview: AnyRec = dash.system_overview ?? {};
  const userActivity: UserRow[] = Array.isArray(dash.user_activity) ? dash.user_activity : [];

  // Chart stats (real)
  const { data: trendsRaw } = useDashboardStats({ type: 'feedback_trends', period: 'monthly' });
  const { data: statusRaw } = useDashboardStats({ type: 'status_distribution' });

  const totalUsers = overview?.total_users ?? systemOverview.total_users ?? 0;
  const totalFeedback = overview?.total_feedback ?? systemOverview.total_feedback ?? 0;

  // Dialog state (hoisted so quick-actions + header can open them)
  const [showAddUser, setShowAddUser] = useState(false);
  const [viewUser, setViewUser] = useState<UserRow | null>(null);
  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [showSystemLogs, setShowSystemLogs] = useState(false);
  const [showSecurityAudit, setShowSecurityAudit] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showEmergency, setShowEmergency] = useState(false);
  const [settingsDialog, setSettingsDialog] = useState<null | 'general' | 'security' | 'database' | 'api' | 'update'>(null);

  // ---- Users tab ----
  const PAGE_SIZE = 10;
  const [usersPage, setUsersPage] = useState(1);
  const [usersSearchInput, setUsersSearchInput] = useState('');
  const [usersSearch, setUsersSearch] = useState('');
  const [usersRole, setUsersRole] = useState('all');
  const [usersStatus, setUsersStatus] = useState('all');

  const debouncedUserSearch = useDebouncedCallback((v: string) => {
    setUsersSearch(v);
    setUsersPage(1);
  }, 400);

  const {
    data: usersData,
    isLoading: usersLoading,
    refetch: refetchUsers,
  } = useQuery(
    ['admin-users', usersPage, usersSearch, usersRole, usersStatus],
    async () => {
      const params: Record<string, string> = { page: String(usersPage), limit: '10' };
      if (usersSearch) params.search = usersSearch;
      if (usersRole !== 'all') params.role = usersRole;
      if (usersStatus !== 'all') params.status = usersStatus;
      const res = await userManagementService.listUsers(params);
      if (!res.success) throw new Error('Failed to load users');
      return { rows: (res.data as UserRow[]) ?? [], pagination: res.pagination as AnyRec };
    },
    { keepPreviousData: true }
  );

  const users = usersData?.rows ?? [];
  const usersPagination = usersData?.pagination;

  const toggleUserStatus = async (u: UserRow) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    try {
      const res = await userManagementService.updateUser(u.id, { status: next });
      if (res.success) {
        toast.success(next === 'active' ? t('userToasts.activated') : t('userToasts.suspended'));
        void refetchUsers();
      } else {
        toast.error(t('userToasts.statusFailed'));
      }
    } catch {
      toast.error(t('userToasts.statusFailed'));
    }
  };

  // ---- Analytics tab ----
  const today = new Date();
  const monthAgo = new Date(Date.now() - 30 * 86400000);
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const [anDateFrom, setAnDateFrom] = useState(iso(monthAgo));
  const [anDateTo, setAnDateTo] = useState(iso(today));
  const [anPeriod, setAnPeriod] = useState('monthly');
  const [anDistrict, setAnDistrict] = useState('all');
  const [anTaluka, setAnTaluka] = useState('all');
  const [anStatus, setAnStatus] = useState('all');
  const [anRating, setAnRating] = useState('all');

  const { data: districtsData } = useQuery('admin-districts', async () => {
    const res = await adminService.listDistricts();
    return res.success ? (res.data as AnyRec[]) : [];
  });
  const { data: talukasData } = useQuery(
    ['admin-talukas', anDistrict],
    async () => {
      if (anDistrict === 'all') return [] as AnyRec[];
      const res = await adminService.listTalukas(anDistrict);
      return res.success ? (res.data as AnyRec[]) : [];
    },
    { enabled: anDistrict !== 'all' }
  );
  const districts = districtsData ?? [];
  const talukas = talukasData ?? [];

  const analyticsParams = useMemo(() => {
    const p: Record<string, string> = { period: anPeriod };
    if (anDateFrom) p.date_from = anDateFrom;
    if (anDateTo) p.date_to = anDateTo;
    if (anDistrict !== 'all') p.district_id = anDistrict;
    if (anTaluka !== 'all') p.taluka_id = anTaluka;
    if (anStatus !== 'all') p.status = anStatus;
    if (anRating !== 'all') p.rating = anRating;
    return p;
  }, [anPeriod, anDateFrom, anDateTo, anDistrict, anTaluka, anStatus, anRating]);

  const { data: anTrendsRaw, isFetching: anTrendsFetching } = useDashboardStats({ ...analyticsParams, type: 'feedback_trends' });
  const { data: anRatingRaw } = useDashboardStats({ ...analyticsParams, type: 'rating_distribution' });
  const { data: anStatusRaw } = useDashboardStats({ ...analyticsParams, type: 'status_distribution' });
  const { data: anServiceRaw } = useDashboardStats({ ...analyticsParams, type: 'service_distribution' });

  const { data: anSummary } = useQuery(
    ['admin-analytics-summary', anDateFrom, anDateTo],
    async () => {
      const res = await feedbackService.getStats(anDateFrom, anDateTo);
      return res.success ? (res.data as AnyRec) : {};
    }
  );

  // ---- Chart transforms ----
  const userGrowthChart = useMemo(
    () => timeSeriesToArea(dash.user_growth as AnyRec[], t('overview.newUsers'), chartColors.primary),
    [dash.user_growth, t]
  );
  const roleDistRaw = (dash.role_distribution as AnyRec) ?? { labels: [], datasets: [{ data: [], backgroundColor: [] }] };
  const roleChart = {
    labels: (roleDistRaw.labels ?? []).map((r: string) =>
      ROLE_OPTIONS.includes(r as (typeof ROLE_OPTIONS)[number]) ? tRoles(r) : r
    ),
    datasets: roleDistRaw.datasets ?? [],
  };
  const feedbackTrend = chartFrom(trendsRaw);
  const feedbackCountTrend = feedbackTrend.datasets.length
    ? { labels: feedbackTrend.labels, datasets: [feedbackTrend.datasets[0]] }
    : emptyChart;
  const statusChart = chartFrom(statusRaw);

  const anTrend = chartFrom(anTrendsRaw);
  const anComposed = {
    labels: anTrend.labels,
    bars: [{ label: t('analyticsTab.feedbackCount'), data: anTrend.datasets[0]?.data ?? [], color: chartColors.primary }],
    lines: [{ label: t('analyticsTab.averageRating'), data: anTrend.datasets[1]?.data ?? [], color: chartColors.secondary }],
  };
  const anRatingChart = chartFrom(anRatingRaw);
  const anStatusChart = chartFrom(anStatusRaw);
  const anServiceChart = chartFrom(anServiceRaw);

  // ---- Security alerts (derived from real data) ----
  const securityAlerts = useMemo(() => {
    const list: Array<AnyRec> = [];
    const failedAccounts = Number(systemHealth.security_alerts ?? 0);
    if (failedAccounts > 0) {
      list.push({
        id: 'failed-logins',
        title: t('securityTab.alertFailedTitle'),
        severity: 'high',
        detail: t('securityTab.alertFailedDetail', { count: failedAccounts }),
        metric: failedAccounts,
        action: t('securityTab.alertFailedAction'),
      });
    }
    const overdue = Number(systemHealth.overdue_feedback ?? 0);
    if (overdue > 0) {
      list.push({
        id: 'overdue',
        title: t('securityTab.alertOverdueTitle'),
        severity: 'medium',
        detail: t('securityTab.alertOverdueDetail', { count: overdue }),
        metric: overdue,
        action: t('securityTab.alertOverdueAction'),
      });
    }
    const critical = Number(systemHealth.critical_feedback ?? 0);
    if (critical > 0) {
      list.push({
        id: 'critical',
        title: t('securityTab.alertCriticalTitle'),
        severity: 'high',
        detail: t('securityTab.alertCriticalDetail', { count: critical }),
        metric: critical,
        action: t('securityTab.alertCriticalAction'),
      });
    }
    return list;
  }, [systemHealth, t]);

  const [alertDetail, setAlertDetail] = useState<AnyRec | null>(null);
  const [alertAction, setAlertAction] = useState<AnyRec | null>(null);

  const handleExportData = async () => {
    const tid = toast.loading(t('export.preparing'));
    try {
      // The list endpoint caps `limit` at 100, so page through all results.
      const rows: AnyRec[] = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await feedbackService.list({ limit: 100, page });
        if (!res.success) { toast.error(t('export.failed'), { id: tid }); return; }
        rows.push(...((res.data as AnyRec[]) ?? []));
        totalPages = Number((res.pagination as AnyRec)?.totalPages ?? 1) || 1;
        page += 1;
      } while (page <= totalPages);

      const headers = ['Feedback ID', 'Citizen', 'Mobile', 'Kiosk', 'VLE', 'Rating', 'Status', 'Submitted'];
      const lines = rows.map((r) =>
        [r.feedback_id, r.citizen_name, r.citizen_mobile, r.kiosk_id, r.vle_name, r.rating, r.status, r.submitted_at]
          .map(csvCell)
          .join(',')
      );
      const csv = [headers.join(','), ...lines].join('\n');
      downloadFile(csv, `feedback-export-${iso(new Date())}.csv`);
      toast.success(t('export.exported', { count: rows.length }), { id: tid });
    } catch {
      toast.error(t('export.failed'), { id: tid });
    }
  };

  return (
    <DashboardLayout
      title={t('title', { name: user?.name || t('titleFallback') })}
      subtitle={t('subtitle')}
      actions={
        <div className="flex items-center space-x-2">
          <Button variant="outline" onClick={() => setShowBackup(true)}>
            <Download className="mr-2 h-4 w-4" />
            {t('systemBackup')}
          </Button>
          <Button onClick={() => setActiveTab('settings')}>
            <Settings className="mr-2 h-4 w-4" />
            {t('systemSettings')}
          </Button>
        </div>
      }
    >
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 lg:grid-cols-7">
          <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
          <TabsTrigger value="feedback">{t('tabs.feedback')}</TabsTrigger>
          <TabsTrigger value="users">{t('tabs.users')}</TabsTrigger>
          <TabsTrigger value="system">{t('tabs.system')}</TabsTrigger>
          <TabsTrigger value="security">{t('tabs.security')}</TabsTrigger>
          <TabsTrigger value="analytics">{t('tabs.analytics')}</TabsTrigger>
          <TabsTrigger value="settings">{t('tabs.settings')}</TabsTrigger>
        </TabsList>

        {/* ---------------------------------------------------------------- */}
        {/* OVERVIEW */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="overview" className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
            <ChartContainer title={t('charts.userGrowth')} subtitle={t('overview.userGrowthSubtitle')} className="xl:col-span-2">
              <AreaChart data={userGrowthChart} height={260} showLegend={false} />
            </ChartContainer>

            <ChartContainer title={t('charts.roleDistribution')} subtitle={t('overview.roleDistributionSubtitle')}>
              <DoughnutChart data={roleChart} height={260} centerText={Number(totalUsers).toLocaleString()} centerLabel={t('stats.totalUsers')} />
            </ChartContainer>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartContainer title={t('overview.feedbackTrend')} subtitle={t('overview.feedbackTrendSubtitle')}>
              <AreaChart data={feedbackCountTrend} height={280} showLegend={false} />
            </ChartContainer>
            <ChartContainer title={t('overview.feedbackByStatus')} subtitle={t('overview.feedbackByStatusSubtitle')}>
              <BarChart data={statusChart} height={280} showLegend={false} colorByPoint />
            </ChartContainer>
          </div>

          {/* Quick Actions */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <button type="button" onClick={() => setShowAddUser(true)} className="group rounded-2xl border-2 border-dashed border-blue-200 bg-white p-6 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/40">
              <UserPlus className="mx-auto mb-3 h-8 w-8 text-blue-600" />
              <h3 className="mb-1 font-semibold text-gray-900">{t('quickActions.addUser')}</h3>
              <p className="text-sm text-gray-600">{t('quickActions.addUserDesc')}</p>
            </button>

            <button type="button" onClick={handleExportData} className="group rounded-2xl border-2 border-dashed border-green-200 bg-white p-6 text-center transition-colors hover:border-green-400 hover:bg-green-50/40">
              <Download className="mx-auto mb-3 h-8 w-8 text-green-600" />
              <h3 className="mb-1 font-semibold text-gray-900">{t('quickActions.exportData')}</h3>
              <p className="text-sm text-gray-600">{t('quickActions.exportDataDesc')}</p>
            </button>

            <button type="button" onClick={() => setShowSystemLogs(true)} className="group rounded-2xl border-2 border-dashed border-purple-200 bg-white p-6 text-center transition-colors hover:border-purple-400 hover:bg-purple-50/40">
              <Monitor className="mx-auto mb-3 h-8 w-8 text-purple-600" />
              <h3 className="mb-1 font-semibold text-gray-900">{t('quickActions.systemLogs')}</h3>
              <p className="text-sm text-gray-600">{t('quickActions.systemLogsDesc')}</p>
            </button>

            <button type="button" onClick={() => setShowSecurityAudit(true)} className="group rounded-2xl border-2 border-dashed border-red-200 bg-white p-6 text-center transition-colors hover:border-red-400 hover:bg-red-50/40">
              <Shield className="mx-auto mb-3 h-8 w-8 text-red-600" />
              <h3 className="mb-1 font-semibold text-gray-900">{t('quickActions.securityAudit')}</h3>
              <p className="text-sm text-gray-600">{t('quickActions.securityAuditDesc')}</p>
            </button>
          </div>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* FEEDBACK */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="feedback" className="space-y-6">
          {feedbackDetail ? (
            <FeedbackDetailView feedback={feedbackDetail} onBack={() => setFeedbackDetail(null)} />
          ) : (
            <FeedbackManagementSection
              useLiveData
              showExtendedFilters
              ratingFilterMode="bands"
              suppressDetailDialog
              onViewDetails={setFeedbackDetail}
              title={t('tabs.feedback')}
              icon={<MessageSquare className="h-5 w-5 text-primary" />}
            />
          )}
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* USERS */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="users" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary" />
                  <span>{t('users.activity')}</span>
                  {usersLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                </CardTitle>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    <Input
                      placeholder={t('users.searchPlaceholder')}
                      value={usersSearchInput}
                      onChange={(e) => { setUsersSearchInput(e.target.value); debouncedUserSearch(e.target.value); }}
                      className="w-full pl-10 sm:w-56"
                    />
                  </div>

                  <Select value={usersRole} onValueChange={(v) => { setUsersRole(v); setUsersPage(1); }}>
                    <SelectTrigger className="w-full sm:w-36"><Filter className="mr-2 h-4 w-4" /><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('users.allRoles')}</SelectItem>
                      {ROLE_OPTIONS.map((r) => <SelectItem key={r} value={r}>{tRoles(r)}</SelectItem>)}
                    </SelectContent>
                  </Select>

                  <Select value={usersStatus} onValueChange={(v) => { setUsersStatus(v); setUsersPage(1); }}>
                    <SelectTrigger className="w-full sm:w-32"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t('users.allStatus')}</SelectItem>
                      <SelectItem value="active">{t('userStatus.active')}</SelectItem>
                      <SelectItem value="inactive">{t('userStatus.inactive')}</SelectItem>
                      <SelectItem value="suspended">{t('userStatus.suspended')}</SelectItem>
                      <SelectItem value="pending">{t('userStatus.pending')}</SelectItem>
                    </SelectContent>
                  </Select>

                  <Button onClick={() => setShowAddUser(true)}>
                    <UserPlus className="mr-2 h-4 w-4" />
                    {t('users.addUser')}
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-primary hover:bg-primary">
                      <TableHead className="bg-primary text-primary-foreground font-semibold">{t('users.columns.user')}</TableHead>
                      <TableHead className="bg-primary text-primary-foreground font-semibold">{t('users.columns.role')}</TableHead>
                      <TableHead className="bg-primary text-primary-foreground font-semibold">{t('users.columns.district')}</TableHead>
                      <TableHead className="bg-primary text-primary-foreground font-semibold">{t('users.columns.status')}</TableHead>
                      <TableHead className="bg-primary text-primary-foreground font-semibold">{t('users.columns.lastActive')}</TableHead>
                      <TableHead className="bg-primary text-primary-foreground font-semibold text-right">{t('users.columns.actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                          {usersLoading ? t('usersTable.loading') : t('usersTable.empty')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                {initials(u.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="truncate font-medium">{fmt(u.name)}</div>
                                <div className="truncate text-sm text-muted-foreground">{fmt(u.email)}</div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell><RoleBadge role={u.role} /></TableCell>
                          <TableCell>{fmt(u.district_name)}</TableCell>
                          <TableCell>
                            <span className="inline-flex items-center gap-2">
                              <span className={`h-2 w-2 rounded-full ${u.status === 'active' ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                              <StatusBadge status={getStatusVariant(u.status)} label={fmt(u.status).toUpperCase()} />
                            </span>
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">{u.last_login_at ? formatDateTime(u.last_login_at) : '—'}</TableCell>
                          <TableCell className="text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="sm"><MoreVertical className="h-4 w-4" /></Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setViewUser(u)}>
                                  <Eye className="mr-2 h-4 w-4" /> {tc('view')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => setEditUser(u)}>
                                  <Edit className="mr-2 h-4 w-4" /> {tc('edit')}
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={() => toggleUserStatus(u)} className={u.status === 'active' ? 'text-red-600' : 'text-emerald-600'}>
                                  <Lock className="mr-2 h-4 w-4" />
                                  {u.status === 'active' ? t('users.suspend') : t('usersTable.activate')}
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {usersPagination && (usersPagination.total ?? 0) > 0 && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between text-sm text-muted-foreground">
                  <p>
                    {t('usersTable.showing', {
                      from: ((usersPagination.page ?? usersPage) - 1) * PAGE_SIZE + 1,
                      to: Math.min((usersPagination.page ?? usersPage) * PAGE_SIZE, usersPagination.total ?? 0),
                      total: usersPagination.total ?? 0,
                    })}
                  </p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={!(usersPagination.hasPrev ?? (usersPagination.page ?? usersPage) > 1)} onClick={() => setUsersPage((p) => Math.max(1, p - 1))} aria-label="Previous page">
                      <ChevronLeft className="h-4 w-4" />{tc('previous')}
                    </Button>
                    <span className="px-2 font-medium text-foreground">
                      {usersPagination.page ?? usersPage} / {usersPagination.totalPages ?? 1}
                    </span>
                    <Button variant="outline" size="sm" disabled={!(usersPagination.hasNext ?? (usersPagination.page ?? usersPage) < (usersPagination.totalPages ?? 1))} onClick={() => setUsersPage((p) => p + 1)} aria-label="Next page">
                      {tc('next')}<ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* SYSTEM MONITORING */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="system" className="space-y-6">
          <DashboardGrid>
            <StatsCard title={t('systemTab.overdueFeedback')} value={Number(systemHealth.overdue_feedback ?? 0).toLocaleString()} accent="warning" icon={<Clock className="h-5 w-5" />} subtitle={t('systemTab.overdueSubtitle')} />
            <StatsCard title={t('systemTab.criticalLowRating')} value={Number(systemHealth.critical_feedback ?? 0).toLocaleString()} accent="error" icon={<AlertTriangle className="h-5 w-5" />} subtitle={t('systemTab.criticalSubtitle')} />
            <StatsCard title={t('systemTab.avg30')} value={Number(systemHealth.recent_avg_rating ?? 0).toFixed(1)} accent="success" icon={<Star className="h-5 w-5" />} />
            <StatsCard title={t('systemTab.securityAlerts')} value={Number(systemHealth.security_alerts ?? 0).toLocaleString()} accent="primary" icon={<ShieldAlert className="h-5 w-5" />} subtitle={t('systemTab.securityAlertsSubtitle')} />
          </DashboardGrid>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Server className="h-5 w-5 text-primary" /> {t('systemTab.servicePerformance')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5">
                {[
                  { label: t('systemTab.apiResponseTime'), value: Number(perfMetrics.api_response_time ?? 0), max: 1000, suffix: 'ms', invert: true },
                  { label: t('systemTab.databasePerformance'), value: Number(perfMetrics.database_performance ?? 0), max: 100, suffix: '%' },
                  { label: t('systemTab.cacheHitRate'), value: Number(perfMetrics.cache_hit_rate ?? 0), max: 100, suffix: '%' },
                  { label: t('systemTab.errorRate'), value: Number(perfMetrics.error_rate ?? 0), max: 5, suffix: '%', invert: true },
                ].map((m) => {
                  const pct = Math.max(0, Math.min(100, (m.value / m.max) * 100));
                  return (
                    <div key={m.label}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="text-gray-600">{m.label}</span>
                        <span className="font-semibold text-gray-900">{m.value}{m.suffix}</span>
                      </div>
                      <Progress value={pct} className={`h-2 ${m.invert ? '[&>div]:bg-amber-500' : '[&>div]:bg-emerald-500'}`} />
                    </div>
                  );
                })}
                <p className="pt-1 text-xs text-muted-foreground">
                  {t('systemTab.uptimeResponse', { uptime: fmt(systemHealth.uptime, '—'), response: fmt(systemHealth.response_time, '—') })}
                </p>
              </CardContent>
            </Card>

            <ChartContainer title={t('systemTab.feedbackByStatus')} subtitle={t('systemTab.liveWorkflow')}>
              {dashLoading ? (
                <div className="flex h-[280px] items-center justify-center text-muted-foreground"><Loader2 className="mr-2 h-5 w-5 animate-spin" /> {t('systemTab.loading')}</div>
              ) : (
                <DoughnutChart data={statusChart} height={280} />
              )}
            </ChartContainer>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="h-5 w-5 text-primary" /> {t('systemTab.mostActiveUsers')}</CardTitle>
            </CardHeader>
            <CardContent>
              <DataTable<UserRow>
                data={userActivity}
                columns={[
                  {
                    id: 'user',
                    header: t('systemTab.colUser'),
                    accessor: (u) => (
                      <div>
                        <div className="font-medium">{fmt(u.name)}</div>
                        <div className="text-xs text-muted-foreground">{fmt(u.email)}</div>
                      </div>
                    ),
                  },
                  { id: 'role', header: t('systemTab.colRole'), accessor: (u) => <RoleBadge role={u.role} /> },
                  { id: 'recentActions', header: t('systemTab.colActions'), accessor: (u) => <span className="font-semibold">{fmt(u.recent_actions ?? 0)}</span> },
                  { id: 'logins', header: t('systemTab.colLogins'), accessor: (u) => fmt(u.login_count ?? 0) },
                  { id: 'lastLogin', header: t('systemTab.colLastLogin'), accessor: (u) => u.last_login_at ? formatDateTime(u.last_login_at) : '—' },
                ] satisfies DataTableColumn<UserRow>[]}
                getRowKey={(u) => String(u.id ?? u.email ?? Math.random())}
                emptyMessage={t('systemTab.noActivity')}
                pageSize={10}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* SECURITY */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="security" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-red-500" /> {t('security.alerts')}</CardTitle>
            </CardHeader>
            <CardContent>
              {securityAlerts.length === 0 ? (
                <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                  <ShieldCheck className="h-5 w-5" /> {t('securityTab.noAlerts')}
                </div>
              ) : (
                <div className="space-y-4">
                  {securityAlerts.map((alert) => (
                    <div key={alert.id} className={`rounded-lg border-l-4 p-4 ${alert.severity === 'high' ? 'border-red-500 bg-red-50' : 'border-amber-500 bg-amber-50'}`}>
                      <div className="mb-2 flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">{alert.title}</h3>
                        <Badge variant={alert.severity === 'high' ? 'destructive' : 'warning'}>{t(`severity.${alert.severity as 'high' | 'medium'}`)}</Badge>
                      </div>
                      <p className="mb-3 text-sm text-gray-600">{alert.detail}</p>
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" onClick={() => setAlertDetail(alert)}>
                          <Eye className="mr-1 h-3 w-3" /> {t('security.details')}
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => setAlertAction(alert)}>
                          <Zap className="mr-1 h-3 w-3" /> {t('security.takeAction')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-center text-base">{t('security.securityScore')}</CardTitle></CardHeader>
              <CardContent><RadialChart value={Number(securityMetrics.security_score ?? 0)} label={t('securityTab.score')} height={170} color={chartColors.success} /></CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-center text-base">{t('security.failedLogins')}</CardTitle></CardHeader>
              <CardContent className="text-center">
                <div className="mb-2 text-4xl font-bold text-red-600">{Number(securityMetrics.failed_login_attempts ?? systemHealth.security_alerts ?? 0)}</div>
                <p className="text-sm text-gray-600">{t('security.last24Hours')}</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-center text-base">{t('security.activeSessions')}</CardTitle></CardHeader>
              <CardContent className="text-center">
                <div className="mb-2 text-4xl font-bold text-blue-600">{Number(systemOverview.active_users ?? 0).toLocaleString()}</div>
                <p className="text-sm text-gray-600">{t('security.currentlyOnline')}</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* ANALYTICS */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="analytics" className="space-y-6">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.from')}</Label>
                <Input type="date" value={anDateFrom} max={anDateTo} onChange={(e) => setAnDateFrom(e.target.value)} className="mt-1 w-40" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.to')}</Label>
                <Input type="date" value={anDateTo} min={anDateFrom} onChange={(e) => setAnDateTo(e.target.value)} className="mt-1 w-40" />
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.period')}</Label>
                <Select value={anPeriod} onValueChange={setAnPeriod}>
                  <SelectTrigger className="mt-1 w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="daily">{t('analyticsTab.daily')}</SelectItem>
                    <SelectItem value="weekly">{t('analyticsTab.weekly')}</SelectItem>
                    <SelectItem value="monthly">{t('analyticsTab.monthly')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.district')}</Label>
                <Select value={anDistrict} onValueChange={(v) => { setAnDistrict(v); setAnTaluka('all'); }}>
                  <SelectTrigger className="mt-1 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('analyticsTab.allDistricts')}</SelectItem>
                    {districts.map((d) => <SelectItem key={d.id} value={d.id}>{pickLocalized(locale, d.name, d.name_mr)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.taluka')}</Label>
                <Select value={anTaluka} onValueChange={setAnTaluka} disabled={anDistrict === 'all'}>
                  <SelectTrigger className="mt-1 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('analyticsTab.allTalukas')}</SelectItem>
                    {talukas.map((tk) => <SelectItem key={tk.id} value={tk.id}>{pickLocalized(locale, tk.name, tk.name_mr)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.status')}</Label>
                <Select value={anStatus} onValueChange={setAnStatus}>
                  <SelectTrigger className="mt-1 w-36"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('analyticsTab.allStatus')}</SelectItem>
                    <SelectItem value="submitted">{t('statusOptions.submitted')}</SelectItem>
                    <SelectItem value="acknowledged">{t('statusOptions.acknowledged')}</SelectItem>
                    <SelectItem value="in_progress">{t('statusOptions.in_progress')}</SelectItem>
                    <SelectItem value="resolved">{t('statusOptions.resolved')}</SelectItem>
                    <SelectItem value="escalated">{t('statusOptions.escalated')}</SelectItem>
                    <SelectItem value="closed">{t('statusOptions.closed')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs text-muted-foreground">{t('analyticsTab.rating')}</Label>
                <Select value={anRating} onValueChange={setAnRating}>
                  <SelectTrigger className="mt-1 w-32"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('analyticsTab.allRatings')}</SelectItem>
                    {[5, 4, 3, 2, 1].map((r) => <SelectItem key={r} value={String(r)}>{r > 1 ? t('analyticsTab.stars', { count: r }) : t('analyticsTab.star', { count: r })}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              {anTrendsFetching && <Loader2 className="mb-2 h-4 w-4 animate-spin text-muted-foreground" />}
            </CardContent>
          </Card>

          <DashboardGrid>
            <StatsCard title={t('analyticsTab.totalFeedback')} value={Number(anSummary?.total_feedback ?? 0).toLocaleString()} accent="primary" icon={<MessageSquare className="h-5 w-5" />} subtitle={t('analyticsTab.inRange')} />
            <StatsCard title={t('analyticsTab.pending')} value={Number(anSummary?.pending_feedback ?? 0).toLocaleString()} accent="warning" icon={<Clock className="h-5 w-5" />} />
            <StatsCard title={t('analyticsTab.resolved')} value={Number(anSummary?.resolved_feedback ?? 0).toLocaleString()} accent="success" icon={<CheckCircle className="h-5 w-5" />} />
            <StatsCard title={t('analyticsTab.avgRating')} value={Number(anSummary?.average_rating ?? 0).toFixed(1)} accent="info" icon={<Star className="h-5 w-5" />} />
          </DashboardGrid>

          <ChartContainer title={t('analyticsTab.trendTitle')} subtitle={t('analyticsTab.trendSubtitle')}>
            <ComposedChart data={anComposed} height={320} />
          </ChartContainer>

          <div className="grid gap-6 lg:grid-cols-2">
            <ChartContainer title={t('analyticsTab.ratingDistribution')} subtitle={t('analyticsTab.ratingDistSubtitle')}>
              <DoughnutChart data={anRatingChart} height={300} />
            </ChartContainer>
            <ChartContainer title={t('analyticsTab.statusDistribution')} subtitle={t('analyticsTab.statusDistSubtitle')}>
              <BarChart data={anStatusChart} height={300} horizontal showLegend={false} colorByPoint />
            </ChartContainer>
          </div>

          <ChartContainer title={t('analyticsTab.topServices')} subtitle={t('analyticsTab.topServicesSubtitle')}>
            <BarChart data={anServiceChart} height={300} showLegend={false} colorByPoint />
          </ChartContainer>
        </TabsContent>

        {/* ---------------------------------------------------------------- */}
        {/* SETTINGS */}
        {/* ---------------------------------------------------------------- */}
        <TabsContent value="settings" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Settings className="h-5 w-5 text-primary" /> {t('settings.configuration')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-start" variant="outline" onClick={() => setSettingsDialog('general')}><Globe className="mr-2 h-4 w-4" /> {t('settings.general')}</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => setSettingsDialog('security')}><Shield className="mr-2 h-4 w-4" /> {t('settings.security')}</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => setSettingsDialog('database')}><Database className="mr-2 h-4 w-4" /> {t('settings.database')}</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => setSettingsDialog('api')}><Activity className="mr-2 h-4 w-4" /> {t('settings.api')}</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Monitor className="h-5 w-5 text-primary" /> {t('settings.maintenance')}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <Button className="w-full justify-start" variant="outline" onClick={() => setShowBackup(true)}><Download className="mr-2 h-4 w-4" /> {t('settings.dataBackup')}</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => setSettingsDialog('update')}><Upload className="mr-2 h-4 w-4" /> {t('settings.systemUpdate')}</Button>
                <Button className="w-full justify-start" variant="outline" onClick={() => setShowSystemLogs(true)}><FileText className="mr-2 h-4 w-4" /> {t('settings.viewLogs')}</Button>
                <Button className="w-full justify-start" variant="destructive" onClick={() => setShowEmergency(true)}><Zap className="mr-2 h-4 w-4" /> {t('settings.emergencyMode')}</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* ----- Dialogs ----- */}
      <AddUserDialog open={showAddUser} onOpenChange={setShowAddUser} onSuccess={() => void refetchUsers()} />
      <ViewUserDialog user={viewUser} open={!!viewUser} onOpenChange={(o) => !o && setViewUser(null)} />
      <EditUserDialog user={editUser} open={!!editUser} onOpenChange={(o) => !o && setEditUser(null)} onSuccess={() => void refetchUsers()} />
      <SystemLogsDialog open={showSystemLogs} onOpenChange={setShowSystemLogs} activity={userActivity} />
      <SecurityAuditDialog open={showSecurityAudit} onOpenChange={setShowSecurityAudit} security={securityMetrics} health={systemHealth} />
      <BackupDialog open={showBackup} onOpenChange={setShowBackup} />
      <EmergencyDialog open={showEmergency} onOpenChange={setShowEmergency} />

      {/* Security alert: details */}
      <InfoDialog
        open={!!alertDetail}
        onOpenChange={(o) => !o && setAlertDetail(null)}
        title={alertDetail?.title ?? t('securityTab.detailsTitle')}
        icon={<ShieldAlert className="h-5 w-5 text-red-500" />}
        rows={alertDetail ? [
          [t('securityTab.severityLabel'), <Badge key="s" variant={alertDetail.severity === 'high' ? 'destructive' : 'warning'}>{t(`severity.${alertDetail.severity as 'high' | 'medium'}`)}</Badge>],
          [t('securityTab.affectedCount'), String(alertDetail.metric)],
          [t('securityTab.description'), <span key="d" className="text-right">{alertDetail.detail}</span>],
          [t('securityTab.recommendedAction'), <span key="a" className="text-right">{alertDetail.action}</span>],
        ] : []}
      />

      {/* Security alert: take action */}
      <Dialog open={!!alertAction} onOpenChange={(o) => !o && setAlertAction(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Zap className="h-5 w-5 text-primary" /> {t('security.takeAction')}</DialogTitle>
          </DialogHeader>
          {alertAction && (
            <div className="space-y-4">
              <p className="text-sm text-gray-700">{alertAction.action}</p>
              <p className="text-xs text-muted-foreground">{alertAction.detail}</p>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAlertAction(null)}>{tc('cancel')}</Button>
                <Button onClick={() => { toast.success(t('securityTab.actionRecorded')); setAlertAction(null); }}>
                  <CheckCircle className="mr-2 h-4 w-4" /> {t('securityTab.confirm')}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Settings info dialogs */}
      <InfoDialog
        open={settingsDialog === 'general'}
        onOpenChange={(o) => !o && setSettingsDialog(null)}
        title={t('settings.general')}
        icon={<Globe className="h-5 w-5 text-primary" />}
        rows={[
          [t('settingsDialogs.systemName'), 'Seva Sanvad'],
          [t('settingsDialogs.defaultLanguage'), locale === 'mr' ? t('settingsDialogs.marathi') : t('settingsDialogs.english')],
          [t('settingsDialogs.supportedLanguages'), t('settingsDialogs.languagesValue')],
          [t('settingsDialogs.timezone'), 'Asia/Kolkata (IST)'],
          [t('settingsDialogs.environment'), process.env.NODE_ENV ?? 'production'],
        ]}
      />
      <InfoDialog
        open={settingsDialog === 'security'}
        onOpenChange={(o) => !o && setSettingsDialog(null)}
        title={t('settings.security')}
        icon={<Shield className="h-5 w-5 text-primary" />}
        rows={[
          [t('settingsDialogs.passwordPolicy'), t('settingsDialogs.passwordPolicyValue')],
          [t('settingsDialogs.sessionStrategy'), t('settingsDialogs.sessionStrategyValue')],
          [t('settingsDialogs.accountLockout'), t('settingsDialogs.accountLockoutValue')],
          [t('settingsDialogs.securityScore'), `${Number(securityMetrics.security_score ?? 0)}%`],
          [t('settingsDialogs.accountsFlagged'), String(systemHealth.security_alerts ?? 0)],
        ]}
      />
      <InfoDialog
        open={settingsDialog === 'database'}
        onOpenChange={(o) => !o && setSettingsDialog(null)}
        title={t('settings.database')}
        icon={<Database className="h-5 w-5 text-primary" />}
        rows={[
          [t('settingsDialogs.engine'), 'PostgreSQL'],
          [t('settingsDialogs.totalCenters'), String(systemOverview.total_centers ?? 0)],
          [t('settingsDialogs.totalUsers'), String(totalUsers)],
          [t('settingsDialogs.totalFeedback'), String(totalFeedback)],
          [t('settingsDialogs.dbPerformance'), `${Number(perfMetrics.database_performance ?? 0)}%`],
        ]}
      />
      <InfoDialog
        open={settingsDialog === 'api'}
        onOpenChange={(o) => !o && setSettingsDialog(null)}
        title={t('settings.api')}
        icon={<Activity className="h-5 w-5 text-primary" />}
        rows={[
          [t('settingsDialogs.apiBaseUrl'), process.env.NEXT_PUBLIC_API_URL ?? '/api/v1'],
          [t('settingsDialogs.avgResponseTime'), `${Number(perfMetrics.api_response_time ?? 0)} ms`],
          [t('settingsDialogs.cacheHitRate'), `${Number(perfMetrics.cache_hit_rate ?? 0)}%`],
          [t('settingsDialogs.errorRate'), `${Number(perfMetrics.error_rate ?? 0)}%`],
        ]}
      />
      <InfoDialog
        open={settingsDialog === 'update'}
        onOpenChange={(o) => !o && setSettingsDialog(null)}
        title={t('settings.systemUpdate')}
        icon={<Upload className="h-5 w-5 text-primary" />}
        rows={[
          [t('settingsDialogs.currentVersion'), process.env.NEXT_PUBLIC_APP_VERSION ?? '1.0.0'],
          [t('viewUserDialog.status'), <Badge key="u" variant="success">{t('settingsDialogs.upToDate')}</Badge>],
          [t('settingsDialogs.lastChecked'), formatDateTime(new Date().toISOString())],
        ]}
        footer={<Button variant="outline" onClick={() => setSettingsDialog(null)}>{tc('close')}</Button>}
      />
    </DashboardLayout>
  );
}
