'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export default function VisitTracker() {
  const pathname = usePathname();
  const lastLoggedPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastLoggedPath.current === pathname) return;
    lastLoggedPath.current = pathname;

    const token = localStorage.getItem('token');
    fetch('/api/visits', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      keepalive: true
    }).catch(() => undefined);
  }, [pathname]);

  return null;
}