"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { sendRating } from "@/app/rate/actions";
import { scores } from "./schemas";
export function RatingForm({ token }: { token: string }) {
  const router = useRouter();
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return (
    <form
      className="form grid gap-5 rounded-2xl border bg-card p-5 sm:p-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (!score) return setError("Choose a number of stars.");
        start(async () => {
          const problem = await sendRating(token, score, comment);
          setError(problem);
          if (!problem) router.refresh();
        });
      }}
    >
      <fieldset>
        <legend className="text-xl font-semibold">How was our service?</legend>
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {scores.map((name, i) => (
            <label key={name} className="relative cursor-pointer">
              <input
                type="radio"
                name="score"
                value={i + 1}
                checked={score === i + 1}
                onChange={() => {
                  setScore(i + 1);
                  setError("");
                }}
                className="peer absolute inset-0 cursor-pointer opacity-0"
              />
              <span className="sr-only">
                {name}, {i + 1} of 5
              </span>
              <span
                aria-hidden
                className={
                  "grid size-12 place-items-center rounded-lg text-4xl peer-focus-visible:outline-3 peer-focus-visible:outline-[#38915c] " +
                  (i < score ? "text-amber-600" : "text-[#9fb3a8]")
                }
              >
                ★
              </span>
            </label>
          ))}
          <span className="ml-2 font-semibold" aria-hidden>
            {scores[score - 1]}
          </span>
        </div>
      </fieldset>
      <label>
        Anything we should know? (optional)
        <textarea
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      <button className="primary justify-self-start" disabled={pending}>
        {pending ? "Sending…" : "Send rating"}
      </button>
    </form>
  );
}
