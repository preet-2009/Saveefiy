import { describe, expect, it } from 'vitest';
import { buildWeeklyReminderIcs, isWeeklyCheckInDue } from '../src/lib/reminders';
import { getNextWeeklyOccurrence } from '../src/lib/dateUtils';
import type { WeeklyReminderConfig } from '../src/types/finance';

describe('weekly reminders', () => {
  it('computes the next weekly occurrence accurately', () => {
    // Saturday 2026-12-19 18:00 -> next Sunday 2026-12-20 19:00
    const now = new Date(2026, 11, 19, 18, 0, 0, 0);
    const next = getNextWeeklyOccurrence(0, '19:00', now);
    expect(next.getDay()).toBe(0);
    expect(next.getDate()).toBe(20);
    expect(next.getHours()).toBe(19);
  });

  it('marks check-in due only when day/time reached and not yet completed this week', () => {
    const cfg: WeeklyReminderConfig = {
      enabled: true,
      dayOfWeek: 0, // Sunday
      time: '19:00',
      browserNotifications: false,
    };

    const sundayMorning = new Date(2026, 11, 20, 10, 0, 0, 0);
    expect(isWeeklyCheckInDue(cfg, sundayMorning)).toBe(false);

    const sundayEvening = new Date(2026, 11, 20, 19, 5, 0, 0);
    expect(isWeeklyCheckInDue(cfg, sundayEvening)).toBe(true);

    // Already sent this week (Monday 2026-12-14 is week start of Sun 2026-12-20)
    expect(
      isWeeklyCheckInDue({ ...cfg, lastCheckInWeekKey: '2026-12-14' }, sundayEvening),
    ).toBe(false);

    // Disabled or snoozed
    expect(isWeeklyCheckInDue({ ...cfg, enabled: false }, sundayEvening)).toBe(false);
    expect(
      isWeeklyCheckInDue(
        { ...cfg, snoozedUntil: new Date(2026, 11, 21, 10, 0, 0, 0).toISOString() },
        sundayEvening,
      ),
    ).toBe(false);
  });

  it('generates a valid weekly recurring .ics calendar file', () => {
    const cfg: WeeklyReminderConfig = {
      enabled: true,
      dayOfWeek: 5, // Friday
      time: '18:30',
      browserNotifications: false,
    };
    const ics = buildWeeklyReminderIcs(cfg, new Date(2026, 11, 19, 18, 0, 0, 0));
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=FR');
    expect(ics).toContain('Saveefiy Weekly Expense & Savings Check-In');
    expect(ics).toContain('END:VCALENDAR');
  });
});
