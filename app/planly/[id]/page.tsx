'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { BookOpen, Timer } from 'lucide-react';

export default function PlanDetailPage() {
  const params = useParams();
  const planId = params.id as string;
  
  const [plan, setPlan] = useState<any>(null);
  const [planDays, setPlanDays] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('today');
  const [completingTaskId, setCompletingTaskId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [taskToast, setTaskToast] = useState<{message: string; type: 'success'|'error'} | null>(null);

  useEffect(() => {
    fetchPlan();
  }, [planId]);

  function showToast(message: string, type: 'success' | 'error' = 'success') {
    setTaskToast({ message, type });
    setTimeout(() => setTaskToast(null), 3000);
  }

  async function fetchPlan() {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/planly/plans/${planId}`, {
        headers: { 'Authorization': token ? `Bearer ${token}` : '' }
      });
      if (res.status === 401) { window.location.href = '/'; return; }
      const data = await res.json();
      if (data.plan) {
        setPlan(data.plan);
        setPlanDays(data.planDays || []);
        setMilestones(data.milestones || []);
      }
    } catch (error) {
      console.error('Error fetching plan:', error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchAnalytics() {
    if (analyticsData) return; // Already loaded
    setAnalyticsLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/planly/analytics?planId=${planId}&range=30d`, {
        headers: { 'Authorization': token ? `Bearer ${token}` : '' }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalyticsData(data);
      }
    } catch (e) { console.error('Analytics fetch error', e); }
    finally { setAnalyticsLoading(false); }
  }

  async function completeTask(taskId: string, dayId: string, currentStatus: string) {
    if (completingTaskId) return; // Prevent double-click
    setCompletingTaskId(taskId);
    try {
      const token = localStorage.getItem('token');
      const isUndo = currentStatus === 'completed';
      // For now we only support completing (not uncompleting via this API)
      if (isUndo) {
        showToast('Task already completed', 'error');
        return;
      }
      const res = await fetch('/api/planly/tasks/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': token ? `Bearer ${token}` : '' },
        body: JSON.stringify({ taskId, actualMinutes: 0 })
      });
      const data = await res.json();
      if (data.success) {
        // Optimistically update local state
        setPlanDays(prev => prev.map(day => {
          if (day._id !== dayId) return day;
          const updatedTasks = (day.tasks || []).map((t: any) =>
            (t._id === taskId || t.id === taskId) ? { ...t, status: 'completed' } : t
          );
          const completedCount = updatedTasks.filter((t: any) => t.status === 'completed').length;
          const progress = updatedTasks.length > 0 ? Math.round((completedCount / updatedTasks.length) * 100) : 0;
          return { ...day, tasks: updatedTasks, progress };
        }));
        showToast(data.levelUp ? `Task done! +${data.xpAwarded} XP · Level Up → ${data.currentLevel}! 🎉` : `Done! +${data.xpAwarded} XP`);
      } else {
        showToast(data.error || 'Failed to complete task', 'error');
      }
    } catch { showToast('Connection error', 'error'); }
    finally { setCompletingTaskId(null); }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-gray-500">Loading plan...</div>
      </div>
    );
  }

  if (!plan) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-semibold mb-2 text-black">Plan not found</h2>
          <Link href="/planly" className="text-gray-500 hover:text-black">← Back to Plans</Link>
        </div>
      </div>
    );
  }

  const today = new Date().toISOString().split('T')[0];
  const todayPlan = planDays.find((day: any) => day.date.startsWith(today));

  const getDayProgress = () => {
    if (!todayPlan || !todayPlan.tasks || todayPlan.tasks.length === 0) return 0;
    const completed = todayPlan.tasks.filter((t: any) => t.status === 'completed').length;
    return Math.round((completed / todayPlan.tasks.length) * 100);
  };

  const totalTasks = plan.statistics?.totalTasks || 0;
  const completedTasks = plan.statistics?.completedTasks || 0;
  const overallProgress = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <div className="min-h-screen bg-white text-black">
      {/* Header */}
      <div className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="flex items-center gap-4 mb-4">
            <Link href="/planly" className="text-gray-500 hover:text-black text-sm">← Back</Link>
            <span className="text-gray-300">|</span>
            <span className="text-xs text-gray-500 uppercase tracking-wider">{plan.type}</span>
          </div>
          
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-2xl font-bold">{plan.name}</h1>
              <p className="text-gray-600 mt-1">{plan.objective}</p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold">{overallProgress}%</div>
              <div className="text-gray-500 text-sm">complete</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="mt-4">
            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-black transition-all duration-500" style={{ width: `${overallProgress}%` }} />
            </div>
            <div className="flex justify-between text-xs text-gray-500 mt-2">
              <span>Started {new Date(plan.startDate).toLocaleDateString()}</span>
              <span>Due {new Date(plan.endDate).toLocaleDateString()}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex gap-6">
            {['today', 'timeline', 'tasks', 'milestones', 'analytics'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-4 text-sm border-b-2 transition-colors ${
                  activeTab === tab 
                    ? 'border-black text-black' 
                    : 'border-transparent text-gray-500 hover:text-gray-700'
                }`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto px-6 py-8">

        {/* Toast Notification */}
        {taskToast && (
          <div className={`fixed top-4 right-4 z-50 px-4 py-3 text-sm font-medium border rounded-lg shadow-lg transition-all ${
            taskToast.type === 'error' ? 'bg-white border-gray-400 text-gray-800' : 'bg-black text-white border-black'
          }`}>
            {taskToast.message}
          </div>
        )}

        {activeTab === 'today' && (
          <div className="max-w-4xl mx-auto">
            <div className="mb-8 border-b border-gray-200 pb-6">
              <h2 className="text-2xl font-bold tracking-tight mb-2">Today&apos;s Execution</h2>
              <p className="text-gray-500">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
            </div>

            {!todayPlan ? (
              <div className="border border-gray-200 p-12 text-center bg-gray-50">
                <p className="text-gray-500 mb-2">No tasks scheduled for today</p>
                <p className="text-gray-400 text-sm">Check the Timeline tab to see upcoming days</p>
              </div>
            ) : (
              <>
                <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="border border-gray-200 p-5">
                    <div className="flex justify-between text-sm mb-3">
                      <span className="text-gray-500 uppercase tracking-wider text-xs">Daily Progress</span>
                      <span className="font-bold">{getDayProgress()}%</span>
                    </div>
                    <div className="h-2 bg-gray-100 overflow-hidden mb-3">
                      <div className="h-full bg-black transition-all duration-500" style={{ width: `${getDayProgress()}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-gray-400">
                      <span>{(todayPlan.tasks || []).filter((t: any) => t.status === 'completed').length} done</span>
                      <span>{(todayPlan.tasks || []).length - (todayPlan.tasks || []).filter((t: any) => t.status === 'completed').length} remaining</span>
                    </div>
                  </div>
                  
                  <div className="border border-gray-200 p-5 bg-gray-50 flex flex-col justify-center">
                    <div className="text-xs text-gray-500 uppercase tracking-wider mb-2">Primary Objective</div>
                    <div className="font-medium text-lg leading-snug">{todayPlan.objective || 'Complete all scheduled tasks for today'}</div>
                  </div>
                </div>

                <div className="space-y-4">
                  {(todayPlan.tasks || []).map((task: any, idx: number) => {
                    const taskId = task._id || task.id;
                    const isCompleting = completingTaskId === taskId;
                    const isDone = task.status === 'completed';
                    return (
                      <div
                        key={taskId || idx}
                        className={`border transition-all ${
                          isDone ? 'border-gray-200 bg-gray-50 opacity-75' : 'border-gray-300 shadow-sm hover:border-black'
                        }`}
                      >
                        <div className="p-6">
                          <div className="flex items-start gap-4">
                            <button
                              onClick={() => !isDone && completeTask(taskId, todayPlan._id, task.status)}
                              disabled={isDone || isCompleting}
                              className={`mt-1 flex-shrink-0 w-6 h-6 border-2 flex items-center justify-center transition-all ${
                                isDone
                                  ? 'bg-black border-black cursor-default'
                                  : isCompleting
                                    ? 'border-gray-400 animate-pulse'
                                    : 'border-gray-300 hover:border-black cursor-pointer'
                              }`}
                            >
                              {isDone && (
                                <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/>
                                </svg>
                              )}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-2 flex-wrap">
                                <span className="text-xs px-2 py-0.5 border border-gray-200 text-gray-600 capitalize">{task.type}</span>
                                {task.priority === 'critical' && <span className="text-xs px-2 py-0.5 bg-black text-white font-medium">Critical</span>}
                                {task.priority === 'high' && <span className="text-xs px-2 py-0.5 border border-gray-800 text-gray-800 font-medium">High</span>}
                                <span className="text-gray-400 text-xs ml-auto flex items-center gap-1">
                                  <Timer className="w-3.5 h-3.5" />
                                  {task.estimatedMinutes}m
                                </span>
                              </div>
                              
                              <h3 className={`font-semibold text-lg mb-3 ${isDone ? 'text-gray-500 line-through' : 'text-gray-900'}`}>
                                {task.title}
                              </h3>
                              
                              {task.description && (
                                <div 
                                  className={`prose prose-sm max-w-none ${isDone ? 'text-gray-500' : 'text-gray-600'}`}
                                  dangerouslySetInnerHTML={{ __html: task.description }}
                                />
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'milestones' && (
          <div>
            <h2 className="text-lg font-semibold mb-6">Milestones</h2>
            {milestones.length === 0 ? (
              <div className="border border-gray-200 p-8 text-center text-gray-500">No milestones defined</div>
            ) : (
              <div className="space-y-4">
                {milestones.map((m: any) => (
                  <div key={m._id} className="border border-gray-200 p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium">{m.title}</h3>
                        {m.description && <p className="text-gray-500 text-sm mt-1">{m.description}</p>}
                      </div>
                      <span className={`text-xs px-2 py-1 border ${
                        m.status === 'completed' ? 'border-black bg-black text-white' : 'border-gray-200 text-gray-500'
                      }`}>{m.status}</span>
                    </div>
                    <div className="text-gray-500 text-sm mt-3">
                      Target: {new Date(m.targetDate).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div>
            <h2 className="text-lg font-semibold mb-6">Timeline</h2>
            <div className="space-y-4">
              {planDays.length === 0 ? (
                <div className="border border-gray-200 p-8 text-center text-gray-500">No days scheduled</div>
              ) : (
                planDays.map((day: any, idx: number) => {
                  const isCompleted = day.status === 'completed';
                  const isMissed = day.status === 'missed';
                  const isRestDay = day.isRestDay;
                  const isBufferDay = day.isBufferDay;
                  const isRevisionDay = day.isRevisionDay;
                  const isToday = day.date.startsWith(today);
                  
                  return (
                    <div 
                      key={day._id} 
                      className={`border p-4 rounded-lg ${
                        isToday 
                          ? 'border-black bg-gray-50' 
                          : isMissed 
                            ? 'border-gray-300 bg-gray-50 opacity-70'
                            : 'border-gray-200'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-gray-500">Day {day.dayNumber}</span>
                            {isRestDay && (
                              <span className="text-xs px-2 py-0.5 border border-gray-300 rounded bg-white text-gray-600">Rest Day</span>
                            )}
                            {isBufferDay && (
                              <span className="text-xs px-2 py-0.5 border border-blue-200 rounded bg-blue-50 text-blue-700">Buffer Day</span>
                            )}
                            {isRevisionDay && (
                              <span className="text-xs px-2 py-0.5 border border-purple-200 rounded bg-purple-50 text-purple-700">Revision Day</span>
                            )}
                            {isToday && (
                              <span className="text-xs px-2 py-0.5 border border-black rounded bg-black text-white">Today</span>
                            )}
                            {isMissed && (
                              <span className="text-xs px-2 py-0.5 border border-gray-300 rounded bg-gray-100 text-gray-600">Missed</span>
                            )}
                          </div>
                          <div className="text-lg font-semibold mt-1 text-gray-900">
                            {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                          </div>
                          {day.objective && (
                            <div className="text-gray-600 mt-1">{day.objective}</div>
                          )}
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-gray-500">{day.plannedMinutes || 0} min planned</div>
                        </div>
                      </div>
                      
                      {!isRestDay && day.tasks && day.tasks.length > 0 && (
                        <div className="mt-3 space-y-2">
                          {day.tasks.slice(0, 5).map((task: any, tIdx: number) => (
                            <div key={tIdx} className="flex items-center gap-2 text-sm">
                              <div className={`w-4 h-4 border flex items-center justify-center rounded ${
                                task.status === 'completed' 
                                  ? 'bg-black border-black' 
                                  : 'border-gray-300'
                              }`}>
                                {task.status === 'completed' && (
                                  <svg className="w-2.5 h-2.5 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/>
                                  </svg>
                                )}
                              </div>
                              <span className={task.status === 'completed' ? 'text-gray-400 line-through' : 'text-gray-700'}>
                                {task.title}
                              </span>
                              <span className="text-xs text-gray-400 ml-auto">{task.estimatedMinutes}m</span>
                            </div>
                          ))}
                          {day.tasks.length > 5 && (
                            <div className="text-xs text-gray-400 pl-6">+{day.tasks.length - 5} more tasks</div>
                          )}
                        </div>
                      )}
                      
                      {day.progress !== undefined && (
                        <div className="mt-3">
                          <div className="flex justify-between text-xs text-gray-500 mb-1">
                            <span>Daily Progress</span>
                            <span>{day.progress}%</span>
                          </div>
                          <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-black transition-all"
                              style={{ width: `${day.progress}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {activeTab === 'tasks' && (() => {
          const allTasks = planDays.flatMap((day: any) =>
            (day.tasks || []).map((task: any) => ({ ...task, dayDate: day.date, dayNumber: day.dayNumber, dayId: day._id }))
          ).sort((a: any, b: any) => new Date(a.dayDate).getTime() - new Date(b.dayDate).getTime());

          const filtered = allTasks.filter((task: any) => {
            const matchStatus = statusFilter === 'all' || task.status === statusFilter;
            const matchType = typeFilter === 'all' || task.type === typeFilter;
            return matchStatus && matchType;
          });

          return (
            <div>
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-lg font-semibold">All Tasks</h2>
                  <p className="text-xs text-gray-500 mt-0.5">{filtered.length} of {allTasks.length} tasks</p>
                </div>
                <div className="flex gap-2">
                  <select
                    value={statusFilter}
                    onChange={e => setStatusFilter(e.target.value)}
                    className="border border-gray-300 px-3 py-1.5 text-sm bg-white text-gray-700"
                  >
                    <option value="all">All Status</option>
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="overdue">Overdue</option>
                  </select>
                  <select
                    value={typeFilter}
                    onChange={e => setTypeFilter(e.target.value)}
                    className="border border-gray-300 px-3 py-1.5 text-sm bg-white text-gray-700"
                  >
                    <option value="all">All Types</option>
                    <option value="problem">Problems</option>
                    <option value="theory">Theory</option>
                    <option value="revision">Revision</option>
                    <option value="mock">Mock Test</option>
                    <option value="buffer">Buffer</option>
                    <option value="adhoc">Ad-Hoc</option>
                  </select>
                </div>
              </div>

              <div className="space-y-4">
                {filtered.length === 0 ? (
                  <div className="border border-gray-200 p-8 text-center text-gray-500">No tasks match the current filter</div>
                ) : (
                  filtered.map((task: any, idx: number) => {
                    const taskId = task._id || task.id;
                    const isDone = task.status === 'completed';
                    const isCompleting = completingTaskId === taskId;
                    return (
                      <div key={`${taskId || idx}-${task.dayDate}`} className={`border transition-all ${
                        isDone ? 'border-gray-200 bg-gray-50 opacity-75' : 'border-gray-300 shadow-sm hover:border-black'
                      }`}>
                        <div className="p-5">
                          <div className="flex items-start gap-4">
                            <button
                              onClick={() => !isDone && completeTask(taskId, task.dayId, task.status)}
                              disabled={isDone || isCompleting}
                              className={`mt-1 flex-shrink-0 w-6 h-6 border-2 flex items-center justify-center transition-all ${
                                isDone ? 'bg-black border-black cursor-default' : isCompleting ? 'border-gray-400 animate-pulse' : 'border-gray-300 hover:border-black cursor-pointer'
                              }`}
                            >
                              {isDone && <svg className="w-3.5 h-3.5 text-white" fill="currentColor" viewBox="0 0 20 20"><path d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/></svg>}
                            </button>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-2 flex-wrap">
                                <span className={`text-xs px-2 py-1 capitalize flex-shrink-0 ${
                                  isDone ? 'bg-black text-white' : task.status === 'overdue' ? 'bg-gray-200 text-gray-700' : 'bg-gray-100 text-gray-600'
                                }`}>
                                  {task.status}
                                </span>
                                <span className="text-xs px-2 py-0.5 border border-gray-200 text-gray-600 capitalize">{task.type || 'task'}</span>
                                {task.priority === 'critical' && <span className="text-xs px-2 py-0.5 bg-black text-white font-medium">Critical</span>}
                                {task.priority === 'high' && <span className="text-xs px-2 py-0.5 border border-gray-800 text-gray-800 font-medium">High</span>}
                              </div>
                              
                              <h3 className={`font-semibold text-base mb-2 ${isDone ? 'text-gray-500 line-through' : 'text-gray-900'}`}>{task.title}</h3>
                              
                              {task.description && (
                                <div 
                                  className={`prose prose-sm max-w-none mb-3 ${isDone ? 'text-gray-500' : 'text-gray-600'}`}
                                  dangerouslySetInnerHTML={{ __html: task.description }}
                                />
                              )}
                              
                              <div className="flex items-center gap-4 text-xs text-gray-400 flex-wrap">
                                <span>Day {task.dayNumber} · {new Date(task.dayDate).toLocaleDateString()}</span>
                                <span className="flex items-center gap-1"><Timer className="w-3.5 h-3.5" />{task.estimatedMinutes} min</span>
                                {task.questionId && (
                                  <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" />{task.questionId}</span>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })()}

        {activeTab === 'analytics' && (() => {
          // Trigger analytics fetch when tab opens
          if (!analyticsData && !analyticsLoading) fetchAnalytics();

          // Compute task distribution from local planDays (no Math.random)
          const allTasks = planDays.flatMap((d: any) => d.tasks || []);
          const taskTypes = ['problem', 'theory', 'revision', 'mock', 'buffer', 'adhoc', 'custom'];

          // Build last 7 days activity from planDays (real data)
          const last7 = Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const dateStr = d.toISOString().split('T')[0];
            const dayData = planDays.find((pd: any) => pd.date?.startsWith(dateStr));
            const completed = dayData ? (dayData.tasks || []).filter((t: any) => t.status === 'completed').length : 0;
            const total = dayData ? (dayData.tasks || []).length : 0;
            return {
              label: d.toLocaleDateString('en-US', { weekday: 'short' }),
              completed,
              total,
              pct: total > 0 ? (completed / total) * 100 : 0
            };
          });
          const maxCompleted = Math.max(...last7.map(d => d.completed), 1);

          const summary = analyticsData?.summary;

          return (
            <div>
              <h2 className="text-lg font-semibold mb-6">Analytics</h2>

              {/* Plan Health Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
                <div className="border border-gray-200 p-4">
                  <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Completion</div>
                  <div className="text-2xl font-bold">{overallProgress}%</div>
                  <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                    <div className="h-full bg-black" style={{ width: `${overallProgress}%` }} />
                  </div>
                </div>
                <div className="border border-gray-200 p-4">
                  <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Tasks</div>
                  <div className="text-2xl font-bold">{completedTasks} <span className="text-gray-400 text-base font-normal">/ {totalTasks}</span></div>
                  <div className="text-xs text-gray-500 mt-1">{totalTasks - completedTasks} remaining</div>
                </div>
                <div className="border border-gray-200 p-4">
                  <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Streak</div>
                  <div className="text-2xl font-bold text-orange-600">🔥 {plan.statistics?.currentStreak || 0}</div>
                  <div className="text-xs text-gray-500 mt-1">Best: {plan.statistics?.longestStreak || 0} days</div>
                </div>
                <div className="border border-gray-200 p-4">
                  <div className="text-gray-500 text-xs uppercase tracking-wider mb-1">Focus Time</div>
                  <div className="text-2xl font-bold">
                    {Math.floor((summary?.totalFocusMinutes || plan.statistics?.totalFocusMinutes || 0) / 60)}h
                    <span className="text-gray-400 text-base font-normal ml-1">
                      {(summary?.totalFocusMinutes || plan.statistics?.totalFocusMinutes || 0) % 60}m
                    </span>
                  </div>
                </div>
              </div>

              {/* XP & Level */}
              {(summary?.xp !== undefined || analyticsData) && (
                <div className="border border-gray-200 p-5 mb-6">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <div className="text-xs text-gray-500 uppercase tracking-wider mb-0.5">Level</div>
                      <div className="text-3xl font-bold">{summary?.level || 1}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-gray-500 uppercase tracking-wider mb-0.5">XP</div>
                      <div className="text-xl font-semibold">{summary?.xp || 0}</div>
                      <div className="text-xs text-gray-400">/ {summary?.nextLevelXp || 100} to next level</div>
                    </div>
                  </div>
                  <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-black transition-all"
                      style={{ width: `${summary ? Math.min(((summary.xp % 100) / 100) * 100, 100) : 0}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Last 7 Days Activity — Real Data */}
              <div className="border border-gray-200 p-5 mb-6">
                <h3 className="font-medium mb-4 text-gray-900">Last 7 Days Activity</h3>
                <div className="flex items-end gap-2 h-28">
                  {last7.map((day, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1.5">
                      <div className="text-xs text-gray-500">{day.completed > 0 ? day.completed : ''}</div>
                      <div
                        className="w-full bg-black rounded-t transition-all"
                        style={{ height: `${day.completed > 0 ? Math.max((day.completed / maxCompleted) * 80, 8) : 4}%`, opacity: day.completed > 0 ? 1 : 0.15 }}
                      />
                      <span className="text-xs text-gray-500">{day.label}</span>
                    </div>
                  ))}
                </div>
                <div className="text-xs text-gray-400 mt-2">Tasks completed per day</div>
              </div>

              {/* Task Distribution */}
              <div className="border border-gray-200 p-5">
                <h3 className="font-medium mb-4 text-gray-900">Task Distribution</h3>
                <div className="space-y-3">
                  {taskTypes.map(type => {
                    const count = allTasks.filter((t: any) => t.type === type).length;
                    if (count === 0) return null;
                    const done = allTasks.filter((t: any) => t.type === type && t.status === 'completed').length;
                    const pct = count > 0 ? (done / count) * 100 : 0;
                    return (
                      <div key={type} className="flex items-center gap-3">
                        <span className="text-sm text-gray-600 w-20 capitalize">{type}</span>
                        <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div className="h-full bg-black" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-gray-500 w-20 text-right">{done} / {count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}

      </div>
    </div>
  );
}
