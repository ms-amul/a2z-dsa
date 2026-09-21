'use client';

import { useAuth } from '@/app/context/AuthContext';
import { Loader2, Lock, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

export default function PlanlyLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <Loader2 className="w-8 h-8 text-black animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white">
        <h2 className="text-2xl font-bold mb-4">Please log in to access Planly</h2>
        <Link href="/" className="px-6 py-2 bg-black text-white rounded-full font-medium hover:bg-gray-800 transition-colors">
          Go to Home
        </Link>
      </div>
    );
  }

  if (user && !user.planlyAccess) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-md w-full bg-white rounded-3xl p-8 text-center shadow-xl shadow-slate-200/50 border border-slate-100"
        >
          <div className="w-16 h-16 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Lock className="w-8 h-8 text-orange-500" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 mb-3 tracking-tight">Premium Mentor</h1>
          <p className="text-slate-500 mb-8 leading-relaxed">
            Planly is an exclusive AI-powered execution mentor. It dynamically plans your learning path and adapts to your progress.
          </p>
          <div className="space-y-4">
            <Link href="https://www.linkedin.com/in/rajgopalhota/" target="_blank" rel="noopener noreferrer"  className="w-full py-3.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-semibold flex items-center justify-center gap-2 transition-all">
              <Sparkles className="w-4 h-4" />
              Request Access
            </Link>
            <Link 
              href="/"
              className="block w-full py-3.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-medium transition-all"
            >
              Return to Dashboard
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  return <>{children}</>;
}