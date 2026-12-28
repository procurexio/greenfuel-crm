export const papers = {
  job: "Job sheet",
  grn: "Goods receipt note",
  challan: "Delivery challan",
} as const;
export type Paper = keyof typeof papers;
