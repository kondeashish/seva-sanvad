'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { QrCode, User, Send, CheckCircle, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { QRScanner } from '@/components/ui/qr-scanner';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { feedbackService } from '@/services/feedback-service';
import { asskService, qrService, adminService } from '@/services/data-service';
import { toast } from 'sonner';
import { mobileField, nameField, optionalEmailField } from '@/lib/form-validation';
import { cn } from '@/lib/utils';

const RATING_OPTIONS = [
  { value: 5, labelEn: 'Excellent (5 Marks)', labelMr: 'अतिउत्कृष्ट (गुण ५)' },
  { value: 4, labelEn: 'Very Good (4 Marks)', labelMr: 'उत्कृष्ट (गुण 4)' },
  { value: 3, labelEn: 'Good (3 Marks)', labelMr: 'चांगला (गुण 3)' },
  { value: 2, labelEn: 'Average (2 Marks)', labelMr: 'बरा (गुण २)' },
  { value: 1, labelEn: 'Poor (1 Mark)', labelMr: 'वाईट (गुण 1)' },
];

const YES_NO_LABELS = {
  yes: { en: 'Yes', mr: 'होय' },
  no: { en: 'No', mr: 'नाही' },
};

// Every question/option label in the questionnaire step shows English on top and
// Marathi below, regardless of the active UI locale — the citizen reading the
// physical form (often bilingual signage) always sees both.
function BilingualLabel({ en, mr, required, className }: {
  en: React.ReactNode;
  mr?: React.ReactNode | undefined;
  required?: boolean | undefined;
  className?: string;
}) {
  return (
    <span className={cn('block', className)}>
      <span className="block">
        {en}
        {required && <span className="text-destructive"> *</span>}
      </span>
      {mr && <span className="block text-sm font-normal text-muted-foreground mt-0.5">{mr}</span>}
    </span>
  );
}

type Question = {
  id: string;
  question_order: number;
  question_en: string;
  question_mr: string;
  question_type: 'yes_no' | 'text' | 'rating' | 'select';
  options?: unknown;
  is_required?: boolean;
};

// Fallback questions (used only if the questions API is unreachable). These have
// no DB id, so no per-question responses are stored — the fixed columns still are.
const DEFAULT_QUESTIONS: Question[] = [
  { id: '', question_order: 1, question_en: 'Whether Citizen has availed Service from ASSK Center?', question_mr: 'नागरिकाने ASSK केंद्राच्या माध्यमातून सेवा प्राप्त केली आहे का?', question_type: 'yes_no' },
  { id: '', question_order: 2, question_en: 'Service name or Application ID', question_mr: 'सेवेचे नाव किंवा अर्ज क्रमांक', question_type: 'text' },
  { id: '', question_order: 3, question_en: 'Was the information provided properly by the centre operator?', question_mr: 'केंद्र चालकाकडून व्यवस्थितरित्या माहिती देण्यात आली का?', question_type: 'yes_no' },
  { id: '', question_order: 4, question_en: 'Has the rate chart been displayed in a visible area?', question_mr: 'सर्व सेवांचे दरपत्रक दर्शनिय भागात प्रदर्शित केले आहे का?', question_type: 'yes_no' },
  { id: '', question_order: 5, question_en: 'Were you charged more than the prescribed fee?', question_mr: 'विहित शुल्कापेक्षा अधिक शुल्क आकारले आहे का?', question_type: 'yes_no' },
  { id: '', question_order: 6, question_en: 'Were you provided a receipt?', question_mr: 'शुल्काची पावती दिली आहे का?', question_type: 'yes_no' },
  { id: '', question_order: 7, question_en: 'Are you satisfied with the service?', question_mr: 'सेवेबद्दल समाधानी आहात का?', question_type: 'yes_no' },
  { id: '', question_order: 8, question_en: 'Please rate this Aaple Sarkar Seva Kendra out of 5', question_mr: 'सदर आपले सरकार सेवा केंद्रास ५ पैकी किती गुण', question_type: 'rating' },
  { id: '', question_order: 9, question_en: 'Feedback / Remarks (max 500 characters)', question_mr: 'अभिप्राय / टिपणी (५०० अक्षरे)', question_type: 'text' },
];

// Standard questions whose answer maps to a fixed feedback column (by order).
const YESNO_FIELD_BY_ORDER: Record<number, keyof FormData> = {
  1: 'has_availed_service',
  3: 'information_provided_properly',
  4: 'rate_chart_displayed',
  5: 'excess_fee_charged',
  6: 'receipt_provided',
  7: 'service_satisfaction',
};

type FormData = {
  assk_center_id: string;
  citizen_name: string;
  citizen_mobile: string;
  citizen_email?: string;
  has_availed_service: 'yes' | 'no';
  service_name?: string;
  application_id?: string;
  information_provided_properly?: 'yes' | 'no';
  rate_chart_displayed?: 'yes' | 'no';
  excess_fee_charged?: 'yes' | 'no';
  receipt_provided?: 'yes' | 'no';
  service_satisfaction?: 'yes' | 'no';
  rating: number;
  comments?: string;
  wants_escalation?: 'yes' | 'no';
};

// Orders 1–9 are the standard questions rendered as fixed react-hook-form fields;
// anything else is an admin-added question rendered generically (and may be required).
const STANDARD_ORDERS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9]);

function YesNoField({ form, name, label }: {
  form: ReturnType<typeof useForm<FormData>>;
  name: keyof FormData;
  label: React.ReactNode;
}) {
  return (
    <FormField
      control={form.control}
      name={name as 'has_availed_service'}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <RadioGroup value={field.value as string} onValueChange={field.onChange} className="flex gap-6">
              <div className="flex items-center gap-2"><RadioGroupItem value="yes" id={`${name}-yes`} /><Label htmlFor={`${name}-yes`}><BilingualLabel en={YES_NO_LABELS.yes.en} mr={YES_NO_LABELS.yes.mr} /></Label></div>
              <div className="flex items-center gap-2"><RadioGroupItem value="no" id={`${name}-no`} /><Label htmlFor={`${name}-no`}><BilingualLabel en={YES_NO_LABELS.no.en} mr={YES_NO_LABELS.no.mr} /></Label></div>
            </RadioGroup>
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export function FeedbackQuestionnaireForm({ locale }: { locale: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useTranslations('feedback');
  const tv = useTranslations('validation');
  const [step, setStep] = useState(0);
  const [qrGateStatus, setQrGateStatus] = useState<'checking' | 'needsManualScan' | 'resolved'>(
    () => (searchParams.get('kiosk_id') ? 'checking' : 'needsManualScan')
  );
  const [submitting, setSubmitting] = useState(false);
  const [centerInfo, setCenterInfo] = useState<{ id: string; name: string; kiosk_id: string } | null>(null);
  const [services, setServices] = useState<Array<{ id: string; name_en: string; name_mr?: string }>>([]);
  const [questions, setQuestions] = useState<Question[]>(DEFAULT_QUESTIONS);
  const [dynamicAnswers, setDynamicAnswers] = useState<Record<string, string>>({});
  const [dynamicErrors, setDynamicErrors] = useState<Record<string, string>>({});

  const schema = useMemo(
    () =>
      z
        .object({
          assk_center_id: z.string().min(1),
          citizen_name: nameField(tv),
          citizen_mobile: mobileField(tv),
          citizen_email: optionalEmailField(tv),
          has_availed_service: z.enum(['yes', 'no']),
          service_name: z.string().optional(),
          application_id: z.string().optional(),
          information_provided_properly: z.enum(['yes', 'no']).optional(),
          rate_chart_displayed: z.enum(['yes', 'no']).optional(),
          excess_fee_charged: z.enum(['yes', 'no']).optional(),
          receipt_provided: z.enum(['yes', 'no']).optional(),
          service_satisfaction: z.enum(['yes', 'no']).optional(),
          rating: z.number().min(1, tv('selectOption')).max(5),
          comments: z.string().max(500, tv('maxLength', { max: 500 })).optional(),
          wants_escalation: z.enum(['yes', 'no']).optional(),
        })
        .refine((d) => d.has_availed_service === 'no' || d.service_name || d.application_id, {
          message: tv('serviceOrAppRequired'),
          path: ['service_name'],
        }),
    [tv]
  );

  const form = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      assk_center_id: '',
      citizen_name: '',
      citizen_mobile: '',
      citizen_email: '',
      has_availed_service: 'yes',
      service_name: '',
      application_id: '',
      rating: 0,
      comments: '',
    },
  });

  const hasAvailed = form.watch('has_availed_service');
  const ratingValue = form.watch('rating');

  useEffect(() => {
    const kioskId = searchParams.get('kiosk_id');
    if (!kioskId) {
      setQrGateStatus('needsManualScan');
      return;
    }
    setQrGateStatus('checking');
    let cancelled = false;
    asskService.getByKiosk(kioskId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) {
        form.setValue('assk_center_id', res.data.id);
        setCenterInfo({ id: res.data.id, name: res.data.name, kiosk_id: res.data.kiosk_id });
        setQrGateStatus('resolved');
        setStep(1);
      } else {
        toast.error(t('invalidKioskQr'));
        setQrGateStatus('needsManualScan');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [searchParams, form, t]);

  useEffect(() => {
    adminService.listServices().then((res) => {
      if (res.success) setServices(res.data || []);
    });
    adminService.listQuestions().then((res) => {
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setQuestions(
          [...res.data].sort((a, b) => (a.question_order ?? 0) - (b.question_order ?? 0))
        );
      } else {
        // Falling back to DEFAULT_QUESTIONS (no DB id) means buildResponses() will skip every
        // question, so this submission's answers never reach feedback_question_responses.
        console.warn(
          'listQuestions() returned no active questions — falling back to DEFAULT_QUESTIONS; this submission\'s questionnaire responses will NOT be persisted.'
        );
      }
    });
  }, []);

  const handleQrScan = useCallback(async (data: string) => {
    const res = await qrService.resolve(data);
    if (res.success && res.data) {
      form.setValue('assk_center_id', res.data.id);
      setCenterInfo({ id: res.data.id, name: res.data.name, kiosk_id: res.data.kiosk_id });
      setStep(1);
      toast.success(t('qrScanSuccess'));
    } else {
      toast.error(t('invalidQr'));
    }
  }, [form, t]);

  const questionLabel = (q: Question, required?: boolean) => (
    <BilingualLabel en={q.question_en} mr={q.question_mr} required={required} />
  );

  const renderGenericQuestion = (q: Question) => {
    const label = questionLabel(q, q.is_required);
    const value = dynamicAnswers[q.id] ?? '';
    const setValue = (v: string) => {
      setDynamicAnswers((prev) => ({ ...prev, [q.id]: v }));
      setDynamicErrors((prev) => {
        if (!prev[q.id]) return prev;
        const next = { ...prev };
        delete next[q.id];
        return next;
      });
    };
    const err = dynamicErrors[q.id];

    let control: React.ReactNode;
    if (q.question_type === 'yes_no') {
      control = (
        <RadioGroup value={value} onValueChange={setValue} className="flex gap-6">
          <div className="flex items-center gap-2"><RadioGroupItem value="yes" id={`q-${q.id}-yes`} /><Label htmlFor={`q-${q.id}-yes`}><BilingualLabel en={YES_NO_LABELS.yes.en} mr={YES_NO_LABELS.yes.mr} /></Label></div>
          <div className="flex items-center gap-2"><RadioGroupItem value="no" id={`q-${q.id}-no`} /><Label htmlFor={`q-${q.id}-no`}><BilingualLabel en={YES_NO_LABELS.no.en} mr={YES_NO_LABELS.no.mr} /></Label></div>
        </RadioGroup>
      );
    } else if (q.question_type === 'rating') {
      control = (
        <RadioGroup value={value} onValueChange={setValue} className="space-y-2">
          {RATING_OPTIONS.map((opt) => (
            <div key={opt.value} className="flex items-center gap-2">
              <RadioGroupItem value={String(opt.value)} id={`q-${q.id}-${opt.value}`} />
              <Label htmlFor={`q-${q.id}-${opt.value}`}><BilingualLabel en={opt.labelEn} mr={opt.labelMr} /></Label>
            </div>
          ))}
        </RadioGroup>
      );
    } else if (q.question_type === 'select') {
      const options = Array.isArray(q.options) ? (q.options as unknown[]) : [];
      control = (
        <Select value={value} onValueChange={setValue}>
          <SelectTrigger><SelectValue placeholder={locale === 'mr' ? 'निवडा' : 'Select'} /></SelectTrigger>
          <SelectContent>
            {options.map((opt, i) => {
              const val = typeof opt === 'string' ? opt : String((opt as { value?: string }).value ?? i);
              const lbl = typeof opt === 'string' ? opt : String((opt as { label?: string }).label ?? val);
              return <SelectItem key={i} value={val}>{lbl}</SelectItem>;
            })}
          </SelectContent>
        </Select>
      );
    } else {
      control = <Textarea value={value} onChange={(e) => setValue(e.target.value)} rows={3} maxLength={500} />;
    }

    return (
      <FormItem key={q.id}>
        <FormLabel className={err ? 'text-destructive' : undefined}>{label}</FormLabel>
        {control}
        {err && <p className="text-sm font-medium text-destructive">{err}</p>}
      </FormItem>
    );
  };

  const renderQuestion = (q: Question) => {
    const order = q.question_order;
    const label = questionLabel(q);

    if (order in YESNO_FIELD_BY_ORDER) {
      const fieldName = YESNO_FIELD_BY_ORDER[order]!;
      return <YesNoField key={q.id || `o${order}`} form={form} name={fieldName} label={label} />;
    }

    if (order === 2) {
      if (hasAvailed !== 'yes') return null;
      return (
        <div key={q.id || 'o2'} className="space-y-4 pl-4 border-l-2 border-primary/20">
          <FormField control={form.control} name="service_name" render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <Select onValueChange={field.onChange} value={field.value ?? ''}>
                <FormControl><SelectTrigger><SelectValue placeholder={locale === 'mr' ? 'सेवा निवडा' : 'Select service'} /></SelectTrigger></FormControl>
                <SelectContent>
                  {services.map((s) => (
                    <SelectItem key={s.id} value={s.name_en}>
                      {s.name_mr && s.name_mr !== s.name_en ? <BilingualLabel en={s.name_en} mr={s.name_mr} /> : s.name_en}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )} />
          <FormField control={form.control} name="application_id" render={({ field }) => (
            <FormItem><FormLabel><BilingualLabel en="Application ID" mr="अर्ज क्रमांक" /></FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
          )} />
        </div>
      );
    }

    if (order === 8) {
      return (
        <div key={q.id || 'o8'} className="space-y-4">
          <FormField control={form.control} name="rating" render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <RadioGroup value={String(field.value || '')} onValueChange={(v) => field.onChange(parseInt(v, 10))} className="space-y-2">
                  {RATING_OPTIONS.map((opt) => (
                    <div key={opt.value} className="flex items-center gap-2">
                      <RadioGroupItem value={String(opt.value)} id={`rating-${opt.value}`} />
                      <Label htmlFor={`rating-${opt.value}`}><BilingualLabel en={opt.labelEn} mr={opt.labelMr} /></Label>
                    </div>
                  ))}
                </RadioGroup>
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
          {ratingValue > 0 && ratingValue <= 2 && (
            <div className="pl-4 border-l-2 border-destructive/30">
              <YesNoField
                form={form}
                name="wants_escalation"
                label={<BilingualLabel en="Do you wish to escalate this to a higher authority?" mr="आपण याबाबत वरिष्ठ अधिकाऱ्यांकडे तक्रार वाढवू इच्छिता का?" />}
              />
            </div>
          )}
        </div>
      );
    }

    if (order === 9) {
      return (
        <FormField key={q.id || 'o9'} control={form.control} name="comments" render={({ field }) => (
          <FormItem>
            <FormLabel>{label}</FormLabel>
            <FormControl><Textarea {...field} maxLength={500} rows={4} /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
      );
    }

    // Admin-added / non-standard questions
    return renderGenericQuestion(q);
  };

  const buildResponses = (data: FormData) => {
    const responses: Array<{ question_id: string; response_value: string }> = [];
    for (const q of questions) {
      if (!q.id) continue; // fallback questions have no DB id
      let val: unknown;
      if (q.question_order in YESNO_FIELD_BY_ORDER) val = (data as Record<string, unknown>)[YESNO_FIELD_BY_ORDER[q.question_order]!];
      else if (q.question_order === 2) val = data.service_name || data.application_id;
      else if (q.question_order === 8) val = data.rating;
      else if (q.question_order === 9) val = data.comments;
      else val = dynamicAnswers[q.id];
      if (val !== undefined && val !== null && String(val) !== '') {
        responses.push({ question_id: q.id, response_value: String(val) });
      }
    }
    return responses;
  };

  // Admin-added questions can be marked required; enforce them since they live
  // outside react-hook-form (in `dynamicAnswers`).
  const validateDynamicRequired = () => {
    const errs: Record<string, string> = {};
    for (const q of questions) {
      if (q.id && q.is_required && !STANDARD_ORDERS.has(q.question_order)) {
        const answer = (dynamicAnswers[q.id] ?? '').toString().trim();
        if (!answer) errs[q.id] = tv('questionRequired');
      }
    }
    setDynamicErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const onSubmit = async (data: FormData) => {
    if (!validateDynamicRequired()) {
      setStep(2);
      return;
    }
    setSubmitting(true);
    try {
      const responses = buildResponses(data);
      const res = await feedbackService.submit({
        citizen_name: data.citizen_name,
        citizen_mobile: data.citizen_mobile,
        ...(data.citizen_email ? { citizen_email: data.citizen_email } : {}),
        assk_center_id: data.assk_center_id,
        has_availed_service: data.has_availed_service === 'yes',
        ...(data.service_name ? { service_name: data.service_name } : {}),
        ...(data.application_id ? { application_id: data.application_id } : {}),
        ...(data.information_provided_properly ? { information_provided_properly: data.information_provided_properly === 'yes' } : {}),
        ...(data.rate_chart_displayed ? { rate_chart_displayed: data.rate_chart_displayed === 'yes' } : {}),
        ...(data.excess_fee_charged ? { excess_fee_charged: data.excess_fee_charged === 'yes' } : {}),
        ...(data.receipt_provided ? { receipt_provided: data.receipt_provided === 'yes' } : {}),
        ...(data.service_satisfaction ? { service_satisfaction: data.service_satisfaction === 'yes' } : {}),
        rating: data.rating,
        ...(data.comments ? { comments: data.comments } : {}),
        ...(data.rating <= 2 && data.wants_escalation ? { wants_escalation: data.wants_escalation === 'yes' } : {}),
        ...(responses.length ? { responses } : {}),
        submission_method: 'qr_code',
      });
      if (res.success) {
        const feedbackId = res.data?.feedback_id || res.data?.tracking_info?.id;
        router.push(`/feedback/success?id=${feedbackId}`);
      } else {
        toast.error(res.error?.message || 'Submission failed');
      }
    } catch {
      toast.error('Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = ['QR Scan', 'Citizen Info', 'Questionnaire', 'Review'];
  const progress = ((step + 1) / steps.length) * 100;

  return (
    <div className="max-w-2xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">{t('submitTitle')}</h1>
        <p className="text-gray-600 mt-1">{t('submitSubtitle')}</p>
        <Progress value={progress} className="mt-4" />
        <p className="text-sm text-gray-500 mt-2">Step {step + 1} of {steps.length}: {steps[step]}</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          {step === 0 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><QrCode className="h-5 w-5" />{t('scanQrTitle')}</CardTitle></CardHeader>
              <CardContent>
                {qrGateStatus === 'checking' ? (
                  <div className="flex flex-col items-center justify-center gap-3 py-10" role="status" aria-live="polite">
                    <Spinner size="lg" label="" className="text-primary" />
                    <p className="text-sm text-muted-foreground">{t('checkingKioskQr')}</p>
                  </div>
                ) : (
                  <>
                    <QRScanner onScan={handleQrScan} />
                    {centerInfo && (
                      <div className="mt-4 p-3 bg-green-50 rounded-lg text-sm">
                        <CheckCircle className="inline h-4 w-4 text-green-600 mr-1" />
                        {centerInfo.name} (Kiosk: {centerInfo.kiosk_id})
                      </div>
                    )}
                    <Button type="button" className="mt-4 w-full" onClick={() => setStep(1)} disabled={!form.getValues('assk_center_id')}>
                      Continue <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </>
                )}
              </CardContent>
            </Card>
          )}

          {step === 1 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><User className="h-5 w-5" />{t('citizenDetails')}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <FormField control={form.control} name="citizen_name" render={({ field }) => (
                  <FormItem><FormLabel>{t('fullName')}</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="citizen_mobile" render={({ field }) => (
                  <FormItem><FormLabel>{t('mobileNumber')}</FormLabel><FormControl><Input {...field} maxLength={10} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name="citizen_email" render={({ field }) => (
                  <FormItem><FormLabel>{t('emailOptional')}</FormLabel><FormControl><Input type="email" {...field} /></FormControl><FormMessage /></FormItem>
                )} />
                <div className="flex gap-2">
                  {/* TEMP: Back-to-QR-scan hidden while the scan step is bypassed. */}
                  <Button type="button" className="flex-1" onClick={async () => { if (await form.trigger(['citizen_name', 'citizen_mobile', 'citizen_email'])) setStep(2); }}>Continue <ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <CardHeader><CardTitle>{t('questionnaire')}</CardTitle></CardHeader>
              <CardContent className="space-y-6">
                {questions.map((q) => renderQuestion(q))}

                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(1)}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                  <Button type="button" className="flex-1" onClick={async () => {
                    const fields: Array<keyof FormData> = ['has_availed_service', 'rating'];
                    if (hasAvailed === 'yes') fields.push('service_name', 'application_id');
                    const valid = await form.trigger(fields);
                    const dynValid = validateDynamicRequired();
                    if (valid && dynValid) setStep(3);
                  }}>Review <ArrowRight className="ml-2 h-4 w-4" /></Button>
                </div>
              </CardContent>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Send className="h-5 w-5" />{t('reviewSubmit')}</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {centerInfo && <p className="text-sm"><strong>Center:</strong> {centerInfo.name}</p>}
                <p className="text-sm"><strong>Name:</strong> {form.getValues('citizen_name')}</p>
                <p className="text-sm"><strong>Mobile:</strong> {form.getValues('citizen_mobile')}</p>
                <p className="text-sm"><strong>Rating:</strong> {form.getValues('rating')}/5</p>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setStep(2)}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>
                  <Button type="submit" className="flex-1" loading={submitting}><Send className="mr-2 h-4 w-4" />{t('submitFeedback')}</Button>
                </div>
              </CardContent>
            </Card>
          )}
        </form>
      </Form>
    </div>
  );
}
