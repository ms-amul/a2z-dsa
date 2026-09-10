'use client';

import { motion } from 'framer-motion';
import {
  BookOpen, Shield, Zap, Code2, ArrowRight,
  CheckCircle2, Target, Layers, Sparkles, Trophy
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: () => void;
}

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  const features = [
    {
      icon: Target,
      title: 'Track Progress',
      description: 'Mark topics as done and watch your progress grow with real-time analytics.'
    },
    {
      icon: Shield,
      title: 'Secure Auth',
      description: 'MongoDB-backed authentication keeps your progress safe and synced across devices.'
    },
    {
      icon: Zap,
      title: '450+ Topics',
      description: 'Complete Striver\'s A2Z DSA Sheet with step-by-step structured learning path.'
    },
    {
      icon: Code2,
      title: 'Multiple Platforms',
      description: 'Direct links to LeetCode, GFG, Coding Ninjas, YouTube videos and articles.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-50 font-sans">
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center">
                <BookOpen className="w-4 h-4 text-white" />
              </div>
              <h1 className="text-base font-bold text-slate-900 tracking-tight">A2ZSheet</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenAuth}
                className="px-4 py-2 text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors"
              >
                Sign In
              </button>
              <button
                onClick={onOpenAuth}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold shadow-sm transition-all"
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      </nav>

      <section className="relative overflow-hidden pt-24 sm:pt-32 pb-16 sm:pb-24">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-slate-200 bg-white text-slate-700 text-xs font-bold mb-8 shadow-sm tracking-wide uppercase"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Striver's Complete DSA Course
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-5xl sm:text-7xl font-black text-slate-900 mb-6 tracking-tight leading-none"
          >
            Master DSA.
            <br className="hidden sm:block" />
            <span className="text-slate-400">Track Progress.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg sm:text-xl text-slate-500 max-w-2xl mx-auto mb-10 font-medium"
          >
            Sign in to save your progress, track your stats, and efficiently complete the definitive A2Z DSA Sheet.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <button
              onClick={onOpenAuth}
              className="group px-8 py-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-base transition-all flex items-center gap-3 w-full sm:w-auto justify-center"
            >
              Start Learning Now
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>
            <button
              onClick={onOpenAuth}
              className="px-8 py-4 rounded-2xl bg-white border border-slate-200 text-slate-900 font-bold text-base hover:border-slate-300 transition-all w-full sm:w-auto justify-center"
            >
              Sign In
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="grid grid-cols-3 gap-4 sm:gap-8 mt-16 max-w-2xl mx-auto border-t border-slate-200 pt-8"
          >
            {[
              { value: '30+', label: 'Steps', icon: Layers },
              { value: '450+', label: 'Topics', icon: BookOpen },
              { value: '100%', label: 'Free', icon: CheckCircle2 }
            ].map((stat, idx) => (
              <div key={idx} className="text-center">
                <div className="flex items-center justify-center mb-1.5">
                  <span className="text-2xl sm:text-3xl font-black text-slate-900">{stat.value}</span>
                </div>
                <p className="text-[10px] sm:text-xs text-slate-500 font-bold uppercase tracking-wider">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="py-24 bg-white border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-black text-slate-900 mb-3 tracking-tight">
              Why A2ZSheet?
            </h2>
            <p className="text-slate-500 max-w-2xl mx-auto font-medium">
              Everything you need to master DSA concepts in one place.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {features.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="group p-6 rounded-3xl bg-slate-50 border border-slate-100 hover:border-slate-300 transition-all duration-300 text-left"
              >
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 flex items-center justify-center mb-5 shadow-sm group-hover:scale-105 transition-transform">
                  <feature.icon className="w-5 h-5 text-slate-900" />
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-2">{feature.title}</h3>
                <p className="text-sm text-slate-500 font-medium leading-relaxed">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24 bg-slate-50">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Trophy className="w-12 h-12 text-slate-900 mx-auto mb-6" />
          <h2 className="text-4xl font-black text-slate-900 mb-6 tracking-tight">
            Ready to Level Up?
          </h2>
          <p className="text-lg text-slate-500 mb-10 font-medium">
            Join developers tracking their DSA progress with A2ZSheet. Start your journey today.
          </p>
          <button
            onClick={onOpenAuth}
            className="px-8 py-4 rounded-2xl bg-slate-900 text-white font-bold text-base shadow-lg hover:scale-105 transition-all flex items-center gap-3 mx-auto"
          >
            Create Free Account
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-slate-900 flex items-center justify-center">
                <BookOpen className="w-3 h-3 text-white" />
              </div>
              <span className="font-bold text-slate-900 tracking-tight text-sm">A2ZSheet</span>
            </div>
            <p className="text-xs font-semibold text-slate-400">
              Built for serious learners.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
