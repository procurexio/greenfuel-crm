import { z } from "zod";

function database(name: "greenfuel_dev" | "greenfuel_test") {
  return z
    .string()
    .refine((value) => {
      const url = URL.parse(value);
      return (
        url !== null &&
        ["postgresql:", "postgres:"].includes(url.protocol) &&
        ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
        url.pathname === "/" + name &&
        !url.search &&
        !url.hash &&
        url.username === name + "_app" &&
        Boolean(url.password) &&
        url.password !== "PASSWORD"
      );
    }, "Use the dedicated local application role and database without connection overrides")
    .optional();
}
export const environmentSchema = z.object({
  DATABASE_URL: database("greenfuel_dev"),
  TEST_DATABASE_URL: database("greenfuel_test"),
});
