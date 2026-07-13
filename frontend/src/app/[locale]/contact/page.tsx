'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Building2, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { toast } from 'sonner';
import { emailField, nameField, requiredText } from '@/lib/form-validation';

type ContactFormData = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

export default function ContactPage() {
  const t = useTranslations('pages.contact');
  const tv = useTranslations('validation');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const schema = useMemo(
    () =>
      z.object({
        name: nameField(tv),
        email: emailField(tv),
        subject: requiredText(tv, { min: 3, max: 150 }),
        message: requiredText(tv, { min: 10, max: 1000 }),
      }),
    [tv]
  );

  const form = useForm<ContactFormData>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', subject: '', message: '' },
  });

  const onSubmit = async (_data: ContactFormData) => {
    setIsSubmitting(true);
    await new Promise((resolve) => setTimeout(resolve, 600));
    setIsSubmitting(false);
    toast.success(t('submitSuccess'));
    form.reset();
  };

  return (
    <>
      <Header />
      <main id="main-content" className="flex-1 py-12 sm:py-16">
        <div className="container-government">
          <div className="mx-auto max-w-2xl text-center mb-12">
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t('title')}</h1>
            <p className="mt-4 text-lg text-muted-foreground">{t('subtitle')}</p>
          </div>

          <div className="grid gap-8 lg:grid-cols-2 max-w-5xl mx-auto">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" aria-hidden />
                  {t('officeTitle')}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-muted-foreground">
                <p className="font-medium text-foreground">{t('officeName')}</p>
                <p>{t('officeDept')}</p>
                <p className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 shrink-0 mt-1" aria-hidden />
                  {t('address')}
                </p>
                <p className="flex items-center gap-2">
                  <Phone className="h-4 w-4 shrink-0" aria-hidden />
                  {t('phone')}
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="h-4 w-4 shrink-0" aria-hidden />
                  {t('email')}
                </p>
                <div className="pt-2 border-t">
                  <p className="flex items-center gap-2 font-medium text-foreground mb-2">
                    <Clock className="h-4 w-4" aria-hidden />
                    {t('hoursTitle')}
                  </p>
                  <p>{t('hoursWeekday')}</p>
                  <p>{t('hoursSaturday')}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t('formTitle')}</CardTitle>
              </CardHeader>
              <CardContent>
                <Form {...form}>
                  <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    <FormField
                      control={form.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('nameLabel')}</FormLabel>
                          <FormControl>
                            <Input error={!!form.formState.errors.name} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('emailLabel')}</FormLabel>
                          <FormControl>
                            <Input type="email" error={!!form.formState.errors.email} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="subject"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('subjectLabel')}</FormLabel>
                          <FormControl>
                            <Input error={!!form.formState.errors.subject} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="message"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('messageLabel')}</FormLabel>
                          <FormControl>
                            <Textarea rows={4} error={!!form.formState.errors.message} {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <Button type="submit" className="w-full" disabled={isSubmitting} loading={isSubmitting}>
                      {t('submit')}
                    </Button>
                  </form>
                </Form>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
