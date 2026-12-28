// GreenFuel plants operate on India Standard Time. It has no daylight saving, so a fixed offset is exact.
// Never rely on the server's own timezone for a business date.
const offset = 330 * 60_000;
export function plantDay(date: Date) {
  return new Date(date.getTime() + offset).toISOString().slice(0, 10);
}
export function plantMinute(date: Date) {
  return new Date(date.getTime() + offset).toISOString().slice(0, 16);
}
// Reads a browser datetime-local or date value as plant time.
export function plantInstant(value: string) {
  return new Date((value.length === 10 ? value + "T00:00" : value) + "+05:30");
}
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
function label(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split("-");
  return Number(day) + " " + months[Number(month) - 1] + " " + year;
}
// For calendar dates stored without a time.
export function dateLabel(value: Date | string) {
  return label(typeof value === "string" ? value : value.toISOString());
}
// For recorded moments.
export function stamp(date: Date) {
  const local = plantMinute(date);
  const hour = Number(local.slice(11, 13));
  return (
    label(local) +
    ", " +
    (hour % 12 || 12) +
    local.slice(13, 16) +
    (hour < 12 ? " am" : " pm")
  );
}
