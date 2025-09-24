'use client';

import { useEffect, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';

interface NotificationPreferences {
  emailReminders: boolean;
  smsReminders: boolean;
  newsletter: boolean;
  marketing: boolean;
  appointmentConfirmations: boolean;
  cancellationNotifications: boolean;
  promotionalOffers: boolean;
}

export function NotificationSettings() {
  const [preferences, setPreferences] = useState<NotificationPreferences>({
    emailReminders: true,
    smsReminders: true,
    newsletter: false,
    marketing: false,
    appointmentConfirmations: true,
    cancellationNotifications: true,
    promotionalOffers: false,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadPreferences();
    }
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      setLoading(true);

      const { data: customer, error } = await supabase
        .from('customers')
        .select('preferences')
        .eq('user_id', user.id)
        .single();

      if (error && error.code !== 'PGRST116') {
        throw error;
      }

      if (customer?.preferences) {
        setPreferences({
          emailReminders: customer.preferences.email_reminders ?? true,
          smsReminders: customer.preferences.sms_reminders ?? true,
          newsletter: customer.preferences.newsletter ?? false,
          marketing: customer.preferences.marketing ?? false,
          appointmentConfirmations: customer.preferences.appointment_confirmations ?? true,
          cancellationNotifications: customer.preferences.cancellation_notifications ?? true,
          promotionalOffers: customer.preferences.promotional_offers ?? false,
        });
      }

    } catch (error) {
      console.error('Error loading preferences:', error);
      setMessage({ type: 'error', text: 'Fehler beim Laden der Einstellungen' });
    } finally {
      setLoading(false);
    }
  };

  const updatePreference = async (key: keyof NotificationPreferences, value: boolean) => {
    if (!user) return;

    try {
      setSaving(true);
      setMessage(null);

      const newPreferences = { ...preferences, [key]: value };
      setPreferences(newPreferences);

      // Map to database format
      const dbPreferences = {
        email_reminders: newPreferences.emailReminders,
        sms_reminders: newPreferences.smsReminders,
        newsletter: newPreferences.newsletter,
        marketing: newPreferences.marketing,
        appointment_confirmations: newPreferences.appointmentConfirmations,
        cancellation_notifications: newPreferences.cancellationNotifications,
        promotional_offers: newPreferences.promotionalOffers,
      };

      const { error } = await supabase
        .from('customers')
        .upsert({
          user_id: user.id,
          preferences: dbPreferences,
          updated_at: new Date().toISOString(),
        });

      if (error) throw error;

      setMessage({ type: 'success', text: 'Einstellungen gespeichert' });

      // Clear message after 2 seconds
      setTimeout(() => setMessage(null), 2000);

    } catch (error) {
      console.error('Error updating preferences:', error);
      setMessage({ type: 'error', text: 'Fehler beim Speichern' });

      // Revert the change
      setPreferences(prev => ({ ...prev, [key]: !value }));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-4">Lade Einstellungen...</div>;
  }

  const notificationItems = [
    {
      key: 'emailReminders' as const,
      title: 'E-Mail Erinnerungen',
      description: 'Terminbestätigungen und -erinnerungen per E-Mail',
      recommended: true,
    },
    {
      key: 'smsReminders' as const,
      title: 'SMS Erinnerungen',
      description: 'Kurze Terminerinnerungen per SMS',
      recommended: true,
    },
    {
      key: 'appointmentConfirmations' as const,
      title: 'Terminbestätigungen',
      description: 'Bestätigungen nach der Buchung',
      recommended: true,
    },
    {
      key: 'cancellationNotifications' as const,
      title: 'Stornierungsbenachrichtigungen',
      description: 'Information bei Terminabsagen',
      recommended: true,
    },
    {
      key: 'newsletter' as const,
      title: 'Newsletter',
      description: 'Monatliche Updates und Salon-News',
      recommended: false,
    },
    {
      key: 'marketing' as const,
      title: 'Marketing E-Mails',
      description: 'Informationen über neue Services',
      recommended: false,
    },
    {
      key: 'promotionalOffers' as const,
      title: 'Sonderangebote',
      description: 'Rabatte und zeitlich begrenzte Angebote',
      recommended: false,
    },
  ];

  return (
    <div className="space-y-6">
      {message && (
        <Alert variant={message.type === 'error' ? 'destructive' : 'default'}>
          {message.type === 'success' ? (
            <CheckCircle className="h-4 w-4" />
          ) : (
            <AlertTriangle className="h-4 w-4" />
          )}
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}

      <div className="space-y-4">
        {notificationItems.map((item) => (
          <div
            key={item.key}
            className="flex items-center justify-between space-x-2"
          >
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Label
                  htmlFor={item.key}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  {item.title}
                </Label>
                {item.recommended && (
                  <span className="text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">
                    Empfohlen
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {item.description}
              </p>
            </div>
            <Switch
              id={item.key}
              checked={preferences[item.key]}
              onCheckedChange={(checked) => updatePreference(item.key, checked)}
              disabled={saving}
            />
          </div>
        ))}
      </div>

      <div className="pt-4 border-t text-xs text-muted-foreground">
        <p>
          Sie können diese Einstellungen jederzeit ändern. Rechtlich erforderliche
          Benachrichtigungen (z.B. Terminbestätigungen) können nicht deaktiviert werden.
        </p>
      </div>
    </div>
  );
}