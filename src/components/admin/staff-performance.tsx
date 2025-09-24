'use client';

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Users, Star, Euro, Clock, TrendingUp, Info } from 'lucide-react';
import { createBrowserClient } from '@/lib/supabase/browser';
import { formatSwissPrice } from '@/lib/utils/swiss-format';

interface StaffPerformanceData {
  staffId: string;
  firstName: string;
  lastName: string;
  profileImageUrl?: string;
  appointmentsCount: number;
  totalRevenue: number;
  averageRating: number;
  utilizationRate: number; // Percentage of available slots filled
  trend: number; // Week over week change in appointments
  isTopPerformer: boolean;
}

export function StaffPerformance() {
  const [staffPerformance, setStaffPerformance] = useState<StaffPerformanceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const supabase = createBrowserClient();

  useEffect(() => {
    loadStaffPerformance();
  }, []);

  const loadStaffPerformance = async () => {
    try {
      setLoading(true);
      setError(null);

      const now = new Date();
      const oneWeekAgo = new Date(now);
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const twoWeeksAgo = new Date(now);
      twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

      // Get all active staff members
      const { data: staff, error: staffError } = await supabase
        .from('staff')
        .select('*')
        .eq('is_active', true);

      if (staffError) throw staffError;

      if (!staff || staff.length === 0) {
        setStaffPerformance([]);
        return;
      }

      // Get this week's appointments
      const { data: thisWeekAppointments, error: thisWeekError } = await supabase
        .from('appointments')
        .select(`
          id,
          staff_id,
          status,
          services (
            price
          )
        `)
        .gte('start_time', oneWeekAgo.toISOString())
        .eq('status', 'COMPLETED');

      if (thisWeekError) throw thisWeekError;

      // Get last week's appointments for trend
      const { data: lastWeekAppointments, error: lastWeekError } = await supabase
        .from('appointments')
        .select('id, staff_id')
        .gte('start_time', twoWeeksAgo.toISOString())
        .lt('start_time', oneWeekAgo.toISOString())
        .eq('status', 'COMPLETED');

      if (lastWeekError) throw lastWeekError;

      // Calculate performance metrics for each staff member
      const performanceData: StaffPerformanceData[] = [];

      for (const staffMember of staff) {
        const thisWeekAppointmentsForStaff = thisWeekAppointments?.filter(
          apt => apt.staff_id === staffMember.id
        ) || [];

        const lastWeekAppointmentsForStaff = lastWeekAppointments?.filter(
          apt => apt.staff_id === staffMember.id
        ) || [];

        const appointmentsCount = thisWeekAppointmentsForStaff.length;
        const totalRevenue = thisWeekAppointmentsForStaff.reduce(
          (sum, apt) => sum + (apt.services?.price || 0), 0
        );

        // Calculate trend
        const lastWeekCount = lastWeekAppointmentsForStaff.length;
        const trend = lastWeekCount > 0
          ? Math.round(((appointmentsCount - lastWeekCount) / lastWeekCount) * 100)
          : appointmentsCount > 0 ? 100 : 0;

        // Mock data for ratings and utilization (in real app, these would come from database)
        const averageRating = Math.random() * 2 + 3; // 3.0 to 5.0
        const utilizationRate = Math.min(95, Math.max(20, appointmentsCount * 15)); // Mock calculation

        performanceData.push({
          staffId: staffMember.id,
          firstName: staffMember.first_name,
          lastName: staffMember.last_name,
          profileImageUrl: staffMember.profile_image_url,
          appointmentsCount,
          totalRevenue,
          averageRating,
          utilizationRate,
          trend,
          isTopPerformer: false, // Will be set later
        });
      }

      // Sort by appointments count and mark top performers
      performanceData.sort((a, b) => b.appointmentsCount - a.appointmentsCount);

      // Mark top 30% as top performers
      const topPerformerCount = Math.ceil(performanceData.length * 0.3);
      for (let i = 0; i < topPerformerCount; i++) {
        performanceData[i].isTopPerformer = true;
      }

      setStaffPerformance(performanceData);
    } catch (err) {
      console.error('Error loading staff performance:', err);
      setError('Fehler beim Laden der Mitarbeiter-Performance');
    } finally {
      setLoading(false);
    }
  };

  const getTrendBadge = (trend: number) => {
    if (trend > 0) {
      return (
        <Badge variant="outline" className="text-green-600 border-green-200 text-xs">
          <TrendingUp className="h-2 w-2 mr-1" />
          +{trend}%
        </Badge>
      );
    } else if (trend < 0) {
      return (
        <Badge variant="outline" className="text-red-600 border-red-200 text-xs">
          <TrendingUp className="h-2 w-2 mr-1 rotate-180" />
          {trend}%
        </Badge>
      );
    } else {
      return (
        <Badge variant="outline" className="text-gray-600 text-xs">
          =
        </Badge>
      );
    }
  };

  const getRatingStars = (rating: number) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;

    return (
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            className={`h-2.5 w-2.5 ${
              i < fullStars
                ? 'text-yellow-400 fill-current'
                : i === fullStars && hasHalfStar
                ? 'text-yellow-400 fill-current opacity-50'
                : 'text-gray-300'
            }`}
          />
        ))}
        <span className="text-xs text-muted-foreground ml-1">
          {rating.toFixed(1)}
        </span>
      </div>
    );
  };

  const getUtilizationColor = (rate: number) => {
    if (rate >= 80) return 'text-green-600';
    if (rate >= 60) return 'text-orange-600';
    return 'text-red-600';
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between p-3 border rounded">
            <div className="flex items-center space-x-3">
              <div className="h-8 w-8 rounded-full bg-muted animate-pulse" />
              <div className="h-4 w-20 bg-muted animate-pulse rounded" />
            </div>
            <div className="h-4 w-16 bg-muted animate-pulse rounded" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <Info className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (staffPerformance.length === 0) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Keine Mitarbeiter-Daten verfügbar.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {staffPerformance.map((staff, index) => (
        <div
          key={staff.staffId}
          className={`p-3 border rounded-lg ${
            staff.isTopPerformer ? 'border-yellow-200 bg-yellow-50/50' : ''
          }`}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-3">
              <div className="relative">
                <Avatar className="h-8 w-8">
                  <AvatarImage src={staff.profileImageUrl} />
                  <AvatarFallback className="text-xs">
                    {staff.firstName[0]}{staff.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                {staff.isTopPerformer && (
                  <div className="absolute -top-1 -right-1">
                    <Star className="h-3 w-3 text-yellow-500 fill-current" />
                  </div>
                )}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">
                    {staff.firstName} {staff.lastName}
                  </span>
                  {staff.isTopPerformer && (
                    <Badge variant="secondary" className="text-xs">
                      Top
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {getRatingStars(staff.averageRating)}
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm font-semibold">{staff.appointmentsCount}</div>
              <div className="text-xs text-muted-foreground">Termine</div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span>Auslastung:</span>
              <span className={`font-medium ${getUtilizationColor(staff.utilizationRate)}`}>
                {staff.utilizationRate}%
              </span>
            </div>
            <Progress value={staff.utilizationRate} className="h-1.5" />
          </div>

          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Euro className="h-3 w-3" />
                {formatSwissPrice(staff.totalRevenue)}
              </span>
              {staff.appointmentsCount > 0 && (
                <span>
                  ⌀ {formatSwissPrice(staff.totalRevenue / staff.appointmentsCount)}
                </span>
              )}
            </div>
            {getTrendBadge(staff.trend)}
          </div>
        </div>
      ))}

      <div className="pt-2 border-t text-xs text-muted-foreground">
        Performance der letzten 7 Tage. Top-Performer basierend auf Terminen.
      </div>
    </div>
  );
}