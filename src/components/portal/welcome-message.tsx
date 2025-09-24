'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Crown, Calendar, Star } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { useAuth } from '@/components/providers/auth-provider';

interface CustomerStats {
  totalVisits: number;
  memberSince: string;
  loyaltyLevel: 'bronze' | 'silver' | 'gold' | 'platinum';
  upcomingAppointments: number;
}

export function WelcomeMessage() {
  const [customerStats, setCustomerStats] = useState<CustomerStats>({
    totalVisits: 0,
    memberSince: '',
    loyaltyLevel: 'bronze',
    upcomingAppointments: 0,
  });
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const supabase = createBrowserClient();

  useEffect(() => {
    if (user) {
      loadCustomerStats();
    }
  }, [user]);

  const loadCustomerStats = async () => {
    if (!user) return;

    try {
      setLoading(true);

      // Get customer profile
      const { data: customer } = await supabase
        .from('customers')
        .select('created_at')
        .eq('user_id', user.id)
        .single();

      // Get appointment statistics
      const { data: appointments, error: appointmentsError } = await supabase
        .from('appointments')
        .select('id, status, start_time, services(price)')
        .eq('customer_id', user.id);

      if (appointmentsError) throw appointmentsError;

      const completedVisits = appointments?.filter(apt => apt.status === 'COMPLETED') || [];
      const totalVisits = completedVisits.length;

      const upcomingAppointments = appointments?.filter(apt =>
        ['PENDING', 'CONFIRMED'].includes(apt.status) &&
        new Date(apt.start_time) > new Date()
      ).length || 0;

      // Calculate total spending for loyalty level
      const totalSpent = completedVisits.reduce((sum, apt) =>
        sum + (apt.services?.price || 0), 0
      );

      // Determine loyalty level based on spending
      let loyaltyLevel: CustomerStats['loyaltyLevel'] = 'bronze';
      if (totalSpent >= 2000) loyaltyLevel = 'platinum';
      else if (totalSpent >= 1000) loyaltyLevel = 'gold';
      else if (totalSpent >= 500) loyaltyLevel = 'silver';

      setCustomerStats({
        totalVisits,
        memberSince: customer?.created_at || '',
        loyaltyLevel,
        upcomingAppointments,
      });

    } catch (error) {
      console.error('Error loading customer stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const getLoyaltyBadge = (level: CustomerStats['loyaltyLevel']) => {
    const config = {
      bronze: { variant: 'secondary' as const, label: 'Bronze', icon: Star, color: 'text-amber-600' },
      silver: { variant: 'secondary' as const, label: 'Silber', icon: Star, color: 'text-gray-500' },
      gold: { variant: 'default' as const, label: 'Gold', icon: Crown, color: 'text-yellow-500' },
      platinum: { variant: 'default' as const, label: 'Platin', icon: Crown, color: 'text-purple-600' },
    };

    const { variant, label, icon: Icon, color } = config[level];

    return (
      <Badge variant={variant} className="flex items-center gap-1">
        <Icon className={`h-3 w-3 ${color}`} />
        {label} Mitglied
      </Badge>
    );
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Guten Morgen';
    if (hour < 17) return 'Guten Tag';
    return 'Guten Abend';
  };

  const getMemberSinceText = (dateString: string) => {
    if (!dateString) return 'Neues Mitglied';

    const memberSince = new Date(dateString);
    const now = new Date();
    const monthsDiff = (now.getFullYear() - memberSince.getFullYear()) * 12 +
                      (now.getMonth() - memberSince.getMonth());

    if (monthsDiff < 1) return 'Neues Mitglied';
    if (monthsDiff < 12) return `${monthsDiff} Monate dabei`;

    const years = Math.floor(monthsDiff / 12);
    return `${years} Jahr${years > 1 ? 'e' : ''} dabei`;
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6">
          <div className="flex items-center space-x-4">
            <div className="h-12 w-12 rounded-full bg-muted animate-pulse" />
            <div className="space-y-2">
              <div className="h-6 w-48 bg-muted animate-pulse rounded" />
              <div className="h-4 w-64 bg-muted animate-pulse rounded" />
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="bg-gradient-to-r from-primary/5 via-background to-secondary/5">
      <CardContent className="p-6">
        <div className="flex items-center space-x-4">
          <Avatar className="h-12 w-12">
            <AvatarImage src={user?.user_metadata?.avatar_url} />
            <AvatarFallback>
              {user?.user_metadata?.full_name?.[0]?.toUpperCase() ||
               user?.email?.[0]?.toUpperCase() || 'K'}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1">
            <div className="flex items-center gap-3 mb-1">
              <h2 className="text-xl font-semibold">
                {getGreeting()}, {user?.user_metadata?.full_name?.split(' ')[0] || 'Kunde'}!
              </h2>
              {getLoyaltyBadge(customerStats.loyaltyLevel)}
            </div>

            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {getMemberSinceText(customerStats.memberSince)}
              </span>

              <span>•</span>

              <span>
                {customerStats.totalVisits} Besuche
              </span>

              {customerStats.upcomingAppointments > 0 && (
                <>
                  <span>•</span>
                  <span className="text-primary font-medium">
                    {customerStats.upcomingAppointments} kommende Termine
                  </span>
                </>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}