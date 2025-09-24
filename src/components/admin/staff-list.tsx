'use client';

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import {
  User,
  Mail,
  Phone,
  Calendar,
  Clock,
  MoreVertical,
  Edit,
  UserMinus,
  UserPlus,
  Settings,
  Star,
  MapPin,
  AlertTriangle,
  Info
} from 'lucide-react';
import { formatSwissDateTime, formatSwissPhone } from '@/lib/utils/swiss-format';
import { createBrowserClient } from '@/lib/supabase/browser';
import type { Database } from '@/lib/types/database';

type StaffMember = Database['public']['Tables']['staff']['Row'] & {
  staff_availability?: Database['public']['Tables']['staff_availability']['Row'][];
  _count?: {
    appointments: number;
  };
};

export function StaffList() {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const supabase = createBrowserClient();

  useEffect(() => {
    loadStaff();
  }, []);

  const loadStaff = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error } = await supabase
        .from('staff')
        .select(`
          *,
          staff_availability (
            id,
            day_of_week,
            start_time,
            end_time
          )
        `)
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Get appointment counts for each staff member
      const staffWithCounts = await Promise.all(
        (data || []).map(async (staffMember) => {
          const { count } = await supabase
            .from('appointments')
            .select('*', { count: 'exact', head: true })
            .eq('staff_id', staffMember.id)
            .eq('status', 'COMPLETED');

          return {
            ...staffMember,
            _count: {
              appointments: count || 0,
            },
          };
        })
      );

      setStaff(staffWithCounts);
    } catch (err) {
      console.error('Error loading staff:', err);
      setError('Fehler beim Laden der Mitarbeiter');
    } finally {
      setLoading(false);
    }
  };

  const toggleStaffStatus = async (staffId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('staff')
        .update({
          is_active: !currentStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', staffId);

      if (error) throw error;

      // Reload staff list
      await loadStaff();
    } catch (error) {
      console.error('Error updating staff status:', error);
      setError('Fehler beim Aktualisieren des Status');
    }
  };

  const getStatusBadge = (isActive: boolean) => {
    return (
      <Badge variant={isActive ? 'default' : 'secondary'}>
        {isActive ? 'Aktiv' : 'Inaktiv'}
      </Badge>
    );
  };

  const getRoleBadge = (role: string) => {
    const roleConfig = {
      ADMIN: { variant: 'destructive' as const, label: 'Admin' },
      MANAGER: { variant: 'default' as const, label: 'Manager' },
      STYLIST: { variant: 'outline' as const, label: 'Stylist' },
      JUNIOR: { variant: 'secondary' as const, label: 'Junior' },
      TRAINEE: { variant: 'outline' as const, label: 'Azubi' },
    };

    const config = roleConfig[role as keyof typeof roleConfig] || roleConfig.STYLIST;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getAvailabilityStatus = (availability: any[]) => {
    if (!availability || availability.length === 0) {
      return <span className="text-red-600 text-sm">Keine Verfügbarkeit</span>;
    }

    const totalSlots = availability.length;
    return <span className="text-green-600 text-sm">{totalSlots} Zeitslots</span>;
  };

  const filteredStaff = staff.filter(member => {
    const matchesSearch = searchTerm === '' ||
      member.first_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.last_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      member.phone?.includes(searchTerm);

    const matchesStatus = statusFilter === 'all' ||
      (statusFilter === 'active' && member.is_active) ||
      (statusFilter === 'inactive' && !member.is_active);

    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return <div className="text-center py-4">Lade Mitarbeiter...</div>;
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription>{error}</AlertDescription>
      </Alert>
    );
  }

  if (staff.length === 0) {
    return (
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Noch keine Mitarbeiter angelegt.{' '}
          <Button variant="link" className="p-0 h-auto" asChild>
            <a href="/admin/staff/new">Ersten Mitarbeiter hinzufügen</a>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-4">
      {filteredStaff.map((staffMember) => (
        <Card key={staffMember.id} className="hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-start justify-between">
              {/* Staff Info */}
              <div className="flex items-start space-x-4">
                <div className="relative">
                  <Avatar className="h-12 w-12">
                    <AvatarImage src={staffMember.profile_image_url || undefined} />
                    <AvatarFallback>
                      {staffMember.first_name[0]}{staffMember.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  {staffMember.is_active && (
                    <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-white" />
                  )}
                </div>

                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="font-semibold text-lg">
                      {staffMember.first_name} {staffMember.last_name}
                    </h3>
                    {getStatusBadge(staffMember.is_active)}
                    {getRoleBadge(staffMember.role)}
                    {staffMember._count?.appointments && staffMember._count.appointments > 50 && (
                      <Badge variant="outline" className="text-yellow-600">
                        <Star className="h-3 w-3 mr-1" />
                        Top Performer
                      </Badge>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-muted-foreground">
                    <div className="space-y-1">
                      {staffMember.email && (
                        <div className="flex items-center gap-2">
                          <Mail className="h-3 w-3" />
                          <a
                            href={`mailto:${staffMember.email}`}
                            className="hover:text-primary"
                          >
                            {staffMember.email}
                          </a>
                        </div>
                      )}

                      {staffMember.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="h-3 w-3" />
                          <a
                            href={`tel:${staffMember.phone}`}
                            className="hover:text-primary"
                          >
                            {formatSwissPhone(staffMember.phone)}
                          </a>
                        </div>
                      )}

                      <div className="flex items-center gap-2">
                        <User className="h-3 w-3" />
                        <span>Seit {formatSwissDateTime(new Date(staffMember.created_at), 'date')}</span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3 w-3" />
                        <span>{staffMember._count?.appointments || 0} Termine</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Clock className="h-3 w-3" />
                        {getAvailabilityStatus(staffMember.staff_availability || [])}
                      </div>

                      {staffMember.specializations && (
                        <div className="flex items-center gap-2">
                          <Star className="h-3 w-3" />
                          <span className="truncate">
                            {Array.isArray(staffMember.specializations)
                              ? staffMember.specializations.join(', ')
                              : staffMember.specializations
                            }
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {staffMember.bio && (
                    <p className="mt-3 text-sm text-muted-foreground bg-muted/50 p-2 rounded">
                      {staffMember.bio}
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-8 w-8 p-0">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem asChild>
                    <a href={`/admin/staff/${staffMember.id}/edit`}>
                      <Edit className="mr-2 h-4 w-4" />
                      Bearbeiten
                    </a>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <a href={`/admin/staff/${staffMember.id}/schedule`}>
                      <Calendar className="mr-2 h-4 w-4" />
                      Dienstplan
                    </a>
                  </DropdownMenuItem>

                  <DropdownMenuItem asChild>
                    <a href={`/admin/staff/${staffMember.id}/availability`}>
                      <Clock className="mr-2 h-4 w-4" />
                      Verfügbarkeit
                    </a>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuItem
                    onClick={() => toggleStaffStatus(staffMember.id, staffMember.is_active)}
                    className={staffMember.is_active ? 'text-red-600' : 'text-green-600'}
                  >
                    {staffMember.is_active ? (
                      <>
                        <UserMinus className="mr-2 h-4 w-4" />
                        Deaktivieren
                      </>
                    ) : (
                      <>
                        <UserPlus className="mr-2 h-4 w-4" />
                        Aktivieren
                      </>
                    )}
                  </DropdownMenuItem>

                  {staffMember.role !== 'ADMIN' && (
                    <DropdownMenuItem asChild>
                      <a href={`/admin/staff/${staffMember.id}/permissions`}>
                        <Settings className="mr-2 h-4 w-4" />
                        Berechtigungen
                      </a>
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardContent>
        </Card>
      ))}

      {filteredStaff.length === 0 && staff.length > 0 && (
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Keine Mitarbeiter gefunden, die Ihren Filterkriterien entsprechen.
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}