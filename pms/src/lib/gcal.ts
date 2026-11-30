export interface CalendarFollowUpInput {
  taskId: string;
  title: string;
  clientName: string;
  dueDateIso: string; // YYYY-MM-DD
  remark?: string;
  existingEventId?: string | null;
}

export interface CalendarSyncResult {
  synced: boolean;
  mode: 'google_api' | 'ics_fallback';
  eventId: string | null;
  deepLinkUrl: string;
  icsContent: string;
  note?: string;
}

function toCompactDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function nextIsoDay(isoDate: string): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10);
}

export function buildGoogleCalendarDeepLink(input: CalendarFollowUpInput): string {
  const start = toCompactDate(input.dueDateIso);
  const end = toCompactDate(nextIsoDay(input.dueDateIso));
  const summary = `[CA Follow-Up] ${input.clientName} — ${input.title}`;
  const details = input.remark ? `${input.remark}\n\nTask ID: ${input.taskId}` : `FinSync OS Task ID: ${input.taskId}`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: summary,
    dates: `${start}/${end}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function buildIcsContent(input: CalendarFollowUpInput): string {
  const start = toCompactDate(input.dueDateIso);
  const end = toCompactDate(nextIsoDay(input.dueDateIso));
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const summary = `[CA Follow-Up] ${input.clientName} - ${input.title}`.replace(/\r?\n/g, ' ');
  const desc = (input.remark || 'Compliance follow-up from FinSync OS').replace(/\r?\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kiran K Shinde & Co//FinSync OS PMS//EN',
    'BEGIN:VEVENT',
    `UID:finsync-${input.taskId}@cakiran.co.in`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${desc}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

async function fetchGoogleAccessToken(): Promise<string | null> {
  if (process.env.GOOGLE_OAUTH_ACCESS_TOKEN) {
    return process.env.GOOGLE_OAUTH_ACCESS_TOKEN;
  }
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const refreshToken = process.env.GOOGLE_REFRESH_TOKEN;
  if (!clientId || !clientSecret || !refreshToken) return null;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  return data.access_token || null;
}

export async function syncTaskFollowUpToGoogleCalendar(input: CalendarFollowUpInput): Promise<CalendarSyncResult> {
  const deepLinkUrl = buildGoogleCalendarDeepLink(input);
  const icsContent = buildIcsContent(input);

  const token = await fetchGoogleAccessToken();
  const calendarId = encodeURIComponent(process.env.GOOGLE_CALENDAR_ID || 'primary');

  if (!token) {
    return {
      synced: false,
      mode: 'ics_fallback',
      eventId: input.existingEventId || null,
      deepLinkUrl,
      icsContent,
      note: 'Google OAuth credentials not set; generated .ics download & Google Calendar link fallback.',
    };
  }

  const eventBody = {
    summary: `[CA Follow-Up] ${input.clientName} — ${input.title}`,
    description: `${input.remark || 'Scheduled compliance follow-up'}\n\nTask ID: ${input.taskId}`,
    start: { date: input.dueDateIso },
    end: { date: nextIsoDay(input.dueDateIso) },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'email', minutes: 1440 },
        { method: 'popup', minutes: 60 },
      ],
    },
  };

  const isUpdate = Boolean(input.existingEventId);
  const endpoint = isUpdate
    ? `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events/${encodeURIComponent(input.existingEventId!)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`;

  const res = await fetch(endpoint, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(eventBody),
  });

  if (!res.ok) {
    return {
      synced: false,
      mode: 'ics_fallback',
      eventId: input.existingEventId || null,
      deepLinkUrl,
      icsContent,
      note: `Google Calendar API returned ${res.status}; provided .ics fallback.`,
    };
  }

  const data = (await res.json()) as { id?: string; htmlLink?: string };
  return {
    synced: true,
    mode: 'google_api',
    eventId: data.id || input.existingEventId || null,
    deepLinkUrl: data.htmlLink || deepLinkUrl,
    icsContent,
  };
}
