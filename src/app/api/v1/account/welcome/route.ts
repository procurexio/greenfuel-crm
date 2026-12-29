import { finishWelcome } from "@/features/onboarding/service";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }) => finishWelcome(token));
}
