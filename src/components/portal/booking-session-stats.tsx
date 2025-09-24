'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Clock, CheckCircle, AlertTriangle } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';

interface SessionStatsData {
  activeSessionsCount: number;
  completedSessionsCount: number;
  abandonedSessionsCount: number;
  averageCompletionRate: number;
}

export function BookingSessionStats() {
  const [stats, setStats] = useState<SessionStatsData>({
    activeSessionsCount: 0,
    completedSessionsCount: 0,
    abandonedSessionsCount: 0,
    averageCompletionRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user]);

  const loadStats = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get all booking sessions for the user
      const { data: sessions, error } = await supabase
        .from('booking_sessions')
        .select('id, status, created_at, updated_at')
        .eq('customer_id', user.id);

      if (error) throw error;

      const now = new Date();
      const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Count active sessions (in progress and less than 24 hours old)
      const activeSessionsCount = sessions?.filter(session =>
        session.status === 'IN_PROGRESS' &&
        new Date(session.updated_at) > oneDayAgo
      ).length || 0;

      // Count completed sessions
      const completedSessionsCount = sessions?.filter(session =>
        session.status === 'COMPLETED'
      ).length || 0;

      // Count abandoned/expired sessions
      const abandonedSessionsCount = sessions?.filter(session =>
        ['ABANDONED', 'EXPIRED'].includes(session.status)
      ).length || 0;

      // Calculate completion rate
      const totalNonActiveSessions = completedSessionsCount + abandonedSessionsCount;
      const averageCompletionRate = totalNonActiveSessions > 0
        ? Math.round((completedSessionsCount / totalNonActiveSessions) * 100)
        : 0;

      setStats({
        activeSessionsCount,
        completedSessionsCount,
        abandonedSessionsCount,
        averageCompletionRate,
      });

    } catch (error) {
      console.error('Error loading session stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Card key={i}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
              <div className="h-4 w-4 bg-muted animate-pulse rounded" />
            </CardHeader>
            <CardContent>
              <div className="h-8 w-12 bg-muted animate-pulse rounded mb-1" />
              <div className="h-3 w-24 bg-muted animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Aktive Sessions
          </CardTitle>
          <Clock className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.activeSessionsCount}</div>
          <p className="text-xs text-muted-foreground">
            Können fortgesetzt werden
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Abgeschlossene Sessions
          </CardTitle>
          <CheckCircle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.completedSessionsCount}</div>
          <p className="text-xs text-muted-foreground">
            Erfolgreiche Buchungen
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">
            Erfolgsrate
          </CardTitle>
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">{stats.averageCompletionRate}%</div>
          <p className="text-xs text-muted-foreground">
            Von allen gestarteten Buchungen
          </p>
        </CardContent>
      </Card>
    </div>
  );
}