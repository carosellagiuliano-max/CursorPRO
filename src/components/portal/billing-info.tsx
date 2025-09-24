'use client';

import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  CreditCard,
  Building,
  MapPin,
  FileText,
  Download,
  ExternalLink,
  Info
} from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';
import { formatSwissPrice, formatSwissDateTime } from '@/lib/utils/swiss-format';

interface BillingData {
  totalSpent: number;
  lastPayment?: {
    amount: number;
    date: string;
    method: 'stripe' | 'sumup';
    status: string;
  };
  upcomingPayments: Array<{
    appointmentId: string;
    amount: number;
    date: string;
    service: string;
  }>;
  invoices: Array<{
    id: string;
    date: string;
    amount: number;
    status: 'paid' | 'pending' | 'failed';
    downloadUrl?: string;
  }>;
}

export function BillingInfo() {
  const [billingData, setBillingData] = useState<BillingData>({
    totalSpent: 0,
    upcomingPayments: [],
    invoices: [],
  });
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadBillingData();
    }
  }, [user]);

  const loadBillingData = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get completed appointments with payments
      const { data: completedAppointments, error: appointmentsError } = await supabase
        .from('appointments')
        .select(`
          id,
          start_time,
          status,
          services (
            name,
            price
          )
        `)
        .eq('customer_id', user.id)
        .eq('status', 'COMPLETED');

      if (appointmentsError) throw appointmentsError;

      // Get upcoming confirmed appointments (potential payments)
      const { data: upcomingAppointments, error: upcomingError } = await supabase
        .from('appointments')
        .select(`
          id,
          start_time,
          services (
            name,
            price
          )
        `)
        .eq('customer_id', user.id)
        .eq('status', 'CONFIRMED')
        .gte('start_time', new Date().toISOString());

      if (upcomingError) throw upcomingError;

      // Calculate total spent
      const totalSpent = completedAppointments?.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0
      ) || 0;

      // Mock last payment (in real app, get from payment_transactions table)
      const lastPayment = completedAppointments && completedAppointments.length > 0
        ? {
            amount: completedAppointments[0].services?.price || 0,
            date: completedAppointments[0].start_time,
            method: 'stripe' as const,
            status: 'paid',
          }
        : undefined;

      // Prepare upcoming payments
      const upcomingPayments = upcomingAppointments?.map(apt => ({
        appointmentId: apt.id,
        amount: apt.services?.price || 0,
        date: apt.start_time,
        service: apt.services?.name || 'Service',
      })) || [];

      // Mock invoices (in real app, generate from payment records)
      const invoices = completedAppointments?.slice(0, 5).map((apt, index) => ({
        id: `INV-${apt.id.slice(0, 8)}`,
        date: apt.start_time,
        amount: apt.services?.price || 0,
        status: 'paid' as const,
        downloadUrl: `/api/invoices/${apt.id}`, // Mock URL
      })) || [];

      setBillingData({
        totalSpent,
        lastPayment,
        upcomingPayments,
        invoices,
      });

    } catch (error) {
      console.error('Error loading billing data:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="text-center py-4">Lade Rechnungsdaten...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Billing Summary */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" />
          <span className="font-medium">Gesamt ausgegeben:</span>
          <span className="text-lg font-bold">
            {formatSwissPrice(billingData.totalSpent)}
          </span>
        </div>

        {billingData.lastPayment && (
          <div className="text-sm text-muted-foreground">
            Letzte Zahlung: {formatSwissPrice(billingData.lastPayment.amount)} am{' '}
            {formatSwissDateTime(new Date(billingData.lastPayment.date), 'date')}
          </div>
        )}
      </div>

      {/* Upcoming Payments */}
      {billingData.upcomingPayments.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium flex items-center gap-2">
            <Building className="h-4 w-4" />
            Ausstehende Zahlungen
          </h4>
          <div className="space-y-2">
            {billingData.upcomingPayments.map((payment) => (
              <div
                key={payment.appointmentId}
                className="flex justify-between items-center p-3 border rounded-lg"
              >
                <div>
                  <p className="font-medium">{payment.service}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatSwissDateTime(new Date(payment.date))}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">
                    {formatSwissPrice(payment.amount)}
                  </p>
                  <Badge variant="secondary">Bestätigt</Badge>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recent Invoices */}
      {billingData.invoices.length > 0 && (
        <div className="space-y-3">
          <h4 className="font-medium flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Rechnungen
          </h4>
          <div className="space-y-2">
            {billingData.invoices.map((invoice) => (
              <div
                key={invoice.id}
                className="flex justify-between items-center p-3 border rounded-lg"
              >
                <div>
                  <p className="font-medium">{invoice.id}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatSwissDateTime(new Date(invoice.date), 'date')}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-medium">
                      {formatSwissPrice(invoice.amount)}
                    </p>
                    <Badge
                      variant={invoice.status === 'paid' ? 'default' : 'destructive'}
                    >
                      {invoice.status === 'paid' ? 'Bezahlt' : 'Offen'}
                    </Badge>
                  </div>
                  {invoice.downloadUrl && (
                    <Button variant="ghost" size="sm" asChild>
                      <a
                        href={invoice.downloadUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Payment Info */}
      <div className="space-y-3">
        <h4 className="font-medium flex items-center gap-2">
          <MapPin className="h-4 w-4" />
          Zahlungsinformationen
        </h4>

        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            <div className="space-y-2">
              <p><strong>Zahlungsmethoden:</strong></p>
              <ul className="text-sm list-disc list-inside space-y-1">
                <li>Online: Kreditkarte, Debitkarte (via Stripe)</li>
                <li>Vor Ort: Karte, Bar, TWINT (via SumUp)</li>
                <li>Rechnung: Auf Anfrage für Firmenkunden</li>
              </ul>
              <p className="text-sm">
                Alle Preise verstehen sich inklusive 7.7% MwSt.
              </p>
            </div>
          </AlertDescription>
        </Alert>

        <div className="pt-2">
          <Button variant="outline" size="sm" asChild>
            <a href="/contact">
              <ExternalLink className="mr-2 h-4 w-4" />
              Rechnungsfragen klären
            </a>
          </Button>
        </div>
      </div>

      {/* Company Information */}
      <div className="pt-4 border-t text-xs text-muted-foreground">
        <p><strong>Salon Excellence GmbH</strong></p>
        <p>Bahnhofstrasse 123, 8001 Zürich</p>
        <p>CHE-123.456.789 MWST</p>
        <p>+41 44 123 45 67 • info@salon-excellence.ch</p>
      </div>
    </div>
  );
}