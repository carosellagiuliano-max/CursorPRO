'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Bell,
  AlertTriangle,
  CheckCircle,
  Clock,
  CreditCard,
  Users,
  Calendar,
  Settings
} from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';

interface SystemAlert {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  timestamp: Date;
  isRead: boolean;
  action?: {
    label: string;
    url: string;
  };
}

export function SystemAlerts() {
  const [alerts, setAlerts] = useState<SystemAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadSystemAlerts();

    // Refresh alerts every 5 minutes
    const interval = setInterval(loadSystemAlerts, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const loadSystemAlerts = async () => {
    try {
      setLoading(true);

      // Generate system alerts based on real data
      const alerts: SystemAlert[] = [];
      const now = new Date();

      // Check for upcoming appointments without confirmation
      const { data: pendingAppointments } = await supabase
        .from('appointments')
        .select('id, start_time')
        .eq('status', 'PENDING')
        .gte('start_time', now.toISOString())
        .lte('start_time', new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString());

      if (pendingAppointments && pendingAppointments.length > 0) {
        alerts.push({
          id: 'pending-appointments',
          type: 'warning',
          title: 'Unbestätigte Termine',
          message: `${pendingAppointments.length} Termine warten auf Bestätigung`,
          timestamp: now,
          isRead: false,
          action: {
            label: 'Termine anzeigen',
            url: '/admin/appointments?status=pending'
          }
        });
      }

      // Check for failed payments
      const { data: failedPayments } = await supabase
        .from('appointments')
        .select('id')
        .eq('payment_status', 'FAILED')
        .gte('created_at', new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString());

      if (failedPayments && failedPayments.length > 0) {
        alerts.push({
          id: 'failed-payments',
          type: 'error',
          title: 'Fehlgeschlagene Zahlungen',
          message: `${failedPayments.length} Zahlungen in den letzten 24h fehlgeschlagen`,
          timestamp: now,
          isRead: false,
          action: {
            label: 'Zahlungen prüfen',
            url: '/admin/payments?status=failed'
          }
        });
      }

      // Check for low staff availability
      const { data: staff } = await supabase
        .from('staff')
        .select('id')
        .eq('is_active', true);

      if (staff && staff.length < 3) {
        alerts.push({
          id: 'low-staff',
          type: 'warning',
          title: 'Wenige aktive Mitarbeiter',
          message: `Nur ${staff.length} aktive Mitarbeiter verfügbar`,
          timestamp: now,
          isRead: false,
          action: {
            label: 'Personal verwalten',
            url: '/admin/staff'
          }
        });
      }

      // Check for overdue appointments
      const { data: overdueAppointments } = await supabase
        .from('appointments')
        .select('id')
        .lt('start_time', now.toISOString())
        .eq('status', 'CONFIRMED');

      if (overdueAppointments && overdueAppointments.length > 0) {
        alerts.push({
          id: 'overdue-appointments',
          type: 'warning',
          title: 'Überfällige Termine',
          message: `${overdueAppointments.length} Termine sollten als abgeschlossen markiert werden`,
          timestamp: now,
          isRead: false,
          action: {
            label: 'Termine aktualisieren',
            url: '/admin/appointments?status=overdue'
          }
        });
      }

      // System health checks
      const systemHealthAlerts = await checkSystemHealth();
      alerts.push(...systemHealthAlerts);

      // Sort alerts by priority and timestamp
      alerts.sort((a, b) => {
        const priorityOrder = { error: 0, warning: 1, info: 2, success: 3 };
        const priorityDiff = priorityOrder[a.type] - priorityOrder[b.type];
        if (priorityDiff !== 0) return priorityDiff;
        return b.timestamp.getTime() - a.timestamp.getTime();
      });

      setAlerts(alerts.slice(0, 10)); // Limit to 10 alerts

    } catch (error) {
      console.error('Error loading system alerts:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkSystemHealth = async (): Promise<SystemAlert[]> => {
    const alerts: SystemAlert[] = [];
    const now = new Date();

    // Mock system health checks (in real app, these would be actual health checks)

    // Database connection check
    try {
      const { error } = await supabase.from('services').select('id').limit(1);
      if (error) {
        alerts.push({
          id: 'database-error',
          type: 'error',
          title: 'Datenbankfehler',
          message: 'Verbindung zur Datenbank unterbrochen',
          timestamp: now,
          isRead: false,
          action: {
            label: 'System Status',
            url: '/admin/system-health'
          }
        });
      }
    } catch (error) {
      alerts.push({
        id: 'database-connection',
        type: 'error',
        title: 'Verbindungsfehler',
        message: 'Keine Verbindung zur Datenbank möglich',
        timestamp: now,
        isRead: false
      });
    }

    // Add success message if no critical issues
    if (alerts.length === 0) {
      alerts.push({
        id: 'system-healthy',
        type: 'success',
        title: 'System läuft normal',
        message: 'Alle Services funktionieren einwandfrei',
        timestamp: now,
        isRead: false
      });
    }

    return alerts;
  };

  const markAsRead = (alertId: string) => {
    setAlerts(prev =>
      prev.map(alert =>
        alert.id === alertId ? { ...alert, isRead: true } : alert
      )
    );
  };

  const markAllAsRead = () => {
    setAlerts(prev =>
      prev.map(alert => ({ ...alert, isRead: true }))
    );
  };

  const getAlertIcon = (type: SystemAlert['type']) => {
    switch (type) {
      case 'error':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case 'success':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return <Clock className="h-4 w-4 text-blue-500" />;
    }
  };

  const getAlertCount = () => {
    return alerts.filter(alert => !alert.isRead).length;
  };

  const getTimeAgo = (timestamp: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - timestamp.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Gerade eben';
    if (diffMins < 60) return `vor ${diffMins} Min`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `vor ${diffHours}h`;
    return `vor ${Math.floor(diffHours / 24)}d`;
  };

  const unreadCount = getAlertCount();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="relative">
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <Badge
              variant="destructive"
              className="absolute -top-2 -right-2 h-5 w-5 rounded-full p-0 text-xs flex items-center justify-center"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-80" align="end">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>System-Benachrichtigungen</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-auto p-0 text-xs"
              onClick={markAllAsRead}
            >
              Alle als gelesen markieren
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {loading ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            Lade Benachrichtigungen...
          </div>
        ) : alerts.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            Keine Benachrichtigungen
          </div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {alerts.map((alert) => (
              <DropdownMenuItem
                key={alert.id}
                className={`flex-col items-start p-3 cursor-pointer ${
                  !alert.isRead ? 'bg-muted/50' : ''
                }`}
                onClick={() => markAsRead(alert.id)}
              >
                <div className="flex items-start gap-2 w-full">
                  {getAlertIcon(alert.type)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-sm truncate">
                        {alert.title}
                      </p>
                      {!alert.isRead && (
                        <div className="w-2 h-2 rounded-full bg-primary flex-shrink-0 ml-2" />
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-1 break-words">
                      {alert.message}
                    </p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground">
                        {getTimeAgo(alert.timestamp)}
                      </span>
                      {alert.action && (
                        <a
                          href={alert.action.url}
                          className="text-xs text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {alert.action.label}
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </DropdownMenuItem>
            ))}
          </div>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <a href="/admin/alerts" className="flex items-center gap-2 w-full">
            <Settings className="h-4 w-4" />
            Alle Benachrichtigungen verwalten
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}