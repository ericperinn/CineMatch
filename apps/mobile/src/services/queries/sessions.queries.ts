import { useQuery } from '@tanstack/react-query';
import { api } from '../api';

export interface SessionHistoryMovie {
  id: string;
  title: string;
  year: number | null;
  posterPath: string | null;
}

export interface SessionHistoryEntry {
  id: string;
  mode: string;
  status: 'COMPLETED' | 'ABANDONED';
  createdAt: string;
  finishedAt: string | null;
  role: 'host' | 'guest';
  partner: { id: string; name: string; avatarUrl: string | null };
  podium: SessionHistoryMovie[];
}

export interface SessionInvite {
  sessionId: string;
  mode: string;
  host: { id: string; name: string; avatarUrl: string | null };
}

export const SESSION_INVITES_KEY = ['sessions', 'invites'];

// Live invites arrive over the socket; polling recovers the ones sent while
// this user was offline.
const INVITES_REFETCH_MS = 15000;

export const useSessionInvites = () =>
  useQuery({
    queryKey: SESSION_INVITES_KEY,
    queryFn: async () => {
      const { data } = await api.get<SessionInvite[]>('/sessions/invites');
      return data;
    },
    refetchInterval: INVITES_REFETCH_MS,
  });

export const useSessionHistory = () =>
  useQuery({
    queryKey: ['sessions', 'history'],
    queryFn: async () => {
      const { data } = await api.get<SessionHistoryEntry[]>('/sessions/history');
      return data;
    },
    staleTime: 30_000,
  });
