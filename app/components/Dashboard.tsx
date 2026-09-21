'use client';

import { useState, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search, BookOpen, LogOut, CheckCircle2, Circle,
  Youtube, Menu, X, ExternalLink, PenLine, BrainCircuit,
  Target, Check, Clock3, ChevronDown, ChevronRight, Clock,
  Calendar
} from 'lucide-react';
import { SiLeetcode, SiGeeksforgeeks, SiCodingninjas } from 'react-icons/si';
import { useAuth } from '@/app/context/AuthContext';
import type { A2ZSheet, Topic } from '@/app/types';
import ContestModal from '@/app/components/ContestModal';
import FloatingTimer from '@/app/components/FloatingTimer';

interface DashboardProps {
  sheetData: A2ZSheet;
}

const difficultyLabels = ['Easy', 'Medium', 'Hard'];
const difficultyColors = [
  'bg-emerald-50 text-emerald-700 border-emerald-200',
  'bg-amber-50 text-amber-700 border-amber-200',
  'bg-rose-50 text-rose-700 border-rose-200'
];

const LINK_PLATFORMS = [
  { key: 'yt_link', label: 'Video', Icon: Youtube, color: 'text-red-500 hover:text-red-600' },
  { key: 'lc_link', label: 'LeetCode', Icon: SiLeetcode, color: 'text-amber-500 hover:text-amber-600' },
  { key: 'gfg_link', label: 'GFG', Icon: SiGeeksforgeeks, color: 'text-emerald-500 hover:text-emerald-600' },
  { key: 'cs_link', label: 'Coding Ninjas', Icon: SiCodingninjas, color: 'text-orange-500 hover:text-orange-600' },
  { key: 'editorial_link', label: 'Editorial', Icon: PenLine, color: 'text-indigo-500 hover:text-indigo-600' },
] as const;

type LinkKey = typeof LINK_PLATFORMS[number]['key'];

function DashboardContent({ sheetData }: DashboardProps) {
  const { user, solvedMap, toggleSolved, solvedCount, logout, lastActive } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [searchQuery, setSearchQuery] = useState('');
  const [showContest, setShowContest] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const stepParam = searchParams.get('step');
  const activeStepNo = stepParam ? parseInt(stepParam, 10) : (sheetData[0]?.step_no || 1);

  const totalTopics = useMemo(() => {
    return sheetData.reduce((acc, step) =>
      acc + step.sub_steps.reduce((a, ss) => a + ss.topics.length, 0), 0);
  }, [sheetData]);

  const activeStep = useMemo(() => {
    return sheetData.find(s => s.step_no === activeStepNo) || sheetData[0];
  }, [sheetData, activeStepNo]);

  const parseTopics = (quesTopic: string) => {
    try {
      const parsed = JSON.parse(quesTopic);
      return parsed.map((t: { label: string }) => t.label).filter((l: string) => l !== 'Data Structures');
    } catch {
      return [];
    }
  };

  const displayedQuestions = useMemo(() => {
    if (!searchQuery.trim()) {
      return activeStep ? activeStep.sub_steps.flatMap(ss => ss.topics) : [];
    }
    
    // Global search
    const allQuestions = sheetData.flatMap(step => step.sub_steps.flatMap(ss => ss.topics));
    return allQuestions.filter(q => 
      q.question_title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      parseTopics(q.ques_topic).some((t: string) => t.toLowerCase().includes(searchQuery.toLowerCase()))
    );
  }, [sheetData, activeStep, searchQuery]);

  const groupedQuestions = useMemo(() => {
    const grouped: Record<number, Topic[]> = { 0: [], 1: [], 2: [] };
    displayedQuestions.forEach(q => {
      if (grouped[q.difficulty]) {
        grouped[q.difficulty].push(q);
      }
    });
    return grouped;
  }, [displayedQuestions]);

  const handleStepSelect = (stepNo: number) => {
    setSearchQuery('');
    router.push(`/?step=${stepNo}`);
    setSidebarOpen(false);
  };

  const progressPct = totalTopics > 0 ? Math.round((solvedCount / totalTopics) * 100) : 0;

  const formatTimeAgo = (dateStr: string | null) => {
    if (!dateStr) return 'Never';
    const diff = Date.now() - new Date(dateStr).getTime();
    if (diff < 0) return 'Just now';
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes || 1}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden font-sans">
      {/* Mobile Sidebar Overlay */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-sm lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex items-center justify-between h-16 px-6 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-slate-900 flex items-center justify-center">
              <BookOpen className="w-4 h-4 text-white" />
            </div>
            <h1 className="text-base font-bold text-slate-900 tracking-tight">A2Z DSA</h1>
          </div>
          <button className="lg:hidden p-2 text-slate-400 hover:text-slate-600" onClick={() => setSidebarOpen(false)}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search all questions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border-transparent rounded-lg text-sm focus:bg-white focus:border-slate-300 focus:ring-1 focus:ring-slate-300 transition-all outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-1">
          <p className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">All Topics</p>
          {sheetData.map((step, index) => {
            const isActive = !searchQuery.trim() && step.step_no === activeStepNo;
            const stepTopics = step.sub_steps.flatMap(ss => ss.topics);
            const stepSolved = stepTopics.filter(t => solvedMap[t.id]).length;
            const stepProgress = stepTopics.length > 0 ? (stepSolved / stepTopics.length) * 100 : 0;
            
            return (
              <button
                key={step.step_no}
                onClick={() => handleStepSelect(step.step_no)}
                className={`w-full flex flex-col gap-1.5 p-3 rounded-xl transition-all text-left ${isActive ? 'bg-slate-900 text-white shadow-md' : 'hover:bg-slate-50 text-slate-700'}`}
              >
                <div className="flex justify-between items-center w-full">
                  <span className={`text-xs font-bold ${isActive ? 'text-white' : 'text-slate-900'}`}>{index + 1}. {step.step_title}</span>
                </div>
                <div className="flex items-center gap-2 w-full">
                  <div className={`flex-1 h-1 rounded-full overflow-hidden ${isActive ? 'bg-slate-700' : 'bg-slate-200'}`}>
                    <div className={`h-full rounded-full ${isActive ? 'bg-white' : 'bg-slate-900'}`} style={{ width: `${stepProgress}%` }} />
                  </div>
                  <span className={`text-[10px] font-medium ${isActive ? 'text-slate-300' : 'text-slate-500'}`}>{stepSolved}/{stepTopics.length}</span>
                </div>
              </button>
            );
          })}
        </div>
      </motion.aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-50 overflow-hidden relative">
        {/* Header */}
        <header className="h-16 px-4 sm:px-8 flex items-center justify-between bg-white border-b border-slate-200 sticky top-0 z-30 shrink-0 mt-0">
          <div className="flex items-center gap-4">
            <button className="lg:hidden p-2 -ml-2 text-slate-500 hover:text-slate-900" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-6 text-sm font-semibold text-slate-600">
              <div className="flex items-center gap-2"><Target className="w-4 h-4 text-slate-400" /> Progress: <span className="text-slate-900">{progressPct}%</span></div>
              <div className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-slate-400" /> Solved: <span className="text-slate-900">{solvedCount}/{totalTopics}</span></div>
              <div className="flex items-center gap-2"><Clock className="w-4 h-4 text-slate-400" /> Last Active: <span className="text-slate-900">{formatTimeAgo(lastActive)}</span></div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/planly"
              className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-900 rounded-full text-sm font-bold transition-colors"
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Planly</span>
            </Link>
            <button
              onClick={() => setShowContest(true)}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-full text-sm font-bold transition-colors shadow-sm"
            >
              <BrainCircuit className="w-4 h-4" />
              <span className="hidden sm:inline">Contest</span>
            </button>
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700 uppercase">
              {user?.username?.charAt(0) || 'U'}
            </div>
            <button onClick={logout} className="p-2 text-slate-400 hover:text-slate-700 transition-colors rounded-full hover:bg-slate-100">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Global Progress Bar */}
        <div className="h-1 bg-slate-200 w-full shrink-0 z-20">
          <motion.div 
            initial={{ width: 0 }} 
            animate={{ width: `${progressPct}%` }} 
            transition={{ duration: 1 }}
            className="h-full bg-slate-900" 
          />
        </div>

        {/* Thin Stats Strip (Mobile) */}
        <div className="sm:hidden flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-100 text-[10px] font-bold text-slate-500 shrink-0 uppercase tracking-wider">
          <div className="flex items-center gap-1.5"><Target className="w-3.5 h-3.5 text-slate-400" /> {progressPct}%</div>
          <div className="flex items-center gap-1.5"><CheckCircle2 className="w-3.5 h-3.5 text-slate-400" /> {solvedCount}/{totalTopics}</div>
          <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-slate-400" /> {formatTimeAgo(lastActive)}</div>
        </div>

        {/* Content Scroll Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-8">
          <div className="max-w-4xl mx-auto pb-12">
            <div className="mb-8">
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
                {searchQuery.trim() ? 'Search Results' : activeStep?.step_title}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {searchQuery.trim() ? `Showing results for "${searchQuery}" across all topics.` : 'Master all questions in this topic to build a strong foundation.'}
              </p>
            </div>

            {displayedQuestions.length === 0 ? (
              <div className="text-center py-20 bg-white rounded-3xl border border-slate-200 border-dashed">
                <Search className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <h3 className="text-sm font-bold text-slate-900">No questions found</h3>
                <p className="text-xs text-slate-500 mt-1">Try adjusting your search query.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {[0, 1, 2].map(difficulty => {
                  const questions = groupedQuestions[difficulty];
                  if (!questions || questions.length === 0) return null;
                  
                  return (
                    <section key={difficulty}>
                      <div className="flex items-center gap-3 mb-4">
                        <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wide border ${difficultyColors[difficulty]}`}>
                          {difficultyLabels[difficulty]}
                        </span>
                        <div className="h-px bg-slate-200 flex-1" />
                        <span className="text-xs font-semibold text-slate-400">{questions.length} questions</span>
                      </div>
                      
                      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                        {questions.map((q, idx) => (
                          <TopicRow
                            key={q.id}
                            topic={q}
                            isSolved={!!solvedMap[q.id]}
                            onToggle={() => toggleSolved(q.id)}
                            tags={parseTopics(q.ques_topic)}
                            isLast={idx === questions.length - 1}
                          />
                        ))}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </div>
        </main>
      </div>

      <ContestModal isOpen={showContest} onClose={() => setShowContest(false)} sheetData={sheetData} />
      <FloatingTimer />
    </div>
  );
}

function TopicRow({
  topic,
  isSolved,
  onToggle,
  tags,
  isLast
}: {
  topic: Topic;
  isSolved: boolean;
  onToggle: () => void;
  tags: string[];
  isLast: boolean;
}) {
  const availableLinks = LINK_PLATFORMS.filter(p => topic[p.key as LinkKey]);

  return (
    <div className={`group flex items-center gap-3 sm:gap-4 p-3 sm:p-4 transition-all duration-300 relative overflow-hidden ${!isLast ? 'border-b border-slate-100' : ''} ${isSolved ? 'bg-slate-50/80' : 'hover:bg-slate-50/50'}`}>
      {isSolved && (
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: 4 }}
          className="absolute left-0 top-0 bottom-0 bg-slate-900 shadow-[0_0_12px_rgba(15,23,42,0.3)]" 
        />
      )}

      <button
        onClick={onToggle}
        className={`relative flex-shrink-0 transition-transform duration-300 active:scale-90 ${isSolved ? 'text-slate-900 scale-110' : 'text-slate-300 hover:text-slate-400'}`}
      >
        {isSolved ? (
          <div className="relative">
            <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6 fill-slate-900 text-white rounded-full shadow-sm" />
            <motion.div 
              initial={{ scale: 0, opacity: 1 }} 
              animate={{ scale: 1.5, opacity: 0 }} 
              transition={{ duration: 0.5 }}
              className="absolute inset-0 bg-slate-900 rounded-full" 
            />
          </div>
        ) : (
          <Circle className="w-5 h-5 sm:w-6 sm:h-6" />
        )}
      </button>
      
      <div className={`flex-1 min-w-0 transition-all duration-300 ${isSolved ? 'opacity-60 translate-x-1' : 'opacity-100'}`}>
        <h4 className={`text-sm sm:text-base font-bold truncate transition-colors duration-300 ${isSolved ? 'text-slate-600' : 'text-slate-900'}`}>
          {topic.question_title}
        </h4>
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            {tags.slice(0, 3).map(tag => (
              <span key={tag} className={`px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase transition-colors ${isSolved ? 'bg-slate-200/50 text-slate-500' : 'bg-slate-100 text-slate-500'}`}>
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>

      <div className={`flex items-center gap-1 sm:gap-2 transition-opacity duration-300 ${isSolved ? 'opacity-40 group-hover:opacity-100' : 'opacity-100'}`}>
        {availableLinks.map(p => {
          const Icon = p.Icon;
          return (
            <a
              key={p.key}
              href={topic[p.key as LinkKey] as string}
              target="_blank"
              rel="noopener noreferrer"
              title={p.label}
              className={`p-1.5 rounded-lg transition-colors hover:bg-slate-100 ${p.color}`}
            >
              <Icon className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard(props: DashboardProps) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <DashboardContent {...props} />
    </Suspense>
  );
}
