'use client';

import React, { useState, useCallback, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter, Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { SectionLoader } from '@/components/ui/spinner';
import Image from 'next/image';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, User, Lock, LogIn, AlertCircle, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/contexts/auth-context';
import { useAnalytics } from '@/contexts/analytics-context';

type LoginFormData = {
  username: string;
  password: string;
  remember_me: boolean;
};

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isAuthenticated, error: authError, clearError } = useAuth();
  const { trackUserInteraction } = useAnalytics();
  const tAuth = useTranslations('auth');
  const tHome = useTranslations('home');
  const tFeedback = useTranslations('feedback');
  const tLayout = useTranslations('layout');
  const tRoles = useTranslations('roles');

  const loginSchema = useMemo(
    () =>
      z.object({
        username: z.string().email(tAuth('validation.invalidEmail')),
        password: z.string().min(1, tAuth('validation.passwordRequired')),
        remember_me: z.boolean().default(false),
      }),
    [tAuth]
  );
  
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const redirectTo = searchParams?.get('redirect') || '/dashboard';

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      router.push(redirectTo);
    }
  }, [isAuthenticated, router, redirectTo]);

  // Clear errors when component mounts
  useEffect(() => {
    clearError();
    setLoginError(null);
  }, [clearError]);

  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
      remember_me: false,
    },
  });

  const onSubmit = useCallback(async (data: LoginFormData) => {
    setIsLoading(true);
    setLoginError(null);
    clearError();
    
    try {
      trackUserInteraction('auth', 'login_attempted', {
        username_type: data.username.includes('@') ? 'email' : 'username',
        remember_me: data.remember_me,
      });
      
      const success = await login(data.username, data.password);
      
      if (success) {
        trackUserInteraction('auth', 'login_success');
        router.push(redirectTo);
      }
    } catch (error: any) {
      console.error('Login error:', error);
      const errorMessage = error.message || tAuth('loginFailed');
      setLoginError(errorMessage);
      trackUserInteraction('auth', 'login_failed', { error: errorMessage });
    } finally {
      setIsLoading(false);
    }
  }, [login, router, redirectTo, trackUserInteraction, clearError, tAuth]);

  const togglePasswordVisibility = useCallback(() => {
    setShowPassword(prev => !prev);
    trackUserInteraction('auth', 'password_visibility_toggle');
  }, [trackUserInteraction]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/5 via-white to-secondary/5 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center mb-4">
            <Image
              src="/assets/images/logo_MH.png"
              alt={tAuth('logoAlt')}
              width={60}
              height={60}
              className="h-15 w-15"
            />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {tHome('title')}
          </h1>
          <p className="text-sm text-gray-600">
            {tHome('subtitle')}
          </p>
        </div>

        {/* Login Card */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-center flex items-center justify-center space-x-2">
              <LogIn className="h-5 w-5 text-primary" />
              <span>{tAuth('login')}</span>
            </CardTitle>
            <p className="text-center text-sm text-gray-600">
              {tAuth('signInSubtitle')}
            </p>
          </CardHeader>

          <CardContent>
            {/* Error Alert */}
            {(authError || loginError) && (
              <Alert variant="destructive" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {authError || loginError}
                </AlertDescription>
              </Alert>
            )}

            {/* Success message for redirects */}
            {searchParams?.get('message') === 'logout_success' && (
              <Alert variant="success" className="mb-4">
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  {tAuth('logoutSuccess')}
                </AlertDescription>
              </Alert>
            )}

            {searchParams?.get('message') === 'session_expired' && (
              <Alert variant="warning" className="mb-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {tAuth('sessionExpired')}
                </AlertDescription>
              </Alert>
            )}

            {searchParams?.get('message') === 'registration_success' && (
              <Alert variant="success" className="mb-4">
                <CheckCircle className="h-4 w-4" />
                <AlertDescription>
                  {tAuth('registrationSuccess')}
                </AlertDescription>
              </Alert>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                {/* Username Field */}
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {tAuth('email')}
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder={tAuth('emailPlaceholder')}
                          icon={<User className="h-4 w-4" />}
                          autoComplete="username"
                          disabled={isLoading}
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Password Field */}
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        {tAuth('password')}
                      </FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Input
                            type={showPassword ? 'text' : 'password'}
                            placeholder={tAuth('passwordPlaceholder')}
                            icon={<Lock className="h-4 w-4" />}
                            autoComplete="current-password"
                            disabled={isLoading}
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={togglePasswordVisibility}
                            className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            disabled={isLoading}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            aria-pressed={showPassword}
                          >
                            {showPassword ? (
                              <EyeOff className="h-4 w-4" />
                            ) : (
                              <Eye className="h-4 w-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Remember Me & Forgot Password */}
                <div className="flex items-center justify-between">
                  <FormField
                    control={form.control}
                    name="remember_me"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                        <FormControl>
                          <input
                            type="checkbox"
                            className="h-4 w-4 text-primary focus:ring-primary border-gray-300 rounded"
                            checked={field.value}
                            onChange={field.onChange}
                            disabled={isLoading}
                          />
                        </FormControl>
                        <FormLabel className="text-sm font-normal">
                          {tAuth('rememberMe')}
                        </FormLabel>
                      </FormItem>
                    )}
                  />

                  <Link
                    href="/auth/forgot-password"
                    className="text-sm text-primary hover:text-primary/80 transition-colors"
                    onClick={() => trackUserInteraction('auth', 'forgot_password_link_click')}
                  >
                    {tAuth('forgotPassword')}
                  </Link>
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={isLoading}
                  loading={isLoading}
                  loadingText={tAuth('signingIn')}
                >
                  <LogIn className="h-4 w-4 mr-2" />
                  {tAuth('signIn')}
                </Button>

                {/* Demo Credentials (Development only) */}
                {process.env.NODE_ENV === 'development' && (
                  <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                    <p className="text-xs text-yellow-800 font-medium mb-2">
                      {tAuth('demoCredentials')}
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          form.setValue('username', 'admin@seva-sanvad.gov.in');
                          form.setValue('password', 'admin123');
                        }}
                        disabled={isLoading}
                      >
                        {tRoles('ADMIN')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          form.setValue('username', 'collector.aurangabad@maharashtra.gov.in');
                          form.setValue('password', 'admin123');
                        }}
                        disabled={isLoading}
                      >
                        {tRoles('COLLECTOR')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          form.setValue('username', 'tahsildar.aurangabad@maharashtra.gov.in');
                          form.setValue('password', 'admin123');
                        }}
                        disabled={isLoading}
                      >
                        {tRoles('TAHSILDAR')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          form.setValue('username', 'vle.aurangabad.city@maharashtra.gov.in');
                          form.setValue('password', 'admin123');
                        }}
                        disabled={isLoading}
                      >
                        {tRoles('VLE')}
                      </Button>
                    </div>
                  </div>
                )}
              </form>
            </Form>

            {/* Separator */}
            <div className="mt-6">
              <Separator />
            </div>

            {/* Public Access */}
            <div className="mt-4 text-center">
              <p className="text-xs text-gray-500 mb-2">
                {tAuth('withoutAccount')}
              </p>
              <div className="flex flex-col space-y-1">
                <Link
                  href="/feedback/submit"
                  className="text-xs text-primary hover:text-primary/80 transition-colors"
                  onClick={() => trackUserInteraction('auth', 'public_feedback_link_click')}
                >
                  {tFeedback('submit')}
                </Link>
                <Link
                  href="/feedback/track"
                  className="text-xs text-primary hover:text-primary/80 transition-colors"
                  onClick={() => trackUserInteraction('auth', 'public_track_link_click')}
                >
                  {tFeedback('track')}
                </Link>
                <Link
                  href="/feedback/my-feedback"
                  className="text-xs text-primary hover:text-primary/80 transition-colors"
                  onClick={() => trackUserInteraction('auth', 'public_history_link_click')}
                >
                  {tFeedback('viewMyFeedback')}
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="mt-8 text-center">
          <p className="text-xs text-gray-500">
            © {new Date().getFullYear()}{' '}
            {tAuth('governmentOfMaharashtra')}
          </p>
          <p className="text-xs text-gray-400 mt-1">
            {tLayout('complianceFooter')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<SectionLoader minHeightClassName="min-h-screen" />}>
      <LoginPageContent />
    </Suspense>
  );
}
