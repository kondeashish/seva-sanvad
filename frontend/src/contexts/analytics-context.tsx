'use client';

import React, { createContext, useContext, useCallback, useMemo } from 'react';

// Analytics tracking has been disabled. All functions are no-ops.
// The provider and hook are kept so call-sites compile without changes.

interface AnalyticsContextType {
  track: (event: string, properties?: Record<string, unknown>) => void;
  trackPageView: (page: string, properties?: Record<string, unknown>) => void;
  trackUserInteraction: (element: string, action: string, properties?: Record<string, unknown>) => void;
  trackFeedbackFlow: (step: string, properties?: Record<string, unknown>) => void;
  trackError: (error: string | Error, properties?: Record<string, unknown>) => void;
  trackPerformance: (metric: string, value: number, properties?: Record<string, unknown>) => void;
  identify: (userId: string, properties?: Record<string, unknown>) => void;
  setUserProperties: (properties: Record<string, unknown>) => void;
  enableTracking: () => void;
  disableTracking: () => void;
  isTrackingEnabled: () => boolean;
  startSession: () => void;
  endSession: () => void;
  getSessionId: () => string;
}

const noop = () => {};
const noopFalse = () => false;
const noopStr = () => '';

const AnalyticsContext = createContext<AnalyticsContextType>({
  track: noop,
  trackPageView: noop,
  trackUserInteraction: noop,
  trackFeedbackFlow: noop,
  trackError: noop,
  trackPerformance: noop,
  identify: noop,
  setUserProperties: noop,
  enableTracking: noop,
  disableTracking: noop,
  isTrackingEnabled: noopFalse,
  startSession: noop,
  endSession: noop,
  getSessionId: noopStr,
});

export const useAnalytics = () => useContext(AnalyticsContext);

interface AnalyticsProviderProps {
  children: React.ReactNode;
  config?: Record<string, unknown>;
}

export function AnalyticsProvider({ children }: AnalyticsProviderProps) {
  const track = useCallback(noop, []);
  const trackPageView = useCallback(noop, []);
  const trackUserInteraction = useCallback(noop, []);
  const trackFeedbackFlow = useCallback(noop, []);
  const trackError = useCallback(noop, []);
  const trackPerformance = useCallback(noop, []);
  const identify = useCallback(noop, []);
  const setUserProperties = useCallback(noop, []);
  const enableTracking = useCallback(noop, []);
  const disableTracking = useCallback(noop, []);
  const isTrackingEnabled = useCallback(noopFalse, []);
  const startSession = useCallback(noop, []);
  const endSession = useCallback(noop, []);
  const getSessionId = useCallback(noopStr, []);

  const value = useMemo<AnalyticsContextType>(
    () => ({
      track,
      trackPageView,
      trackUserInteraction,
      trackFeedbackFlow,
      trackError,
      trackPerformance,
      identify,
      setUserProperties,
      enableTracking,
      disableTracking,
      isTrackingEnabled,
      startSession,
      endSession,
      getSessionId,
    }),
    []
  );

  return (
    <AnalyticsContext.Provider value={value}>
      {children}
    </AnalyticsContext.Provider>
  );
}
