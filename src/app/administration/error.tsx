"use client";
export default function ErrorPanel({ reset }: { reset: () => void }) {
  return (
    <main className="p-8">
      <p role="alert">
        Unable to load administration. Check the address and your access.
      </p>
      <button className="primary" onClick={reset}>
        Retry
      </button>
    </main>
  );
}
