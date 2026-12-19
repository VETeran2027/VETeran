import { Link } from "@/dom/router";
import { Avatar } from "./ui";
import { capitalize, formatAge, formatDate } from "../lib/format";
import type { PetSummary } from "../types";
import { Article, Dd, Div, Dl, Dt, P, Span } from "@/dom/dom";

/*
 * The triage vocabulary, in the owner's words rather than ours.
 *
 * `unassessed` is deliberately not called "unknown" or left blank: the checker
 * abstaining is a real answer that means "go and ask a person", and a blank
 * reads as "nothing found".
 */
const CHECK_STYLE: Record<string, { label: string; className: string }> = {
  red: { label: "Needs a vet now", className: "bg-rose-100 text-rose-800" },
  amber: { label: "Should be seen", className: "bg-amber-100 text-amber-900" },
  green: { label: "Home care was reasonable", className: "bg-emerald-100 text-emerald-800" },
  unassessed: { label: "Could not be assessed", className: "bg-slate-200 text-slate-700" },
};

/** "09:00:00" → "09:00". */
function clock(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

/*
 * One pet, and the four things an owner actually wants to know about them.
 *
 * Written so that a pet with nothing recorded still gets a card that says
 * something useful. The obvious version of this panel is a wall of empty rows
 * — "no reminders", "no appointments", "no checks" — which is three ways of
 * telling somebody they have not used the app yet. Each row here either
 * carries a fact or is absent, and the card falls back to a single line
 * pointing at the one thing worth doing first.
 */
export default function PetHealthCard({ summary }: { summary: PetSummary }) {
  const { animal } = summary;
  const check = summary.last_check_level
    ? CHECK_STYLE[summary.last_check_level] ?? {
        // A stored verdict from a build that knew a level this one does not.
        label: "Checked",
        className: "bg-slate-200 text-slate-700",
      }
    : null;

  const hasAnything =
    summary.overdue_reminders > 0 ||
    summary.next_reminder_date !== null ||
    summary.next_appointment !== null ||
    check !== null;

  return (
    <Article className="rounded-2xl border border-slate-200 bg-white p-4">
      <Div className="flex items-start gap-3">
        <Avatar name={animal.name} src={animal.photo_url} size="md" />
        <Div className="min-w-0 flex-1">
          <Link
            to={`/pets/${animal.id}`}
            className="font-semibold text-slate-800 hover:text-primary-600"
          >
            {animal.name}
          </Link>
          <P className="text-xs text-slate-500">
            {[
              capitalize(animal.species),
              animal.breed,
              animal.birth_date ? formatAge(animal.birth_date) : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </P>
        </Div>
        {summary.overdue_reminders > 0 && (
          <Span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
            {summary.overdue_reminders} overdue
          </Span>
        )}
      </Div>

      {check && (
        <P className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <Span className={`rounded-full px-2 py-0.5 font-semibold ${check.className}`}>
            {check.label}
          </Span>
          <Span className="text-slate-500">
            {summary.last_check_headline ?? "Last symptom check"}
            {summary.last_check_at ? ` · ${formatDate(summary.last_check_at)}` : ""}
          </Span>
        </P>
      )}

      <Dl className="mt-3 space-y-1.5 text-sm">
        {summary.next_appointment && (
          <Div className="flex flex-wrap gap-x-2">
            <Dt className="font-medium text-slate-600">Next appointment:</Dt>
            <Dd className="text-slate-800">
              {summary.next_appointment.scheduled_date
                ? formatDate(summary.next_appointment.scheduled_date)
                : "date to confirm"}
              {clock(summary.next_appointment.scheduled_time)
                ? ` at ${clock(summary.next_appointment.scheduled_time)}`
                : ""}{" "}
              <Span className="text-slate-500">— {summary.next_appointment.practice}</Span>
              {/*
                A date presented as settled while a move is waiting on an answer
                is how somebody turns up on a day that changed.
              */}
              {summary.next_appointment.move_pending && (
                <Span className="ml-1 font-medium text-amber-800">
                  (a new time is being discussed)
                </Span>
              )}
            </Dd>
          </Div>
        )}

        {summary.next_reminder_date && (
          <Div className="flex flex-wrap gap-x-2">
            <Dt className="font-medium text-slate-600">Next due:</Dt>
            <Dd className="text-slate-800">
              {summary.next_reminder_title} · {formatDate(summary.next_reminder_date)}
            </Dd>
          </Div>
        )}
      </Dl>

      {summary.profile_conflicts > 0 && (
        <P className="mt-2 text-xs text-slate-500">
          The latest photo analysis does not match this profile.{" "}
          <Link to="/analysis/history" className="font-medium text-primary-600">
            Take a look
          </Link>
        </P>
      )}

      {!hasAnything && (
        <P className="mt-3 text-sm text-slate-500">
          Nothing recorded yet.{" "}
          <Link to="/calendar" className="font-medium text-primary-600">
            Add a reminder
          </Link>{" "}
          or{" "}
          <Link to="/symptom-check" className="font-medium text-primary-600">
            check symptoms
          </Link>
          .
        </P>
      )}
    </Article>
  );
}
