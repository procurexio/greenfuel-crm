"use server";
import { report } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { sendTracking } from "@/features/tracking/service";
import { RuleError } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
import { limit } from "@/lib/server/limit";
import { addNote } from "@/features/cases/service";
export async function sendTrackingLink(id: string) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  try {
    await sendTracking(token, id);
    return "";
  } catch (error) {
    report(error, "Tracking link");
    return error instanceof RuleError
      ? error.message
      : "The link was not sent. Refresh the page and try again.";
  }
}
export async function saveNote(id: string, body: string) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  try {
    await limit("note", token, 20);
    await addNote(token, { id, body });
    return "";
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Write a note of up to 2000 characters.";
    report(error, "Note");
    return "The note was not saved. Refresh the page and try again.";
  }
}
