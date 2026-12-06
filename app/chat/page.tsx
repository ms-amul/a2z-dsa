'use client';

import { FormEvent, KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { ArrowLeft, Check, ChevronLeft, Loader2, MessageCircle, MoreHorizontal, Search, Send, Star, Wifi, WifiOff, X } from 'lucide-react';
import { useAuth } from '@/app/context/AuthContext';

interface Contact {
  id: string;
  username: string;
  starred: boolean;
  unreadCount: number;
  lastMessage?: string;
}

interface ChatMessage {
  id: string;
  senderId: string;
  senderUsername: string;
  recipientId: string;
  text: string;
  sentAt: string;
}

interface PresenceUser {
  id: string;
  username: string;
}

export default function ChatPage() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [onlineIds, setOnlineIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({});
  const [search, setSearch] = useState('');
  const [peopleTab, setPeopleTab] = useState<'conversations' | 'starred' | 'all'>('conversations');
  const [draft, setDraft] = useState('');
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'disconnected' | 'unconfigured'>('connecting');
  const [connectionIssue, setConnectionIssue] = useState('');
  const [loadingContacts, setLoadingContacts] = useState(true);
  const [sendError, setSendError] = useState('');
  const socketRef = useRef<Socket | WebSocket | null>(null);
  const pendingSendsRef = useRef(new Map<string, string>());
  const selectedIdRef = useRef<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const selectedContact = contacts.find(contact => contact.id === selectedId) || null;
  const unreadTotal = contacts.reduce((total, contact) => total + contact.unreadCount, 0);
  const useVercelTransport = process.env.NODE_ENV === 'production'
    || process.env.NEXT_PUBLIC_CHAT_TRANSPORT === 'vercel';

  useEffect(() => {
    if (!isLoading && !user) router.replace('/');
  }, [isLoading, router, user]);

  useEffect(() => {
    if (!user) return;

    let cancelled = false;
    let refreshingContacts = false;
    const token = localStorage.getItem('token');
    let disposeRealtime: () => void = () => {};

    const refreshContacts = async () => {
      if (cancelled || refreshingContacts) return;
      refreshingContacts = true;
      try {
        const [usersResponse, conversationsResponse] = await Promise.all([
          fetch('/api/chat/users', { headers: { Authorization: `Bearer ${token}` } }),
          fetch('/api/chat/conversations', { headers: { Authorization: `Bearer ${token}` } })
        ]);
        const [usersData, conversationsData] = await Promise.all([usersResponse.json(), conversationsResponse.json()]);
        if (cancelled || !usersData.success) return;

        const summaries = new Map((conversationsData.conversations || []).map((conversation: any) => [conversation.userId, conversation]));
        setContacts(current => {
          const existing = new Map(current.map(contact => [contact.id, contact]));
          return usersData.users.map((contact: Omit<Contact, 'unreadCount' | 'lastMessage'>) => {
            const summary: any = summaries.get(contact.id);
            const previous = existing.get(contact.id);
            return {
              ...contact,
              unreadCount: summary?.unreadCount ?? previous?.unreadCount ?? 0,
              lastMessage: summary?.lastMessage?.text ?? previous?.lastMessage
            };
          });
        });
      } catch {
        // Keep the existing roster if a refresh briefly fails.
      } finally {
        refreshingContacts = false;
        if (!cancelled) setLoadingContacts(false);
      }
    };

    const handlePresence = (userIds: string[], presenceUsers: PresenceUser[] = []) => {
      setOnlineIds(new Set(userIds.filter(id => id !== user.id)));
      if (presenceUsers.length) {
        setContacts(current => {
          const contactsById = new Map(current.map(contact => [contact.id, contact]));
          for (const presenceUser of presenceUsers) {
            if (presenceUser.id !== user.id && !contactsById.has(presenceUser.id)) {
              contactsById.set(presenceUser.id, {
                id: presenceUser.id,
                username: presenceUser.username,
                starred: false,
                unreadCount: 0
              });
            }
          }
          return [...contactsById.values()];
        });
      }
      void refreshContacts();
    };
    const handleIncomingMessage = (message: ChatMessage) => {
      const peerId = message.senderId === user.id ? message.recipientId : message.senderId;
      setMessages(current => {
        const existing = current[peerId] || [];
        if (existing.some(item => item.id === message.id)) return current;
        return { ...current, [peerId]: [...existing, message] };
      });
      setContacts(current => current.map(contact => contact.id === peerId
        ? { ...contact, lastMessage: message.text }
        : contact));
      if (message.senderId !== user.id && selectedIdRef.current === peerId) {
        fetch(`/api/chat/conversations/${peerId}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` }
        }).then(() => {
          setContacts(current => current.map(contact => contact.id === peerId ? { ...contact, unreadCount: 0 } : contact));
        }).catch(() => undefined);
      }
    };
    const handleUnread = (notification: { userId: string; unreadCount: number }) => {
      if (selectedIdRef.current === notification.userId) return;
      setContacts(current => current.map(contact => contact.id === notification.userId
        ? { ...contact, unreadCount: notification.unreadCount }
        : contact));
    };
    const syncActiveConversation = async () => {
      const peerId = selectedIdRef.current;
      if (!peerId) return;
      try {
        const response = await fetch(`/api/chat/conversations/${peerId}`, { headers: { Authorization: `Bearer ${token}` } });
        const result = await response.json();
        if (result.success) setMessages(current => ({ ...current, [peerId]: result.messages }));
        await fetch(`/api/chat/conversations/${peerId}`, {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${token}` }
        });
        setContacts(current => current.map(contact => contact.id === peerId ? { ...contact, unreadCount: 0 } : contact));
      } catch {
        // The next conversation refresh will recover any messages missed during reconnect.
      }
    };

    if (useVercelTransport) {
      let reconnectDelay = 1000;
      let reconnectTimer: number | undefined;
      let heartbeatTimer: number | undefined;
      const endpoint = new URL('/api/chat/realtime', window.location.origin);
      endpoint.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

      const connect = () => {
        if (cancelled) return;
        const socket = new WebSocket(endpoint);
        socketRef.current = socket;

        socket.onopen = () => {
          socket.send(JSON.stringify({ type: 'auth', token }));
        };
        socket.onmessage = event => {
          try {
            const message = JSON.parse(String(event.data));
            if (message.type === 'auth:ok') {
              setConnection('connected');
              setConnectionIssue('');
              reconnectDelay = 1000;
              void syncActiveConversation();
              heartbeatTimer = window.setInterval(() => {
                if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'heartbeat' }));
              }, 15000);
            } else if (message.type === 'presence:list') {
              handlePresence(message.userIds || [], message.users || []);
            } else if (message.type === 'presence:update') {
              setOnlineIds(current => {
                const next = new Set(current);
                if (message.online && message.userId !== user.id) next.add(message.userId);
                else next.delete(message.userId);
                return next;
              });
              if (message.online && message.userId !== user.id && typeof message.username === 'string') {
                setContacts(current => current.some(contact => contact.id === message.userId)
                  ? current
                  : [...current, { id: message.userId, username: message.username, starred: false, unreadCount: 0 }]);
              }
              void refreshContacts();
            } else if (message.type === 'chat:message') {
              handleIncomingMessage(message.message);
            } else if (message.type === 'chat:unread') {
              handleUnread(message);
            } else if (message.type === 'chat:sent') {
              const sentText = pendingSendsRef.current.get(message.clientId);
              pendingSendsRef.current.delete(message.clientId);
              if (!message.success) {
                setSendError(message.error || 'Message could not be sent.');
                if (sentText) setDraft(current => current || sentText);
              } else {
                setDraft('');
              }
            } else if (message.type === 'chat:error') {
              setConnectionIssue(message.error || 'Realtime service error.');
            }
          } catch {
            setConnectionIssue('Received an invalid realtime response.');
          }
        };
        socket.onerror = () => {
          setConnection('disconnected');
          setConnectionIssue('The Vercel WebSocket endpoint could not be reached.');
        };
        socket.onclose = event => {
          if (heartbeatTimer) window.clearInterval(heartbeatTimer);
          setConnection('disconnected');
          setOnlineIds(new Set());
          if (event.code === 4401) {
            setConnectionIssue(event.reason
              ? `WebSocket authentication failed: ${event.reason}`
              : 'WebSocket authentication failed. Check the realtime function logs.');
            return;
          }
          if (!cancelled) {
            const delay = reconnectDelay + Math.random() * 500;
            reconnectDelay = Math.min(reconnectDelay * 2, 30000);
            reconnectTimer = window.setTimeout(connect, delay);
          }
        };
      };

      connect();
      disposeRealtime = () => {
        cancelled = true;
        if (reconnectTimer) window.clearTimeout(reconnectTimer);
        if (heartbeatTimer) window.clearInterval(heartbeatTimer);
        const socket = socketRef.current;
        if (socket instanceof WebSocket) socket.close();
      };
    } else {
      const socketUrl = process.env.NEXT_PUBLIC_CHAT_SERVER_URL;
      const isLocalHost = ['localhost', '127.0.0.1'].includes(window.location.hostname);
      const shouldConnectSocket = Boolean(socketUrl) || isLocalHost;
      const socket = shouldConnectSocket
        ? io(socketUrl || undefined, { auth: { token }, reconnection: true, reconnectionAttempts: Infinity, timeout: 10000 })
        : null;

      if (!socket) {
        setConnection('unconfigured');
      } else {
        socketRef.current = socket;
        socket.on('connect', () => {
          setConnection('connected');
          setConnectionIssue('');
        });
        socket.on('disconnect', () => {
          setConnection('disconnected');
          setOnlineIds(new Set());
        });
        socket.on('connect_error', (error: Error) => {
          setConnection('disconnected');
          setConnectionIssue(error.message);
        });
        socket.on('presence:list', (presence: PresenceUser[]) => handlePresence(presence.map(item => item.id)));
        socket.on('chat:message', handleIncomingMessage);
        socket.on('chat:unread', handleUnread);
        disposeRealtime = () => socket.disconnect();
      }
    }

    void refreshContacts();

    return () => {
      cancelled = true;
      disposeRealtime();
      socketRef.current = null;
    };
  }, [user]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, selectedId]);

  const filteredContacts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return contacts
      .filter(contact => {
        if (peopleTab === 'conversations' && !contact.lastMessage && !messages[contact.id]?.length) return false;
        if (peopleTab === 'starred' && !contact.starred) return false;
        return contact.username.toLowerCase().includes(query);
      })
      .sort((left, right) => Number(right.starred) - Number(left.starred) || Number(onlineIds.has(right.id)) - Number(onlineIds.has(left.id)) || left.username.localeCompare(right.username));
  }, [contacts, messages, onlineIds, peopleTab, search]);

  const toggleStar = async (contact: Contact) => {
    const starred = !contact.starred;
    setContacts(current => current.map(item => item.id === contact.id ? { ...item, starred } : item));
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/chat/users', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: contact.id, starred })
      });
      if (!response.ok) throw new Error('Unable to update favorite');
    } catch {
      setContacts(current => current.map(item => item.id === contact.id ? { ...item, starred: contact.starred } : item));
    }
  };

  const openConversation = async (contact: Contact) => {
    selectedIdRef.current = contact.id;
    setSelectedId(contact.id);
    setSendError('');
    const realtime = socketRef.current;
    if (realtime instanceof WebSocket && realtime.readyState === WebSocket.OPEN) {
      realtime.send(JSON.stringify({ type: 'chat:read', userId: contact.id }));
    }
    const token = localStorage.getItem('token');
    try {
      const [historyResponse, readResponse] = await Promise.all([
        fetch(`/api/chat/conversations/${contact.id}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/chat/conversations/${contact.id}`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}` } })
      ]);
      const history = await historyResponse.json();
      const readStatus = await readResponse.json();
      if (!history.success) throw new Error(history.error || 'Unable to load messages');
      setMessages(current => ({ ...current, [contact.id]: history.messages }));
      if (readStatus.success) {
        setContacts(current => current.map(item => item.id === contact.id ? { ...item, unreadCount: 0 } : item));
      }
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Unable to load messages');
    }
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const text = draft.trim();
    if (!text || !selectedContact) return;

    setSendError('');
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/chat/conversations/${selectedContact.id}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ text })
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Message could not be sent.');
      const message = result.message as ChatMessage;
      setMessages(current => {
        const existing = current[selectedContact.id] || [];
        return existing.some(item => item.id === message.id)
          ? current
          : { ...current, [selectedContact.id]: [...existing, message] };
      });
      setContacts(current => current.map(contact => contact.id === selectedContact.id
        ? { ...contact, lastMessage: message.text }
        : contact));
      setDraft('');
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'Message could not be sent.');
    }
  };

  const handleComposerKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  if (isLoading || !user) {
    return <div className="flex h-[100dvh] items-center justify-center bg-[#080d0e]"><Loader2 className="h-6 w-6 animate-spin text-[#efa64b]" /></div>;
  }

  const selectedMessages = selectedId ? messages[selectedId] || [] : [];
  const visibleContacts = filteredContacts;

  return (
    <main className="chat-shell flex h-[100dvh] overflow-hidden bg-[#080d0e] text-[#e8efeb]">
      <aside className={`flex w-full shrink-0 flex-col border-r border-[#263335] bg-[#0e1516] md:w-[320px] md:max-w-[38vw] ${selectedId ? 'hidden md:flex' : 'flex'}`}>
        <header className="flex h-[68px] shrink-0 items-center justify-between border-b border-[#202c2e] px-4 sm:px-5">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/')} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label="Back to dashboard" title="Back to dashboard">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div>
              <h1 className="flex items-center gap-2 font-semibold tracking-tight">
                Messages
                {unreadTotal > 0 && <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#25170c]">{unreadTotal}</span>}
              </h1>
              <p className="text-[11px] text-gray-500">Messages expire after 7 days</p>
            </div>
          </div>
          <div className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${connection === 'connected' ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-500'}`}>
            {connection === 'connected' ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
            {connection === 'connected' ? 'Connected' : connection === 'connecting' ? 'Connecting' : connection === 'unconfigured' ? 'Setup required' : 'Offline'}
          </div>
        </header>

        <div className="p-4 pb-3">
          <label className="relative block">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Find people"
              className="h-11 w-full rounded-xl border-0 bg-[#172122] pl-9 pr-9 text-sm outline-none ring-1 ring-transparent placeholder:text-gray-400 focus:bg-[#172122] focus:ring-[#e58b3d]"
            />
            {search && <button onClick={() => setSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-gray-400 hover:bg-gray-200" aria-label="Clear search"><X className="h-4 w-4" /></button>}
          </label>
        </div>

        <nav aria-label="Chat sections" className="mx-3 mb-3 grid grid-cols-3 gap-1 rounded-xl border border-[#263335] bg-[#101718] p-1">
          {([
            { id: 'conversations', label: 'Chats', count: contacts.filter(contact => Boolean(contact.lastMessage || messages[contact.id]?.length)).length, title: 'Conversations' },
            { id: 'starred', label: 'Starred', count: contacts.filter(contact => contact.starred).length, title: 'Starred friends' },
            { id: 'all', label: 'All users', count: contacts.length, title: 'All users' }
          ] as const).map(tab => (
            <button key={tab.id} type="button" onClick={() => setPeopleTab(tab.id)} aria-pressed={peopleTab === tab.id} title={tab.title}
              className={`flex min-w-0 items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-[10px] font-semibold transition-colors sm:text-[11px] ${peopleTab === tab.id ? 'bg-[#24312e] text-[#f0b367] shadow-sm' : 'text-[#8f9b95] hover:bg-white/[0.04] hover:text-[#d7dfda]'}`}>
              <span className="truncate">{tab.label}</span>
              <span className={`shrink-0 text-[9px] tabular-nums ${peopleTab === tab.id ? 'text-[#d5a15e]' : 'text-[#68766f]'}`}>{tab.count}</span>
            </button>
          ))}
        </nav>

        <div className="flex items-center justify-between px-5 pb-2 pt-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">People</span>
          <span className="text-[10px] tabular-nums text-gray-400">{onlineIds.size} online</span>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4">
          {loadingContacts ? (
            <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-gray-400" /></div>
          ) : visibleContacts.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-gray-500">
                {connection === 'unconfigured'
                  ? 'Enable Fluid Compute, configure MONGODB_URI and JWT_SECRET in Vercel, and redeploy.'
                  : connection !== 'connected'
                    ? connection === 'connecting'
                      ? 'Connecting to people…'
                      : useVercelTransport
                        ? connectionIssue || 'Vercel WebSocket is disconnected. Confirm Fluid Compute is enabled and check the /api/chat/realtime function logs.'
                        : 'Socket.IO server is unreachable. Check that the realtime server is running and allows this site in ALLOWED_ORIGINS.'
                    : peopleTab === 'conversations'
                      ? 'No conversations yet. Choose All users to start a chat.'
                      : peopleTab === 'starred'
                        ? 'No starred friends yet. Star someone from All users.'
                        : 'No other users are registered yet.'}
              </div>
          ) : visibleContacts.map(contact => {
            const online = onlineIds.has(contact.id);
            const active = selectedId === contact.id;
            const lastMessage = messages[contact.id]?.at(-1);
            return (
              <div key={contact.id} className={`mb-1 flex items-center rounded-xl transition-colors ${active ? 'bg-[#17312b]' : 'hover:bg-[#172122]'}`}>
                <button
                  onClick={() => openConversation(contact)}
                  disabled={connection !== 'connected'}
                  className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
                  aria-label={`${contact.username}, ${online ? 'online' : 'offline'}${contact.starred ? ', starred' : ''}`}
                >
                  <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#23302d] text-sm font-semibold uppercase text-[#bfd1c7]">
                    {contact.username.slice(0, 1)}
                    <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${online ? 'bg-emerald-500' : 'bg-gray-300'}`} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium text-gray-800">{contact.username}</span>
                      {contact.unreadCount > 0 && <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-[#25170c]" aria-label={`${contact.unreadCount} unread messages`}>{contact.unreadCount}</span>}
                      {contact.starred && <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-gray-500">{contact.lastMessage || lastMessage?.text || (online ? 'Online now' : 'Offline')}</span>
                  </span>
                </button>
                <button
                  onClick={() => toggleStar(contact)}
                  className="mr-2 rounded-lg p-2 text-gray-400 hover:bg-white hover:text-amber-500"
                  aria-label={contact.starred ? `Unstar ${contact.username}` : `Star ${contact.username}`}
                  title={contact.starred ? 'Remove favorite' : 'Add favorite'}
                >
                  <Star className={`h-4 w-4 ${contact.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>

        <footer className="shrink-0 border-t border-[#202c2e] px-4 py-3 text-[11px] text-gray-400">
          Conversations are kept for 7 days, then deleted automatically.
        </footer>
      </aside>

      <section className={`min-w-0 flex-1 flex-col ${selectedId ? 'flex' : 'hidden md:flex'}`}>
        {selectedContact ? (
          <>
            <header className="flex h-[68px] shrink-0 items-center gap-3 border-b border-[#263335] bg-[#0e1516] px-3 sm:px-6">
              <button onClick={() => setSelectedId(null)} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 md:hidden" aria-label="Back to contacts"><ChevronLeft className="h-5 w-5" /></button>
              <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#23302d] font-semibold uppercase text-[#bfd1c7]">
                {selectedContact.username.slice(0, 1)}
                <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white ${onlineIds.has(selectedContact.id) ? 'bg-emerald-500' : 'bg-gray-300'}`} />
              </span>
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold">{selectedContact.username}</h2>
                <p className={`text-xs ${onlineIds.has(selectedContact.id) ? 'text-emerald-700' : 'text-gray-500'}`}>{onlineIds.has(selectedContact.id) ? 'Online now' : 'Offline'}</p>
              </div>
              <button className="rounded-lg p-2 text-gray-400 hover:bg-gray-100" aria-label="Conversation options" title="Conversation options"><MoreHorizontal className="h-5 w-5" /></button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-8">
              <div className="mx-auto flex min-h-full max-w-3xl flex-col justify-end">
                {selectedMessages.length === 0 ? (
                  <div className="my-auto text-center">
                    <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#1a2021] text-[#efa64b] shadow-sm ring-1 ring-gray-200"><MessageCircle className="h-6 w-6" /></span>
                    <h3 className="text-sm font-semibold text-gray-800">{onlineIds.has(selectedContact.id) ? 'You’re connected with' : 'Your conversation with'} {selectedContact.username}</h3>
                    <p className="mt-1 text-xs text-gray-500">{onlineIds.has(selectedContact.id) ? 'Say hello to start a live conversation.' : 'No messages in this conversation yet.'}</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {selectedMessages.map(message => {
                      const mine = message.senderId === user.id;
                      return (
                        <div key={message.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[85%] break-words rounded-2xl px-3.5 py-2 sm:max-w-[70%] ${mine ? 'rounded-br-md bg-gradient-to-br from-amber-300 via-orange-400 to-orange-600 text-[#28170c]' : 'rounded-bl-md bg-[#1a2021] text-gray-800 shadow-sm ring-1 ring-white/[0.06]'}`}>
                            <div className="flex items-end gap-2">
                              <p className="whitespace-pre-wrap text-sm leading-5">{message.text}</p>
                              <div className={`mb-0.5 flex shrink-0 items-center gap-0.5 text-[9px] leading-none ${mine ? 'text-white/70' : 'text-gray-400'}`}>
                              <time>{new Date(message.sentAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</time>
                              {mine && <Check className="h-3 w-3" />}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    <div ref={bottomRef} />
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0 border-t border-[#263335] bg-[#0e1516] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-4">
              <form onSubmit={sendMessage} className="mx-auto max-w-3xl">
                  <div className="flex items-end gap-1.5 rounded-2xl border border-white/[0.09] bg-[#121b1c] p-1.5 shadow-[0_8px_30px_rgba(0,0,0,0.16)] transition-colors focus-within:border-[#e58b3d]/60 focus-within:ring-2 focus-within:ring-[#e58b3d]/10">
                    <textarea
                      value={draft}
                      onChange={event => setDraft(event.target.value.slice(0, 2000))}
                      onKeyDown={handleComposerKey}
                      placeholder="Write a message..."
                      rows={1}
                      maxLength={2000}
                      className="max-h-32 min-h-9 flex-1 resize-none bg-transparent px-3 py-2 text-sm leading-5 outline-none placeholder:text-gray-400"
                      aria-label="Message"
                    />
                    <button type="submit" disabled={!draft.trim()} className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-300 via-orange-400 to-orange-600 text-[#28170c] shadow-sm transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-35" aria-label="Send message">
                      <Send className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-2 pt-1">
                    <p className="hidden text-[9px] text-gray-400 sm:block">Enter to send <span className="text-gray-500">·</span> Shift + Enter for a new line</p>
                    <p className="text-[9px] tabular-nums text-gray-400 sm:ml-auto">{draft.length}<span className="text-gray-500">/2000</span></p>
                  </div>
                  {sendError && <p role="alert" className="px-2 pt-1 text-xs text-rose-600">{sendError}</p>}
              </form>
            </div>
          </>
        ) : (
          <>
            <div className="hidden h-full flex-col items-center justify-center text-center md:flex">
              <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1a2021] text-[#efa64b] shadow-sm ring-1 ring-gray-200"><MessageCircle className="h-7 w-7" /></span>
              <h2 className="text-base font-semibold text-gray-800">Your live chat</h2>
              <p className="mt-1 max-w-xs text-sm text-gray-500">Choose someone to open your conversation.</p>
            </div>
            {connectionIssue && connection !== 'connected' && (
              <p className="mt-3 max-w-sm text-center text-[10px] text-gray-500">Connection detail: {connectionIssue}</p>
            )}
          </>
        )}
      </section>
    </main>
  );
}
