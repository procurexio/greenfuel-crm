import { z } from "zod";
export const photoKinds = {
  fault: "Fault",
  serial: "Serial plate",
  arrival: "On arrival",
  repair: "Finished repair",
  other: "Other",
} as const;
export type PhotoKind = keyof typeof photoKinds;
export const photoKind = z.enum(
  Object.keys(photoKinds) as [PhotoKind, ...PhotoKind[]],
);
// Stays under the 1 MB request limit of the web server in front of the CRM.
export const maxPhoto = 900_000;
export const maxPhotos = 40;
export const noteLength = 2000;
export const note = z.object({
  id: z.uuid(),
  body: z.string().trim().min(1).max(noteLength),
});
export type Hit = {
  id: string;
  href: string;
  reference: string;
  customer: string;
  product: string;
  serial: string | null;
  status: string;
  closed: boolean;
};
export type Hits = { page: number; more: boolean; hits: Hit[] };
