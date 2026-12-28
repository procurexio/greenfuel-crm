import { operationList } from "@/features/mobile/operations";
import { recordReturn } from "@/features/plant-receipts/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) =>
    operationList(token, query, false),
  );
}
export function POST(request: Request) {
  return write(request, ({ token }, body) => recordReturn(token, body));
}
