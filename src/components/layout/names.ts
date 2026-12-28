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
  "Product Models": "Product models",
  "Product Units": "Product units",
};
export function pageName(page: string) {
  return names[page] ?? page;
}
