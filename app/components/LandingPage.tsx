'use client';

import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  BookOpen, Zap, Code2, ArrowRight, CheckCircle2, Target, Layers,
  Sparkles, Trophy, CalendarDays, Swords, BarChart3, MessageCircle, ListChecks
} from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: () => void;
}

function ParticleField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const particles = Array.from({ length: 118 }, () => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.00016,
      vy: (Math.random() - 0.5) * 0.00012,
      radius: Math.random() * 1.3 + 0.5,
      warm: Math.random() > 0.7
    }));
    let width = 0;
    let height = 0;
    let frame = 0;
    let pointerX = 0;
    let pointerY = 0;
    let frameCount = 0;
    let meteors: { x: number; y: number; age: number; length: number }[] = [];

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = bounds.width;
      height = bounds.height;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = () => {
      context.clearRect(0, 0, width, height);
      const offsetX = pointerX * 16;
      const offsetY = pointerY * 12;
      const points = particles.map(particle => ({
        x: particle.x * width + offsetX,
        y: particle.y * height + offsetY,
        particle
      }));

      for (let first = 0; first < points.length; first += 1) {
        const point = points[first];
        if (!reduceMotion) {
          point.particle.x = (point.particle.x + point.particle.vx + 1) % 1;
          point.particle.y = (point.particle.y + point.particle.vy + 1) % 1;
        }
        for (let second = first + 1; second < points.length; second += 1) {
          const other = points[second];
          const distance = Math.hypot(point.x - other.x, point.y - other.y);
          if (distance < 135) {
            context.strokeStyle = `rgba(234, 162, 85, ${0.16 * (1 - distance / 135)})`;
            context.lineWidth = 0.7;
            context.beginPath();
            context.moveTo(point.x, point.y);
            context.lineTo(other.x, other.y);
            context.stroke();
          }
        }
        context.fillStyle = point.particle.warm ? 'rgba(255, 195, 106, 0.85)' : 'rgba(241, 134, 64, 0.7)';
        context.beginPath();
        context.arc(point.x, point.y, point.particle.radius, 0, Math.PI * 2);
        context.fill();
      }

      frameCount += 1;
      if (!reduceMotion && frameCount % 95 === 0) {
        meteors.push({ x: Math.random() * width * 0.75, y: Math.random() * height * 0.48, age: 0, length: 42 + Math.random() * 48 });
      }
      meteors = meteors.filter(meteor => meteor.age < 22);
      meteors.forEach(meteor => {
        const progress = meteor.age / 22;
        const x = meteor.x + meteor.age * 4;
        const y = meteor.y + meteor.age * 2.2;
        const gradient = context.createLinearGradient(x, y, x - meteor.length, y - meteor.length * 0.52);
        gradient.addColorStop(0, `rgba(255, 218, 153, ${1 - progress})`);
        gradient.addColorStop(1, 'rgba(255, 153, 77, 0)');
        context.strokeStyle = gradient;
        context.lineWidth = 1.3;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - meteor.length, y - meteor.length * 0.52);
        context.stroke();
        if (!reduceMotion) meteor.age += 1;
      });

      if (!reduceMotion) frame = window.requestAnimationFrame(draw);
    };

    const movePointer = (event: PointerEvent) => {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
      if (reduceMotion) draw();
    };

    const handleResize = () => {
      resize();
      if (reduceMotion) draw();
    };

    resize();
    draw();
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', movePointer, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', movePointer);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-75" />;
}

export default function LandingPage({ onOpenAuth }: LandingPageProps) {
  const features = [
    {
      icon: Target,
      title: 'Structured A2Z path',
      description: 'Move through 450+ ordered problems, from fundamentals to advanced patterns.'
    },
    {
      icon: CalendarDays,
      title: 'Planly mode',
      description: 'Turn long-term goals into flexible daily plans, milestones, and focused sessions.'
    },
    {
      icon: Swords,
      title: 'Contest mode',
      description: 'Build timed rounds by topic and difficulty, then sharpen your problem-solving pace.'
    },
    {
      icon: Code2,
      title: 'One-click references',
      description: 'Open editorials, videos, and solutions across the platforms you already use.'
    },
    {
      icon: BarChart3,
      title: 'Progress insights',
      description: 'See completion, streaks, and recent activity so your next study step stays clear.'
    },
    {
      icon: ListChecks,
      title: 'Focused routines',
      description: 'Keep recurring commitments and study plans together with task-level progress.'
    },
    {
      icon: MessageCircle,
      title: 'Live study chat',
      description: 'Find online learners, favorite a few, and discuss problems in real time.'
    },
    {
      icon: Zap,
      title: 'Your progress, synced',
      description: 'Sign in once and keep your completed topics available across your devices.'
    }
  ];

  return (
    <div className="min-h-screen bg-[#080d0e] font-sans text-[#e8efeb]">
      <nav className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#080d0e]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-amber-300 to-orange-500">
                <BookOpen className="h-4 w-4 text-[#25160d]" />
              </div>
              <h1 className="text-base font-semibold tracking-tight text-[#eef4f0]">A2ZSheet</h1>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenAuth}
                className="px-4 py-2 text-sm font-medium text-[#aebbb4] transition-colors hover:text-white"
              >
                Sign In
              </button>
              <button
                onClick={onOpenAuth}
                className="rounded-lg bg-gradient-to-br from-amber-300 to-orange-500 px-4 py-2 text-sm font-semibold text-[#25160d] transition-[filter] hover:brightness-110"
              >
                Get Started
              </button>
            </div>
          </div>
        </div>
      </nav>

      <section className="relative isolate overflow-hidden border-b border-white/[0.07] pb-14 pt-20 sm:pb-20 sm:pt-28">
        <ParticleField />
        <div className="relative mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="mb-8 inline-flex items-center gap-2 border border-orange-200/20 bg-orange-200/[0.06] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#e9ba7b]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Striver's Complete DSA Course
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mb-6 text-5xl font-semibold leading-none text-[#edf4ef] sm:text-7xl"
          >
            A2ZSheet
            <br className="hidden sm:block" />
            <span className="mt-3 block text-2xl font-normal leading-snug text-[#9eaca5] sm:text-4xl">A deliberate path through DSA.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="mx-auto mb-9 max-w-2xl text-base font-normal leading-7 text-[#a7b3ad] sm:text-lg"
          >
            Sign in to save your progress, track your stats, and efficiently complete the definitive A2Z DSA Sheet.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col items-center justify-center gap-3 sm:flex-row"
          >
            <button
              onClick={onOpenAuth}
              className="group flex w-full items-center justify-center gap-3 bg-gradient-to-br from-amber-300 via-orange-400 to-orange-500 px-7 py-3.5 text-sm font-semibold text-[#25160d] transition-[filter] hover:brightness-110 sm:w-auto"
            >
              Start Learning Now
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={onOpenAuth}
              className="w-full border border-white/15 px-7 py-3.5 text-sm font-semibold text-[#dce6e0] transition-colors hover:border-white/30 sm:w-auto"
            >
              Sign In
            </button>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="mx-auto mt-14 grid max-w-2xl grid-cols-3 gap-4 border-t border-white/[0.09] pt-7 sm:mt-16 sm:gap-8"
          >
            {[
              { value: '30+', label: 'Steps', icon: Layers },
              { value: '450+', label: 'Topics', icon: BookOpen },
              { value: '100%', label: 'Free', icon: CheckCircle2 }
            ].map((stat, idx) => (
              <div key={idx} className="text-center">
                <div className="flex items-center justify-center mb-1.5">
                  <span className="text-2xl font-semibold text-[#e5eee8] sm:text-3xl">{stat.value}</span>
                </div>
                <p className="text-[10px] font-medium uppercase tracking-[0.13em] text-[#87958e] sm:text-xs">{stat.label}</p>
              </div>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="border-y border-white/[0.07] bg-[#0c1314] py-20 sm:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="mb-3 text-3xl font-semibold tracking-tight text-[#e8efeb]">
              Why A2ZSheet?
            </h2>
            <p className="mx-auto max-w-2xl text-sm font-normal text-[#9eaca5] sm:text-base">
              Everything you need to master DSA concepts in one place.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="group border-t border-white/[0.08] px-1 py-6 text-left transition-colors duration-300 hover:border-[#e6954a]"
              >
                <div className="mb-5 flex h-10 w-10 items-center justify-center border border-white/10 bg-white/[0.03]">
                  <feature.icon className="h-5 w-5 text-[#efa64b]" />
                </div>
                <h3 className="mb-2 text-sm font-semibold text-[#e4ece7]">{feature.title}</h3>
                <p className="text-sm font-normal leading-relaxed text-[#97a59e]">{feature.description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-white/[0.07] bg-[#101819] py-20 sm:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <Trophy className="mx-auto mb-6 h-9 w-9 text-[#c7a77e]" />
          <h2 className="mb-5 text-3xl font-semibold tracking-tight text-[#e8efeb] sm:text-4xl">
            Ready to Level Up?
          </h2>
          <p className="mb-8 text-base font-normal text-[#9eaca5] sm:text-lg">
            Join developers tracking their DSA progress with A2ZSheet. Start your journey today.
          </p>
          <button
            onClick={onOpenAuth}
            className="mx-auto flex items-center gap-3 bg-gradient-to-br from-amber-300 via-orange-400 to-orange-500 px-7 py-3.5 text-sm font-semibold text-[#25160d] transition-[filter] hover:brightness-110"
          >
            Create Free Account
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      <footer className="border-t border-white/[0.07] bg-[#080d0e]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-amber-300 to-orange-500">
                <BookOpen className="h-3 w-3 text-[#25160d]" />
              </div>
              <span className="text-sm font-semibold tracking-tight text-[#dfe8e2]">A2ZSheet</span>
            </div>
            <p className="text-xs font-medium text-[#7f8e87]">
              Built for serious learners.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
