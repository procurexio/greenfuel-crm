import { z } from "zod";
export const address = z.string().trim().toLowerCase().pipe(z.email().max(254));
