'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useRouter } from '@/i18n/navigation';
import { DashboardLayout } from '@/components/dashboard/dashboard-layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { escalationService } from '@/services/data-service';
import { UserRole } from '@seva-sanvad/shared';
import { AlertTriangle, Bell } from 'lucide-react';
import { StatusBadge, getStatusVariant } from '@/components/ui/status-badge';
import { formatDateTime } from '@/lib/utils';
import { toast } from 'sonner';

export default function EscalationsPage() {
  const { user, isAuthenticated } = useAuth();
  const router = useRouter();
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      router.push('/auth/login');
      return;
    }
    if (![UserRole.SDO, UserRole.TAHSILDAR, UserRole.ADMIN].includes(user?.role as UserRole)) {
      router.push('/dashboard');
      return;
    }
    loadEscalations();
  }, [isAuthenticated, user, router]);

  const loadEscalations = async () => {
    setLoading(true);
    const res = await escalationService.getOverdue();
    if (res.success) setItems(res.data || []);
    setLoading(false);
  };

  const sendReminder = async (feedbackId: string) => {
    const res = await escalationService.remind(feedbackId);
    if (res.success) toast.success('Reminder sent');
    else toast.error(res.error?.message || 'Failed to send reminder');
  };

  return (
    <DashboardLayout title="Escalations" subtitle="Overdue cases requiring attention">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-warning" />
            Overdue Escalations
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-muted-foreground">Loading...</p>
          ) : items.length === 0 ? (
            <p className="text-muted-foreground">No overdue escalations.</p>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item.id} className="rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{item.feedback_id || item.id}</p>
                      <p className="text-sm text-muted-foreground">{item.reason || item.escalation_reason}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {item.created_at ? formatDateTime(item.created_at) : ''}
                      </p>
                    </div>
                    <StatusBadge status={getStatusVariant(item.status || 'escalated')} label={item.status || 'escalated'} />
                  </div>
                  {user?.role === UserRole.SDO && (
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => sendReminder(item.feedback_id || item.id)}>
                      <Bell className="mr-2 h-4 w-4" />
                      Remind Tahsildar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </DashboardLayout>
  );
}
