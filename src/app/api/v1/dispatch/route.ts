import { deliver } from "@/features/complaints/lifecycle";
import { deliveryProblem } from "@/features/decisions/service";
import { recordShipping } from "@/features/dispatch/service";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) =>
    (body.kind === "deliver"
      ? deliver
      : body.kind === "problem"
        ? deliveryProblem
        : recordShipping)(token, body),
  );
}
