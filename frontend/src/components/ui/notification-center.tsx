'use client';

import React, { useState, useRef } from 'react';
import { Link } from '@/i18n/navigation';
import { 
  Bell, 
  BellRing,
  Check, 
  CheckCheck, 
  Trash2, 
  Settings, 
  X,
  AlertTriangle,
  Info,
  MessageSquare,
  Shield,
  FileText,
  Clock,
  Zap,
  User
} from 'lucide-react';
import { Button } from './button';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Badge } from './badge';
import { ScrollArea } from './scroll-area';
import { Separator } from './separator';
import { Popover, PopoverContent, PopoverTrigger } from './popover';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from './dropdown-menu';
import { useNotifications, Notification, NotificationType } from '@/contexts/notification-context';
import { useTranslations, useLocale } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';
import { pickLocalized } from '@/lib/i18n-format';
import type { AppLocale } from '@/i18n/routing';
import { formatDateTime, formatRelativeTime, cn } from '@/lib/utils';

// Notification type icons
const getNotificationIcon = (type: NotificationType, priority: string) => {
  const iconClass = cn(
    'w-5 h-5',
    priority === 'critical' ? 'text-red-600' : 
    priority === 'high' ? 'text-orange-600' :
    priority === 'medium' ? 'text-blue-600' :
    'text-gray-600'
  );

  switch (type) {
    case 'feedback_update':
      return <MessageSquare className={iconClass} />;
    case 'escalation':
      return <AlertTriangle className={iconClass} />;
    case 'assignment':
      return <User className={iconClass} />;
    case 'system_alert':
      return <Zap className={iconClass} />;
    case 'policy_update':
      return <FileText className={iconClass} />;
    case 'reminder':
      return <Clock className={iconClass} />;
    case 'maintenance':
      return <Settings className={iconClass} />;
    case 'security_alert':
      return <Shield className={iconClass} />;
    default:
      return <Info className={iconClass} />;
  }
};

// Get priority badge variant
const getPriorityVariant = (priority: string) => {
  switch (priority) {
    case 'critical':
      return 'destructive' as const;
    case 'high':
      return 'destructive' as const;
    case 'medium':
      return 'warning' as const;
    case 'low':
    default:
      return 'secondary' as const;
  }
};

// Individual Notification Item Component
interface NotificationItemProps {
  notification: Notification;
  onMarkAsRead: (id: string) => void;
  onDelete: (id: string) => void;
  compact?: boolean;
}

function NotificationItem({ notification, onMarkAsRead, onDelete, compact = false }: NotificationItemProps) {
  const locale = useLocale() as AppLocale;
  const tStatus = useTranslations('status');
  const { trackUserInteraction } = useAnalytics();
  
  const title = pickLocalized(locale, notification.title, notification.titleMarathi);
  const message = pickLocalized(locale, notification.message, notification.messageMarathi);

  const handleClick = () => {
    if (!notification.read) {
      onMarkAsRead(notification.id);
    }
    
    if (notification.actionUrl) {
      trackUserInteraction('notification', 'click', {
        notification_id: notification.id,
        notification_type: notification.type,
      });
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDelete(notification.id);
    trackUserInteraction('notification', 'delete', {
      notification_id: notification.id,
    });
  };

  const handleMarkAsRead = (e: React.MouseEvent) => {
    e.stopPropagation();
    onMarkAsRead(notification.id);
    trackUserInteraction('notification', 'mark_read', {
      notification_id: notification.id,
    });
  };

  const NotificationContent = () => (
    <div
      className={cn(
        'flex items-start space-x-3 p-3 rounded-lg border transition-colors',
        notification.read ? 'bg-gray-50 border-gray-200' : 'bg-blue-50 border-blue-200 hover:bg-blue-100',
        notification.actionUrl && 'cursor-pointer',
        compact && 'p-2'
      )}
      onClick={notification.actionUrl ? handleClick : undefined}
    >
      <div className="flex-shrink-0 pt-1">
        {getNotificationIcon(notification.type, notification.priority)}
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between mb-1">
          <h4 className={cn(
            'text-sm font-medium text-gray-900 truncate',
            compact && 'text-xs'
          )}>
            {title}
          </h4>
          
          <div className="flex items-center space-x-1 ml-2">
            {!notification.read && (
              <Badge variant="default" className="w-2 h-2 p-0 rounded-full bg-blue-600" />
            )}
            <Badge variant={getPriorityVariant(notification.priority)} className={cn('text-xs', compact && 'text-[10px] px-1')}>
              {tStatus(notification.priority as 'critical' | 'high' | 'medium' | 'low')}
            </Badge>
          </div>
        </div>
        
        <p className={cn(
          'text-sm text-gray-600 line-clamp-2 mb-2',
          compact && 'text-xs line-clamp-1'
        )}>
          {message}
        </p>
        
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 text-xs text-gray-500">
            <span>{formatRelativeTime(notification.createdAt)}</span>
            {notification.senderName && (
              <>
                <span>•</span>
                <span>{notification.senderName}</span>
              </>
            )}
          </div>
          
          <div className="flex items-center space-x-1">
            {!notification.read && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAsRead}
                className={cn('h-6 w-6 p-0 hover:bg-blue-200', compact && 'h-5 w-5')}
              >
                <Check className="w-3 h-3" />
              </Button>
            )}
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              className={cn('h-6 w-6 p-0 hover:bg-red-200 text-red-600', compact && 'h-5 w-5')}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  if (notification.actionUrl) {
    return (
      <Link href={notification.actionUrl}>
        <NotificationContent />
      </Link>
    );
  }

  return <NotificationContent />;
}

// Notification Bell Icon Component
export function NotificationBell() {
  const { notifications, unreadCount, markAsRead, markAllAsRead, deleteNotification } = useNotifications();
  const t = useTranslations('notifications');
  const { trackUserInteraction } = useAnalytics();
  
  const [isOpen, setIsOpen] = useState(false);
  
  const recentNotifications = notifications.slice(0, 5); // Show only 5 most recent

  const handleBellClick = () => {
    trackUserInteraction('notification', 'bell_click', {
      unread_count: unreadCount,
    });
  };

  const handleMarkAllAsRead = () => {
    markAllAsRead();
    trackUserInteraction('notification', 'mark_all_read', {
      count: unreadCount,
    });
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="sm" 
          className="relative"
          onClick={handleBellClick}
        >
          {unreadCount > 0 ? (
            <BellRing className="w-5 h-5 text-blue-600" />
          ) : (
            <Bell className="w-5 h-5" />
          )}
          
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold text-gray-900">
            {t('title')}
          </h3>
          
          <div className="flex items-center space-x-2">
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleMarkAllAsRead}
                className="h-6 text-xs"
              >
                <CheckCheck className="w-3 h-3 mr-1" />
                {t('markAllRead')}
              </Button>
            )}
            
            <Link href="/notifications">
              <Button variant="ghost" size="sm" className="h-6 text-xs">
                {t('viewAll')}
              </Button>
            </Link>
          </div>
        </div>
        
        <div className="max-h-96 overflow-y-auto">
          {recentNotifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-gray-500">
              <Bell className="w-8 h-8 mb-2" />
              <p className="text-sm text-center">
                {t('noNew')}
              </p>
            </div>
          ) : (
            <div className="p-2 space-y-2">
              {recentNotifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onMarkAsRead={markAsRead}
                  onDelete={deleteNotification}
                  compact
                />
              ))}
            </div>
          )}
        </div>
        
        <div className="border-t p-3">
          <Link href="/notifications/preferences">
            <Button variant="outline" size="sm" className="w-full">
              <Settings className="w-4 h-4 mr-2" />
              {t('settings')}
            </Button>
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Full Notification Center Component
export function NotificationCenter() {
  const { 
    notifications, 
    unreadCount, 
    markAsRead, 
    markAllAsRead, 
    deleteNotification,
    clearAllNotifications 
  } = useNotifications();
  const t = useTranslations('notifications');
  const tCommon = useTranslations('common');
  const { trackUserInteraction } = useAnalytics();
  
  const [filter, setFilter] = useState<'all' | 'unread' | 'read'>('all');
  
  const filteredNotifications = notifications.filter(notification => {
    if (filter === 'unread') return !notification.read;
    if (filter === 'read') return notification.read;
    return true;
  });

  const handleClearAll = () => {
    clearAllNotifications();
    trackUserInteraction('notification', 'clear_all', {
      count: notifications.length,
    });
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container-government max-w-4xl">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center space-x-2">
                  <Bell className="w-5 h-5 text-primary" />
                  <span>{t('center')}</span>
                </CardTitle>
                <p className="text-sm text-gray-600 mt-1">
                  {t('centerDesc', { total: notifications.length, unread: unreadCount })}
                </p>
              </div>
              
              <div className="flex items-center space-x-2">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm">
                      {filter === 'all' ? t('all') : filter === 'unread' ? t('unreadOnly') : t('readOnly')}
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => setFilter('all')}>
                      {t('all')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setFilter('unread')}>
                      {t('unreadOnly')}
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setFilter('read')}>
                      {t('readOnly')}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                
                {unreadCount > 0 && (
                  <Button variant="outline" size="sm" onClick={markAllAsRead}>
                    <CheckCheck className="w-4 h-4 mr-2" />
                    {t('markAllReadBtn')}
                  </Button>
                )}
                
                {notifications.length > 0 && (
                  <Button variant="outline" size="sm" onClick={handleClearAll}>
                    <Trash2 className="w-4 h-4 mr-2" />
                    {t('clearAll')}
                  </Button>
                )}
                
                <Link href="/notifications/preferences">
                  <Button variant="outline" size="sm">
                    <Settings className="w-4 h-4 mr-2" />
                    {t('settings')}
                  </Button>
                </Link>
              </div>
            </div>
          </CardHeader>
          
          <CardContent>
            {filteredNotifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-500">
                <Bell className="w-12 h-12 mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {t('none')}
                </h3>
                <p className="text-center">
                  {filter === 'unread' 
                    ? (t('allRead'))
                    : (t('noneYet'))
                  }
                </p>
              </div>
            ) : (
              <ScrollArea className="h-96">
                <div className="space-y-3">
                  {filteredNotifications.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onMarkAsRead={markAsRead}
                      onDelete={deleteNotification}
                    />
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export { NotificationItem };