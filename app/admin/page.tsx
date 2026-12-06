'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { useRouter } from 'next/navigation';
import { Trash2, Search, Loader2, UserCheck, ShieldAlert, ChevronLeft, ChevronRight, ArrowLeft, MapPin, ChevronDown, Clock } from 'lucide-react';
import Link from 'next/link';

interface AdminUser {
  id: string;
  username: string;
  role: string;
  planlyAccess: boolean;
  createdAt: string;
}

interface AdminVisit {
  id: string;
  username: string;
  ipAddress: string;
  location: string;
  visitedAt: string;
  visitCount: number;
}

interface VisitHistoryItem {
  id: string;
  ipAddress: string;
  location: string;
  visitedAt: string;
}

interface VisitHistory {
  visits: VisitHistoryItem[];
  page: number;
  totalPages: number;
  loading: boolean;
  loaded: boolean;
}

export default function AdminDashboard() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [visits, setVisits] = useState<AdminVisit[]>([]);
  const [visitHistories, setVisitHistories] = useState<Record<string, VisitHistory>>({});
  const [expandedVisitId, setExpandedVisitId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [fetching, setFetching] = useState(true);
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
    if (user?.role === 'admin') {
      fetchVisits();
    }
  }, [user]);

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
                  <th className="px-6 py-4 font-semibold">Role</th>
                  <th className="px-6 py-4 font-semibold">Planly Access</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {fetching && users.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500"><Loader2 className="w-6 h-6 animate-spin mx-auto" /></td></tr>
                ) : users.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-gray-500">No users found.</td></tr>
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