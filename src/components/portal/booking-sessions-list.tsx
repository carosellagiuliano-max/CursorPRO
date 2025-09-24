'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Calendar,
  Clock,
  CreditCard,
  Play,
  Trash2,
  Info,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User
} from 'lucide-react';
import { formatSwissDateTime, formatSwissPrice } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';
import type { Database } from '@/lib/types/database';

type BookingSession = Database['public']['Tables']['booking_sessions']['Row'] & {
  services?: Database['public']['Tables']['services']['Row'];
  staff?: Database['public']['Tables']['staff']['Row'];
};

interface BookingSessionsListProps {
  type: 'active' | 'completed' | 'all';
  limit?: number;
}

export function BookingSessionsList({ type, limit }: BookingSessionsListProps) {
  const [sessions, setSessions] = useState<BookingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadSessions();
    }
  }, [user, type, limit]);

  const loadSessions = async () => {
    if (!user) return;

    try {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('booking_sessions')
        .select(`
          *,
          services (
            id,
            name,
            price,
            duration
          ),
          staff (
            id,
            first_name,
            last_name
          )
        `)
        .eq('customer_id', user.id);

      // Filter by type
      if (type === 'active') {
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        query = query
          .eq('status', 'IN_PROGRESS')
          .gte('updated_at', oneDayAgo)
          .order('updated_at', { ascending: false });
      } else if (type === 'completed') {
        query = query
          .in('status', ['COMPLETED', 'ABANDONED', 'EXPIRED'])
          .order('updated_at', { ascending: false });
      } else {
        query = query.order('updated_at', { ascending: false });
      }

      if (limit) {
        query = query.limit(limit);
      }

      const { data, error } = await query;

      if (error) throw error;

      setSessions(data || []);
    } catch (err) {
      console.error('Error loading booking sessions:', err);
      setError('Fehler beim Laden der Buchungssitzungen');
    } finally {
      setLoading(false);
    }
  };

  const resumeSession = async (sessionId: string) => {
    try {
      // Update session as resumed
      const { error } = await supabase
        .from('booking_sessions')
        .update({
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (error) throw error;

      // Redirect to booking with session ID
      window.location.href = `/booking?resume=${sessionId}`;
    } catch (error) {
      console.error('Error resuming session:', error);
      setError('Fehler beim Fortsetzen der Buchung');
    }
  };

  const deleteSession = async (sessionId: string) => {
    if (!confirm('Möchten Sie diese Buchungssitzung wirklich löschen?')) {
      return;
    }

    try {
      const { error } = await supabase
        .from('booking_sessions')
        .update({
          status: 'ABANDONED',
          updated_at: new Date().toISOString()
        })
        .eq('id', sessionId);

      if (error) throw error;

      // Reload sessions
      await loadSessions();
    } catch (error) {
      console.error('Error deleting session:', error);
      setError('Fehler beim Löschen der Sitzung');
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      IN_PROGRESS: {
        variant: 'default' as const,
        icon: Clock,
        label: 'In Bearbeitung',
        color: 'text-blue-600'
      },
      COMPLETED: {
        variant: 'default' as const,
        icon: CheckCircle,
        label: 'Abgeschlossen',
        color: 'text-green-600'
      },
      ABANDONED: {
        variant: 'secondary' as const,
        icon: XCircle,
        label: 'Abgebrochen',
        color: 'text-gray-600'
      },
      EXPIRED: {
        variant: 'destructive' as const,
        icon: AlertTriangle,
        label: 'Abgelaufen',
        color: 'text-red-600'
      },
    };

    const config = statusConfig[status as keyof typeof statusConfig];
    if (!config) return <Badge variant="outline">{status}</Badge>;

    const Icon = config.icon;

    return (
      <Badge variant={config.variant} className="flex items-center gap-1">
        <Icon className={`h-3 w-3 ${config.color}`} />
        {config.label}
      </Badge>
    );
  };

  const getStepLabel = (step: string) => {
    const steps = {
      SERVICE_SELECTION: 'Service-Auswahl',
      STAFF_SELECTION: 'Mitarbeiter-Auswahl',
      TIME_SELECTION: 'Terminwahl',
      PAYMENT: 'Zahlung',
    };

    return steps[step as keyof typeof steps] || step;
  };

  const getProgressPercentage = (step: string) => {
    const stepOrder = {
      SERVICE_SELECTION: 25,
      STAFF_SELECTION: 50,
      TIME_SELECTION: 75,
      PAYMENT: 100,
    };

    return stepOrder[step as keyof typeof stepOrder] || 0;
  };

  if (loading) {
    return <div className="text-center py-4">Lade Buchungssitzungen...</div>;
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (sessions.length === 0) {
    const emptyMessage = {
      active: 'Sie haben keine aktiven Buchungssitzungen.',
      completed: 'Sie haben noch keine abgeschlossenen Buchungssitzungen.',
      all: 'Sie haben noch keine Buchungssitzungen.'
    };

    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          {emptyMessage[type]}
          {type === 'active' && (
            <span>
              {' '}
              <Button variant="link" className="p-0 h-auto" asChild>
                <a href="/booking">Jetzt neue Buchung starten</a>
              </Button>
            </span>
          )}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {sessions.map((session) => (
        <Card key={session.id} className="hover:shadow-md transition-shadow">
          <CardContent className="p-4">
            <div className="flex justify-between items-start mb-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold">
                    Buchung #{session.id.slice(0, 8)}
                  </h3>
                  {getStatusBadge(session.status)}
                </div>
                <p className="text-sm text-muted-foreground">
                  Aktueller Schritt: {getStepLabel(session.current_step)}
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">
                  Zuletzt bearbeitet
                </p>
                <p className="text-sm font-medium">
                  {formatSwissDateTime(new Date(session.updated_at))}
                </p>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mb-4">
              <div className="flex justify-between text-xs text-muted-foreground mb-1">
                <span>Fortschritt</span>
                <span>{getProgressPercentage(session.current_step)}%</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all duration-300"
                  style={{ width: `${getProgressPercentage(session.current_step)}%` }}
                />
              </div>
            </div>

            {/* Session Details */}
            <div className="grid gap-3 md:grid-cols-2 mb-4">
              <div className="space-y-2 text-sm">
                {session.services && (
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-primary" />
                    <span className="font-medium">Service:</span>
                    {session.services.name}
                  </div>
                )}

                {session.staff && (
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-primary" />
                    <span className="font-medium">Mitarbeiter:</span>
                    {session.staff.first_name} {session.staff.last_name}
                  </div>
                )}

                {session.selected_time && (
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-primary" />
                    <span className="font-medium">Termin:</span>
                    {formatSwissDateTime(new Date(session.selected_time))}
                  </div>
                )}
              </div>

              <div className="space-y-2 text-sm">
                {session.total_price && (
                  <div className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-primary" />
                    <span className="font-medium">Preis:</span>
                    {formatSwissPrice(session.total_price)}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" />
                  <span className="font-medium">Erstellt:</span>
                  {formatSwissDateTime(new Date(session.created_at), 'date')}
                </div>
              </div>
            </div>

            {/* Session Data Preview */}
            {session.session_data && Object.keys(session.session_data).length > 0 && (
              <div className="mb-4 p-3 bg-muted/50 rounded-md">
                <p className="text-xs text-muted-foreground mb-2">Gespeicherte Daten:</p>
                <div className="text-xs space-y-1">
                  {Object.entries(session.session_data as any).map(([key, value]) => (
                    <div key={key} className="flex justify-between">
                      <span className="capitalize">{key.replace('_', ' ')}:</span>
                      <span className="font-mono">
                        {typeof value === 'object' ? JSON.stringify(value).slice(0, 30) + '...' : String(value).slice(0, 30)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 pt-3 border-t">
              {session.status === 'IN_PROGRESS' && (
                <>
                  <Button
                    size="sm"
                    onClick={() => resumeSession(session.id)}
                    className="flex-1"
                  >
                    <Play className="mr-2 h-4 w-4" />
                    Fortsetzen
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteSession(session.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </>
              )}

              {session.status === 'COMPLETED' && (
                <Button variant="outline" size="sm" asChild>
                  <a href="/booking">
                    <Calendar className="mr-2 h-4 w-4" />
                    Erneut buchen
                  </a>
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}