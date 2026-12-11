function calendarParts(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  const value = (type: string) => Number(parts.find(part => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute"), second: value("second") };
}

export function zonedCalendarDateStart(year: number, month: number, day: number, timezone: string): Date {
  const target = Date.UTC(year, month - 1, day);
  let timestamp = target;
  for (let attempt = 0; attempt < 4; attempt++) {
    const parts = calendarParts(new Date(timestamp), timezone);
    const representedAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const correction = target - representedAsUtc;
    timestamp += correction;
    if (correction === 0) break;
  }
  return new Date(timestamp);
}

export function zonedDayStart(date: Date, timezone: string): Date {
  const parts = calendarParts(date, timezone);
  return zonedCalendarDateStart(parts.year, parts.month, parts.day, timezone);
}

export function zonedMonthStart(date: Date, timezone: string, monthOffset = 0): Date {
  const parts = calendarParts(date, timezone);
  const monthDate = new Date(Date.UTC(parts.year, parts.month - 1 + monthOffset, 1));
  return zonedCalendarDateStart(monthDate.getUTCFullYear(), monthDate.getUTCMonth() + 1, 1, timezone);
}
