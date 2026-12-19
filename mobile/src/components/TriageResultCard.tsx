import { useId, useState } from "react";
import type { ReactNode, Ref } from "react";
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  QuestionCircleIcon,
} from "./ui";
import { EMERGENCY_SCREEN_FLAGS } from "./SymptomIntakeForm";
import {
  BODY_AREA_LABELS,
  CONCERN_LABELS,
  DURATION_LABELS,
  ITCH_LEVEL_LABELS,
  SIGN_LABELS,
  SKIN_SPREAD_LABELS,
  TIME_SINCE_EATING_LABELS,
  TREND_LABELS,
  labelFor,
} from "../lib/symptomLabels";
import { capitalize } from "../lib/format";
import type {
  ConfidenceDimension,
  PostPrefill,
  ConfidenceKind,
  ConfidenceLevel,
  ConfidenceReport,
  FiredRule,
  SymptomIntake,
  TriageAssessment,
  TriageLevel,
} from "../types";
import { Button, Dd, Details, Div, Dl, Dt, H2, H3, H4, A as HA, Li, P, Section, Span, Summary, Ul, getElementById } from "@/dom/dom";
import type { ElementHandle } from "@/dom/dom";

/*
 * The result card, ordered by what an owner needs first.
 *
 * It used to be ordered by what was easiest to explain: reasoning, then every
 * confidence dimension expanded, then a fifteen-item list of general emergency
 * signs opened automatically on red results, and only then the advice. On a
 * phone that put "contact a vet now" and the button to find one about fifteen
 * hundred pixels below where the page landed. Everything is still here — none
 * of the transparency has been removed — but the order is now urgency,
 * headline, what to do, the button that does it, and then the explanation.
 *
 * The words are chosen on the same principle. An owner reading the first
 * screen is answering three questions — how urgent is this, what do I do, why
 * am I being told this — and none of them are answered by "no emergency
 * trigger was matched in this screening", which describes what our software
 * did rather than what they should do. Implementation language lives inside
 * the disclosures, where somebody who wants it can find it.
 */

interface LevelStyle {
  container: string;
  chip: string;
  label: string;
  /** The urgency in words, so the colour is never the only carrier. */
  word: string;
  Icon: (props: { className?: string }) => ReactNode;
}

const LEVEL_STYLES: Record<TriageLevel, LevelStyle> = {
  red: {
    container: "border-rose-300 bg-rose-50",
    chip: "bg-rose-600 text-white",
    label: "text-rose-900",
    word: "Emergency",
    Icon: AlertTriangleIcon,
  },
  amber: {
    container: "border-amber-300 bg-amber-50",
    chip: "bg-amber-600 text-white",
    label: "text-amber-900",
    // Names the recommendation, and no timeframe. Several amber rules rest on
    // sources that give no timing at all, so any "today" or "within 24 hours"
    // here would be ours rather than theirs.
    word: "Vet visit recommended",
    Icon: ClockIcon,
  },
  green: {
    container: "border-emerald-300 bg-emerald-50",
    chip: "bg-emerald-700 text-white",
    label: "text-emerald-900",
    // Not "all clear", and not "monitor at home" either. The finding is about
    // what this checker did not find in the answers given — which is a much
    // smaller claim than the animal being well, and the label has to be the
    // smaller claim or the colour will be read as the larger one.
    word: "No urgent warning identified",
    Icon: CheckCircleIcon,
  },
  // Deliberately slate, not emerald. This card says "we cannot assess this",
  // and a green card would undo the sentence it is wrapping — an owner reads
  // the colour before the words.
  unassessed: {
    container: "border-slate-300 bg-slate-50",
    chip: "bg-slate-700 text-white",
    label: "text-slate-900",
    word: "Not assessed",
    Icon: QuestionCircleIcon,
  },
};

/*
 * How sure the engine is of its own answer — as separate questions.
 *
 * "What would change this" is computed, not guessed: the backend re-runs the
 * assessment with each unanswered question filled in. And there is no single
 * badge, because the parts routinely disagree — matching our rules exactly says
 * nothing about whether any source states how soon, and an owner reading one
 * averaged word would never learn that. That is also why the section is called
 * "Evidence and review status" rather than "How sure we are": the old name
 * invited exactly the summary judgement the panel exists to refuse.
 */
const KIND_LABELS: Record<ConfidenceKind, string> = {
  match: "Did your answers match a rule?",
  evidence: "What do the published sources support?",
  review: "Has a veterinarian reviewed this rule?",
};

const KIND_ORDER: ConfidenceKind[] = ["match", "evidence", "review"];

const CONFIDENCE_STYLES: Record<ConfidenceKind, Record<ConfidenceLevel, { label: string; pill: string }>> = {
  // Not "Strong": a rule matching completely is a fact about our table, and
  // the word for it must not be the word used for evidence quality below.
  match: {
    high: { label: "Complete", pill: "bg-sky-100 text-sky-900" },
    moderate: { label: "Partial", pill: "bg-amber-100 text-amber-900" },
    low: { label: "No match", pill: "bg-slate-200 text-slate-700" },
    not_assessed: { label: "Not assessed", pill: "bg-slate-100 text-slate-500" },
  },
  evidence: {
    high: { label: "Strong", pill: "bg-emerald-100 text-emerald-800" },
    moderate: { label: "Partial", pill: "bg-amber-100 text-amber-900" },
    // "None" is a finding about the sources: we asked and they do not say.
    low: { label: "None", pill: "bg-slate-200 text-slate-700" },
    // This is a finding about us: the question was never in scope for the rule
    // that answered, so nothing was searched for and nothing is missing. On a
    // red urinary result those read very differently, and the badge is the part
    // an owner takes in.
    not_assessed: { label: "Not assessed", pill: "bg-slate-100 text-slate-500" },
  },
  review: {
    high: { label: "Signed off", pill: "bg-emerald-100 text-emerald-800" },
    moderate: { label: "In progress", pill: "bg-amber-100 text-amber-900" },
    low: { label: "Not yet reviewed", pill: "bg-amber-100 text-amber-900" },
    not_assessed: { label: "Not assessed", pill: "bg-slate-100 text-slate-500" },
  },
};

/** Defaulted, because a check stored before the kinds existed carries none. */
function kindOf(entry: ConfidenceDimension): ConfidenceKind {
  return entry.kind && KIND_LABELS[entry.kind] ? entry.kind : "evidence";
}

/** Shared chrome so every disclosure on the card has the same target size. */
function Disclosure({
  summary,
  count,
  countLabel,
  open,
  onToggle,
  tone = "slate",
  children,
}: {
  summary: string;
  count?: number;
  /** Spoken form of the count, e.g. "15 listed". */
  countLabel?: string;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  tone?: "slate" | "rose";
  children: ReactNode;
}) {
  const border = tone === "rose" ? "border-rose-200" : "border-slate-200";
  const text = tone === "rose" ? "text-rose-800" : "text-slate-700";
  return (
    <Details
      className={`mt-3 rounded-lg border ${border} bg-white/70 px-4`}
      open={open}
      onToggle={(event) => onToggle?.((event.currentTarget as HTMLDetailsElement).open)}
    >
      <Summary
        className={`flex min-h-11 cursor-pointer items-center gap-2 py-3 text-sm font-semibold ${text} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600`}
      >
        <Span>{summary}</Span>
        {count !== undefined && (
          <>
            {/*
              Two renderings of one number. Left as a bare sibling span the
              count joined the label in the accessible name — "Other reasons to
              seek urgent help15" — so the spoken version is spelled out and the
              visible pill is hidden from assistive technology.
            */}
            <Span className="sr-only">({countLabel ?? `${count} listed`})</Span>
            <Span
              aria-hidden
              className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-normal text-slate-600"
            >
              {count}
            </Span>
          </>
        )}
      </Summary>
      <Div className="pb-4">{children}</Div>
    </Details>
  );
}

function SourceLinks({ sources }: { sources: Array<{ name: string; url: string }> }) {
  return (
    <>
      {sources.map((source, index) => (
        <Span key={source.url || source.name}>
          {index > 0 && "; "}
          {source.url ? (
            <HA
              href={source.url}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
            >
              {source.name}
            </HA>
          ) : (
            source.name
          )}
        </Span>
      ))}
    </>
  );
}

/*
 * Reasons that rest on the same publication, gathered under one citation.
 *
 * Two rules from the same VCA page produced two bullets each trailing the same
 * link, which reads as two independent findings and doubles the citation noise
 * in the first thing an owner looks at. The claims stay separate and unedited;
 * only the attribution is said once.
 */
function groupBySources(rules: FiredRule[]): Array<{
  key: string;
  messages: Array<{ id: string; text: string }>;
  sources: Array<{ name: string; url: string }>;
}> {
  const groups = new Map<string, ReturnType<typeof groupBySources>[number]>();
  for (const rule of rules) {
    const sources = rule.source_links?.length
      ? rule.source_links
      : (rule.sources ?? []).map((name) => ({ name, url: "" }));
    const key = sources.map((source) => source.url || source.name).join("|");
    const existing = groups.get(key);
    if (existing) existing.messages.push({ id: rule.rule_id, text: rule.message });
    else {
      groups.set(key, {
        key,
        messages: [{ id: rule.rule_id, text: rule.message }],
        sources,
      });
    }
  }
  return [...groups.values()];
}

/*
 * What the owner told us, played back.
 *
 * A confirmation summary and nothing more: every line is an answer they gave,
 * none of it is interpreted, and a question they skipped is either absent or
 * marked as skipped rather than filled in with a guess. Built defensively
 * because it also renders for checks saved months ago, whose intake may be
 * missing fields that exist today.
 */
export function buildAnswerRows(
  answers: SymptomIntake,
  petLabel?: string | null,
): Array<{ term: string; value: string }> {
  const flags = answers.red_flags ?? [];
  const emergency = new Set<string>(EMERGENCY_SCREEN_FLAGS);
  const reportedEmergency = flags.filter((flag) => emergency.has(flag));
  const otherSigns = flags.filter((flag) => !emergency.has(flag));

  const rows: Array<{ term: string; value: string }> = [];
  const add = (term: string, value: string | null | undefined) => {
    if (value) rows.push({ term, value });
  };

  add("Pet", petLabel || (answers.species ? capitalize(answers.species) : null));
  add("Main concern", labelFor(CONCERN_LABELS, answers.concern));

  // Always shown, because "none selected" is the answer that matters most and
  // its absence is the thing a reader would most wrongly assume.
  rows.push({
    term: "Emergency warning signs",
    value: reportedEmergency.length
      ? reportedEmergency.map((flag) => SIGN_LABELS[flag] ?? flag).join(", ")
      : answers.emergency_screen_answered
        ? "None selected"
        : "Not answered",
  });

  add("Other signs reported", otherSigns.map((flag) => SIGN_LABELS[flag] ?? flag).join(", "));
  add("Where on the body", labelFor(BODY_AREA_LABELS, answers.body_area));
  add("How long", labelFor(DURATION_LABELS, answers.duration));
  add("Since it started", labelFor(TREND_LABELS, answers.trend));
  add(
    "Can put weight on the leg",
    answers.weight_bearing == null ? null : answers.weight_bearing ? "Yes" : "No",
  );
  add("How much it bothers them", labelFor(ITCH_LEVEL_LABELS, answers.itch_level));
  add("How widespread", labelFor(SKIN_SPREAD_LABELS, answers.skin_spread));
  add("Time since last ate", labelFor(TIME_SINCE_EATING_LABELS, answers.time_since_eating));
  add(
    "Long-term illness",
    answers.has_chronic_illness == null ? null : answers.has_chronic_illness ? "Yes" : "No",
  );

  return rows;
}

/**
 * The owner's answers, written out as a question for the community.
 *
 * Built from `buildAnswerRows` so the post says exactly what the card says. It
 * is a draft, not a submission: it opens the normal post form with the fields
 * filled in, and nothing is published until the owner presses the button
 * themselves.
 */
export function buildVetQuestionPrefill(
  answers: SymptomIntake,
  petLabel?: string | null,
): PostPrefill {
  const rows = buildAnswerRows(answers, petLabel);
  const subject = petLabel ?? "my pet";
  return {
    analysis_id: null,
    image_url: null,
    title: `Symptom check for ${subject} — the checker could not assess it`.slice(0, 255),
    content:
      `I ran the symptom checker and it could not place this on its urgency scale, so I am ` +
      `asking here instead.\n\nThis is what I answered:\n` +
      rows.map((row) => `- ${row.term}: ${row.value}`).join("\n") +
      `\n\nThe checker said its rules do not cover this, which is a gap in the checker rather ` +
      `than a sign the problem is minor. Has anyone seen this, and is it worth an appointment?`,
  };
}

function AnswerSummary({
  answers,
  petLabel,
}: {
  answers: SymptomIntake;
  petLabel?: string | null;
}) {
  const rows = buildAnswerRows(answers, petLabel);

  return (
    <>
      <Dl className="space-y-2 text-sm">
        {rows.map((row) => (
          <Div key={row.term} className="flex flex-wrap gap-x-2">
            <Dt className="font-medium text-slate-600">{row.term}:</Dt>
            <Dd className="text-slate-800">{row.value}</Dd>
          </Div>
        ))}
      </Dl>
      <P className="mt-3 text-xs text-slate-500">
        This is a record of what you selected, not an assessment of your pet.
      </P>
    </>
  );
}

function ConfidenceSection({ confidence }: { confidence: ConfidenceReport }) {
  // Optional-chained: a check stored before dimensions existed has none.
  const dimensions = confidence.dimensions ?? [];
  const groups = KIND_ORDER.map((kind) => ({
    kind,
    entries: dimensions.filter((entry) => kindOf(entry) === kind),
  })).filter((group) => group.entries.length > 0);

  return (
    <Div>
      <P className="text-xs text-slate-500">
        Three separate questions, and they often disagree. Strong support from published sources
        and review by a veterinarian are not the same thing: a rule can rest on good published
        guidance and still have had no veterinarian check it.
      </P>

      {groups.map((group) => (
        <Div key={group.kind} className="mt-3">
          <H4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            {KIND_LABELS[group.kind]}
          </H4>
          <Dl className="mt-1 space-y-2">
            {group.entries.map((entry) => {
              const style =
                CONFIDENCE_STYLES[group.kind][entry.level] ?? CONFIDENCE_STYLES.evidence.low;
              return (
                <Div key={entry.name} className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <Dt className="text-sm font-medium text-slate-700">{entry.name}</Dt>
                  <Span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${style.pill}`}
                  >
                    {style.label}
                  </Span>
                  <Dd className="w-full text-sm text-slate-600">{entry.detail}</Dd>
                </Div>
              );
            })}
          </Dl>
        </Div>
      ))}

      {confidence.would_change_the_answer?.length > 0 && (
        <Div className="mt-3">
          <P className="text-xs font-semibold text-slate-600">
            Answering these would change this result:
          </P>
          <Ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
            {confidence.would_change_the_answer.map((question) => (
              <Li key={question}>{question}</Li>
            ))}
          </Ul>
        </Div>
      )}

      {confidence.based_on?.length > 0 && (
        <Div className="mt-3">
          <P className="text-xs font-semibold text-slate-600">What this rests on:</P>
          <Ul className="mt-1 list-disc space-y-1 pl-5 text-xs text-slate-500">
            {/* Filtered: an empty string would render as a bare bullet. */}
            {confidence.based_on.filter(Boolean).map((line) => (
              <Li key={line}>{line}</Li>
            ))}
          </Ul>
        </Div>
      )}
    </Div>
  );
}

interface TriageResultCardProps {
  triage: TriageAssessment;
  /*
   * The next thing to do, rendered immediately under the advice. Supplied by
   * the page rather than built in, because "find a vet" is a route this
   * component should not know about — and because the history page renders
   * this card for a check from last week, where there is no next action.
   */
  actions?: ReactNode;
  /** Repeated at the foot of long results so the action is never scrolled off. */
  repeatActions?: ReactNode;
  /** The intake behind this verdict, played back under "Your answers". */
  answers?: SymptomIntake | null;
  /** The linked pet's name, where there is one. */
  petLabel?: string | null;
  headingRef?: Ref<ElementHandle>;
  /*
   * Announce the verdict to assistive technology. Off by default: the history
   * page renders one of these per row, and a live region per row would read
   * the whole list aloud on load.
   */
  announce?: boolean;
}

export default function TriageResultCard({
  triage,
  actions,
  repeatActions,
  answers,
  petLabel,
  headingRef,
  announce = false,
}: TriageResultCardProps) {
  const baseId = useId();
  const detailsId = `${baseId}-details`;
  const [sourcesOpen, setSourcesOpen] = useState(false);

  // A verdict stored before a level existed must not fall through to `green`.
  const styles = LEVEL_STYLES[triage.level] ?? LEVEL_STYLES.unassessed;
  const { Icon } = styles;
  const isRed = triage.level === "red";

  const reasonGroups = groupBySources(triage.fired_rules ?? []);

  const sources = Array.from(
    new Map(
      (triage.fired_rules ?? [])
        .flatMap((rule) =>
          rule.source_links?.length
            ? rule.source_links
            : (rule.sources ?? []).map((name) => ({ name, url: "" })),
        )
        .map((source) => [source.url || source.name, source]),
    ).values(),
  );

  return (
    <Section className={`rounded-lg border-2 p-5 sm:p-6 ${styles.container}`}>
      {/*
        A short spoken summary, separate from the visible card. Marking the card
        itself as a live region would have a screen reader read every citation
        and disclosure label the moment the result appeared; this says the three
        things that matter and stops.
      */}
      {announce && (
        <P className="sr-only" role={isRed ? "alert" : "status"}>
          {styles.word}. {triage.headline}. {triage.advice}
        </P>
      )}

      {/* ------------------------------------------------ urgency + headline */}
      <Div className="flex flex-wrap items-center gap-2">
        <Span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide ${styles.chip}`}
        >
          <Icon className="h-4 w-4" />
          {styles.word}
        </Span>
      </Div>

      <H2
        ref={headingRef}
        tabIndex={-1}
        className={`mt-3 text-xl font-bold sm:text-2xl ${styles.label} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary-600`}
      >
        {triage.headline}
      </H2>

      {/* ------------------------------------------------------ what to do now */}
      <Div className="mt-4 rounded-lg bg-white/80 p-4">
        <H3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          What to do now
        </H3>
        <P className="mt-1 text-sm text-slate-800">{triage.advice}</P>
        {/*
          Only on unassessed. On the other three levels the advice above already
          names an action, and a second "here is what to do" would compete with
          it — on red it would compete with "go now".
        */}
        {triage.level === "unassessed" && (
          <P className="mt-3 border-t border-slate-200 pt-3 text-sm text-slate-800">
            Your answers are still worth a person reading. You can send them to the veterinarians
            on this platform as a question, or find a practice near you — the record of what you
            answered is at the bottom of this card either way.
          </P>
        )}
        {actions && <Div className="mt-4">{actions}</Div>}
      </Div>

      {/*
        Immediate actions stay open on red — these can carry the poison-control
        numbers, and an owner in an emergency should not have to find a
        disclosure triangle first.
      */}
      {triage.care_instructions?.length > 0 &&
        (isRed ? (
          <Div className="mt-3 rounded-lg border border-rose-200 bg-white/70 p-4">
            <H3 className="text-sm font-semibold text-rose-800">What to do right now</H3>
            <Ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {triage.care_instructions.map((instruction) => (
                <Li key={instruction}>{instruction}</Li>
              ))}
            </Ul>
          </Div>
        ) : (
          <Disclosure summary="Care until the appointment">
            <Ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
              {triage.care_instructions.map((instruction) => (
                <Li key={instruction}>{instruction}</Li>
              ))}
            </Ul>
          </Disclosure>
        ))}

      {/* ---------------------------------------------------- why this result */}
      {reasonGroups.length > 0 && (
        <Div className="mt-4">
          <H3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Why this result
          </H3>
          <Ul className="mt-2 space-y-3 text-sm text-slate-700">
            {reasonGroups.map((group) => (
              <Li key={group.key}>
                <Ul className="list-disc space-y-1 pl-5">
                  {group.messages.map((message) => (
                    <Li key={message.id}>{message.text}</Li>
                  ))}
                </Ul>
                {group.sources.length > 0 && (
                  <P className="mt-1 pl-5 text-xs text-slate-500">
                    {group.sources.length > 1 ? "Sources: " : "Source: "}
                    <SourceLinks sources={group.sources} />
                  </P>
                )}
              </Li>
            ))}
          </Ul>
        </Div>
      )}

      {/*
        The screening result, after the action rather than before the reasoning.
        It is a restatement of the owner's own answers, which matters — but not
        more than what to do about them.
      */}
      {triage.screening_note && (
        <P className="mt-4 rounded-lg border border-slate-200 bg-white/60 p-3 text-sm text-slate-600">
          {triage.screening_note}
        </P>
      )}

      {/*
        Green is the one verdict that could be mistaken for a clean bill of
        health, so the limit of the claim is stated on the card rather than
        left inside a closed panel.
      */}
      {triage.level === "green" && (
        <P className="mt-3 rounded-lg border border-emerald-200 bg-white/70 p-3 text-xs text-slate-600">
          This means the answers you gave did not match an urgent warning in this checker. It does
          not mean your pet is well, and it is not a diagnosis. {triage.disclaimer}
        </P>
      )}

      {/*
        The provenance of the whole card, as two plain facts rather than a row
        of labels separated by middots. "Not yet reviewed by a veterinarian" is
        the sentence this product is least entitled to soften, so it is written
        out in full and never abbreviated into a badge.
      */}
      <Div className="mt-4 rounded-lg border border-slate-200 bg-white/60 p-3 text-xs text-slate-600">
        <P>Based on published veterinary sources.</P>
        {!triage.rules_fully_verified && (
          <P className="mt-1 font-semibold text-slate-700">
            The checker&rsquo;s rules have not yet been reviewed by a veterinarian.
          </P>
        )}
        <Button
          type="button"
          // On its own line, so it can carry a real target height rather than
          // the 16px an inline text link would be.
          className="mt-1 inline-flex min-h-11 items-center underline decoration-slate-400 underline-offset-2 hover:text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
          aria-expanded={sourcesOpen}
          aria-controls={detailsId}
          onClick={() => {
            setSourcesOpen(true);
            requestAnimationFrame(() =>
              getElementById(detailsId)?.scrollIntoView({ block: "center" }),
            );
          }}
        >
          Read the sources and limitations
        </Button>
      </Div>

      {/* -------------------------------------------------------- disclosures */}
      {answers && (
        <Disclosure summary="Your answers">
          <AnswerSummary answers={answers} petLabel={petLabel} />
        </Disclosure>
      )}

      {triage.confidence && (
        <Disclosure summary="Evidence and review status">
          <ConfidenceSection confidence={triage.confidence} />
        </Disclosure>
      )}

      {triage.urgent_care_signs?.length > 0 && (
        /*
          Never open, on any level. It used to expand automatically on red,
          where fifteen general emergency signs and their citations sat between
          the advice and the button to act on it — burying the action under a
          list of things that were not what the owner had reported.
        */
        <Disclosure
          tone="rose"
          summary={
            triage.urgent_care_note
              ? "Other reasons to seek urgent help"
              : "When to get urgent help"
          }
          count={triage.urgent_care_signs.length}
          countLabel={`${triage.urgent_care_signs.length} reasons listed`}
        >
          {triage.urgent_care_note && (
            <P className="mb-3 text-xs text-slate-500">{triage.urgent_care_note}</P>
          )}
          <Ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
            {triage.urgent_care_signs.map((sign) => (
              <Li key={sign.text}>
                {sign.text}
                {/*
                  Per line, because these are not uniformly sourced: severe pain
                  is Merck's, the gum colour and the seizure are the ASPCA's. One
                  shared list implied a reviewer would find each on either page.
                */}
                {triage.urgent_care_note && sign.sources?.length > 0 && (
                  <Span className="mt-0.5 block text-xs text-slate-500">
                    <SourceLinks sources={sign.sources} />
                  </Span>
                )}
              </Li>
            ))}
          </Ul>
        </Disclosure>
      )}

      {triage.what_to_expect && triage.what_to_expect.length > 0 && (
        // Explanation, not instructions — filing these under "Care until the
        // appointment" labelled two sentences about how skin disease is
        // diagnosed as advice on looking after the animal.
        <Disclosure summary="What an examination involves">
          <Ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            {triage.what_to_expect.map((note) => (
              <Li key={note}>{note}</Li>
            ))}
          </Ul>
        </Disclosure>
      )}

      <Div id={detailsId}>
        <Disclosure summary="Sources and limitations" open={sourcesOpen} onToggle={setSourcesOpen}>
          {sources.length > 0 && (
            <Ul className="space-y-1 text-xs text-slate-500">
              {sources.map((source) => (
                <Li key={source.url || source.name}>
                  {source.url ? (
                    <HA
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
                    >
                      {source.name}
                    </HA>
                  ) : (
                    source.name
                  )}
                </Li>
              ))}
            </Ul>
          )}
          <P className="mt-3 text-xs text-slate-500">{triage.disclaimer}</P>
          {!triage.rules_fully_verified && (
            <P className="mt-2 text-xs text-slate-500">
              These rules were read from published veterinary sources by the team. No veterinarian
              has signed them off yet.
            </P>
          )}
        </Disclosure>
      </Div>

      {/*
        Long results scroll the action out of reach. Repeating it costs one row
        and means the owner never has to scroll back up to act.
      */}
      {repeatActions && (
        <Div className="mt-5 border-t border-slate-200/70 pt-4">{repeatActions}</Div>
      )}
    </Section>
  );
}
