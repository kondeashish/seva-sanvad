'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { userManagementService, adminService } from '@/services/data-service';
import { UserRole } from '@seva-sanvad/shared';
import { toast } from 'sonner';
import { Users, UserPlus, Building2, ChevronLeft, ChevronRight, Check, ChevronsUpDown } from 'lucide-react';
import {
  emailField,
  kioskIdField,
  latitudeField,
  longitudeField,
  mobileField,
  nameField,
  requiredSelect,
  requiredText,
} from '@/lib/form-validation';

const OFFICIAL_ROLES = ['TAHSILDAR', 'SDO', 'COLLECTOR', 'DY_COLLECTOR', 'VLE', 'ADMIN'];
const DEFAULT_OFFICIAL_PASSWORD = 'Temp@1234';
const PAGE_SIZE = 10;
// Radix Select forbids an empty-string item value, so the "new VLE" option needs a sentinel.
const NEW_VLE = '__new__';

type UserFormData = {
  name: string;
  email: string;
  mobile: string;
  role: string;
  district_id?: string;
  taluka_id?: string;
};

type VleFormData = {
  existing_vle_id?: string;
  name: string;
  email: string;
  mobile: string;
  vle_address: string;
  kiosk_id: string;
  center_name: string;
  center_address: string;
  district_id: string;
  taluka_id: string;
  village_id: string;
  latitude: string;
  longitude: string;
};

const VLE_DEFAULTS: VleFormData = {
  existing_vle_id: '',
  name: '',
  email: '',
  mobile: '',
  vle_address: '',
  kiosk_id: '',
  center_name: '',
  center_address: '',
  district_id: '',
  taluka_id: '',
  village_id: '',
  latitude: '',
  longitude: '',
};

export default function AdminUsersPage() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const t = useTranslations('dashboard.admin.usersPage');
  const tRoles = useTranslations('roles');
  const tv = useTranslations('validation');

  const [users, setUsers] = useState<any[]>([]);
  const [vleUsers, setVleUsers] = useState<any[]>([]);
  const [districts, setDistricts] = useState<any[]>([]);
  const [talukas, setTalukas] = useState<any[]>([]);
  const [vleVillages, setVleVillages] = useState<any[]>([]);

  // List filters / pagination (server-side).
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  // Searchable "existing VLE" picker.
  const [vlePickerOpen, setVlePickerOpen] = useState(false);
  const [vleQuery, setVleQuery] = useState('');

  const userSchema = useMemo(
    () =>
      z.object({
        name: nameField(tv),
        email: emailField(tv),
        mobile: mobileField(tv),
        role: requiredSelect(tv, 'selectRole'),
        district_id: z.string().optional(),
        taluka_id: z.string().optional(),
      }),
    [tv]
  );

  const vleSchema = useMemo(
    () =>
      z
        .object({
          existing_vle_id: z.string().optional(),
          name: nameField(tv),
          email: emailField(tv),
          mobile: mobileField(tv),
          vle_address: z.string().trim().max(300, tv('maxLength', { max: 300 })),
          kiosk_id: kioskIdField(tv),
          center_name: requiredText(tv, { min: 2, max: 200 }),
          center_address: requiredText(tv, { min: 5, max: 300 }),
          district_id: requiredSelect(tv, 'selectDistrict'),
          taluka_id: requiredSelect(tv, 'selectTaluka'),
          village_id: requiredSelect(tv, 'selectVillage'),
          latitude: latitudeField(tv),
          longitude: longitudeField(tv),
        })
        // Residential address is only required when creating a brand-new VLE; when an
        // existing VLE is selected it is already on record and the field is hidden.
        .superRefine((val, ctx) => {
          if (!val.existing_vle_id && val.vle_address.trim().length < 5) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['vle_address'],
              message: tv('required'),
            });
          }
        }),
    [tv]
  );

  const userForm = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: { name: '', email: '', mobile: '', role: 'TAHSILDAR', district_id: '', taluka_id: '' },
  });

  const vleForm = useForm<VleFormData>({
    resolver: zodResolver(vleSchema),
    defaultValues: VLE_DEFAULTS,
  });

  const vleDistrictId = vleForm.watch('district_id');
  const vleTalukaId = vleForm.watch('taluka_id');
  const existingVleId = vleForm.watch('existing_vle_id') || '';
  const isExistingVle = !!existingVleId;
  const selectedVle = vleUsers.find((u) => u.id === existingVleId);
  const vleQueryLc = vleQuery.trim().toLowerCase();
  const filteredVleUsers = vleQueryLc
    ? vleUsers.filter((u) =>
        [u.name, u.email, u.mobile].some((f) => (f || '').toLowerCase().includes(vleQueryLc))
      )
    : vleUsers;

  const loadMasters = useCallback(async () => {
    const [d, tal] = await Promise.all([adminService.listDistricts(), adminService.listTalukas()]);
    if (d.success) setDistricts(d.data || []);
    if (tal.success) setTalukas(tal.data || []);
  }, []);

  const loadVleUsers = useCallback(async () => {
    // Backend caps `limit` at 100; a higher value 400s and the dropdown stays empty.
    const res = await userManagementService.listUsers({ role: 'VLE', limit: '100' });
    if (res.success) setVleUsers(res.data || []);
  }, []);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const params: Record<string, string> = { page: String(page), limit: String(PAGE_SIZE) };
    if (appliedSearch) params.search = appliedSearch;
    if (roleFilter !== 'all') params.role = roleFilter;
    const res = await userManagementService.listUsers(params);
    if (res.success) {
      setUsers(res.data || []);
      const p = (res.pagination ?? {}) as Record<string, unknown>;
      setTotalPages(Number(p.total_pages ?? p.totalPages ?? 1) || 1);
      setTotal(Number(p.total ?? 0) || 0);
    }
    setLoading(false);
  }, [page, appliedSearch, roleFilter]);

  // Auth guard + one-time master/VLE loads.
  useEffect(() => {
    if (!isAuthenticated || user?.role !== UserRole.ADMIN) {
      router.push('/dashboard');
      return;
    }
    loadMasters();
    loadVleUsers();
  }, [isAuthenticated, user, router, loadMasters, loadVleUsers]);

  // Re-fetch the user list whenever the page or applied filters change.
  useEffect(() => {
    if (!isAuthenticated || user?.role !== UserRole.ADMIN) return;
    loadUsers();
  }, [isAuthenticated, user, loadUsers]);

  // Load villages for the VLE form whenever its selected taluka changes.
  useEffect(() => {
    if (!vleTalukaId) {
      setVleVillages([]);
      return;
    }
    let active = true;
    adminService.listVillages(vleTalukaId).then((res) => {
      if (active && res.success) setVleVillages(res.data || []);
    });
    return () => {
      active = false;
    };
  }, [vleTalukaId]);

  const applySearch = () => {
    setPage(1);
    setAppliedSearch(search);
  };

  const onRoleFilterChange = (value: string) => {
    setRoleFilter(value);
    setPage(1);
  };

  const onCreateUser = async (data: UserFormData) => {
    const res = await userManagementService.createUser({
      name: data.name,
      email: data.email,
      mobile: data.mobile,
      role: data.role,
      password: DEFAULT_OFFICIAL_PASSWORD,
      district_id: data.district_id || undefined,
      taluka_id: data.taluka_id || undefined,
    });
    if (res.success) {
      toast.success(t('toastUserCreated'));
      userForm.reset({ name: '', email: '', mobile: '', role: 'TAHSILDAR', district_id: '', taluka_id: '' });
      loadUsers();
      loadVleUsers();
    } else {
      toast.error(res.error?.message || t('toastUserFailed'));
    }
  };

  // Selecting an existing VLE prefills their identity (and hides those fields) so only
  // the new ASSK centre's details are entered; the backend reuses the VLE by mobile/email.
  const onSelectExistingVle = (value: string) => {
    if (value === NEW_VLE) {
      vleForm.setValue('existing_vle_id', '');
      vleForm.setValue('name', '');
      vleForm.setValue('email', '');
      vleForm.setValue('mobile', '');
      vleForm.setValue('vle_address', '');
      return;
    }
    const u = vleUsers.find((x) => x.id === value);
    if (!u) return;
    vleForm.setValue('existing_vle_id', value);
    vleForm.setValue('name', u.name || '');
    vleForm.setValue('email', u.email || '');
    vleForm.setValue('mobile', u.mobile || '');
    if (u.district_id) vleForm.setValue('district_id', u.district_id);
    if (u.taluka_id) vleForm.setValue('taluka_id', u.taluka_id);
  };

  const onCreateVle = async (data: VleFormData) => {
    const res = await adminService.createVle({
      name: data.name,
      email: data.email,
      mobile: data.mobile,
      address: data.vle_address || undefined,
      kiosk_id: data.kiosk_id,
      center_name: data.center_name,
      center_address: data.center_address,
      district_id: data.district_id || undefined,
      taluka_id: data.taluka_id || undefined,
      village_id: data.village_id,
      latitude: data.latitude,
      longitude: data.longitude,
    });
    if (res.success) {
      toast.success(t('toastVleCreated'));
      vleForm.reset(VLE_DEFAULTS);
      loadUsers();
      loadVleUsers();
    } else {
      toast.error(res.error?.message || t('toastVleFailed'));
    }
  };

  const toggleUserStatus = async (userId: string, status: string) => {
    const nextStatus = status === 'active' ? 'inactive' : 'active';
    const res = await userManagementService.updateUser(userId, { status: nextStatus });
    if (res.success) {
      toast.success(nextStatus === 'active' ? t('toastActivated') : t('toastDeactivated'));
      loadUsers();
    } else {
      toast.error(res.error?.message || t('toastStatusFailed'));
    }
  };

  const selectedDistrict = userForm.watch('district_id');
  const filteredTalukas = talukas.filter((tal) => !selectedDistrict || tal.district_id === selectedDistrict);
  const vleFilteredTalukas = talukas.filter((tal) => !vleDistrictId || tal.district_id === vleDistrictId);

  return (
    <DashboardLayout title={t('title')} subtitle={t('subtitle')}>
      <Tabs defaultValue="list">
        <TabsList>
          <TabsTrigger value="list"><Users className="h-4 w-4 mr-2" />{t('tabUsers')}</TabsTrigger>
          <TabsTrigger value="create"><UserPlus className="h-4 w-4 mr-2" />{t('tabCreateUser')}</TabsTrigger>
          <TabsTrigger value="vle"><Building2 className="h-4 w-4 mr-2" />{t('tabVle')}</TabsTrigger>
        </TabsList>

        {/* ----------------------------------------------------------------- Users list */}
        <TabsContent value="list" className="mt-4">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap gap-2">
                <Input
                  placeholder={t('searchPlaceholder')}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && applySearch()}
                  className="max-w-sm"
                />
                <Select value={roleFilter} onValueChange={onRoleFilterChange}>
                  <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('allRoles')}</SelectItem>
                    {OFFICIAL_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{tRoles(r)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={applySearch}>{t('search')}</Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="max-h-[60vh] overflow-auto rounded-md border">
                <table className="w-full caption-bottom text-sm">
                  <TableHeader className="sticky top-0 z-10 bg-background">
                    <TableRow>
                      <TableHead>{t('colName')}</TableHead>
                      <TableHead>{t('colEmail')}</TableHead>
                      <TableHead>{t('colRole')}</TableHead>
                      <TableHead>{t('colStatus')}</TableHead>
                      <TableHead className="text-right">{t('colActions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">{t('loading')}</TableCell>
                      </TableRow>
                    ) : users.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground">{t('empty')}</TableCell>
                      </TableRow>
                    ) : (
                      users.map((u) => (
                        <TableRow key={u.id}>
                          <TableCell className="font-medium">{u.name}</TableCell>
                          <TableCell>{u.email}</TableCell>
                          <TableCell>{tRoles(u.role)}</TableCell>
                          <TableCell className="uppercase">{u.status}</TableCell>
                          <TableCell className="text-right">
                            <Button size="sm" variant="outline" onClick={() => toggleUserStatus(u.id, u.status)}>
                              {u.status === 'active' ? t('deactivate') : t('activate')}
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </table>
              </div>

              <div className="mt-4 flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  {t('pageInfo', { page, pages: totalPages, total })}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page <= 1 || loading}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />{t('previous')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages || loading}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t('next')}<ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------------------------------------------------------- Create user */}
        <TabsContent value="create" className="mt-4">
          <Card>
            <CardHeader><CardTitle>{t('createUserTitle')}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">{t('createUserHint')}</p>
              <Form {...userForm}>
                <form onSubmit={userForm.handleSubmit(onCreateUser)} className="space-y-4" noValidate>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField control={userForm.control} name="name" render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t('fieldName')}</FormLabel>
                        <FormControl><Input error={!!userForm.formState.errors.name} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={userForm.control} name="email" render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t('fieldEmail')}</FormLabel>
                        <FormControl><Input type="email" error={!!userForm.formState.errors.email} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={userForm.control} name="mobile" render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t('fieldMobile')}</FormLabel>
                        <FormControl><Input inputMode="numeric" maxLength={10} error={!!userForm.formState.errors.mobile} {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={userForm.control} name="role" render={({ field }) => (
                      <FormItem>
                        <FormLabel required>{t('fieldRole')}</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                          <SelectContent>
                            {OFFICIAL_ROLES.map((r) => (
                              <SelectItem key={r} value={r}>{tRoles(r)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={userForm.control} name="district_id" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('fieldDistrict')}</FormLabel>
                        <Select value={field.value || ''} onValueChange={(v) => { field.onChange(v); userForm.setValue('taluka_id', ''); }}>
                          <FormControl><SelectTrigger><SelectValue placeholder={t('selectDistrict')} /></SelectTrigger></FormControl>
                          <SelectContent>
                            {districts.map((d) => (
                              <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                    <FormField control={userForm.control} name="taluka_id" render={({ field }) => (
                      <FormItem>
                        <FormLabel>{t('fieldTaluka')}</FormLabel>
                        <Select value={field.value || ''} onValueChange={field.onChange} disabled={!selectedDistrict}>
                          <FormControl><SelectTrigger><SelectValue placeholder={t('selectTaluka')} /></SelectTrigger></FormControl>
                          <SelectContent>
                            {filteredTalukas.map((tal) => (
                              <SelectItem key={tal.id} value={tal.id}>{tal.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>
                  <p className="text-xs text-muted-foreground">{t('passwordNote')}</p>
                  <Button type="submit" loading={userForm.formState.isSubmitting}>{t('createUserBtn')}</Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ----------------------------------------------------------------- VLE / ASSK */}
        <TabsContent value="vle" className="mt-4">
          <Card>
            <CardHeader><CardTitle>{t('vleTitle')}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Form {...vleForm}>
                <form onSubmit={vleForm.handleSubmit(onCreateVle)} className="space-y-6" noValidate>
                  {/* Existing-VLE selector (searchable) */}
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">{t('existingVleLabel')}</label>
                    <Popover
                      open={vlePickerOpen}
                      onOpenChange={(o) => { setVlePickerOpen(o); if (!o) setVleQuery(''); }}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          role="combobox"
                          aria-expanded={vlePickerOpen}
                          className="w-full justify-between font-normal"
                        >
                          <span className="truncate">
                            {selectedVle ? `${selectedVle.name} — ${selectedVle.email}` : t('createNewVle')}
                          </span>
                          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
                        <div className="border-b p-2">
                          <Input
                            autoFocus
                            placeholder={t('searchVle')}
                            value={vleQuery}
                            onChange={(e) => setVleQuery(e.target.value)}
                          />
                        </div>
                        <div className="max-h-60 overflow-auto p-1">
                          <button
                            type="button"
                            onClick={() => { onSelectExistingVle(NEW_VLE); setVlePickerOpen(false); setVleQuery(''); }}
                            className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent"
                          >
                            <Check className={cn('h-4 w-4 shrink-0', isExistingVle ? 'opacity-0' : 'opacity-100')} />
                            <span>{t('createNewVle')}</span>
                          </button>
                          {filteredVleUsers.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => { onSelectExistingVle(u.id); setVlePickerOpen(false); setVleQuery(''); }}
                              className="flex w-full items-center gap-2 rounded-sm px-2 py-2 text-left text-sm hover:bg-accent"
                            >
                              <Check className={cn('h-4 w-4 shrink-0', existingVleId === u.id ? 'opacity-100' : 'opacity-0')} />
                              <span className="truncate">{u.name} — {u.email}</span>
                            </button>
                          ))}
                          {filteredVleUsers.length === 0 && (
                            <p className="px-2 py-3 text-center text-sm text-muted-foreground">{t('noVleFound')}</p>
                          )}
                        </div>
                      </PopoverContent>
                    </Popover>
                    <p className="text-xs text-muted-foreground">{t('existingVleHint')}</p>
                  </div>

                  {/* VLE details — hidden once an existing VLE is chosen */}
                  {isExistingVle ? (
                    <div className="rounded-md border bg-muted/40 p-3 text-sm">
                      <span className="font-medium">{t('addingCentreFor')}:</span>{' '}
                      {selectedVle ? `${selectedVle.name} · ${selectedVle.email} · ${selectedVle.mobile}` : ''}
                    </div>
                  ) : (
                    <section className="space-y-4">
                      <h3 className="text-sm font-semibold text-muted-foreground">{t('sectionVleDetails')}</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <FormField control={vleForm.control} name="name" render={({ field }) => (
                          <FormItem>
                            <FormLabel required>{t('fieldVleName')}</FormLabel>
                            <FormControl><Input error={!!vleForm.formState.errors.name} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={vleForm.control} name="email" render={({ field }) => (
                          <FormItem>
                            <FormLabel required>{t('fieldEmail')}</FormLabel>
                            <FormControl><Input type="email" error={!!vleForm.formState.errors.email} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={vleForm.control} name="mobile" render={({ field }) => (
                          <FormItem>
                            <FormLabel required>{t('fieldMobile')}</FormLabel>
                            <FormControl><Input inputMode="numeric" maxLength={10} error={!!vleForm.formState.errors.mobile} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                        <FormField control={vleForm.control} name="vle_address" render={({ field }) => (
                          <FormItem className="md:col-span-2">
                            <FormLabel required>{t('fieldResidentialAddress')}</FormLabel>
                            <FormControl><Textarea rows={2} error={!!vleForm.formState.errors.vle_address} {...field} /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )} />
                      </div>
                    </section>
                  )}

                  {/* ASSK centre details — always shown */}
                  <section className="space-y-4">
                    <h3 className="text-sm font-semibold text-muted-foreground">{t('sectionCentreDetails')}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <FormField control={vleForm.control} name="kiosk_id" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldKioskId')}</FormLabel>
                          <FormControl><Input placeholder={t('kioskIdPlaceholder')} error={!!vleForm.formState.errors.kiosk_id} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="center_name" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldCentreName')}</FormLabel>
                          <FormControl><Input error={!!vleForm.formState.errors.center_name} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="center_address" render={({ field }) => (
                        <FormItem className="md:col-span-2">
                          <FormLabel required>{t('fieldCentreAddress')}</FormLabel>
                          <FormControl><Textarea rows={2} error={!!vleForm.formState.errors.center_address} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="district_id" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldDistrict')}</FormLabel>
                          <Select
                            value={field.value || ''}
                            onValueChange={(v) => { field.onChange(v); vleForm.setValue('taluka_id', ''); vleForm.setValue('village_id', ''); }}
                          >
                            <FormControl><SelectTrigger><SelectValue placeholder={t('selectDistrict')} /></SelectTrigger></FormControl>
                            <SelectContent>
                              {districts.map((d) => (
                                <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="taluka_id" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldTaluka')}</FormLabel>
                          <Select
                            value={field.value || ''}
                            onValueChange={(v) => { field.onChange(v); vleForm.setValue('village_id', ''); }}
                            disabled={!vleDistrictId}
                          >
                            <FormControl><SelectTrigger><SelectValue placeholder={t('selectTaluka')} /></SelectTrigger></FormControl>
                            <SelectContent>
                              {vleFilteredTalukas.map((tal) => (
                                <SelectItem key={tal.id} value={tal.id}>{tal.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="village_id" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldVillage')}</FormLabel>
                          <Select value={field.value || ''} onValueChange={field.onChange} disabled={!vleTalukaId}>
                            <FormControl><SelectTrigger><SelectValue placeholder={t('selectVillage')} /></SelectTrigger></FormControl>
                            <SelectContent>
                              {vleVillages.map((v) => (
                                <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <div className="hidden md:block" />
                      <FormField control={vleForm.control} name="latitude" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldLatitude')}</FormLabel>
                          <FormControl><Input inputMode="decimal" placeholder={t('latitudePlaceholder')} error={!!vleForm.formState.errors.latitude} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                      <FormField control={vleForm.control} name="longitude" render={({ field }) => (
                        <FormItem>
                          <FormLabel required>{t('fieldLongitude')}</FormLabel>
                          <FormControl><Input inputMode="decimal" placeholder={t('longitudePlaceholder')} error={!!vleForm.formState.errors.longitude} {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )} />
                    </div>
                  </section>

                  <Button type="submit" loading={vleForm.formState.isSubmitting}>
                    {isExistingVle ? t('addCentreBtn') : t('createVleBtn')}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
