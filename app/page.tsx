'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';
import AuthModal from '@/app/components/AuthModal';
import LandingPage from '@/app/components/LandingPage';
import Dashboard from '@/app/components/Dashboard';
import type { A2ZSheet } from '@/app/types';

const A2Z_JSON_URL = '/a2z.json';

export default function Home() {
  const { isAuthenticated, isLoading } = useAuth();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [sheetData, setSheetData] = useState<A2ZSheet | null>(null);
  const [dataLoading, setDataLoading] = useState(true);

  useEffect(() => {
    fetch(A2Z_JSON_URL)
      .then(res => res.json())
      .then(data => {
        setSheetData(data);
        setDataLoading(false);
      })
      .catch(err => {
        console.error('Failed to load a2z.json:', err);
        setDataLoading(false);
      });
  }, []);

  if (isLoading || dataLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mesh">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center mx-auto mb-6 shadow-lg shadow-blue-500/25">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">A2Z DSA Sheet</h2>
          <p className="text-sm text-slate-500">Loading your learning journey...</p>
        </motion.div>
      </div>
    );
  }

  return (
    <>
      <AnimatePresence mode="wait">
        {isAuthenticated && sheetData ? (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <Dashboard sheetData={sheetData} />
          </motion.div>
        ) : (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <LandingPage onOpenAuth={() => setShowAuthModal(true)} />
          </motion.div>
        )}
      </AnimatePresence>

      <AuthModal isOpen={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
}
