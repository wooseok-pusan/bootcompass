// 부트캠프 주요 겨울 일정 → iCalendar(.ics) 텍스트 생성. 순수 함수.
// 모든 일정은 공식 자료(사업설명 PPT 15~17쪽, 브로슈어 9쪽)의 날짜만 사용한다.

function pad(n) { return String(n).padStart(2, '0'); }

function utcStamp(date) {
  return (
    date.getUTCFullYear() + pad(date.getUTCMonth() + 1) + pad(date.getUTCDate()) + 'T' +
    pad(date.getUTCHours()) + pad(date.getUTCMinutes()) + pad(date.getUTCSeconds()) + 'Z'
  );
}
function dateStamp(ymd) { return ymd.replace(/-/g, ''); }

function esc(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function fold(line) {
  // RFC 5545: 75 octets 기준 줄바꿈(간단 버전)
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 74) return line;
  const out = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 73) { out.push(cur); cur = ' ' + ch; bytes = 1 + b; }
    else { cur += ch; bytes += b; }
  }
  out.push(cur);
  return out.join('\r\n');
}

export function buildICS(events, { calendarName = 'BootCompass · 부트캠프 주요 겨울 일정', prodId = '-//BootCompass//BootCompass Winter Schedule//KO' } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${prodId}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(calendarName)}`,
    'X-WR-TIMEZONE:Asia/Seoul',
  ];
  const dtstamp = '20261222T000000Z';
  for (const ev of events) {
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${ev.id}@bootcompass.local`);
    lines.push(`DTSTAMP:${dtstamp}`);
    if (ev.allDay) {
      lines.push(`DTSTART;VALUE=DATE:${dateStamp(ev.start)}`);
      lines.push(`DTEND;VALUE=DATE:${dateStamp(ev.end)}`);
    } else {
      lines.push(`DTSTART:${utcStamp(new Date(ev.start + '+09:00'))}`);
      lines.push(`DTEND:${utcStamp(new Date(ev.end + '+09:00'))}`);
    }
    lines.push(`SUMMARY:${esc('[BootCompass] ' + ev.summary)}`);
    if (ev.description) lines.push(`DESCRIPTION:${esc(ev.description)}`);
    if (ev.location) lines.push(`LOCATION:${esc(ev.location)}`);
    lines.push('BEGIN:VALARM');
    lines.push('TRIGGER:-PT1D');
    lines.push('ACTION:DISPLAY');
    lines.push(`DESCRIPTION:${esc(ev.summary + ' 하루 전')}`);
    lines.push('END:VALARM');
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
