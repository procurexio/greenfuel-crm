import "server-only";
import { randomUUID } from "node:crypto";
export const complaintReference = () =>
  "GF-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase();
