/**
 * The calendar day from a date input. Accepts "YYYY-MM-DD" (what the Console's date picker sends) and full
 * timestamps such as "2026-12-02T00:00:00Z" (what API callers often send), and keeps only the day.
 * @returns {string|null|undefined} "YYYY-MM-DD"; null when the field is empty; undefined when it isn't a date.
 */
export function parseDay(value) {
    if (value == null || String(value).trim() === '') return null;
    const m = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/);
    if (!m) return undefined;
    const day = `${m[1]}-${m[2]}-${m[3]}`;
    const ms = Date.parse(`${day}T00:00:00Z`);
    // Date.parse accepts 2026-02-30 by rolling it over, so check the day survives the round trip.
    if (Number.isNaN(ms) || new Date(ms).toISOString().slice(0, 10) !== day) return undefined;
    return day;
}
