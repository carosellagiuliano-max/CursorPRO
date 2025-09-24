import { DateTime } from 'luxon';
import Holidays from 'date-holidays';
import type {
  StaffMember,
  Service,
  Booking,
  TimeSlot,
  WorkingHours
} from '@/types/database.types';
import { createServerClient } from '@/lib/supabase/server';

export class SlotEngine {
  private holidays: Holidays;

  constructor() {
    // Initialize Swiss holidays with canton support
    this.holidays = new Holidays('CH');
  }

  /**
   * Get available time slots for a specific service, staff member, and date
   */
  async getAvailableSlots({
    serviceId,
    staffId,
    date,
    canton = 'SG' // Default to St. Gallen
  }: {
    serviceId: string;
    staffId?: string;
    date: Date;
    canton?: string;
  }): Promise<TimeSlot[]> {
    const supabase = createServerClient();

    // Convert to Swiss timezone
    const targetDate = DateTime.fromJSDate(date).setZone('Europe/Zurich');

    // Check if date is a holiday
    if (this.isHoliday(targetDate.toJSDate(), canton)) {
      return [];
    }

    // Get service details
    const { data: service } = await supabase
      .from('services')
      .select('*')
      .eq('id', serviceId)
      .single();

    if (!service) {
      throw new Error('Service not found');
    }

    // Get available staff for this service
    let staffMembers: StaffMember[] = [];

    if (staffId) {
      // Specific staff member requested
      const { data: staff } = await supabase
        .from('staff_members')
        .select(`
          *,
          staff_services!inner(service_id),
          working_hours(*)
        `)
        .eq('id', staffId)
        .eq('staff_services.service_id', serviceId)
        .eq('active', true)
        .single();

      if (staff) {
        staffMembers = [staff as StaffMember];
      }
    } else {
      // Get all staff that can perform this service
      const { data: staff } = await supabase
        .from('staff_members')
        .select(`
          *,
          staff_services!inner(service_id),
          working_hours(*)
        `)
        .eq('staff_services.service_id', serviceId)
        .eq('active', true);

      staffMembers = staff as StaffMember[] || [];
    }

    // Get existing bookings for the date
    const startOfDay = targetDate.startOf('day');
    const endOfDay = targetDate.endOf('day');

    const { data: existingBookings } = await supabase
      .from('bookings')
      .select('*')
      .in('status', ['PENDING', 'CONFIRMED'])
      .gte('start_time', startOfDay.toISO())
      .lte('start_time', endOfDay.toISO());

    // Generate slots for each staff member
    const allSlots: TimeSlot[] = [];

    for (const staff of staffMembers) {
      const staffSlots = this.generateSlotsForStaff({
        staff,
        service,
        date: targetDate,
        existingBookings: existingBookings || []
      });

      allSlots.push(...staffSlots);
    }

    // Sort by time and remove duplicates
    return allSlots
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
      .filter((slot, index, arr) =>
        index === 0 ||
        slot.startTime.getTime() !== arr[index - 1].startTime.getTime() ||
        slot.staffId !== arr[index - 1].staffId
      );
  }

  /**
   * Generate time slots for a specific staff member
   */
  private generateSlotsForStaff({
    staff,
    service,
    date,
    existingBookings
  }: {
    staff: StaffMember;
    service: Service;
    date: DateTime;
    existingBookings: Booking[];
  }): TimeSlot[] {
    const slots: TimeSlot[] = [];
    const dayOfWeek = date.weekday; // 1 = Monday, 7 = Sunday

    // Find working hours for this day
    const workingHours = (staff as any).working_hours?.find((wh: WorkingHours) =>
      wh.day_of_week === dayOfWeek && wh.is_available
    );

    if (!workingHours) {
      return slots; // Staff doesn't work on this day
    }

    // Get staff's existing bookings for this day
    const staffBookings = existingBookings.filter(booking =>
      booking.staff_id === staff.id
    );

    // Convert working hours to DateTime objects
    const workStart = date.set({
      hour: parseInt(workingHours.start_time.split(':')[0]),
      minute: parseInt(workingHours.start_time.split(':')[1]),
      second: 0,
      millisecond: 0
    });

    const workEnd = date.set({
      hour: parseInt(workingHours.end_time.split(':')[0]),
      minute: parseInt(workingHours.end_time.split(':')[1]),
      second: 0,
      millisecond: 0
    });

    // Handle lunch break if exists
    let lunchStart: DateTime | null = null;
    let lunchEnd: DateTime | null = null;

    if (workingHours.lunch_break_start && workingHours.lunch_break_end) {
      lunchStart = date.set({
        hour: parseInt(workingHours.lunch_break_start.split(':')[0]),
        minute: parseInt(workingHours.lunch_break_start.split(':')[1]),
        second: 0,
        millisecond: 0
      });

      lunchEnd = date.set({
        hour: parseInt(workingHours.lunch_break_end.split(':')[0]),
        minute: parseInt(workingHours.lunch_break_end.split(':')[1]),
        second: 0,
        millisecond: 0
      });
    }

    // Generate slots at 15-minute intervals
    const slotDuration = service.duration_minutes;
    const intervalMinutes = 15; // Standard salon booking interval

    let currentTime = workStart;

    while (currentTime.plus({ minutes: slotDuration }) <= workEnd) {
      const slotEnd = currentTime.plus({ minutes: slotDuration });

      // Skip if slot conflicts with lunch break
      if (lunchStart && lunchEnd) {
        if (currentTime < lunchEnd && slotEnd > lunchStart) {
          currentTime = currentTime.plus({ minutes: intervalMinutes });
          continue;
        }
      }

      // Skip if slot conflicts with existing booking
      const hasConflict = staffBookings.some(booking => {
        const bookingStart = DateTime.fromISO(booking.start_time).setZone('Europe/Zurich');
        const bookingEnd = DateTime.fromISO(booking.end_time).setZone('Europe/Zurich');

        return currentTime < bookingEnd && slotEnd > bookingStart;
      });

      if (!hasConflict && this.isSlotInFuture(currentTime)) {
        slots.push({
          startTime: currentTime.toJSDate(),
          endTime: slotEnd.toJSDate(),
          staffId: staff.id,
          staffName: `${staff.first_name} ${staff.last_name}`,
          available: true,
          serviceId: service.id
        });
      }

      currentTime = currentTime.plus({ minutes: intervalMinutes });
    }

    return slots;
  }

  /**
   * Check if a date is a holiday in the specified canton
   */
  private isHoliday(date: Date, canton: string): boolean {
    try {
      // Set state for canton-specific holidays
      this.holidays.init(canton);
      const holidays = this.holidays.isHoliday(date);
      return Array.isArray(holidays) && holidays.length > 0;
    } catch (error) {
      console.warn(`Could not check holidays for canton ${canton}:`, error);
      return false;
    }
  }

  /**
   * Check if a slot time is in the future (with buffer time)
   */
  private isSlotInFuture(slotTime: DateTime): boolean {
    const now = DateTime.now().setZone('Europe/Zurich');
    const minAdvanceMinutes = 30; // Minimum 30 minutes advance booking

    return slotTime > now.plus({ minutes: minAdvanceMinutes });
  }

  /**
   * Handle Daylight Saving Time transitions
   * DST in Switzerland: Last Sunday in March (forward) and October (back)
   */
  private handleDSTTransition(dateTime: DateTime): DateTime {
    // Luxon handles DST automatically, but we can add custom logic if needed
    // For example, avoiding appointments during the "ambiguous" hour
    if (dateTime.isInDST !== dateTime.plus({ hours: 1 }).isInDST) {
      // This is during a DST transition
      console.warn('Appointment time is during DST transition:', dateTime.toISO());
    }

    return dateTime;
  }

  /**
   * Get busy times for a staff member on a specific date
   */
  async getStaffBusyTimes(staffId: string, date: Date): Promise<{ start: Date; end: Date }[]> {
    const supabase = createServerClient();
    const targetDate = DateTime.fromJSDate(date).setZone('Europe/Zurich');
    const startOfDay = targetDate.startOf('day');
    const endOfDay = targetDate.endOf('day');

    const { data: bookings } = await supabase
      .from('bookings')
      .select('start_time, end_time')
      .eq('staff_id', staffId)
      .in('status', ['PENDING', 'CONFIRMED'])
      .gte('start_time', startOfDay.toISO())
      .lte('start_time', endOfDay.toISO());

    return (bookings || []).map(booking => ({
      start: new Date(booking.start_time),
      end: new Date(booking.end_time)
    }));
  }

  /**
   * Validate if a specific time slot is still available
   */
  async validateSlot({
    staffId,
    startTime,
    endTime,
    serviceId
  }: {
    staffId: string;
    startTime: Date;
    endTime: Date;
    serviceId: string;
  }): Promise<{ available: boolean; reason?: string }> {
    const supabase = createServerClient();

    const start = DateTime.fromJSDate(startTime).setZone('Europe/Zurich');
    const end = DateTime.fromJSDate(endTime).setZone('Europe/Zurich');

    // Check if time is in the future
    if (!this.isSlotInFuture(start)) {
      return { available: false, reason: 'Zeit liegt in der Vergangenheit' };
    }

    // Check for conflicts with existing bookings
    const { data: conflictingBookings } = await supabase
      .from('bookings')
      .select('id')
      .eq('staff_id', staffId)
      .in('status', ['PENDING', 'CONFIRMED'])
      .lt('start_time', end.toISO())
      .gt('end_time', start.toISO());

    if (conflictingBookings && conflictingBookings.length > 0) {
      return { available: false, reason: 'Zeitslot bereits vergeben' };
    }

    // Check working hours
    const dayOfWeek = start.weekday;
    const { data: workingHours } = await supabase
      .from('working_hours')
      .select('*')
      .eq('staff_id', staffId)
      .eq('day_of_week', dayOfWeek)
      .eq('is_available', true)
      .single();

    if (!workingHours) {
      return { available: false, reason: 'Mitarbeiter arbeitet nicht an diesem Tag' };
    }

    return { available: true };
  }
}