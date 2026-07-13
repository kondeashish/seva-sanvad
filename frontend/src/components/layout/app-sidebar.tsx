'use client';

import React from 'react';
import { usePathname } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import {
  LayoutDashboard,
  LineChart,
  Users,
  QrCode,
  Bell,
  AlertTriangle,
  Building2,
  FolderOpen,
  UserCog,
  X,
  LogOut,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { useSidebar } from '@/contexts/sidebar-context';
import { useNotifications } from '@/contexts/notification-context';
import { UserRole } from '@seva-sanvad/shared';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

type NavBadge = 'notifications';

interface NavItem {
  nameKey: string;
  href: string;
  icon: LucideIcon;
  roles?: UserRole[];
  badge?: NavBadge;
}

interface NavSection {
  titleKey: string;
  items: NavItem[];
}

const STAFF_ROLES: UserRole[] = [
  UserRole.VLE,
  UserRole.TAHSILDAR,
  UserRole.SDO,
  UserRole.DY_COLLECTOR,
  UserRole.COLLECTOR,
  UserRole.ADMIN,
];

const navSections: NavSection[] = [
  {
    titleKey: 'nav.sections.overview',
    items: [{ nameKey: 'nav.dashboard', href: '/dashboard', icon: LayoutDashboard }],
  },
  {
    titleKey: 'nav.sections.operations',
    items: [
      {
        nameKey: 'nav.escalations',
        href: '/dashboard/escalations',
        icon: AlertTriangle,
        roles: [UserRole.SDO, UserRole.TAHSILDAR, UserRole.COLLECTOR, UserRole.DY_COLLECTOR],
      },
      {
        nameKey: 'nav.reports',
        href: '/dashboard/reports',
        icon: LineChart,
        roles: [UserRole.COLLECTOR, UserRole.DY_COLLECTOR, UserRole.SDO, UserRole.ADMIN],
      },
    ],
  },
  {
    titleKey: 'nav.sections.administration',
    items: [
      { nameKey: 'nav.qrCode', href: '/dashboard/qr', icon: QrCode, roles: [UserRole.VLE, UserRole.ADMIN] },
      { nameKey: 'nav.users', href: '/dashboard/users', icon: Users, roles: [UserRole.ADMIN] },
      { nameKey: 'nav.masters', href: '/dashboard/masters', icon: Building2, roles: [UserRole.ADMIN] },
    ],
  },
  {
    titleKey: 'nav.sections.account',
    items: [
      { nameKey: 'nav.notifications', href: '/notifications', icon: Bell, roles: STAFF_ROLES, badge: 'notifications' },
      // { nameKey: 'nav.files', href: '/files', icon: FolderOpen, roles: STAFF_ROLES }, // not yet implemented
      { nameKey: 'nav.profile', href: '/profile', icon: UserCog },
    ],
  },
];

function normalizeRole(role: string): UserRole {
  return role.toUpperCase() as UserRole;
}

function getVisibleSections(role: string): NavSection[] {
  const userRole = normalizeRole(role);
  return navSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => !item.roles || item.roles.includes(userRole)),
    }))
    .filter((section) => section.items.length > 0);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}

interface NavRowProps {
  item: NavItem;
  label: string;
  isActive: boolean;
  badgeCount: number;
  onNavigate: () => void;
}

function NavRow({ item, label, isActive, badgeCount, onNavigate }: NavRowProps) {
  const Icon = item.icon;
  const showBadge = item.badge === 'notifications' && badgeCount > 0;
  const badgeLabel = badgeCount > 99 ? '99+' : String(badgeCount);

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive ? 'page' : undefined}
      className={cn(
        'group relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium outline-none transition-colors',
        'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-card',
        isActive
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
      )}
    >
      {/* Active indicator bar */}
      <span
        aria-hidden
        className={cn(
          'absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary transition-opacity',
          isActive ? 'opacity-100' : 'opacity-0'
        )}
      />
      <Icon
        className={cn(
          'h-[18px] w-[18px] shrink-0 transition-colors',
          isActive ? 'text-primary' : 'text-muted-foreground group-hover:text-foreground'
        )}
      />
      <span className="flex-1 truncate">{label}</span>
      {showBadge && (
        <span className="ml-auto inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-destructive px-1.5 text-[10px] font-semibold leading-none text-destructive-foreground">
          {badgeLabel}
        </span>
      )}
    </Link>
  );
}

export function AppSidebar() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { isOpen, close } = useSidebar();
  const { unreadCount } = useNotifications();
  const t = useTranslations();
  const tRoles = useTranslations('roles');

  if (!user) return null;

  const sections = getVisibleSections(user.role);
  const roleLabel = tRoles(normalizeRole(user.role));

  return (
    <>
      {/* Mobile backdrop — sits below the header, dims content area only */}
      {isOpen && (
        <button
          type="button"
          aria-label={t('nav.close')}
          className="fixed inset-x-0 bottom-0 top-16 z-30 bg-foreground/40 backdrop-blur-sm lg:hidden"
          onClick={close}
        />
      )}

      {/*
        Sidebar starts at top-16 (below the 64 px sticky header) so it never
        overlaps the header or its logo. On desktop it is always visible and
        locked to w-64. On mobile it slides in/out as a drawer.
      */}
      <aside
        className={cn(
          'fixed bottom-0 left-0 top-16 z-40 flex w-64 flex-col border-r border-border bg-card shadow-sm',
          'transition-transform duration-300 ease-in-out',
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Role context + mobile close */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
              {t('dashboard.layout.dashboard')}
            </p>
            <p className="truncate text-sm font-semibold text-foreground">{roleLabel}</p>
          </div>
          {/* Only shown on mobile — desktop sidebar is always open */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 lg:hidden"
            onClick={close}
            aria-label={t('nav.close')}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-4 overflow-y-auto px-2 py-4" aria-label={t('nav.menu')}>
          {sections.map((section) => (
            <div key={section.titleKey} className="space-y-1">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {t(section.titleKey)}
              </p>
              {section.items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
                return (
                  <NavRow
                    key={item.href}
                    item={item}
                    label={t(item.nameKey)}
                    isActive={isActive}
                    badgeCount={unreadCount}
                    onNavigate={close}
                  />
                );
              })}
            </div>
          ))}
        </nav>

        {/* User card + sign out */}
        <div className="border-t border-border p-3">
          <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            <Avatar className="h-9 w-9 shrink-0 border border-border">
              <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                {getInitials(user.name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{user.name}</p>
              <p className="truncate text-xs text-muted-foreground">{roleLabel}</p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 shrink-0 text-muted-foreground hover:text-destructive"
              onClick={() => logout()}
              aria-label={t('nav.logout')}
              title={t('nav.logout')}
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>
    </>
  );
}
