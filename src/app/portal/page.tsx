'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Calendar,
  Clock,
  CreditCard,
  User,
  Phone,
  Mail,
  Plus,
  History,
  Settings,
  Star,
  MapPin
} from 'lucide-react';

import { createBrowserClient } from '@/lib/supabase/client';
import { SwissTimeUtils } from '@/lib/utils/time';
import { useToast } from '@/hooks/use-toast';

interface CustomerBooking {
  id: string;
  status: 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
  start_time: string;
  end_time: string;
  total_price: number;
  payment_status: string;
  payment_provider: string;
  created_at: string;
  services: {
    name: string;
    duration_minutes: number;
    price: number;
  };
  staff_members: {
    first_name: string;
    last_name: string;
    profile_image_url?: string;
  };
}

export default function CustomerPortalPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [user, setUser] = useState<any>(null);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalBookings: 0,
    completedBookings: 0,
    upcomingBookings: 0,
    totalSpent: 0
  });

  useEffect(() => {
    checkAuthAndLoadData();
  }, []);

  const checkAuthAndLoadData = async () => {
    try {
      const supabase = createBrowserClient();

      // Check authentication
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        router.push('/auth/login?redirect=/portal');
        return;
      }

      setUser(session.user);

      // Load customer bookings
      await loadBookings(session.user.email!);

    } catch (error) {
      console.error('Failed to load portal data:', error);
      toast.error({
        title: 'Fehler beim Laden',
        description: 'Die Portaldaten konnten nicht geladen werden.'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadBookings = async (customerEmail: string) => {
    const supabase = createBrowserClient();

    const { data: bookingsData, error } = await supabase
      .from('bookings')
      .select(`
        id,
        status,
        start_time,
        end_time,
        total_price,
        payment_status,
        payment_provider,
        created_at,
        services(
          name,
          duration_minutes,
          price
        ),
        staff_members(
          first_name,
          last_name,
          profile_image_url
        )
      `)
      .eq('customer_email', customerEmail)
      .order('start_time', { ascending: false });

    if (error) {
      console.error('Failed to load bookings:', error);
      return;
    }

    const loadedBookings = bookingsData as CustomerBooking[];
    setBookings(loadedBookings);

    // Calculate stats
    const now = new Date();
    const completed = loadedBookings.filter(b => b.status === 'COMPLETED').length;
    const upcoming = loadedBookings.filter(b =>
      b.status === 'CONFIRMED' && new Date(b.start_time) > now
    ).length;
    const totalSpent = loadedBookings
      .filter(b => b.status === 'COMPLETED')
      .reduce((sum, b) => sum + b.total_price, 0);

    setStats({
      totalBookings: loadedBookings.length,
      completedBookings: completed,
      upcomingBookings: upcoming,
      totalSpent
    });
  };

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      PENDING: { variant: 'pending', label: 'Ausstehend' },
      CONFIRMED: { variant: 'success', label: 'Bestätigt' },
      COMPLETED: { variant: 'secondary', label: 'Abgeschlossen' },
      CANCELLED: { variant: 'destructive', label: 'Storniert' }
    } as const;

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  const getPaymentStatusBadge = (status: string) => {
    const statusConfig = {
      PAID: { variant: 'success', label: 'Bezahlt' },
      PENDING: { variant: 'warning', label: 'Ausstehend' },
      FAILED: { variant: 'destructive', label: 'Fehlgeschlagen' },
      REFUNDED: { variant: 'secondary', label: 'Erstattet' }
    } as const;

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.PENDING;
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  const upcomingBookings = bookings.filter(b =>
    b.status === 'CONFIRMED' && new Date(b.start_time) > new Date()
  ).slice(0, 3);

  const recentBookings = bookings.slice(0, 5);

  if (loading) {
    return (
      <div className="container mx-auto py-8 space-y-8">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96" />
        </div>

        <div className="grid gap-6 md:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {[...Array(2)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <Skeleton className="h-6 w-48" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-32 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Willkommen zurück!</h1>
          <p className="text-muted-foreground">
            Verwalten Sie Ihre Termine und schauen Sie Ihre Buchungshistorie ein.
          </p>
        </div>
        <Button asChild>
          <Link href="/booking">
            <Plus className="h-4 w-4 mr-2" />
            Neuer Termin
          </Link>
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid gap-6 md:grid-cols-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Kommende Termine</p>
                <p className="text-2xl font-bold text-primary">{stats.upcomingBookings}</p>
              </div>
              <Calendar className="h-8 w-8 text-primary" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Gesamte Termine</p>
                <p className="text-2xl font-bold">{stats.totalBookings}</p>
              </div>
              <History className="h-8 w-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Abgeschlossen</p>
                <p className="text-2xl font-bold">{stats.completedBookings}</p>
              </div>
              <Star className="h-8 w-8 text-yellow-500" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total ausgegeben</p>
                <p className="text-2xl font-bold">{SwissTimeUtils.formatCHF(stats.totalSpent)}</p>
              </div>
              <CreditCard className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upcoming Appointments */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Kommende Termine
            </CardTitle>
            <CardDescription>
              Ihre nächsten bestätigten Termine
            </CardDescription>
          </CardHeader>
          <CardContent>
            {upcomingBookings.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-semibold mb-2">Keine kommenden Termine</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Buchen Sie Ihren nächsten Termin!
                </p>
                <Button asChild>
                  <Link href="/booking">Termin buchen</Link>
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {upcomingBookings.map((booking) => (
                  <div key={booking.id} className="flex items-center space-x-4 p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-semibold">{booking.services.name}</h4>
                        {getStatusBadge(booking.status)}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Clock className="h-4 w-4" />
                          {SwissTimeUtils.formatDateTime(new Date(booking.start_time))}
                        </span>
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {booking.staff_members.first_name} {booking.staff_members.last_name}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold">{SwissTimeUtils.formatCHF(booking.total_price)}</p>
                      {getPaymentStatusBadge(booking.payment_status)}
                    </div>
                  </div>
                ))}

                {upcomingBookings.length > 0 && (
                  <div className="text-center pt-4">
                    <Button variant="outline" asChild>
                      <Link href="/portal/appointments">Alle Termine anzeigen</Link>
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Bookings History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <History className="h-5 w-5" />
              Letzte Termine
            </CardTitle>
            <CardDescription>
              Ihre kürzlich gebuchten Termine
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentBookings.length === 0 ? (
              <div className="text-center py-8">
                <History className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="font-semibold mb-2">Noch keine Termine</h3>
                <p className="text-sm text-muted-foreground">
                  Ihre Buchungshistorie wird hier angezeigt.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {recentBookings.map((booking) => (
                  <div key={booking.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div>
                        <h4 className="font-semibold">{booking.services.name}</h4>
                        <p className="text-sm text-muted-foreground">
                          {SwissTimeUtils.formatRelativeDate(new Date(booking.start_time))} •
                          {booking.staff_members.first_name} {booking.staff_members.last_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {getStatusBadge(booking.status)}
                      <span className="text-sm font-medium">
                        {SwissTimeUtils.formatCHF(booking.total_price)}
                      </span>
                    </div>
                  </div>
                ))}

                <div className="text-center pt-4">
                  <Button variant="outline" asChild>
                    <Link href="/portal/history">Vollständige Historie</Link>
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Schnellaktionen</CardTitle>
          <CardDescription>
            Häufig verwendete Funktionen
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <Button variant="outline" className="h-auto p-6" asChild>
              <Link href="/booking">
                <div className="text-center">
                  <Plus className="h-8 w-8 mx-auto mb-2" />
                  <h3 className="font-semibold">Neuer Termin</h3>
                  <p className="text-sm text-muted-foreground">Buchen Sie einen neuen Salon-Termin</p>
                </div>
              </Link>
            </Button>

            <Button variant="outline" className="h-auto p-6" asChild>
              <Link href="/portal/profile">
                <div className="text-center">
                  <Settings className="h-8 w-8 mx-auto mb-2" />
                  <h3 className="font-semibold">Profil bearbeiten</h3>
                  <p className="text-sm text-muted-foreground">Kontaktdaten aktualisieren</p>
                </div>
              </Link>
            </Button>

            <Button variant="outline" className="h-auto p-6" asChild>
              <Link href="/contact">
                <div className="text-center">
                  <Phone className="h-8 w-8 mx-auto mb-2" />
                  <h3 className="font-semibold">Kontakt</h3>
                  <p className="text-sm text-muted-foreground">Fragen oder Terminänderungen</p>
                </div>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}