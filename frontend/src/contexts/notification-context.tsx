'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useAuth } from './auth-context';
import { useTranslations, useLocale } from 'next-intl';
import { apiClient } from '@/services/api-client';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { formatDateTime } from '@/lib/utils';

// Notification types
export type NotificationType = 
  | 'feedback_update' 
  | 'escalation'
  | 'assignment'
  | 'system_alert'
  | 'policy_update'
  | 'reminder'
  | 'maintenance'
  | 'security_alert';

export type NotificationPriority = 'low' | 'medium' | 'high' | 'critical';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  titleMarathi?: string;
  message: string;
  messageMarathi?: string;
  priority: NotificationPriority;
  read: boolean;
  actionUrl?: string;
  metadata?: Record<string, any>;
  createdAt: string;
  expiresAt?: string;
  userId: string;
  senderRole?: string;
  senderName?: string;
}

export interface NotificationPreferences {
  emailNotifications: boolean;
  pushNotifications: boolean;
  smsNotifications: boolean;
  inAppNotifications: boolean;
  feedbackUpdates: boolean;
  systemAlerts: boolean;
  policyUpdates: boolean;
  reminders: boolean;
  escalations: boolean;
  assignments: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string; // HH:mm format
  quietHoursEnd: string; // HH:mm format
  notificationSound: boolean;
}

interface NotificationContextType {
  notifications: Notification[];
  unreadCount: number;
  preferences: NotificationPreferences;
  isConnected: boolean;
  
  // Notification actions
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAllNotifications: () => Promise<void>;
  
  // Preferences
  updatePreferences: (preferences: Partial<NotificationPreferences>) => Promise<void>;
  
  // Real-time connection
  connect: () => void;
  disconnect: () => void;
  
  // Manual notifications (for testing/admin)
  sendNotification: (notification: Omit<Notification, 'id' | 'createdAt' | 'read' | 'userId'>) => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotifications must be used within NotificationProvider');
  }
  return context;
};

const defaultPreferences: NotificationPreferences = {
  emailNotifications: true,
  pushNotifications: true,
  smsNotifications: false,
  inAppNotifications: true,
  feedbackUpdates: true,
  systemAlerts: true,
  policyUpdates: true,
  reminders: true,
  escalations: true,
  assignments: true,
  quietHoursEnabled: false,
  quietHoursStart: '22:00',
  quietHoursEnd: '07:00',
  notificationSound: true,
};

interface NotificationProviderProps {
  children: React.ReactNode;
}

/** Map a backend notification row to the client Notification shape. */
function mapNotificationRow(r: Record<string, unknown>, fallbackUserId: string): Notification {
  const rawPriority = String(r.priority ?? 'normal');
  const priority: NotificationPriority =
    rawPriority === 'urgent' ? 'critical' : rawPriority === 'normal' ? 'medium' : (rawPriority as NotificationPriority);
  const n: Notification = {
    id: String(r.id),
    type: String(r.type ?? 'system_alert') as NotificationType,
    title: String(r.title ?? ''),
    message: String(r.message ?? ''),
    priority,
    read: Boolean(r.is_read),
    createdAt: String(r.created_at ?? new Date().toISOString()),
    userId: String(r.user_id ?? fallbackUserId),
  };
  if (r.title_mr) n.titleMarathi = String(r.title_mr);
  if (r.message_mr) n.messageMarathi = String(r.message_mr);
  if (r.action_url) n.actionUrl = String(r.action_url);
  return n;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const { user, isAuthenticated } = useAuth();
  const locale = useLocale() as AppLocale;
  const t = useTranslations('notifications');
  const tCommon = useTranslations('common');
  
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [preferences, setPreferences] = useState<NotificationPreferences>(defaultPreferences);
  const [isConnected, setIsConnected] = useState(false);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 5;
  
  // Calculate unread count
  const unreadCount = notifications.filter(n => !n.read).length;

  // Load initial data
  const loadNotifications = useCallback(async () => {
    if (!user?.id) return;

    const response = await apiClient.get<unknown>(`/notifications?limit=50`);
    if (response.success && response.data) {
      const rows = (Array.isArray(response.data)
        ? response.data
        : ((response.data as { notifications?: unknown[] }).notifications ?? [])) as Record<string, unknown>[];
      setNotifications(rows.map((r) => mapNotificationRow(r, user.id)));
    }
  }, [user?.id]);

  // Load preferences
  const loadPreferences = useCallback(async () => {
    if (!user?.id) return;

    try {
      const response = await apiClient.get<Record<string, unknown>>(`/notifications/preferences`);
      if (response.success && response.data) {
        const d = response.data;
        const mapped: Partial<NotificationPreferences> = {
          emailNotifications:  Boolean(d.email_enabled          ?? defaultPreferences.emailNotifications),
          smsNotifications:    Boolean(d.sms_enabled            ?? defaultPreferences.smsNotifications),
          pushNotifications:   Boolean(d.push_enabled           ?? defaultPreferences.pushNotifications),
          inAppNotifications:  Boolean(d.in_app_enabled         ?? defaultPreferences.inAppNotifications),
          feedbackUpdates:     Boolean(d.feedback_notifications  ?? defaultPreferences.feedbackUpdates),
          escalations:         Boolean(d.escalation_notifications ?? defaultPreferences.escalations),
          systemAlerts:        Boolean(d.system_notifications   ?? defaultPreferences.systemAlerts),
          policyUpdates:       Boolean(d.report_notifications   ?? defaultPreferences.policyUpdates),
          reminders:           Boolean(d.reminder_notifications  ?? defaultPreferences.reminders),
          assignments:         Boolean(d.assignment_notifications ?? defaultPreferences.assignments),
          quietHoursEnabled:   Boolean(d.quiet_hours_enabled    ?? defaultPreferences.quietHoursEnabled),
          quietHoursStart:     typeof d.quiet_hours_start === 'string'
            ? (d.quiet_hours_start as string).slice(0, 5)
            : defaultPreferences.quietHoursStart,
          quietHoursEnd:       typeof d.quiet_hours_end === 'string'
            ? (d.quiet_hours_end as string).slice(0, 5)
            : defaultPreferences.quietHoursEnd,
          notificationSound:   Boolean(d.sound_enabled          ?? defaultPreferences.notificationSound),
        };
        setPreferences({ ...defaultPreferences, ...mapped });
      }
    } catch (error) {
      console.error('Failed to load notification preferences:', error);
      setPreferences(defaultPreferences);
    }
  }, [user?.id]);

  // WebSocket connection management
  const connect = useCallback(() => {
    if (!user?.id || wsRef.current?.readyState === WebSocket.OPEN) return;

    // Live push notifications require a WebSocket endpoint to be explicitly
    // configured. There is no WS server in the default setup, so when the URL
    // is absent we skip the socket entirely (notifications still refresh via
    // REST polling) instead of throwing a connection error on every page load.
    const wsUrl = process.env.NEXT_PUBLIC_WS_URL;
    if (!wsUrl) return;

    try {
      const token = localStorage.getItem('access_token') || '';
      const ws = new WebSocket(`${wsUrl}?userId=${user.id}&token=${token}`);
      
      ws.onopen = () => {
        console.log('Notification WebSocket connected');
        setIsConnected(true);
        reconnectAttempts.current = 0;
        
        // Send heartbeat every 30 seconds
        const heartbeat = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          } else {
            clearInterval(heartbeat);
          }
        }, 30000);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === 'notification') {
            const notification: Notification = data.notification;
            
            // Add to notifications list
            setNotifications(prev => [notification, ...prev.slice(0, 49)]); // Keep only 50 notifications
            
            // Show toast notification if in-app notifications are enabled
            if (preferences.inAppNotifications && !isInQuietHours()) {
              showToastNotification(notification);
            }
            
            // Play sound if enabled
            if (preferences.notificationSound && !isInQuietHours()) {
              playNotificationSound(notification.priority);
            }
          }
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      ws.onclose = (event) => {
        console.log('Notification WebSocket disconnected:', event.code, event.reason);
        setIsConnected(false);
        
        // Attempt to reconnect if not manually disconnected
        if (event.code !== 1000 && reconnectAttempts.current < maxReconnectAttempts) {
          const delay = Math.min(1000 * Math.pow(2, reconnectAttempts.current), 30000);
          reconnectAttempts.current++;
          
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, delay);
        }
      };

      ws.onerror = () => {
        // The browser's WebSocket error event carries no useful payload, so
        // logging it adds noise. Reconnection/backoff is handled in onclose.
        setIsConnected(false);
      };

      wsRef.current = ws;
    } catch (error) {
      console.error('Failed to connect WebSocket:', error);
    }
  }, [user?.id, preferences.inAppNotifications, preferences.notificationSound]);

  // Disconnect WebSocket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'Manual disconnect');
      wsRef.current = null;
    }
    
    setIsConnected(false);
  }, []);

  // Check if current time is in quiet hours
  const isInQuietHours = useCallback(() => {
    if (!preferences.quietHoursEnabled) return false;
    
    const now = new Date();
    const currentTime = now.getHours() * 60 + now.getMinutes();
    
    const [startHour, startMin] = preferences.quietHoursStart.split(':').map(Number);
    const [endHour, endMin] = preferences.quietHoursEnd.split(':').map(Number);

    if (
      startHour === undefined ||
      startMin === undefined ||
      endHour === undefined ||
      endMin === undefined
    ) {
      return false;
    }
    
    const startTime = startHour * 60 + startMin;
    const endTime = endHour * 60 + endMin;
    
    if (startTime <= endTime) {
      return currentTime >= startTime && currentTime <= endTime;
    } else {
      // Quiet hours span across midnight
      return currentTime >= startTime || currentTime <= endTime;
    }
  }, [preferences.quietHoursEnabled, preferences.quietHoursStart, preferences.quietHoursEnd]);

  // Show toast notification
  const showToastNotification = useCallback((notification: Notification) => {
    const title = pickLocalized(locale, notification.title, notification.titleMarathi);
    const message = pickLocalized(locale, notification.message, notification.messageMarathi);

    const toastConfig: any = {
      duration: notification.priority === 'critical' ? 0 : 5000,
      action: notification.actionUrl ? {
        label: tCommon('view'),
        onClick: () => window.location.href = notification.actionUrl!,
      } : undefined,
    };

    switch (notification.priority) {
      case 'critical':
        toast.error(`${title}: ${message}`, toastConfig);
        break;
      case 'high':
        toast.warning(`${title}: ${message}`, toastConfig);
        break;
      case 'medium':
        toast.info(`${title}: ${message}`, toastConfig);
        break;
      case 'low':
      default:
        toast(`${title}: ${message}`, toastConfig);
        break;
    }
  }, [locale, tCommon]);

  // Play notification sound
  const playNotificationSound = useCallback((priority: NotificationPriority) => {
    try {
      // Different sounds for different priorities
      const soundFile = priority === 'critical' ? 'critical.mp3' : 'notification.mp3';
      const audio = new Audio(`/assets/sounds/${soundFile}`);
      audio.volume = 0.3;
      audio.play().catch(() => {
        // Silently fail if sound can't be played (e.g., no user interaction yet)
      });
    } catch (error) {
      // Silently fail
    }
  }, []);

  // Notification actions
  const markAsRead = useCallback(async (id: string) => {
    try {
      await apiClient.put(`/notifications/${id}/read`);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read: true } : n)
      );
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
      // Optimistically update even if API fails
      setNotifications(prev => 
        prev.map(n => n.id === id ? { ...n, read: true } : n)
      );
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    try {
      await apiClient.put(`/notifications/read-all`);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    }
  }, [user?.id]);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (error) {
      console.error('Failed to delete notification:', error);
      setNotifications(prev => prev.filter(n => n.id !== id));
    }
  }, []);

  const clearAllNotifications = useCallback(async () => {
    try {
      await apiClient.delete(`/notifications?userId=${user?.id}`);
      setNotifications([]);
    } catch (error) {
      console.error('Failed to clear all notifications:', error);
      setNotifications([]);
    }
  }, [user?.id]);

  const updatePreferences = useCallback(async (newPreferences: Partial<NotificationPreferences>) => {
    const updatedPreferences = { ...preferences, ...newPreferences };

    // Map camelCase UI fields → snake_case DB columns for the backend
    const body = {
      email_enabled:             updatedPreferences.emailNotifications,
      sms_enabled:               updatedPreferences.smsNotifications,
      push_enabled:              updatedPreferences.pushNotifications,
      in_app_enabled:            updatedPreferences.inAppNotifications,
      feedback_notifications:    updatedPreferences.feedbackUpdates,
      escalation_notifications:  updatedPreferences.escalations,
      system_notifications:      updatedPreferences.systemAlerts,
      report_notifications:      updatedPreferences.policyUpdates,
      reminder_notifications:    updatedPreferences.reminders,
      assignment_notifications:  updatedPreferences.assignments,
      quiet_hours_enabled:       updatedPreferences.quietHoursEnabled,
      quiet_hours_start:         updatedPreferences.quietHoursStart,
      quiet_hours_end:           updatedPreferences.quietHoursEnd,
      sound_enabled:             updatedPreferences.notificationSound,
    };

    try {
      await apiClient.put('/notifications/preferences', body);
      setPreferences(updatedPreferences);
    } catch (error) {
      console.error('Failed to update notification preferences:', error);
      setPreferences(updatedPreferences);
    }
  }, [preferences]);

  // Manual notification sending (for testing/admin)
  const sendNotification = useCallback((notificationData: Omit<Notification, 'id' | 'createdAt' | 'read' | 'userId'>) => {
    if (!user?.id) return;
    
    const notification: Notification = {
      id: `notif-${Date.now()}`,
      ...notificationData,
      read: false,
      createdAt: new Date().toISOString(),
      userId: user.id,
    };
    
    setNotifications(prev => [notification, ...prev.slice(0, 49)]);
    
    if (preferences.inAppNotifications && !isInQuietHours()) {
      showToastNotification(notification);
    }
    
    if (preferences.notificationSound && !isInQuietHours()) {
      playNotificationSound(notification.priority);
    }
  }, [user?.id, preferences.inAppNotifications, preferences.notificationSound, isInQuietHours, showToastNotification, playNotificationSound]);

  // Effects
  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      disconnect();
      setNotifications([]);
      setPreferences(defaultPreferences);
      return;
    }

    loadNotifications();
    loadPreferences();
    connect();

    // Without a WebSocket server, poll the REST endpoint so the notification
    // bell still picks up new items. Skipped when a live socket is configured.
    let pollId: ReturnType<typeof setInterval> | undefined;
    if (!process.env.NEXT_PUBLIC_WS_URL) {
      pollId = setInterval(() => { void loadNotifications(); }, 60000);
    }

    return () => {
      if (pollId) clearInterval(pollId);
      disconnect();
    };
  }, [isAuthenticated, user?.id, loadNotifications, loadPreferences, connect, disconnect]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  const contextValue = React.useMemo<NotificationContextType>(
    () => ({
      notifications,
      unreadCount,
      preferences,
      isConnected,
      markAsRead,
      markAllAsRead,
      deleteNotification,
      clearAllNotifications,
      updatePreferences,
      connect,
      disconnect,
      sendNotification,
    }),
    [
      notifications,
      unreadCount,
      preferences,
      isConnected,
      markAsRead,
      markAllAsRead,
      deleteNotification,
      clearAllNotifications,
      updatePreferences,
      connect,
      disconnect,
      sendNotification,
    ]
  );

  return (
    <NotificationContext.Provider value={contextValue}>
      {children}
    </NotificationContext.Provider>
  );
}