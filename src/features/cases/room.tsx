import { Paged } from "@/components/ui/paged";
import { Panel } from "@/components/ui/panel";
import { stamp } from "@/lib/time";
import { NoteForm } from "./note-form";
import { PhotoButtons } from "./photo-buttons";
import { maxPhotos, photoKinds, type PhotoKind } from "./schemas";
import type { Room } from "./service";
// Photos and notes look and work the same for everyone on the case.
export function CaseRoom({ room }: { room: Room }) {
  return (
    <>
      <Panel
        title="Photos"
        aside={
          room.photos.length > 0 && (
            <span className="hint">
              {room.photos.length} of {maxPhotos}
            </span>
          )
        }
      >
        {room.photos.length ? (
          <Paged
            label="Photos"
            size={12}
            className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          >
            {room.photos.map((p) => {
              const name = photoKinds[p.kind as PhotoKind];
              return (
                <li key={p.id} className="min-w-0">
                  <a
                    href={"/photos/" + p.id}
                    target="_blank"
                    rel="noreferrer"
                    className="group block"
                  >
                    {/* Private and already sized. The image optimizer would need its own access rules. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={"/photos/" + p.id}
                      alt={name + ", added by " + p.by}
                      loading="lazy"
                      className="aspect-square w-full rounded-xl border bg-muted object-cover group-hover:border-primary"
                    />
                    <span className="mt-1.5 block text-sm font-semibold group-hover:text-primary">
                      {name}
                    </span>
                  </a>
                  <span className="hint block">
                    {p.by}
                    <br />
                    {stamp(p.recordedAt)}
                  </span>
                </li>
              );
            })}
          </Paged>
        ) : (
          <p className="hint">No photos yet.</p>
        )}
        {room.kinds.length > 0 && (
          <PhotoButtons id={room.id} kinds={room.kinds} />
        )}
      </Panel>
      <Panel title="Notes">
        {room.notes.length ? (
          <Paged
            // Starts again at the newest note after one is added.
            key={room.notes.length}
            latest
            label="Notes"
            className="grid gap-3"
          >
            {room.notes.map((n) => (
              <li
                key={n.id}
                className={
                  "max-w-[42rem] min-w-0 rounded-2xl px-4 py-3 " +
                  (n.own ? "justify-self-end bg-tint" : "bg-muted")
                }
              >
                <p className="text-sm">
                  <strong>{n.own ? "You" : n.by}</strong>{" "}
                  <span className="text-muted-foreground">
                    {stamp(n.recordedAt)}
                  </span>
                </p>
                <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
              </li>
            ))}
          </Paged>
        ) : (
          <p className="hint">
            {room.canWrite
              ? "Leave a message for the others working on this case."
              : "No notes."}
          </p>
        )}
        {room.canWrite && <NoteForm id={room.id} />}
      </Panel>
    </>
  );
}
