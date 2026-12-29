// Display names. Routes and permissions keep the internal page titles.
const names: Record<string, string> = {
  Home: "My work",
  Complaints: "All complaints",
  "My Complaints": "My complaints",
  "Pending Complaints": "Open and overdue",
  "RTP Approvals": "Repair approvals",
  "Plant Operations": "Returns",
  "BRC Incoming": "Repair jobs",
  "Email Notifications": "Email notifications",
  "Visit Calendar": "Visit calendar",
  "Activity Log": "Activity log",
  "Mobile App": "Mobile app",
  "Product Models": "Product models",
  "Product Units": "Product units",
};
export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return [words[0], words.length > 1 ? words[words.length - 1] : ""]
    .map((w) => Array.from(w ?? "")[0] ?? "")
    .join("")
    .toUpperCase();
}
export function pageName(page: string) {
  return names[page] ?? page;
}
