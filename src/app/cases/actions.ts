"use server";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
import { addNote } from "@/features/cases/service";
export async function saveNote(id: string, body: string) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  try {
    await addNote(token, { id, body });
    return "";
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return "Write a note of up to 2000 characters.";
    return "The note was not saved. Refresh the page and try again.";
  }
}
