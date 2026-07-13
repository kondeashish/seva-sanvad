'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import { Camera, CameraOff, RefreshCw, X, CheckCircle, AlertCircle, Shield, Settings } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';
import { useAnalytics } from '@/contexts/analytics-context';

interface QRScannerProps {
  onScan: (result: string) => void;
  onError?: (error: string) => void;
  className?: string;
  autoStart?: boolean;
  showToggle?: boolean;
  width?: string | number;
  height?: string | number;
}

interface ScanResult {
  decodedText: string;
  result: any;
}

interface ScanError {
  error: string;
  html5QrcodeId?: string;
}

export function QRScanner({
  onScan,
  onError,
  className,
  autoStart = true,
  showToggle = true,
  width = '100%',
  height = 300,
}: QRScannerProps) {
  const t = useTranslations('qr');
  const { trackUserInteraction } = useAnalytics();
  
  const [isScanning, setIsScanning] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<string | null>(null);
  const [cameras, setCameras] = useState<any[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<string>('');
  
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerElementId = useRef(`qr-scanner-${Date.now()}`);
  const isInitialized = useRef(false);

  // Scanner configuration
  const qrConfig = {
    fps: 10,
    qrbox: { width: 250, height: 250 },
    aspectRatio: 1.0,
    disableFlip: false,
    videoConstraints: {
      facingMode: 'environment', // Use back camera by default
    },
    formatsToSupport: [
      0, // QR_CODE
      1, // DATA_MATRIX
      2, // UPC_A
      3, // UPC_E
      4, // EAN_8
      5, // EAN_13
      6, // CODE_128
      7, // CODE_39
      8, // CODE_93
      9, // CODABAR
      10, // ITF
      11, // RSS14
      12, // RSS_EXPANDED
    ],
  };

  // Check camera permissions
  const checkCameraPermissions = useCallback(async () => {
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera not supported');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      
      // Stop the test stream immediately
      stream.getTracks().forEach(track => track.stop());
      
      return true;
    } catch (error: any) {
      console.warn('Camera permission check failed:', error);
      
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        setPermissionDenied(true);
        setError(
          t('permissionDenied')
        );
      } else if (error.name === 'NotFoundError') {
        setError(t('noCamera'));
      } else if (error.name === 'NotSupportedError') {
        setError(t('cameraNotSupported'));
      } else {
        setError(
          t('accessError')
        );
      }
      
      return false;
    }
  }, [t]);

  // Initialize cameras
  const initializeCameras = useCallback(async () => {
    try {
      // First check permissions
      const hasPermission = await checkCameraPermissions();
      if (!hasPermission) {
        return;
      }

      const devices = await Html5Qrcode.getCameras();
      setCameras(devices);
      
      // Select the best camera (prefer back camera)
      if (devices.length > 0) {
        const backCamera = devices.find(device => 
          device.label.toLowerCase().includes('back') || 
          device.label.toLowerCase().includes('rear') ||
          device.label.toLowerCase().includes('environment')
        );
        setSelectedCamera(backCamera?.id || devices[0]?.id || '');
      }
    } catch (error: any) {
      console.warn('Failed to get cameras:', error);
      setError(t('noCamerasAvailable'));
    }
  }, [t, checkCameraPermissions]);

  // Success callback
  const onScanSuccess = useCallback((decodedText: string, decodedResult: any) => {
    console.log('QR Code scanned:', decodedText);
    
    setLastScanResult(decodedText);
    setError(null);
    
    // Track successful scan
    trackUserInteraction('qr_scanner', 'scan_success', {
      result_length: decodedText.length,
      result_type: typeof decodedText,
    });
    
    // Call the parent callback
    onScan(decodedText);
    
    // Auto-stop scanning after successful scan
    setTimeout(() => {
      stopScanning();
    }, 1000);
  }, [onScan, trackUserInteraction]);

  // Error callback
  const onScanFailure = useCallback((error: string) => {
    // Don't log every scan attempt failure (too noisy)
    if (!error.includes('No MultiFormat Readers')) {
      console.warn('QR scan failed:', error);
    }
  }, []);

  // Start scanning
  const startScanning = useCallback(async () => {
    if (isScanning || isLoading) return;
    
    try {
      setIsLoading(true);
      setError(null);
      setPermissionDenied(false);
      
      // Check permissions first
      const hasPermission = await checkCameraPermissions();
      if (!hasPermission) {
        return;
      }
      
      // Initialize Html5Qrcode instance
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode(scannerElementId.current);
      }
      
      const scanner = scannerRef.current;
      
      // Start scanning with selected camera
      await scanner.start(
        selectedCamera || { facingMode: 'environment' },
        qrConfig,
        onScanSuccess,
        onScanFailure
      );
      
      setIsScanning(true);
      trackUserInteraction('qr_scanner', 'start_scanning');
      
    } catch (error: any) {
      console.error('Failed to start QR scanner:', error);
      
      // Handle specific error types
      const errorMessage = error.message || 'Failed to start camera';
      let localizedError = '';
      
      if (error.message?.includes('NotAllowedError') || error.message?.includes('Permission denied')) {
        setPermissionDenied(true);
        localizedError = t('permissionDeniedRetry');
      } else if (error.message?.includes('NotFoundError') || error.message?.includes('No camera found')) {
        localizedError = t('noCameraDevice');
      } else if (error.message?.includes('NotSupportedError')) {
        localizedError = t('cameraNotSupportedBrowser');
      } else if (error.message?.includes('NotReadableError')) {
        localizedError = t('cameraInUse');
      } else {
        localizedError = t('startFailed');
      }
      
      setError(localizedError);
      onError?.(errorMessage);
      trackUserInteraction('qr_scanner', 'start_error', { error: errorMessage });
    } finally {
      setIsLoading(false);
    }
  }, [isScanning, isLoading, selectedCamera, onScanSuccess, onScanFailure, onError, trackUserInteraction, t, checkCameraPermissions]);

  // Stop scanning
  const stopScanning = useCallback(async () => {
    if (!isScanning || !scannerRef.current) return;
    
    try {
      await scannerRef.current.stop();
      setIsScanning(false);
      trackUserInteraction('qr_scanner', 'stop_scanning');
    } catch (error) {
      console.error('Failed to stop QR scanner:', error);
    }
  }, [isScanning, trackUserInteraction]);

  // Clear scanner
  const clearScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        if (isScanning) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear();
        scannerRef.current = null;
        setIsScanning(false);
      } catch (error) {
        console.error('Failed to clear scanner:', error);
      }
    }
  }, [isScanning]);

  // Request camera permission
  const requestCameraPermission = useCallback(async () => {
    setPermissionDenied(false);
    setError(null);
    await initializeCameras();
    
    if (!permissionDenied && cameras.length > 0) {
      setTimeout(() => {
        startScanning();
      }, 500);
    }
  }, [initializeCameras, permissionDenied, cameras.length, startScanning]);

  // Reset scanner
  const resetScanner = useCallback(async () => {
    await clearScanner();
    setError(null);
    setLastScanResult(null);
    setPermissionDenied(false);
    
    // Restart if it was scanning before
    if (autoStart) {
      setTimeout(() => {
        startScanning();
      }, 500);
    }
  }, [clearScanner, autoStart, startScanning]);

  // Initialize on mount
  useEffect(() => {
    if (isInitialized.current) return;
    isInitialized.current = true;
    
    const initialize = async () => {
      await initializeCameras();
      
      if (autoStart) {
        setTimeout(() => {
          startScanning();
        }, 1000);
      }
    };
    
    initialize();
    
    return () => {
      clearScanner();
    };
  }, []); // Empty dependency array for mount only

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearScanner();
    };
  }, [clearScanner]);

  return (
    <Card className={cn('w-full max-w-md mx-auto', className)}>
      <CardHeader className="pb-3">
        <CardTitle className="text-center text-lg">
          {t('title')}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        {/* Scanner Element */}
        <div className="relative">
          <div
            id={scannerElementId.current}
            style={{ width, height }}
            className={cn(
              'rounded-lg overflow-hidden bg-gray-100 border-2 border-dashed border-gray-300',
              isScanning && 'border-primary border-solid',
              error && 'border-red-300'
            )}
          />
          
          {/* Loading overlay */}
          {isLoading && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
              <div className="text-white text-center">
                <RefreshCw className="h-8 w-8 animate-spin mx-auto mb-2" />
                <p className="text-sm">
                  {t('startingCamera')}
                </p>
              </div>
            </div>
          )}
          
          {/* Error overlay */}
          {error && !isLoading && (
            <div className="absolute inset-0 bg-red-50 flex items-center justify-center rounded-lg border border-red-200">
              <div className="text-red-600 text-center p-4">
                {permissionDenied ? (
                  <Shield className="h-8 w-8 mx-auto mb-2" />
                ) : (
                  <AlertCircle className="h-8 w-8 mx-auto mb-2" />
                )}
                <p className="text-sm font-medium mb-2">{error}</p>
                {permissionDenied && (
                  <div className="text-xs text-red-500 space-y-1">
                    <p>
                      {t('permissionHelp1')
                      }
                    </p>
                    <p>
                      {t('permissionHelp2')
                      }
                    </p>
                    <p>
                      {t('permissionHelp3')
                      }
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
          
          {/* Success overlay */}
          {lastScanResult && !isScanning && (
            <div className="absolute inset-0 bg-green-50 flex items-center justify-center rounded-lg border border-green-200">
              <div className="text-green-600 text-center p-4">
                <CheckCircle className="h-8 w-8 mx-auto mb-2" />
                <p className="text-sm font-medium">
                  {t('scanSuccess')}
                </p>
                <p className="text-xs text-green-500 mt-1 font-mono truncate max-w-full">
                  {lastScanResult}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Camera Selection */}
        {cameras.length > 1 && (
          <div className="space-y-2">
            <label className="text-sm font-medium">
              {t('selectCamera')}
            </label>
            <select
              value={selectedCamera}
              onChange={(e) => setSelectedCamera(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
              disabled={isScanning}
            >
              {cameras.map((camera) => (
                <option key={camera.id} value={camera.id}>
                  {camera.label || `Camera ${camera.id}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Control Buttons */}
        {showToggle && (
          <div className="flex flex-col sm:flex-row gap-2">
            {permissionDenied ? (
              <Button
                onClick={requestCameraPermission}
                disabled={isLoading}
                className="flex-1"
                variant="default"
              >
                <Shield className="h-4 w-4 mr-2" />
                {t('requestPermission')}
              </Button>
            ) : !isScanning ? (
              <Button
                onClick={startScanning}
                disabled={isLoading || permissionDenied}
                className="flex-1"
                variant="default"
              >
                <Camera className="h-4 w-4 mr-2" />
                {isLoading 
                  ? (t('starting')) 
                  : (t('startScanning'))
                }
              </Button>
            ) : (
              <Button
                onClick={stopScanning}
                className="flex-1"
                variant="outline"
              >
                <CameraOff className="h-4 w-4 mr-2" />
                {t('stopScanning')}
              </Button>
            )}
            
            <Button
              onClick={resetScanner}
              variant="outline"
              size="default"
              disabled={isLoading}
              title={t('reset')}
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        )}

        {/* Instructions */}
        <div className="text-center">
          <p className="text-sm text-gray-600">
            {t('scanAsskQr')
            }
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {t('cameraPermissionRequired')
            }
          </p>
          
          {/* Additional help for permission issues */}
          {permissionDenied && (
            <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-left">
              <div className="flex items-start space-x-2">
                <Settings className="h-4 w-4 text-amber-600 mt-0.5 flex-shrink-0" />
                <div className="text-xs text-amber-700">
                  <p className="font-medium mb-1">
                    {t('enableCameraTitle')
                    }
                  </p>
                  <ul className="space-y-1 list-disc list-inside">
                    <li>
                      {t('enableCameraStep1')
                      }
                    </li>
                    <li>
                      {t('enableCameraStep2')
                      }
                    </li>
                    <li>
                      {t('enableCameraStep3')
                      }
                    </li>
                    <li>
                      {t('enableCameraStep4')
                      }
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}