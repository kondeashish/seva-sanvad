'use client';

// Citizen self-registration has been removed — citizens no longer have accounts.
// This route now redirects to login (government staff are created by an Admin).
import { useEffect } from 'react';
import { useRouter } from '@/i18n/navigation';
import { FullPageLoader } from '@/components/ui/spinner';

export default function RegisterRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/auth/login');
  }, [router]);

  return <FullPageLoader />;
}
