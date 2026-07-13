'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

interface SidebarContextValue {
  /** Mobile drawer visibility (relevant below the `lg` breakpoint). */
  isOpen: boolean;
  /** Desktop icon-rail state (relevant at/above the `lg` breakpoint). */
  isCollapsed: boolean;
  toggle: () => void;
  open: () => void;
  close: () => void;
  toggleCollapsed: () => void;
  /** Viewport-aware toggle: collapses the rail on desktop, opens the drawer on mobile. */
  toggleAuto: () => void;
}

const DESKTOP_QUERY = '(min-width: 1024px)';

const SidebarContext = createContext<SidebarContextValue | null>(null);

const STORAGE_KEY = 'seva-sidebar-collapsed';

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'true') setIsCollapsed(true);
    const mq = window.matchMedia(DESKTOP_QUERY);
    const sync = () => {
      if (mq.matches) setIsOpen(true);
      else setIsOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);

  const toggleCollapsed = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, String(next));
      }
      return next;
    });
  }, []);

  const toggleAuto = useCallback(() => {
    const isDesktop =
      typeof window !== 'undefined' && window.matchMedia(DESKTOP_QUERY).matches;
    if (isDesktop) {
      toggleCollapsed();
    } else {
      toggle();
    }
  }, [toggle, toggleCollapsed]);

  const value = useMemo(
    () => ({ isOpen, isCollapsed, toggle, open, close, toggleCollapsed, toggleAuto }),
    [isOpen, isCollapsed, toggle, open, close, toggleCollapsed, toggleAuto]
  );

  return <SidebarContext.Provider value={value}>{children}</SidebarContext.Provider>;
}

export function useSidebar() {
  const ctx = useContext(SidebarContext);
  if (!ctx) {
    throw new Error('useSidebar must be used within SidebarProvider');
  }
  return ctx;
}
