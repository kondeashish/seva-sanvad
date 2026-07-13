'use client';

import { NotificationCenter } from '@/components/ui/notification-center';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations } from 'next-intl';
import { redirect } from 'next/navigation';
import { useEffect } from 'react';

export default function NotificationsPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const t = useTranslations('notifications');

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      redirect('/auth/login?redirect=/notifications');
    }
  }, [isAuthenticated, isLoading]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center">
        <div className="text-center">Loading notifications...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <DashboardLayout title={t('title')} subtitle={t('notificationsPageDesc')}>
      <NotificationCenter />
    </DashboardLayout>
  );
}
