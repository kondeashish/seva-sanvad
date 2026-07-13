'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';

export default function ProfilePage() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const router = useRouter();
  const t = useTranslations('nav');

  useEffect(() => {
    if (!isAuthenticated) router.push('/auth/login?redirect=/profile');
  }, [isAuthenticated, router]);

  if (!user) return null;

  return (
    <DashboardLayout title={t('profile')} subtitle="Manage your account settings">
      <Card className="max-w-lg">
        <CardHeader><CardTitle>{t('profile')}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div><Label>Name</Label><Input defaultValue={user.name} disabled /></div>
          <div><Label>Email</Label><Input defaultValue={user.email} disabled /></div>
          <div><Label>Mobile</Label><Input defaultValue={user.mobile} disabled /></div>
          <div><Label>Role</Label><Input defaultValue={user.role} disabled /></div>
          <Button variant="outline" onClick={() => router.push('/notifications/preferences')}>
            Notification Preferences
          </Button>
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
