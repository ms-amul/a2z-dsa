'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Trash2, Search, Loader2, UserCheck, ShieldAlert, ChevronLeft, ChevronRight, ArrowLeft, MapPin, ChevronDown, Clock, UsersRound, Activity, Globe2, UserPlus } from 'lucide-react';
import Link from 'next/link';

interface AdminUser {
  id: string;
  username: string;
  role: string;
  planlyAccess: boolean;
  createdAt: string;
  lastActive: string | null;
}

interface InactiveUser {
  id: string;
  username: string;
  role: string;
  createdAt: string;
  lastActive: string;
  inactiveDays: number;
}

interface AdminAnalytics {
  totalUsers: number;
  activeUsers: number;
  totalVisits: number;
  newUsersToday: number;
  timeline: { date: string; users: number; visits: number }[];
  demographics: { country: string; visits: number; cities: number }[];
}

interface VisitNetworkInfo {
  forwardedFor?: string | null;
  edgeProvider?: string | null;
  edgeId?: string | null;
  host?: string | null;
  protocol?: string | null;
  userAgent?: string | null;
  browserHints?: string | null;
  platform?: string | null;
  mobile?: string | null;
  language?: string | null;
  referrer?: string | null;
  organization?: string | null;
}

interface AdminVisit {
  id: string;
  username: string;
  ipAddress: string;
  location: string;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  visitedAt: string;
  visitCount: number;
  network?: VisitNetworkInfo | null;
}

interface VisitHistoryItem {
  id: string;
  ipAddress: string;
  location: string;
  city?: string | null;
  region?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  visitedAt: string;
  network?: VisitNetworkInfo | null;
}

interface VisitHistory {
  visits: VisitHistoryItem[];
  page: number;
  totalPages: number;
  loading: boolean;
  loaded: boolean;
}

function formatLastActive(date: string | null) {
  if (!date) return 'Never active';
  const elapsed = Math.max(0, Date.now() - new Date(date).getTime());
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function ActivityChart({ data, metric }: { data: AdminAnalytics['timeline']; metric: 'users' | 'visits' }) {
  const values = data.map(day => day[metric]);
  const maxValue = Math.max(1, ...values);
  const points = values.map((value, index) => {
    const x = data.length > 1 ? 12 + (index / (data.length - 1)) * 576 : 300;
    const y = 142 - (value / maxValue) * 112;
    return `${x},${y}`;
  });
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point}`).join(' ');
  const areaPath = `${path} L 588,150 L 12,150 Z`;
  const stroke = metric === 'users' ? '#e6764b' : '#efb34d';
  const fill = metric === 'users' ? 'url(#usersFill)' : 'url(#visitsFill)';

  return (
    <div>
      <svg viewBox="0 0 600 160" className="h-44 w-full overflow-visible" role="img" aria-label={`${metric === 'users' ? 'New users' : 'Site visits'} over the last 14 days`}>
        <defs>
          <linearGradient id="usersFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#e6764b" stopOpacity="0.22" /><stop offset="100%" stopColor="#e6764b" stopOpacity="0" /></linearGradient>
          <linearGradient id="visitsFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#efb34d" stopOpacity="0.22" /><stop offset="100%" stopColor="#efb34d" stopOpacity="0" /></linearGradient>
        </defs>
        {[30, 70, 110, 150].map(y => <line key={y} x1="12" x2="588" y1={y} y2={y} stroke="#e8e8e5" strokeDasharray="3 6" />)}
        <path d={areaPath} fill={fill} />
        <path d={path} fill="none" stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {values.map((value, index) => {
          const x = data.length > 1 ? 12 + (index / (data.length - 1)) * 576 : 300;
          const y = 142 - (value / maxValue) * 112;
          return <circle key={data[index].date} cx={x} cy={y} r="3.5" fill="white" stroke={stroke} strokeWidth="2"><title>{data[index].date}: {value}</title></circle>;
        })}
      </svg>
      <div className="flex justify-between px-1 text-[10px] text-gray-400">
        <span>{data[0]?.date.slice(5)}</span>
        <span>{data[Math.floor((data.length - 1) / 2)]?.date.slice(5)}</span>
        <span>{data[data.length - 1]?.date.slice(5)}</span>
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [inactiveUsers, setInactiveUsers] = useState<InactiveUser[]>([]);
  const [selectedInactiveIds, setSelectedInactiveIds] = useState<Set<string>>(new Set());
  const [inactivePeriod, setInactivePeriod] = useState('3m');
  const [visits, setVisits] = useState<AdminVisit[]>([]);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [trendMetric, setTrendMetric] = useState<'users' | 'visits'>('visits');
  const [visitHistories, setVisitHistories] = useState<Record<string, VisitHistory>>({});
  const [expandedVisitId, setExpandedVisitId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [fetching, setFetching] = useState(true);
  const [fetchingInactive, setFetchingInactive] = useState(true);
  const [deletingInactive, setDeletingInactive] = useState(false);
  const [fetchingVisits, setFetchingVisits] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'admin')) {
      router.push('/');
    }
  }, [user, isLoading, router]);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchUsers();
    }
  }, [user, page, search]);

  useEffect(() => {
    if (user?.role === 'admin') fetchInactiveUsers();
  }, [user, inactivePeriod]);

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchVisits();
      fetchAnalytics();
    }
  }, [user]);

  const fetchAnalytics = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/analytics', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setAnalytics(data.stats);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchInactiveUsers = async () => {
    setFetchingInactive(true);
    setSelectedInactiveIds(new Set());
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/users/inactive?period=${inactivePeriod}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setInactiveUsers(data.users);
    } catch (error) {
      console.error(error);
    } finally {
      setFetchingInactive(false);
    }
  };

  const toggleInactiveSelection = (id: string) => {
    setSelectedInactiveIds(current => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllInactive = () => {
    const selectableIds = inactiveUsers.map(inactiveUser => inactiveUser.id);
    const allSelected = selectableIds.length > 0 && selectableIds.every(id => selectedInactiveIds.has(id));
    setSelectedInactiveIds(allSelected ? new Set() : new Set(selectableIds));
  };

  const deleteSelectedInactiveUsers = async () => {
    const userIds = Array.from(selectedInactiveIds);
    if (!userIds.length) return;
    const confirmed = window.confirm(`Permanently delete ${userIds.length} inactive account${userIds.length === 1 ? '' : 's'} and all associated plans, tasks, progress, visits, and related data? This cannot be undone.`);
    if (!confirmed) return;

    setDeletingInactive(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/users/inactive', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userIds })
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Unable to delete selected accounts');
      setInactiveUsers(current => current.filter(inactiveUser => !selectedInactiveIds.has(inactiveUser.id)));
      setUsers(current => current.filter(existingUser => !selectedInactiveIds.has(existingUser.id)));
      setSelectedInactiveIds(new Set());
      await Promise.all([fetchVisits(), fetchAnalytics()]);
    } catch (error) {
      window.alert(error instanceof Error ? error.message : 'Network error');
    } finally {
      setDeletingInactive(false);
    }
  };

  const fetchVisits = async () => {
    setFetchingVisits(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/visits', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setVisits(data.visits);
    } catch (err) {
      console.error(err);
    } finally {
      setFetchingVisits(false);
    }
  };

  const loadVisitHistory = async (visitorId: string, page = 1) => {
    setVisitHistories(current => ({
      ...current,
      [visitorId]: {
        visits: current[visitorId]?.visits || [],
        page: current[visitorId]?.page || 1,
        totalPages: current[visitorId]?.totalPages || 1,
        loading: true,
        loaded: current[visitorId]?.loaded || false
      }
    }));

    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams({ visitor: visitorId, page: String(page) });
      const res = await fetch(`/api/admin/visits?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Failed to load visit history');

      setVisitHistories(current => ({
        ...current,
        [visitorId]: {
          visits: page === 1 ? data.visits : [...(current[visitorId]?.visits || []), ...data.visits],
          page: data.page,
          totalPages: data.totalPages,
          loading: false,
          loaded: true
        }
      }));
    } catch (error) {
      console.error(error);
      setVisitHistories(current => ({
        ...current,
        [visitorId]: { ...current[visitorId], visits: current[visitorId]?.visits || [], page: current[visitorId]?.page || 1, totalPages: current[visitorId]?.totalPages || 1, loading: false, loaded: false }
      }));
    }
  };

  const toggleVisitHistory = (visitorId: string) => {
    if (expandedVisitId === visitorId) {
      setExpandedVisitId(null);
      return;
    }

    setExpandedVisitId(visitorId);
    if (!visitHistories[visitorId]?.loaded) loadVisitHistory(visitorId);
  };

  const fetchUsers = async () => {
    setFetching(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/users?page=${page}&limit=10&search=${encodeURIComponent(search)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
        setTotalPages(data.totalPages || 1);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setFetching(false);
    }
  };

  const handleUpdate = async (id: string, username: string, updateData: { role?: string, planlyAccess?: boolean }) => {
    const actionText = updateData.role ? `change role to ${updateData.role}` : `toggle Planly access`;
    if (!confirm(`Are you sure you want to ${actionText} for ${username}?`)) return;

    setUpdatingId(id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'PATCH',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(updateData)
      });
      const data = await res.json();
      if (data.success) {
        setUsers(users.map(u => u.id === id ? { ...u, ...data.user } : u));
      } else {
        alert(data.error || 'Failed to update user');
      }
    } catch (err) {
      alert('Network error');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id: string, username: string) => {
    if (!confirm(`Are you sure you want to completely delete ${username} and ALL their data? This action cannot be undone.`)) return;

    setDeletingId(id);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/users/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setUsers(users.filter(u => u.id !== id));
      } else {
        alert(data.error || 'Failed to delete user');
      }
    } catch (err) {
      alert('Network error');
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading || (user && user.role !== 'admin')) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50"><Loader2 className="w-8 h-8 animate-spin text-gray-900" /></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-10">
        <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <Link href="/" className="p-2 bg-white rounded-full border border-gray-200 hover:bg-gray-100 transition">
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div className="min-w-0">
              <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900 sm:text-3xl">
                <ShieldAlert className="h-7 w-7 shrink-0 text-red-600 sm:h-8 sm:w-8" />
                Admin Dashboard
              </h1>
              <p className="mt-1 text-sm text-gray-500">Manage users and platform access</p>
            </div>
          </div>
        </div>

        <section className="mb-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {[
            { label: 'Total accounts', value: analytics?.totalUsers, icon: UsersRound, accent: 'text-orange-700 bg-orange-50' },
            { label: 'Active · 24 hours', value: analytics?.activeUsers, icon: Activity, accent: 'text-orange-700 bg-orange-50' },
            { label: 'Visits tracked', value: analytics?.totalVisits, icon: Globe2, accent: 'text-sky-700 bg-sky-50' },
            { label: 'Joined today', value: analytics?.newUsersToday, icon: UserPlus, accent: 'text-rose-700 bg-rose-50' }
          ].map(stat => (
            <div key={stat.label} className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-medium text-gray-500 sm:text-sm">{stat.label}</p>
                <span className={`rounded-lg p-2 ${stat.accent}`}><stat.icon className="h-4 w-4" /></span>
              </div>
              <p className="mt-3 text-2xl font-semibold tabular-nums text-gray-900 sm:text-3xl">{stat.value ?? '—'}</p>
            </div>
          ))}
        </section>

        <section className="mb-8 grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(260px,0.8fr)]">
          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <h2 className="font-semibold text-gray-900">Activity overview</h2>
                <p className="mt-1 text-xs text-gray-500">Daily totals · last 14 days</p>
              </div>
              <div className="inline-flex self-start rounded-lg bg-gray-100 p-1" role="group" aria-label="Activity metric">
                <button onClick={() => setTrendMetric('visits')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${trendMetric === 'visits' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>Visits</button>
                <button onClick={() => setTrendMetric('users')} className={`rounded-md px-3 py-1.5 text-xs font-medium ${trendMetric === 'users' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>New users</button>
              </div>
            </div>
            {analytics ? (
              <div className="mt-4">
                <div className="mb-2 flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tabular-nums text-gray-900">{analytics.timeline.reduce((sum, day) => sum + day[trendMetric], 0)}</span>
                  <span className="text-xs text-gray-500">total over 14 days</span>
                </div>
                <ActivityChart data={analytics.timeline} metric={trendMetric} />
              </div>
            ) : <div className="flex h-56 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>}
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:rounded-2xl sm:p-6">
            <div>
              <h2 className="font-semibold text-gray-900">Site demographics</h2>
              <p className="mt-1 text-xs text-gray-500">Locations from retained visit history</p>
            </div>
            <div className="mt-5 space-y-4">
              {!analytics?.demographics.length ? (
                <p className="py-8 text-center text-sm text-gray-500">Location data will appear when available.</p>
              ) : analytics.demographics.map(place => {
                const maxVisits = analytics.demographics[0]?.visits || 1;
                return (
                  <div key={place.country}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium text-gray-700">{place.country}</span>
                      <span className="shrink-0 text-xs tabular-nums text-gray-500">{place.visits}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-gray-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500" style={{ width: `${Math.max(4, (place.visits / maxVisits) * 100)}%` }} />
                    </div>
                    <p className="mt-1 text-[10px] text-gray-400">{place.cities} {place.cities === 1 ? 'city' : 'cities'} detected</p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <section className="mb-6 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm sm:rounded-2xl">
          <div className="flex flex-col gap-3 border-b border-gray-200 bg-gray-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <h2 className="font-semibold text-gray-900">Inactive accounts</h2>
              <p className="mt-0.5 text-xs text-gray-500">No recorded activity in the selected period</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="inactive-period">Inactive period</label>
              <select
                id="inactive-period"
                value={inactivePeriod}
                onChange={event => setInactivePeriod(event.target.value)}
                className="h-9 rounded-lg border border-gray-300 bg-white px-2.5 text-xs font-medium text-gray-700 outline-none focus:border-teal-700"
              >
                <option value="7d">1+ week</option>
                <option value="1m">1+ month</option>
                <option value="3m">3+ months</option>
                <option value="6m">6+ months</option>
                <option value="12m">12+ months</option>
              </select>
              <button
                type="button"
                onClick={toggleAllInactive}
                disabled={!inactiveUsers.length || fetchingInactive}
                className="h-9 rounded-lg border border-gray-300 bg-white px-3 text-xs font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
              >
                {inactiveUsers.length > 0 && inactiveUsers.every(inactiveUser => selectedInactiveIds.has(inactiveUser.id)) ? 'Clear selection' : 'Select all'}
              </button>
              <button
                type="button"
                onClick={deleteSelectedInactiveUsers}
                disabled={!selectedInactiveIds.size || deletingInactive}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {deletingInactive ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Delete {selectedInactiveIds.size || ''}
              </button>
            </div>
          </div>
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-2.5 text-[11px] text-gray-500 sm:px-5">
            <span>{fetchingInactive ? 'Checking activity...' : `${inactiveUsers.length} inactive account${inactiveUsers.length === 1 ? '' : 's'}`}</span>
            <span>{selectedInactiveIds.size} selected</span>
          </div>
          <div className="max-h-[360px] divide-y divide-gray-100 overflow-y-auto">
            {fetchingInactive ? (
              <div className="flex justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>
            ) : inactiveUsers.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-gray-500">No inactive accounts in this period.</p>
            ) : inactiveUsers.map(inactiveUser => (
              <label key={inactiveUser.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-gray-50 sm:px-5">
                <input
                  type="checkbox"
                  checked={selectedInactiveIds.has(inactiveUser.id)}
                  onChange={() => toggleInactiveSelection(inactiveUser.id)}
                  className="h-4 w-4 shrink-0 rounded border-gray-300 accent-teal-700"
                  aria-label={`Select inactive account ${inactiveUser.username}`}
                />
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold uppercase text-gray-600">
                  {inactiveUser.username.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="truncate text-sm font-medium text-gray-900">{inactiveUser.username}</span>
                    <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-gray-500">{inactiveUser.role}</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] text-gray-500">
                    Last active {new Date(inactiveUser.lastActive).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    <span className="mx-1.5 text-gray-300">·</span>
                    {inactiveUser.inactiveDays} days ago
                  </span>
                </span>
              </label>
            ))}
          </div>
        </section>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm sm:rounded-2xl">
          <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50 p-4">
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input 
                type="text" 
                placeholder="Search users..." 
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="w-full rounded-lg border border-gray-300 py-2 pl-9 pr-4 text-sm focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
              />
            </div>
          </div>

          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-gray-50 text-gray-600 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-4 font-semibold">Username</th>
                  <th className="px-6 py-4 font-semibold">Joined Date</th>
                  <th className="px-6 py-4 font-semibold">Last active</th>
                  <th className="px-6 py-4 font-semibold">Role</th>
                  <th className="px-6 py-4 font-semibold">Planly Access</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {fetching && users.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={6} className="px-6 py-8 text-center text-gray-500">No users found.</td></tr>
                ) : (
                  users.map(u => (
                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-medium text-gray-900 flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-600 text-xs font-bold uppercase">
                          {u.username.charAt(0)}
                        </div>
                        {u.username}
                      </td>
                      <td className="px-6 py-4 text-gray-500">
                        {new Date(u.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="px-6 py-4 text-gray-500" title={u.lastActive ? new Date(u.lastActive).toLocaleString() : 'No activity recorded'}>
                        <span className="inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${u.lastActive && Date.now() - new Date(u.lastActive).getTime() < 15 * 60 * 1000 ? 'bg-emerald-500' : 'bg-gray-300'}`} />{formatLastActive(u.lastActive)}</span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleUpdate(u.id, u.username, { role: u.role === 'admin' ? 'user' : 'admin' })}
                          disabled={updatingId === u.id || u.id === user?.id}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${u.role === 'admin' ? 'bg-purple-100 text-purple-700 hover:bg-purple-200' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                        >
                          {u.role?.toUpperCase()}
                        </button>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => handleUpdate(u.id, u.username, { planlyAccess: !u.planlyAccess })}
                          disabled={updatingId === u.id}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50 ${u.planlyAccess ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'}`}
                        >
                          {u.planlyAccess ? <><UserCheck className="w-3.5 h-3.5" /> Enabled</> : 'Disabled'}
                        </button>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {u.id !== user?.id && (
                          <button
                            onClick={() => handleDelete(u.id, u.username)}
                            disabled={deletingId === u.id}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                            title="Delete user completely"
                          >
                            {deletingId === u.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-gray-100 lg:hidden">
            {fetching && users.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-500"><Loader2 className="mx-auto h-6 w-6 animate-spin" /></div>
            ) : users.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-500">No users found.</div>
            ) : users.map(u => (
              <div key={u.id} className="space-y-3 px-4 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-bold uppercase text-gray-600">
                      {u.username.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-gray-900">{u.username}</p>
                      <p className="text-xs text-gray-500">
                        Joined {new Date(u.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-gray-500" title={u.lastActive ? new Date(u.lastActive).toLocaleString() : 'No activity recorded'}>
                        <span className={`h-1.5 w-1.5 rounded-full ${u.lastActive && Date.now() - new Date(u.lastActive).getTime() < 15 * 60 * 1000 ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                        Active {formatLastActive(u.lastActive)}
                      </p>
                    </div>
                  </div>
                  {u.id !== user?.id && (
                    <button
                      onClick={() => handleDelete(u.id, u.username)}
                      disabled={deletingId === u.id}
                      className="shrink-0 rounded-md p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                      title="Delete user completely"
                      aria-label={`Delete ${u.username}`}
                    >
                      {deletingId === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 pl-12">
                  <button
                    onClick={() => handleUpdate(u.id, u.username, { role: u.role === 'admin' ? 'user' : 'admin' })}
                    disabled={updatingId === u.id || u.id === user?.id}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-700'}`}
                  >
                    {u.role?.toUpperCase()}
                  </button>
                  <button
                    onClick={() => handleUpdate(u.id, u.username, { planlyAccess: !u.planlyAccess })}
                    disabled={updatingId === u.id}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${u.planlyAccess ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}
                  >
                    {u.planlyAccess ? <><UserCheck className="h-3.5 w-3.5" /> Planly enabled</> : 'Planly disabled'}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {!fetching && totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 border-t border-gray-200 bg-gray-50 px-4 py-4 sm:px-6">
              <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
              <div className="flex gap-2">
                <button 
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 border border-gray-300 rounded-lg bg-white disabled:opacity-50 hover:bg-gray-50"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 border border-gray-300 rounded-lg bg-white disabled:opacity-50 hover:bg-gray-50"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <section className="mt-6 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm sm:mt-8 sm:rounded-2xl">
          <div className="flex flex-col gap-1 border-b border-gray-200 bg-gray-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <h2 className="font-semibold text-gray-900">Recent site visits</h2>
            <p className="text-xs text-gray-500">Latest location · history retained for 30 days</p>
          </div>
          <div className="divide-y divide-gray-100">
            {fetchingVisits ? (
              <div className="px-4 py-8 text-center text-gray-500"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>
            ) : visits.length === 0 ? (
              <div className="px-4 py-8 text-center text-gray-500">No visits recorded.</div>
            ) : visits.map(visit => {
              const isExpanded = expandedVisitId === visit.id;
              const history = visitHistories[visit.id];

              return (
                <div key={visit.id}>
                  <button
                    type="button"
                    onClick={() => toggleVisitHistory(visit.id)}
                    aria-expanded={isExpanded}
                    className="grid w-full grid-cols-1 gap-3 px-4 py-4 text-left transition-colors hover:bg-gray-50 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_minmax(0,1fr)_auto] sm:items-center sm:px-6"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-gray-900">{visit.username}</span>
                      <span className="block truncate font-mono text-xs text-gray-500">{visit.ipAddress}</span>
                    </span>
                    <span className="flex min-w-0 items-center gap-1.5 text-sm text-gray-700">
                      <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                      <span className="truncate">{visit.location}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500 sm:text-sm">
                      <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{new Date(visit.visitedAt).toLocaleString()}</span>
                      <span>{visit.visitCount} {visit.visitCount === 1 ? 'visit' : 'visits'}</span>
                    </span>
                    <ChevronDown className={`h-4 w-4 justify-self-end text-gray-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                  </button>

                  {isExpanded && (
                    <div className="border-t border-gray-100 bg-gray-50 px-4 py-4 sm:px-6">
                      <h3 className="mb-3 text-xs font-semibold uppercase text-gray-500">Visit history</h3>
                      {history?.loading && history.visits.length === 0 ? (
                        <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
                      ) : history?.visits.length ? (
                        <div className="space-y-2">
                          {history.visits.map(entry => (
                            <div key={entry.id} className="grid grid-cols-1 gap-1 rounded-lg bg-white px-3 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
                              <span className="flex min-w-0 items-center gap-1.5 text-gray-700"><MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" /><span className="truncate">{entry.location}</span></span>
                              <span className="font-mono text-xs text-gray-500">{entry.ipAddress}</span>
                              <time className="text-xs text-gray-500 sm:text-right">{new Date(entry.visitedAt).toLocaleString()}</time>
                              <details className="col-span-full border-t border-gray-100 pt-2">
                                <summary className="cursor-pointer text-xs font-medium text-orange-700">Connection details</summary>
                                <dl className="mt-3 grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
                                  {[
                                    ['City', entry.city],
                                    ['Region', entry.region],
                                    ['Country', entry.country],
                                    ['Latitude', entry.latitude],
                                    ['Longitude', entry.longitude],
                                    ['Organization', entry.network?.organization],
                                    ['Forwarded IP chain', entry.network?.forwardedFor],
                                    ['Network edge', [entry.network?.edgeProvider, entry.network?.edgeId].filter(Boolean).join(' · ')],
                                    ['Host / protocol', [entry.network?.host, entry.network?.protocol].filter(Boolean).join(' · ')],
                                    ['Platform', entry.network?.platform],
                                    ['Mobile hint', entry.network?.mobile],
                                    ['Browser hints', entry.network?.browserHints],
                                    ['User agent', entry.network?.userAgent],
                                    ['Language', entry.network?.language],
                                    ['Referrer', entry.network?.referrer]
                                  ].map(([label, value]) => value ? (
                                    <div key={label} className="min-w-0">
                                      <dt className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</dt>
                                      <dd className="mt-0.5 break-all text-xs leading-5 text-gray-600">{value}</dd>
                                    </div>
                                  ) : null)}
                                </dl>
                              </details>
                            </div>
                          ))}
                        </div>
                      ) : history?.loading ? null : (
                        <p className="text-sm text-gray-500">History could not be loaded.</p>
                      )}
                      {history && history.page < history.totalPages && (
                        <button
                          type="button"
                          onClick={() => loadVisitHistory(visit.id, history.page + 1)}
                          disabled={history.loading}
                          className="mt-3 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-50"
                        >
                          {history.loading ? 'Loading...' : 'Load older visits'}
                        </button>
                      )}
                      {!history?.loaded && !history?.loading && (
                        <button
                          type="button"
                          onClick={() => loadVisitHistory(visit.id)}
                          className="mt-3 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                        >
                          Retry loading history
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
