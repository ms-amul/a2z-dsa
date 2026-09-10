'use client';

import Link from 'next/link';
import { useRouter, useParams } from 'next/navigation';
import { useEffect, useMemo, useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, ExternalLink, Loader2, Play, Pause, RotateCcw, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import type { A2ZSheet, Topic } from '@/app/types';
import { getContestPool, parseTopicLabels, seededShuffle } from '@/app/lib/contest';

const resources = [
  ['yt_link', 'Video'],
  ['lc_link', 'LeetCode'],
  ['gfg_link', 'GFG'],
  ['cs_link', 'Coding Ninjas'],
  ['post_link', 'Article'],
  ['editorial_link', 'Editorial'],
  ['plus_link', 'TUF+'],
] as const;

export default function ContestPage() {
  const router = useRouter();
  const params = useParams<{ topic: string; difficulty: string; count: string; seed: string }>();
  const [sheet, setSheet] = useState<A2ZSheet | null>(null);
  const [loadError, setLoadError] = useState(false);
  
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    fetch('/a2z.json')
      .then(response => response.ok ? response.json() : Promise.reject(new Error('Unable to load sheet')))
      .then(data => setSheet(data as A2ZSheet))
      .catch(() => setLoadError(true));
  }, []);

  useEffect(() => {
    if (isTimerRunning) {
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning]);

  const toggleTimer = () => setIsTimerRunning(!isTimerRunning);
  const resetTimer = () => {
    setIsTimerRunning(false);
    setTimeElapsed(0);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const topicsArray = useMemo(() => {
    if (!params.topic) return [];
    return decodeURIComponent(params.topic).split(',');
  }, [params.topic]);

  const questions = useMemo(() => {
    if (!sheet) return [];
    const pool = getContestPool(sheet, topicsArray, params.difficulty);
    return seededShuffle(pool, Number(params.seed)).slice(0, Math.min(Number(params.count), pool.length));
  }, [sheet, topicsArray, params]);

  if (!sheet && !loadError) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-50"><Loader2 className="h-8 w-8 animate-spin text-slate-900" /></div>;
  }

  if (loadError || questions.length === 0) {
    return <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-5 text-center"><h1 className="text-2xl font-black text-slate-900">No questions found</h1><p className="mt-2 text-sm text-slate-500">This contest configuration is not available.</p><Link href="/" className="mt-5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white">Back to dashboard</Link></div>;
  }

  const currentQuestion = questions[currentIndex];

  return (
    <main className="min-h-screen bg-slate-50 font-sans flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.push('/')} className="p-2 -ml-2 text-slate-400 hover:text-slate-900 transition-colors" title="Back to Dashboard">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="hidden sm:block">
              <h1 className="text-sm font-bold text-slate-900 tracking-tight">Practice Session</h1>
              <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">{questions.length} Questions</p>
            </div>
          </div>

          <div className="flex items-center gap-4 sm:gap-6">
            <div className="flex items-center gap-2 bg-slate-100 rounded-full p-1 pr-3 border border-slate-200">
              <button onClick={toggleTimer} className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${isTimerRunning ? 'bg-slate-900 text-white' : 'bg-white text-slate-900 shadow-sm border border-slate-200'}`}>
                {isTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <span className="text-sm font-bold text-slate-900 font-mono w-12 text-center">{formatTime(timeElapsed)}</span>
              <button onClick={resetTimer} className="p-1.5 text-slate-400 hover:text-slate-900 transition-colors" title="Reset Timer">
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
            
            <button onClick={() => router.push('/')} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm transition-all">
              End Contest
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col justify-center max-w-3xl mx-auto w-full px-4 sm:px-6 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Question {currentIndex + 1} of {questions.length}</h2>
          <div className="flex gap-1">
            {questions.map((_, idx) => (
              <div key={idx} className={`h-1.5 rounded-full transition-all ${idx === currentIndex ? 'w-4 bg-slate-900' : idx < currentIndex ? 'w-1.5 bg-slate-300' : 'w-1.5 bg-slate-200'}`} />
            ))}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentQuestion.id}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-10"
          >
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-600 border border-slate-200">
                {['Easy', 'Medium', 'Hard'][currentQuestion.difficulty]}
              </span>
              {parseTopicLabels(currentQuestion).slice(0, 3).map(tag => (
                <span key={tag} className="rounded-md bg-slate-50 px-2 py-1 text-[10px] font-semibold text-slate-500 border border-slate-100">
                  {tag}
                </span>
              ))}
            </div>

            <h3 className="text-2xl sm:text-3xl font-black text-slate-900 mb-2 leading-tight">
              {currentQuestion.question_title}
            </h3>
            <p className="text-sm font-medium text-slate-400 mb-10">
              {currentQuestion.step_title} / {currentQuestion.sub_step_title}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-slate-100 pt-8">
              {resources.map(([key, label]) => {
                const href = currentQuestion[key as keyof Topic] as string | undefined;
                if (!href) return null;
                return (
                  <a
                    key={key}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 px-4 py-3 text-xs font-bold text-slate-700 transition-colors group"
                  >
                    <span>{label}</span>
                    <ExternalLink className="h-3 w-3 text-slate-400 group-hover:text-slate-600" />
                  </a>
                );
              })}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="flex items-center justify-between mt-8">
          <button
            onClick={() => setCurrentIndex(prev => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-white border border-slate-200 text-slate-900 text-sm font-bold shadow-sm hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-all"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          
          <button
            onClick={() => setCurrentIndex(prev => Math.min(questions.length - 1, prev + 1))}
            disabled={currentIndex === questions.length - 1}
            className="flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold shadow-sm hover:bg-slate-800 disabled:opacity-50 disabled:pointer-events-none transition-all"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </main>
  );
}