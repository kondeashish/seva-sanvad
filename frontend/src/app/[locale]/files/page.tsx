'use client';

import React, { useEffect } from 'react';
import { FileManager } from '@/components/ui/file-manager';
import { FileProvider } from '@/contexts/file-context';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';

export default function FilesPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const tCommon = useTranslations('common');
  const tFiles = useTranslations('files');
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/auth/login?redirect=/files');
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p>{tCommon('loading')}</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <FileProvider>
      <DashboardLayout title={tFiles('management')} subtitle={tFiles('management')}>
        <FileManager />
      </DashboardLayout>
    </FileProvider>
  );
}
