import { addNote } from "@/features/cases/service";
import { write } from "@/lib/server/api";
import { limit } from "@/lib/server/limit";
// The id is always the complaint. The desk only keeps the address in line with the case.
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return write(request, async ({ token }, { body }) => {
    await limit("note", token, 20);
    return addNote(token, { id: (await params).id, body });
  });
}
