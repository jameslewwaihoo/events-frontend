const utf8 = new TextEncoder();

function escapeText(value) {
  return value.replaceAll("\\", "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/[;,]/g, "\\$&");
}

function calendarDate(value) {
  return new Date(value).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

// Calendar content lines are limited to 75 octets, including continuation spaces.
function foldLine(value) {
  let line = "";
  let bytes = 0;
  for (const char of value) {
    const size = utf8.encode(char).length;
    if (bytes + size > 75) {
      line += "\r\n ";
      bytes = 1;
    }
    line += char;
    bytes += size;
  }
  return line;
}

export function weddingCalendar(event, sessions, slug, issuedAt = new Date(), language = "en") {
  const location = [event.venue_name, event.venue_address].filter(Boolean).join(", ");
  const description = [event.welcome_message, event.venue_map_url].filter(Boolean).join("\n\n");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wedding Invitation//Event Schedule//EN", "CALSCALE:GREGORIAN"];

  for (const session of sessions) {
    const title = sessions.length === 1 ? event.title + (language === "zh" ? " — 婚礼" : " — Wedding") : event.title + " — " + session.name;
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + escapeText(slug + "-" + session.id + "@wedding-invitation"),
      "DTSTAMP:" + calendarDate(issuedAt),
      "DTSTART:" + calendarDate(session.start_at),
      "SUMMARY:" + escapeText(title),
    );
    if (session.end_at) lines.push("DTEND:" + calendarDate(session.end_at));
    if (location) lines.push("LOCATION:" + escapeText(location));
    if (description) lines.push("DESCRIPTION:" + escapeText(description));
    lines.push("END:VEVENT");
  }

  return lines.concat("END:VCALENDAR").map(foldLine).join("\r\n") + "\r\n";
}
