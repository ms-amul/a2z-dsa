'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { BrainCircuit, Check, ChevronRight, Clock3, Layers3, X } from 'lucide-react';
import type { A2ZSheet } from '@/app/types';
import {
  CONTEST_COUNTS,
  CONTEST_DIFFICULTIES,
  flattenTopics,
  getContestPool,
  getContestTopics,
} from '@/app/lib/contest';

interface ContestModalProps {
  isOpen: boolean;
  onClose: () => void;
  sheetData: A2ZSheet;
}

export default function ContestModal({ isOpen, onClose, sheetData }: ContestModalProps) {
  const router = useRouter();
  const topics = useMemo(() => getContestTopics(sheetData), [sheetData]);
  const [selectedTopics, setSelectedTopics] = useState<string[]>(['all']);
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [questionCount, setQuestionCount] = useState<number>(10);

  const availableCount = getContestPool(sheetData, selectedTopics, selectedDifficulty).length;
  const canStart = availableCount > 0;

  const toggleTopic = (topic: string) => {
    if (topic === 'all') {
      setSelectedTopics(['all']);
      return;
    }
    
    setSelectedTopics(prev => {
      const isSelected = prev.includes(topic);
      const withoutAll = prev.filter(t => t !== 'all');
      
      let newSelection: string[];
      if (isSelected) {
        newSelection = withoutAll.filter(t => t !== topic);
      } else {
        newSelection = [...withoutAll, topic];
      }
      
      if (newSelection.length === 0) return ['all'];
      if (newSelection.length === topics.length) return ['all'];
      return newSelection;
    });
  };

  const startContest = () => {
    if (!canStart) return;
    const seed = Math.floor(Math.random() * 2147483647);
    const topicsParam = selectedTopics.map(t => encodeURIComponent(t)).join(',');
    router.push(`/contest/${topicsParam}/${selectedDifficulty}/${Math.min(questionCount, availableCount)}/${seed}`);
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-slate-950/40 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="contest-title"
            className="max-h-[92vh] w-full overflow-y-auto rounded-t-[2rem] border border-white/70 bg-white p-5 shadow-2xl sm:max-w-4xl sm:rounded-[2rem] sm:p-7"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            onClick={event => event.stopPropagation()}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-2.5 text-slate-900 border border-slate-200 shadow-sm">
                  <BrainCircuit className="h-5 w-5" />
                </div>
                <h2 id="contest-title" className="text-2xl font-black tracking-tight text-slate-900">Contest</h2>
                <p className="mt-1 text-sm text-slate-500 font-medium">Build a fresh practice set from the sheet.</p>
              </div>
              <button onClick={onClose} className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" aria-label="Close contest modal">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mb-6 flex flex-wrap gap-2 text-xs font-semibold text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5"><Layers3 className="h-3.5 w-3.5" />{availableCount} available</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1.5"><Clock3 className="h-3.5 w-3.5" />Real-time random set</span>
            </div>

            <section className="mb-6">
              <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-bold text-slate-800 tracking-tight">Choose topics</h3><span className="text-xs text-slate-400">{topics.length} topics</span></div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {['all', ...topics].map(topic => {
                  const isSelected = selectedTopics.includes(topic);
                  return (
                    <button
                      key={topic}
                      onClick={() => toggleTopic(topic)}
                      className={`flex min-h-11 items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-sm font-semibold transition-all ${isSelected ? 'border-slate-900 bg-slate-900 text-white shadow-md' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}
                    >
                      <span className="break-words pr-2">{topic === 'all' ? 'Mixed topics' : topic}</span>
                      {isSelected && <Check className="h-4 w-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="mb-8 grid gap-6 sm:grid-cols-2">
              <div><h3 className="mb-3 text-sm font-bold text-slate-800 tracking-tight">Difficulty</h3><div className="flex flex-wrap gap-2">{CONTEST_DIFFICULTIES.map(option => <button key={option.value} onClick={() => setSelectedDifficulty(option.value)} className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${selectedDifficulty === option.value ? 'border-slate-900 bg-slate-900 text-white shadow-md' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>{option.label}</button>)}</div></div>
              <div><h3 className="mb-3 text-sm font-bold text-slate-800 tracking-tight">Questions</h3><div className="flex flex-wrap gap-2">{CONTEST_COUNTS.map(count => <button key={count} onClick={() => setQuestionCount(count)} className={`rounded-xl border px-3 py-2 text-xs font-bold transition-all ${questionCount === count ? 'border-slate-900 bg-slate-900 text-white shadow-md' : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>{count}</button>)}</div></div>
            </section>

            <button disabled={!canStart} onClick={startContest} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-4 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition-all hover:bg-slate-800 hover:shadow-xl disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none">
              Start contest <ChevronRight className="h-4 w-4" />
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}