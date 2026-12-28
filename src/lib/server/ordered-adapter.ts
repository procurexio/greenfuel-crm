import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
type Ask<Q, R> = (query: Q) => Promise<R>;
// A transaction owns one connection, which can run one query at a time. Prisma loads related
// records in parallel, so pg warns and will refuse this in version 9. Send them in order instead.
export class OrderedPg extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    const start = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async (level) => {
      const tx = await start(level);
      let last: Promise<unknown> = Promise.resolve();
      const inOrder =
        <Q, R>(ask: Ask<Q, R>): Ask<Q, R> =>
        (query) => {
          const next = last.then(() => ask(query));
          last = next.catch(() => {});
          return next;
        };
      tx.queryRaw = inOrder(tx.queryRaw.bind(tx));
      tx.executeRaw = inOrder(tx.executeRaw.bind(tx));
      return tx;
    };
    return adapter;
  }
}
