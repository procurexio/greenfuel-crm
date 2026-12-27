import { z } from "zod";
export function destination(input: unknown) {
  if (typeof input !== "string") return "/";
  const [path, id] = input.split("?id=");
  return ["/complaints", "/my-complaints", "/incoming", "/returns"].includes(
    path,
  ) &&
    z.uuid().safeParse(id).success &&
    input === path + "?id=" + id
    ? input
    : "/";
}
