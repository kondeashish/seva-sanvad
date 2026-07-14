'use client';

import React, { useState, useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import Image from 'next/image';
import {
  Menu,
  Globe,
  User,
  LogOut,
  Settings,
  FileText,
  BarChart3,
  Home,
  Phone,
  HelpCircle,
  PanelLeft,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { useAuth } from '@/contexts/auth-context';
import { useAppLocale } from '@/hooks/use-app-locale';
import { useAnalytics } from '@/contexts/analytics-context';
import { NotificationBell } from '@/components/ui/notification-center';
import { cn } from '@/lib/utils';
import { isAuthenticatedAppRoute } from '@/lib/app-routes';
import { useSidebar } from '@/contexts/sidebar-context';

const navigationItems = [
  { nameKey: 'nav.home', href: '/', icon: Home },
  { nameKey: 'nav.submitFeedback', href: '/feedback/submit', icon: FileText },
  { nameKey: 'nav.track', href: '/feedback/track', icon: BarChart3 },
  { nameKey: 'nav.about', href: '/about', icon: HelpCircle },
  { nameKey: 'nav.contact', href: '/contact', icon: Phone },
] as const;

const authenticatedItems = [
  { nameKey: 'nav.dashboard', href: '/dashboard', icon: BarChart3 },
  { nameKey: 'nav.myFeedback', href: '/feedback/my-feedback', icon: FileText },
] as const;

interface HeaderProps {
  minimal?: boolean;
  hideLanguageToggle?: boolean;
}

export function Header({ minimal = false, hideLanguageToggle = false }: HeaderProps) {
  const pathname = usePathname();
  const { user, isAuthenticated, logout } = useAuth();
  const { currentLocale, setLocale, getSupportedLocales } = useAppLocale();
  const { trackUserInteraction, trackPageView } = useAnalytics();
  const { toggleAuto: toggleSidebar } = useSidebar();
  const t = useTranslations();
  const tHome = useTranslations('home');

  const useAppShell =
    isAuthenticated && (minimal || isAuthenticatedAppRoute(pathname));

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    setIsMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    trackPageView(pathname);
  }, [pathname, trackPageView]);

  const handleLogout = async () => {
    try {
      await logout();
      trackUserInteraction('header', 'logout');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  const handleLanguageChange = async (locale: 'en' | 'mr') => {
    try {
      await setLocale(locale);
      trackUserInteraction('header', 'language_change', { locale });
    } catch (error) {
      console.error('Language change failed:', error);
    }
  };

  const navItems = useAppShell
    ? []
    : isAuthenticated
      ? [...authenticatedItems]
      : [...navigationItems];

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full transition-all duration-200 shadow-sm',
        isScrolled
          ? 'bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 shadow-md'
          : 'bg-background',
      )}
    >
      <div className="container-government">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-2">
            {/* Hamburger — mobile only; desktop sidebar is always visible */}
            {useAppShell && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 px-2 lg:hidden"
                onClick={() => {
                  toggleSidebar();
                  trackUserInteraction('header', 'sidebar_toggle');
                }}
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
            )}
            <Link
              href={useAppShell ? '/dashboard' : '/'}
              className="flex items-center space-x-3 hover:opacity-80 transition-opacity focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-md"
              onClick={() => trackUserInteraction('header', 'logo_click')}
            >
              <div className="flex items-center space-x-2">
                <Image
                  src="/assets/images/logo_MH.png"
                  alt="Maharashtra Government Logo"
                  width={40}
                  height={40}
                  className="h-10 w-10"
                  priority
                />
                <div className="hidden md:block">
                  <h1 className="text-xl font-bold text-primary">
                    {tHome('title')}
                  </h1>
                  <p className="text-xs text-muted-foreground">
                    {tHome('subtitle')}
                  </p>
                </div>
              </div>
            </Link>
          </div>

          {!useAppShell && (
            <nav
              className="hidden md:flex items-center space-x-1"
              aria-label="Main navigation"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      'flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground focus:outline-none',
                      isActive
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground',
                    )}
                    onClick={() =>
                      trackUserInteraction('header', 'nav_click', {
                        item: item.nameKey,
                      })
                    }
                  >
                    <Icon className="h-4 w-4" />
                    <span>{t(item.nameKey)}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex items-center space-x-2">
            {!hideLanguageToggle && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-2"
                    onClick={() =>
                      trackUserInteraction('header', 'language_dropdown_open')
                    }
                  >
                    <Globe className="h-4 w-4" />
                    <span className="ml-1 text-xs font-medium">
                      {currentLocale.toUpperCase()}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  {getSupportedLocales().map((locale) => (
                    <DropdownMenuItem
                      key={locale.code}
                      onClick={() => handleLanguageChange(locale.code)}
                      className={cn(
                        'cursor-pointer',
                        currentLocale === locale.code &&
                          'bg-accent text-accent-foreground',
                      )}
                    >
                      <span className="font-medium">{locale.nativeName}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {isAuthenticated && user && <NotificationBell />}

            {isAuthenticated && user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-9 px-2"
                    onClick={() =>
                      trackUserInteraction('header', 'user_menu_open')
                    }
                  >
                    <User className="h-4 w-4" />
                    <span className="ml-2 text-sm font-medium max-w-20 truncate">
                      {user.name}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <div className="px-2 py-1.5">
                    <p className="text-sm font-medium">{user.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {user.email}
                    </p>
                    <p className="text-xs text-muted-foreground capitalize">
                      {user.role.toLowerCase().replace('_', ' ')}
                    </p>
                  </div>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link
                      href="/profile"
                      className="cursor-pointer"
                      onClick={() =>
                        trackUserInteraction('header', 'profile_click')
                      }
                    >
                      <Settings className="mr-2 h-4 w-4" />
                      {t('nav.profile')}
                    </Link>
                  </DropdownMenuItem>
                  {!useAppShell && (
                    <DropdownMenuItem asChild>
                      <Link
                        href="/dashboard"
                        className="cursor-pointer"
                        onClick={() =>
                          trackUserInteraction('header', 'dashboard_click')
                        }
                      >
                        <BarChart3 className="mr-2 h-4 w-4" />
                        {t('nav.dashboard')}
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="cursor-pointer text-red-600 focus:text-red-600"
                    onClick={handleLogout}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    {t('nav.logout')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button
                asChild
                size="sm"
                onClick={() => trackUserInteraction('header', 'login_click')}
              >
                <Link href="/auth/login">
                  <User className="mr-2 h-4 w-4" />
                  {t('nav.login')}
                </Link>
              </Button>
            )}

            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="md:hidden h-9 px-2"
                  onClick={() =>
                    trackUserInteraction('header', 'mobile_menu_open')
                  }
                >
                  <Menu className="h-4 w-4" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-[300px] sm:w-[400px]">
                <SheetHeader>
                  <SheetTitle className="text-left">{t('nav.menu')}</SheetTitle>
                </SheetHeader>

                <div className="flex flex-col space-y-3 mt-6">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          'flex items-center space-x-3 px-3 py-3 rounded-md text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground',
                          isActive
                            ? 'bg-accent text-accent-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                        onClick={() => {
                          trackUserInteraction('header', 'mobile_nav_click', {
                            item: item.nameKey,
                          });
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Icon className="h-5 w-5" />
                        <span>{t(item.nameKey)}</span>
                      </Link>
                    );
                  })}

                  {isAuthenticated && user ? (
                    <div className="border-t pt-3 mt-3">
                      <div className="px-3 py-2">
                        <p className="text-sm font-medium">{user.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {user.email}
                        </p>
                      </div>
                      <Link
                        href="/profile"
                        className="flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-accent"
                        onClick={() => {
                          trackUserInteraction(
                            'header',
                            'mobile_profile_click',
                          );
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Settings className="h-5 w-5" />
                        <span>{t('nav.profile')}</span>
                      </Link>
                      <button
                        className="flex items-center space-x-3 px-3 py-2 rounded-md text-sm font-medium text-red-600 hover:bg-red-50 w-full text-left"
                        onClick={() => {
                          handleLogout();
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <LogOut className="h-5 w-5" />
                        <span>{t('nav.logout')}</span>
                      </button>
                    </div>
                  ) : (
                    <div className="border-t pt-3 mt-3">
                      <Button
                        asChild
                        className="w-full"
                        onClick={() => {
                          trackUserInteraction('header', 'mobile_login_click');
                          setIsMobileMenuOpen(false);
                        }}
                      >
                        <Link href="/auth/login">
                          <User className="mr-2 h-4 w-4" />
                          {t('nav.login')}
                        </Link>
                      </Button>
                    </div>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>
    </header>
  );
}
