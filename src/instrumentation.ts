import type { Instrumentation } from "next";
// Errors that no page or action handled.
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context,
) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { report } = await import("./lib/server/errors");
    report(error, request.method + " " + context.routePath);
  }
};
