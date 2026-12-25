import type { NextConfig } from "next";
import { environmentSchema } from "./src/config/environment";
environmentSchema.parse(process.env);
const config: NextConfig = { poweredByHeader: false };
export default config;
