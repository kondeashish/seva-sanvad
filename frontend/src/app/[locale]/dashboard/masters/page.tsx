'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CrudResource } from '@/components/ui/crud-resource';
import { type DataTableColumn } from '@/components/ui/data-table';
import { adminService } from '@/services/data-service';
import { UserRole } from '@seva-sanvad/shared';
import { Building2, MapPin, HelpCircle, Home } from 'lucide-react';
import { nameField, requiredSelect, requiredText } from '@/lib/form-validation';

type DistrictFormData = { name: string; code: string };
type TalukaFormData = { district_id: string; name: string; code: string };
type VillageFormData = { taluka_id: string; name: string; code: string; type: string };
type QuestionFormData = {
  question_en: string;
  question_mr: string;
  question_type: string;
  question_order: string;
  is_required: boolean;
};

const fmtDate = (v?: string) => (v ? new Date(v).toLocaleDateString() : '—');
const includesQuery = (values: unknown[], q: string) =>
  values.some((v) => String(v ?? '').toLowerCase().includes(q));

export default function AdminMastersPage() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const tv = useTranslations('validation');
  const [districts, setDistricts] = useState<any[]>([]);
  const [talukas, setTalukas] = useState<any[]>([]);
  const [villages, setVillages] = useState<any[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // ---- Validation schemas (mirror the backend rules) -----------------------
  const districtSchema = useMemo(
    () => z.object({ name: nameField(tv), code: requiredText(tv, { min: 1, max: 20 }) }),
    [tv]
  );
  const talukaSchema = useMemo(
    () =>
      z.object({
        district_id: requiredSelect(tv, 'selectDistrict'),
        name: nameField(tv),
        code: requiredText(tv, { min: 1, max: 20 }),
      }),
    [tv]
  );
  const villageSchema = useMemo(
    () =>
      z.object({
        taluka_id: requiredSelect(tv, 'selectTaluka'),
        name: nameField(tv),
        code: requiredText(tv, { min: 1, max: 20 }),
        type: requiredSelect(tv),
      }),
    [tv]
  );
  const questionSchema = useMemo(
    () =>
      z.object({
        question_en: requiredText(tv, { min: 3, max: 300 }),
        question_mr: requiredText(tv, { min: 3, max: 300 }),
        question_type: requiredSelect(tv),
        question_order: z.string().trim().regex(/^\d*$/, 'Order must be a number'),
        is_required: z.boolean(),
      }),
    [tv]
  );

  useEffect(() => {
    if (!isAuthenticated || user?.role !== UserRole.ADMIN) {
      router.push('/dashboard');
      return;
    }
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user, router]);

  const loadData = async () => {
    setLoading(true);
    const [d, t, v, q] = await Promise.all([
      adminService.listDistricts(),
      adminService.listTalukas(),
      adminService.listVillages(),
      adminService.listQuestions(),
    ]);
    if (d.success) setDistricts(d.data || []);
    if (t.success) setTalukas(t.data || []);
    if (v.success) setVillages(v.data || []);
    if (q.success) setQuestions(q.data || []);
    setLoading(false);
  };

  const questionPayload = (v: QuestionFormData) => ({
    question_en: v.question_en,
    question_mr: v.question_mr,
    question_type: v.question_type,
    is_required: v.is_required,
    ...(v.question_order ? { question_order: Number(v.question_order) } : {}),
  });

  // ---- Column definitions --------------------------------------------------
  const districtColumns: DataTableColumn<any>[] = [
    { id: 'name', header: 'Name', accessor: (r) => r.name, sortable: true },
    { id: 'code', header: 'Code', accessor: (r) => r.code, sortable: true },
    { id: 'created', header: 'Created', accessor: (r) => fmtDate(r.created_at) },
  ];
  const talukaColumns: DataTableColumn<any>[] = [
    { id: 'name', header: 'Name', accessor: (r) => r.name, sortable: true },
    { id: 'district', header: 'District', accessor: (r) => r.district_name || '—', sortable: true },
    { id: 'code', header: 'Code', accessor: (r) => r.code, sortable: true },
    { id: 'created', header: 'Created', accessor: (r) => fmtDate(r.created_at) },
  ];
  const villageColumns: DataTableColumn<any>[] = [
    { id: 'name', header: 'Name', accessor: (r) => r.name, sortable: true },
    { id: 'taluka', header: 'Taluka', accessor: (r) => r.taluka_name || '—', sortable: true },
    { id: 'district', header: 'District', accessor: (r) => r.district_name || '—' },
    {
      id: 'type',
      header: 'Type',
      accessor: (r) => <Badge variant="secondary" className="capitalize">{r.type || 'village'}</Badge>,
    },
    { id: 'code', header: 'Code', accessor: (r) => r.code },
  ];
  const questionColumns: DataTableColumn<any>[] = [
    { id: 'order', header: 'Order', accessor: (r) => r.question_order, sortable: true, className: 'w-16' },
    { id: 'en', header: 'English', accessor: (r) => r.question_en },
    { id: 'mr', header: 'Marathi', accessor: (r) => r.question_mr },
    {
      id: 'type',
      header: 'Type',
      accessor: (r) => <Badge variant="info" className="capitalize">{String(r.question_type).replace('_', '/')}</Badge>,
    },
    {
      id: 'required',
      header: 'Required',
      accessor: (r) =>
        r.is_required ? <Badge variant="warning">Required</Badge> : <Badge variant="outline">Optional</Badge>,
    },
  ];

  return (
    <DashboardLayout title="Master Data" subtitle="Manage districts, talukas, villages, and questionnaire">
      <Tabs defaultValue="districts">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="districts"><Building2 className="h-4 w-4 mr-2" />Districts</TabsTrigger>
          <TabsTrigger value="talukas"><MapPin className="h-4 w-4 mr-2" />Talukas</TabsTrigger>
          <TabsTrigger value="villages"><Home className="h-4 w-4 mr-2" />Villages</TabsTrigger>
          <TabsTrigger value="questions"><HelpCircle className="h-4 w-4 mr-2" />Questions</TabsTrigger>
        </TabsList>

        {/* Districts */}
        <TabsContent value="districts" className="mt-4">
          <CrudResource<any, DistrictFormData>
            title="Districts"
            data={districts}
            loading={loading}
            columns={districtColumns}
            getRowKey={(r) => r.id}
            searchPlaceholder="Search districts..."
            searchFilter={(r, q) => includesQuery([r.name, r.code], q)}
            schema={districtSchema}
            defaultValues={{ name: '', code: '' }}
            toFormValues={(r) => ({ name: r.name, code: r.code })}
            addLabel="Add District"
            editTitle="Edit District"
            deleteDescription={(r) => `Delete district "${r.name}"? This will remove it from the list.`}
            onChanged={loadData}
            onCreate={(v) => adminService.createDistrict(v)}
            onUpdate={(r, v) => adminService.updateDistrict(r.id, v)}
            onDelete={(r) => adminService.deleteDistrict(r.id)}
            renderFields={(form) => (
              <>
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Name</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.name} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Code</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.code} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}
          />
        </TabsContent>

        {/* Talukas */}
        <TabsContent value="talukas" className="mt-4">
          <CrudResource<any, TalukaFormData>
            title="Talukas"
            data={talukas}
            loading={loading}
            columns={talukaColumns}
            getRowKey={(r) => r.id}
            searchPlaceholder="Search talukas..."
            searchFilter={(r, q) => includesQuery([r.name, r.code, r.district_name], q)}
            schema={talukaSchema}
            defaultValues={{ district_id: '', name: '', code: '' }}
            toFormValues={(r) => ({ district_id: r.district_id, name: r.name, code: r.code })}
            addLabel="Add Taluka"
            editTitle="Edit Taluka"
            deleteDescription={(r) => `Delete taluka "${r.name}"? This will remove it from the list.`}
            onChanged={loadData}
            onCreate={(v) => adminService.createTaluka(v)}
            onUpdate={(r, v) => adminService.updateTaluka(r.id, v)}
            onDelete={(r) => adminService.deleteTaluka(r.id)}
            renderFields={(form) => (
              <>
                <FormField control={form.control} name="district_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>District</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select district" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {districts.map((d) => (
                          <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Taluka name</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.name} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Code</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.code} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}
          />
        </TabsContent>

        {/* Villages / City */}
        <TabsContent value="villages" className="mt-4">
          <CrudResource<any, VillageFormData>
            title="Villages / City"
            data={villages}
            loading={loading}
            columns={villageColumns}
            getRowKey={(r) => r.id}
            searchPlaceholder="Search villages..."
            searchFilter={(r, q) => includesQuery([r.name, r.code, r.taluka_name, r.district_name], q)}
            schema={villageSchema}
            defaultValues={{ taluka_id: '', name: '', code: '', type: 'village' }}
            toFormValues={(r) => ({ taluka_id: r.taluka_id, name: r.name, code: r.code, type: r.type || 'village' })}
            addLabel="Add Village / City"
            editTitle="Edit Village / City"
            deleteDescription={(r) => `Delete "${r.name}"? This will remove it from the list.`}
            onChanged={loadData}
            onCreate={(v) => adminService.createVillage(v)}
            onUpdate={(r, v) => adminService.updateVillage(r.id, v)}
            onDelete={(r) => adminService.deleteVillage(r.id)}
            renderFields={(form) => (
              <>
                <FormField control={form.control} name="taluka_id" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Taluka</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue placeholder="Select taluka" /></SelectTrigger></FormControl>
                      <SelectContent>
                        {talukas.map((tal) => (
                          <SelectItem key={tal.id} value={tal.id}>
                            {tal.name}{tal.district_name ? ` — ${tal.district_name}` : ''}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="name" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Village / City name</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.name} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="code" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Code</FormLabel>
                    <FormControl><Input error={!!form.formState.errors.code} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="type" render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                      <SelectContent>
                        <SelectItem value="village">Village</SelectItem>
                        <SelectItem value="city">City</SelectItem>
                        <SelectItem value="town">Town</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )} />
              </>
            )}
          />
        </TabsContent>

        {/* Questions */}
        <TabsContent value="questions" className="mt-4">
          <CrudResource<any, QuestionFormData>
            title="Questions"
            data={questions}
            loading={loading}
            columns={questionColumns}
            getRowKey={(r) => r.id}
            searchPlaceholder="Search questions..."
            searchFilter={(r, q) => includesQuery([r.question_en, r.question_mr, r.question_type], q)}
            schema={questionSchema}
            defaultValues={{ question_en: '', question_mr: '', question_type: 'yes_no', question_order: '', is_required: true }}
            toFormValues={(r) => ({
              question_en: r.question_en,
              question_mr: r.question_mr,
              question_type: r.question_type,
              question_order: r.question_order != null ? String(r.question_order) : '',
              is_required: !!r.is_required,
            })}
            addLabel="Add Question"
            editTitle="Edit Question"
            deleteDescription={(r) => `Delete this question? "${r.question_en}"`}
            onChanged={loadData}
            onCreate={(v) => adminService.createQuestion(questionPayload(v))}
            onUpdate={(r, v) => adminService.updateQuestion(r.id, questionPayload(v))}
            onDelete={(r) => adminService.deleteQuestion(r.id)}
            renderFields={(form) => (
              <>
                <FormField control={form.control} name="question_en" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>English</FormLabel>
                    <FormControl><Textarea error={!!form.formState.errors.question_en} rows={2} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <FormField control={form.control} name="question_mr" render={({ field }) => (
                  <FormItem>
                    <FormLabel required>Marathi</FormLabel>
                    <FormControl><Textarea error={!!form.formState.errors.question_mr} rows={2} {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
                <div className="grid grid-cols-2 gap-3">
                  <FormField control={form.control} name="question_type" render={({ field }) => (
                    <FormItem>
                      <FormLabel required>Type</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="yes_no">Yes / No</SelectItem>
                          <SelectItem value="text">Text</SelectItem>
                          <SelectItem value="rating">Rating</SelectItem>
                          <SelectItem value="select">Select</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />
                  <FormField control={form.control} name="question_order" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Order</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min={0}
                          placeholder="e.g. 1"
                          error={!!form.formState.errors.question_order}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />
                </div>
                <FormField control={form.control} name="is_required" render={({ field }) => (
                  <FormItem className="flex items-center justify-between rounded-md border p-3 space-y-0">
                    <FormLabel className="mb-0">Required question</FormLabel>
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                  </FormItem>
                )} />
              </>
            )}
          />
        </TabsContent>
      </Tabs>
    </DashboardLayout>
  );
}
