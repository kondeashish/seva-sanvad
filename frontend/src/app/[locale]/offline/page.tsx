'use client';

import React, { useEffect, useState } from 'react';
import { Link, useRouter } from '@/i18n/navigation';
import { 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  Home, 
  Phone, 
  AlertTriangle,
  CheckCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useTranslations } from 'next-intl';

export default function OfflinePage() {
  const t = useTranslations('offline');
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(true);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    // Check initial online status
    setIsOnline(navigator.onLine);

    // Listen for online/offline events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleRetry = async () => {
    setRetryCount(prev => prev + 1);
    
    try {
      // Try to fetch a lightweight endpoint to test connectivity
      const response = await fetch('/api/health', { 
        method: 'HEAD',
        cache: 'no-cache',
      });
      
      if (response.ok) {
        router.push('/');
      }
    } catch (error) {
      console.log('Still offline, retry count:', retryCount + 1);
    }
  };

  // Auto-redirect when connection is restored
  useEffect(() => {
    if (isOnline && retryCount === 0) {
      const timer = setTimeout(() => {
        router.push('/');
      }, 2000);

      return () => clearTimeout(timer);
    }
    return undefined;
  }, [isOnline, retryCount, router]);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Main Card */}
        <Card className="text-center">
          <CardHeader>
            <div className="flex justify-center mb-4">
              {isOnline ? (
                <div className="p-4 bg-green-100 rounded-full">
                  <CheckCircle className="w-12 h-12 text-green-600" />
                </div>
              ) : (
                <div className="p-4 bg-gray-100 rounded-full">
                  <WifiOff className="w-12 h-12 text-gray-600" />
                </div>
              )}
            </div>
            
            <CardTitle className="text-xl font-bold text-gray-900 mb-2">
              {isOnline 
                ? (t('connectionRestored'))
                : (t('noConnection'))
              }
            </CardTitle>
            
            <div className="flex justify-center mb-4">
              <Badge variant={isOnline ? 'success' : 'destructive'}>
                {isOnline 
                  ? (t('online'))
                  : (t('offline'))
                }
              </Badge>
            </div>
          </CardHeader>
          
          <CardContent className="space-y-4">
            {isOnline ? (
              <div>
                <p className="text-gray-600 mb-4">
                  {t('connectionDescOnline')}
                </p>
                
                <div className="text-sm text-gray-500 mb-4">
                  {t('redirecting')}
                </div>
              </div>
            ) : (
              <div>
                <p className="text-gray-600 mb-6">
                  {t('connectionDescOffline')}
                </p>

                {/* Troubleshooting Tips */}
                <div className="text-left bg-gray-50 rounded-lg p-4 mb-6">
                  <h3 className="font-semibold text-gray-900 mb-2 flex items-center">
                    <AlertTriangle className="w-4 h-4 mr-2 text-orange-500" />
                    {t('troubleshooting')}
                  </h3>
                  <ul className="text-sm text-gray-600 space-y-1">
                    <li>• {t('checkWifi')}</li>
                    <li>• {t('checkSignal')}</li>
                    <li>• {t('checkAirplane')}</li>
                    <li>• {t('restartRouter')}</li>
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="space-y-3">
                  <Button
                    onClick={handleRetry}
                    className="w-full"
                    disabled={isOnline}
                  >
                    <RefreshCw className="w-4 h-4 mr-2" />
                    {t('tryAgain')}
                    {retryCount > 0 && ` (${retryCount})`}
                  </Button>
                  
                  <Button
                    variant="outline"
                    asChild
                    className="w-full"
                  >
                    <Link href="/">
                      <Home className="w-4 h-4 mr-2" />
                      {t('goHome')}
                    </Link>
                  </Button>
                </div>
              </div>
            )}

            {/* Cached Features Available Offline */}
            {!isOnline && (
              <div className="border-t pt-4 mt-6">
                <h4 className="font-medium text-gray-900 mb-2">
                  {t('availableOffline')}
                </h4>
                <div className="text-sm text-gray-600 space-y-1">
                  <div>• {t('previouslyViewed')}</div>
                  <div>• {t('cachedForms')}</div>
                  <div>• {t('savedDrafts')}</div>
                </div>
                
                <div className="text-xs text-gray-500 mt-2">
                  {t('offlineSyncNote')}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Contact Information */}
        {!isOnline && (
          <Card className="mt-4">
            <CardContent className="pt-4">
              <div className="text-center">
                <h4 className="font-medium text-gray-900 mb-2">
                  {t('needHelp')}
                </h4>
                <p className="text-sm text-gray-600 mb-3">
                  {t('helpDescEmergency')}
                </p>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-center space-x-2 text-sm">
                    <Phone className="w-4 h-4 text-primary" />
                    <span className="font-medium">
                      {t('helpline')}
                    </span>
                  </div>
                  
                  <div className="text-xs text-gray-500">
                    {t('available247')}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}