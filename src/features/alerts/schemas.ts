export type Alert = {
  id: string;
  title: string;
  urgent: boolean;
  customer: string;
  reference: string;
  href: string;
  at: string;
  read: boolean;
};
export type Alerts = {
  unread: number;
  page: number;
  more: boolean;
  items: Alert[];
};
