'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { FullPageLoader } from '@/components/ui/spinner';
import { useAuth } from '@/contexts/auth-context';
import { useAnalytics } from '@/contexts/analytics-context';
import { useTranslations } from 'next-intl';
import { UserRole } from '@seva-sanvad/shared';
import {
  VLEDashboard,
  TahsildarDashboard,
  SDODashboard,
  CollectorDashboard,
  AdminDashboard,
} from '@/components/dashboard/dashboard-exports';

export default function DashboardPage() {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useAuth();
  const t = useTranslations('dashboard.page');
  const { trackPageView } = useAnalytics();
  
  const [dashboardLoading, setDashboardLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/auth/login?redirect=/dashboard');
      return;
    }

    if (isAuthenticated && user) {
      trackPageView('/dashboard', {
        user_role: user.role,
        user_id: user.id,
      });
      
      setDashboardLoading(false);
    }
  }, [isAuthenticated, isLoading, user, router, trackPageView]);

  if (isLoading || dashboardLoading) {
    return <FullPageLoader title={t('loading')} subtitle={t('pleaseWait')} />;
  }

  if (!isAuthenticated || !user) {
    return null;
  }

  const renderDashboard = () => {
    switch (user.role) {
      case UserRole.VLE:
        return <VLEDashboard />;
      
      case UserRole.TAHSILDAR:
        return <TahsildarDashboard />;
      
      case UserRole.SDO:
        return <SDODashboard />;
      
      case UserRole.DY_COLLECTOR:
        return <CollectorDashboard role="DY_COLLECTOR" />;
      
      case UserRole.COLLECTOR:
        return <CollectorDashboard role="COLLECTOR" />;
      
      case UserRole.ADMIN:
        return <AdminDashboard />;
      
      default:
        return (
          <div className="min-h-screen bg-gray-50 flex items-center justify-center">
            <div className="text-center">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">
                {t('invalidRole')}
              </h2>
              <p className="text-muted-foreground">
                {t('invalidRoleMessage')}
              </p>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-muted/30">
      {renderDashboard()}
    </div>
  );
}
