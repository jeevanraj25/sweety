'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { SessionLoader } from '@/components/SessionLoader';

export default function HomePage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.replace('/login');
      } else {
        router.replace(user.role === 'doctor' ? '/doctor' : '/dashboard');
      }
    }
  }, [user, loading, router]);

  return <SessionLoader message="Loading Sweety..." />;
}
