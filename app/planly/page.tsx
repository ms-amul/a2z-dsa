'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

interface Plan {
  _id: string;
  name: string;
  type: string;
  objective: string;
  status: string;
  startDate: string;
  endDate: string;
  statistics: {
    totalTasks: number;
    completedTasks: number;
    completionRate: number;
    currentStreak: number;
  };
}

export default function PlanlyDashboard() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
  }, []);

  async function fetchPlans() {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/planly/plans', {
        headers: {
          'Authorization': token ? `Bearer ${token}` : ''
        }
      });
      
      if (res.status === 401) {
        // Redirect to home if not authenticated
        window.location.href = '/';
        return;
      }
      
      const data = await res.json();
      if (data.plans) {
        setPlans(data.plans);
      }
    } catch (error) {
      console.error('Error fetching plans:', error);
    } finally {
      setLoading(false);
    }
  }

  const getDaysRemaining = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    const diff = end.getTime() - now.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const getDayNumber = (startDate: string) => {
    const start = new Date(startDate);
    const now = new Date();
    const diff = now.getTime() - start.getTime();
    return Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  const getTotalDuration = (startDate: string, endDate: string) => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diff = end.getTime() - start.getTime();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="border-b border-gray-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-8">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-gray-900">Planly</h1>
              <p className="text-gray-600 mt-2 max-w-xl">
                Your execution system. Turn goals into a daily plan. Execute. Track. Adapt.
              </p>
            </div>
            <Link
              href="/planly/new"
              className="bg-black text-white px-5 py-2.5 text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              + Create Plan
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-pulse text-gray-500">Loading plans...</div>
          </div>
        ) : plans.length === 0 ? (
          <div className="text-center py-20">
            <h2 className="text-2xl font-semibold mb-3 text-gray-900">No active plans</h2>
            <p className="text-gray-600 mb-8 max-w-md mx-auto">
              You don&apos;t need another todo list. Build a plan around a real goal.
            </p>
            <Link
              href="/planly/new"
              className="inline-block bg-black text-white px-6 py-3 text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              Create Your First Plan
            </Link>
          </div>
        ) : (
          <>
            {/* Stats Overview */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
              <div className="border border-gray-200 bg-white p-4 rounded-lg shadow-sm">
                <div className="text-gray-500 text-sm">Active Plans</div>
                <div className="text-2xl font-bold mt-1 text-gray-900">{plans.filter(p => p.status === 'active').length}</div>
              </div>
              <div className="border border-gray-200 bg-white p-4 rounded-lg shadow-sm">
                <div className="text-gray-500 text-sm">Total Tasks</div>
                <div className="text-2xl font-bold mt-1 text-gray-900">
                  {plans.reduce((sum, p) => sum + (p.statistics?.totalTasks || 0), 0)}
                </div>
              </div>
              <div className="border border-gray-200 bg-white p-4 rounded-lg shadow-sm">
                <div className="text-gray-500 text-sm">Completed</div>
                <div className="text-2xl font-bold mt-1 text-gray-900">
                  {plans.reduce((sum, p) => sum + (p.statistics?.completedTasks || 0), 0)}
                </div>
              </div>
              <div className="border border-gray-200 bg-white p-4 rounded-lg shadow-sm">
                <div className="text-gray-500 text-sm">Avg Completion</div>
                <div className="text-2xl font-bold mt-1 text-gray-900">
                  {plans.length > 0 
                    ? Math.round(plans.reduce((sum, p) => sum + (p.statistics?.completionRate || 0), 0) / plans.length)
                    : 0}%
                </div>
              </div>
            </div>

            {/* Plans Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {plans.map((plan) => {
                const dayNum = getDayNumber(plan.startDate);
                const totalDays = getTotalDuration(plan.startDate, plan.endDate);
                const daysRemaining = getDaysRemaining(plan.endDate);
                const progress = plan.statistics?.completionRate || 0;

                return (
                  <Link
                    key={plan._id}
                    href={`/planly/${plan._id}`}
                    className="border border-gray-200 bg-white p-5 hover:border-gray-400 hover:shadow-md transition-all group rounded-lg"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <span className="text-xs text-gray-500 uppercase tracking-wider">{plan.type}</span>
                        <h3 className="text-lg font-semibold mt-1 text-gray-900 group-hover:text-gray-700">{plan.name}</h3>
                      </div>
                      <span className={`text-xs px-2 py-1 border rounded ${
                        plan.status === 'active' ? 'border-gray-300 text-gray-700 bg-white' : 'border-gray-200 text-gray-500 bg-white'
                      }`}>
                        {plan.status}
                      </span>
                    </div>

                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">{plan.objective}</p>

                    <div className="mb-4">
                      <div className="flex justify-between text-xs text-gray-500 mb-1">
                        <span>Day {dayNum} / {totalDays}</span>
                        <span className="font-medium">{progress}%</span>
                      </div>
                      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-black transition-all duration-300"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-sm">
                      <div className="text-gray-500">
                        {plan.statistics?.completedTasks || 0} / {plan.statistics?.totalTasks || 0} tasks
                      </div>
                      <div className="text-gray-600 font-medium">
                        {daysRemaining > 0 ? `${daysRemaining}d left` : 'Overdue'}
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between items-center">
                      <span className="text-xs text-gray-500">
                        {new Date(plan.endDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </span>
                      <span className="text-xs text-gray-700 font-medium group-hover:underline">Open →</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
