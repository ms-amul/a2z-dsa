
const fs = require('fs');
const content = \'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Timer, Play, Pause, Square, X, Trophy, Sparkles } from 'lucide-react';

const quotes = [
  \u0022Consistency is what transforms average into excellence.\u0022,
  \u0022Every problem you solve is a step closer to your dream job.\u0022,
  \u0022Great coders are just beginners who never quit.\u0022,
  \u0022Small daily improvements are the key to staggering long-term results.\u0022,
  \u0022It's not about being the best, it's about being better than you were yesterday.\u0022,
  \u0022Hard work beats talent when talent doesn't work hard.\u0022,
  \u0022The only bad coding session is the one that didn't happen.\u0022
];

export default function FloatingTimer() {
  const [isOpen, setIsOpen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [quote, setQuote] = useState('');
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeElapsed(prev => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const toggleTimer = () => setIsRunning(!isRunning);
  
  const stopTimer = () => {
    if (timeElapsed > 0) {
      setIsRunning(false);
      setQuote(quotes[Math.floor(Math.random() * quotes.length)]);
      setShowCelebration(true);
    } else {
      setIsRunning(false);
      setTimeElapsed(0);
      setIsOpen(false);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return h > 0 ? \\\\\\:\\\:\\\\\\ : \\\\\\:\\\\\\;
  };

  const formatDurationText = (seconds: number) => {
    if (seconds < 60) return \\\\\\ seconds\\\;
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    if (s === 0) return \\\\\\ minute\\\\\\;
    return \\\\\\ minute\\\ and \\\ second\\\\\\;
  };

  const closeCelebration = () => {
    setShowCelebration(false);
    setTimeElapsed(0);
    setIsOpen(false);
  };

  return (
    <>
      <div className=\u0022fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3\u0022>
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: 15, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 15, scale: 0.9 }}
              className=\u0022bg-white rounded-3xl p-5 shadow-2xl shadow-slate-900/10 border border-slate-200/60 flex flex-col items-center gap-4 min-w-[200px]\u0022
            >
              <div className=\u0022text-4xl font-black tracking-tighter text-slate-900 font-mono\u0022>
                {formatTime(timeElapsed)}
              </div>
              <div className=\u0022flex items-center gap-3 w-full\u0022>
                <button
                  onClick={toggleTimer}
                  className={\\\lex-1 py-3 rounded-2xl flex items-center justify-center transition-all \\\\\\}
                >
                  {isRunning ? <Pause className=\u0022w-5 h-5 fill-current\u0022 /> : <Play className=\u0022w-5 h-5 fill-current ml-1\u0022 />}
                </button>
                <button
                  onClick={stopTimer}
                  className=\u0022w-12 h-12 flex-shrink-0 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center hover:bg-rose-200 transition-all\u0022
                >
                  <Square className=\u0022w-4 h-4 fill-current\u0022 />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setIsOpen(!isOpen)}
          className={\\\w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-300 hover:scale-105 \\\\\\}
        >
          {isOpen && !isRunning ? <X className=\u0022w-6 h-6\u0022 /> : <Timer className=\u0022w-6 h-6\u0022 />}
        </button>
      </div>

      <AnimatePresence>
        {showCelebration && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className=\u0022fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md\u0022
          >
            <motion.div
              initial={{ scale: 0.8, y: 50, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.8, y: 50, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className=\u0022bg-white rounded-[2rem] p-8 sm:p-12 max-w-lg w-full text-center shadow-2xl relative overflow-hidden\u0022
            >
              <div className=\u0022absolute top-0 left-0 w-full h-32 bg-gradient-to-br from-emerald-400 to-teal-500 opacity-10\u0022 />
              
              <div className=\u0022relative\u0022>
                <motion.div 
                  initial={{ rotate: -180, scale: 0 }}
                  animate={{ rotate: 0, scale: 1 }}
                  transition={{ type: 'spring', delay: 0.2 }}
                  className=\u0022w-20 h-20 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6\u0022
                >
                  <Trophy className=\u0022w-10 h-10 text-emerald-600\u0022 />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                >
                  <h2 className=\u0022text-3xl font-black text-slate-900 mb-2\u0022>Great Session!</h2>
                  <p className=\u0022text-slate-500 font-medium mb-8\u0022>
                    You've practiced for <span className=\u0022text-slate-900 font-bold\u0022>{formatDurationText(timeElapsed)}</span>.
                  </p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.5 }}
                  className=\u0022bg-slate-50 rounded-2xl p-6 border border-slate-100 mb-8 relative\u0022
                >
                  <Sparkles className=\u0022w-5 h-5 text-amber-400 absolute -top-2.5 -left-2.5\u0022 />
                  <p className=\u0022text-sm font-bold text-slate-700 italic\u0022>\u0022{quote}\u0022</p>
                </motion.div>

                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  onClick={closeCelebration}
                  className=\u0022w-full py-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors\u0022
                >
                  Continue Journey
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}\;
fs.writeFileSync('app/components/FloatingTimer.tsx', content);

