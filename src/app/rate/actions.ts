"use server";
import { RuleError } from "@/features/admin/schemas";
import { Busy, rate } from "@/features/tracking/service";
export async function sendRating(
  token: string,
  score: number,
  comment: string,
) {
  try {
    await rate({ token, score, comment });
    return "";
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    return error instanceof Busy
      ? "Too many requests. Wait a minute and try again."
      : "Your rating was not sent. Please try again.";
  }
}
