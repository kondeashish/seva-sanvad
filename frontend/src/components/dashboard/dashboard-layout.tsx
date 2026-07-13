'use client';

import React from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTranslations } from 'next-intl';
import { Header } from '@/components/layout/header';
import { AppSidebar } from '@/components/layout/app-sidebar';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function DashboardLayout({ 
  children, 
  title, 
  subtitle, 
  actions, 
  className 
}: DashboardLayoutProps) {
  const { user } = useAuth();
  const t = useTranslations('dashboard.layout');
  const tRoles = useTranslations('roles');

  return (
    <div className="min-h-screen bg-gray-50">
      <Header minimal />
      <AppSidebar />
      
      <div className="lg:pl-64">
        <main className="flex-1">
          <div className="border-b border-gray-200 bg-white shadow-sm">
            <div className="container-government py-6">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between">
                <div className="flex-1">
                  <div className="mb-2 flex items-center space-x-2 text-sm text-gray-600">
                    <span>{t('dashboard')}</span>
                    <span>•</span>
                    <span className="capitalize">
                      {user?.role ? tRoles(user.role) : t('user')}
                    </span>
                  </div>
                  
                  <h1 className="mb-1 text-2xl font-bold text-gray-900">
                    {title || t('dashboard')}
                  </h1>
                  
                  {subtitle && (
                    <p className="text-gray-600">{subtitle}</p>
                  )}
                </div>
                
                {actions && (
                  <div className="mt-4 md:mt-0 md:ml-6">
                    {actions}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={cn('container-government py-8', className)}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
