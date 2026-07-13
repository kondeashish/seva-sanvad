'use client';

import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { 
  Bell, 
  Mail, 
  MessageSquare, 
  Shield, 
  Clock, 
  Volume2,
  VolumeX,
  Save,
  Smartphone,
  AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { useNotifications, NotificationPreferences } from '@/contexts/notification-context';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { toast } from 'sonner';
import { redirect } from 'next/navigation';
import { useEffect } from 'react';

// Validation schema
const preferencesSchema = z.object({
  emailNotifications: z.boolean(),
  pushNotifications: z.boolean(),
  smsNotifications: z.boolean(),
  inAppNotifications: z.boolean(),
  feedbackUpdates: z.boolean(),
  systemAlerts: z.boolean(),
  policyUpdates: z.boolean(),
  reminders: z.boolean(),
  escalations: z.boolean(),
  assignments: z.boolean(),
  quietHoursEnabled: z.boolean(),
  quietHoursStart: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  quietHoursEnd: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  notificationSound: z.boolean(),
});

type PreferencesFormData = z.infer<typeof preferencesSchema>;

export default function NotificationPreferencesPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const { preferences, updatePreferences, sendNotification } = useNotifications();
  const t = useTranslations('notifications');
  const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      redirect('/auth/login?redirect=/notifications/preferences');
    }
  }, [isAuthenticated, isLoading]);

  const form = useForm<PreferencesFormData>({
    resolver: zodResolver(preferencesSchema),
    defaultValues: preferences,
  });

  // Update form when preferences change
  React.useEffect(() => {
    form.reset(preferences);
  }, [preferences, form]);

  const onSubmit = async (data: PreferencesFormData) => {
    setIsSaving(true);
    
    try {
      await updatePreferences(data);
      
      toast.success(t('preferencesUpdated'));
      
      trackUserInteraction('notification_preferences', 'update', {
        changes: Object.keys(data).filter(key => 
          data[key as keyof PreferencesFormData] !== preferences[key as keyof NotificationPreferences]
        ),
      });
    } catch (error) {
      toast.error(t('preferencesUpdateError'));
    } finally {
      setIsSaving(false);
    }
  };

  const testNotification = () => {
    sendNotification({
      type: 'system_alert',
      title: 'Test Notification',
      titleMarathi: 'चाचणी सूचना',
      message: 'This is a test notification to verify your settings.',
      messageMarathi: 'हे तुमच्या सेटिंग्जची पडताळणी करण्यासाठी एक चाचणी सूचना आहे.',
      priority: 'medium',
    });
    
    toast.success(t('testSent'));
    
    trackUserInteraction('notification_preferences', 'test_notification');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">{tCommon('loading')}</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <DashboardLayout title={t('preferences')} subtitle={t('preferencesPageDesc')}>
      <div className="max-w-4xl">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Delivery Methods */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5 text-primary" />
                  <span>{t('deliveryMethods')}</span>
                </CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="inAppNotifications"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          <Bell className="w-4 h-4" />
                          <span>{t('inAppNotifications')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('inAppDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="emailNotifications"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          <Mail className="w-4 h-4" />
                          <span>{t('emailNotifications')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('emailDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="smsNotifications"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          <MessageSquare className="w-4 h-4" />
                          <span>{t('smsNotifications')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('smsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="pushNotifications"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          <Smartphone className="w-4 h-4" />
                          <span>{t('pushNotifications')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('pushDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Notification Types */}
            <Card>
              <CardHeader>
                <CardTitle>{t('notificationTypes')}</CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="feedbackUpdates"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('feedbackUpdates')}</FormLabel>
                        <FormDescription>
                          {t('feedbackUpdatesDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="systemAlerts"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          <AlertTriangle className="w-4 h-4" />
                          <span>{t('systemAlerts')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('systemAlertsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="policyUpdates"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('policyUpdates')}</FormLabel>
                        <FormDescription>
                          {t('policyUpdatesDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="assignments"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('assignments')}</FormLabel>
                        <FormDescription>
                          {t('assignmentsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="escalations"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('escalations')}</FormLabel>
                        <FormDescription>
                          {t('escalationsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="reminders"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('reminders')}</FormLabel>
                        <FormDescription>
                          {t('assignmentsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Quiet Hours */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Clock className="w-5 h-5 text-primary" />
                  <span>{t('quietHours')}</span>
                </CardTitle>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <FormField
                  control={form.control}
                  name="quietHoursEnabled"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel>{t('enableQuietHours')}</FormLabel>
                        <FormDescription>
                          {t('enableQuietHoursDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />

                {form.watch('quietHoursEnabled') && (
                  <div className="grid grid-cols-2 gap-4 pl-4 border-l-2 border-gray-200">
                    <FormField
                      control={form.control}
                      name="quietHoursStart"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('startTime')}</FormLabel>
                          <FormControl>
                            <Input
                              type="time"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="quietHoursEnd"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>{t('endTime')}</FormLabel>
                          <FormControl>
                            <Input
                              type="time"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Sound Settings */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Volume2 className="w-5 h-5 text-primary" />
                  <span>{t('soundSettings')}</span>
                </CardTitle>
              </CardHeader>
              
              <CardContent>
                <FormField
                  control={form.control}
                  name="notificationSound"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center space-x-2">
                          {field.value ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                          <span>{t('notificationSound')}</span>
                        </FormLabel>
                        <FormDescription>
                          {t('notificationSoundsDescExtended')}
                        </FormDescription>
                      </div>
                      <FormControl>
                        <Switch
                          checked={field.value}
                          onCheckedChange={field.onChange}
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </CardContent>
            </Card>

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-6">
              <Button
                type="button"
                variant="outline"
                onClick={testNotification}
              >
                <Bell className="w-4 h-4 mr-2" />
                {t('testNotification')}
              </Button>
              
              <Button
                type="submit"
                disabled={isSaving}
                className="min-w-[120px]"
              >
                {isSaving ? (
                  <>
                    <div className="w-4 h-4 mr-2 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {t('saving')}
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    {t('savePreferences')}
                  </>
                )}
              </Button>
            </div>
          </form>
        </Form>
      </div>
    </DashboardLayout>
  );
}