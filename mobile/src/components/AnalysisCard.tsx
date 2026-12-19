import type { AnalysisResponse } from "../types";
import { capitalize, formatYearsRange } from "../lib/format";
import {
  CONFIDENCE_EXPLANATION,
  confidenceLabel,
  confidencePill,
  formatMatchScore,
} from "../lib/confidence";
import { Dd, Div, Dl, Dt, H2, H3, Img, Li, P, Section, Span, Ul } from "@/dom/dom";

interface AnalysisCardProps {
  analysis: AnalysisResponse | null;
}

function ConfidenceBar({ value }: { value: number }) {
  return (
    <Div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <Div
        className="h-full rounded-full bg-indigo-500"
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </Div>
  );
}

export default function AnalysisCard({ analysis }: AnalysisCardProps) {
  if (!analysis) {
    return (
      <Section className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-center">
        <H2 className="text-lg font-semibold text-slate-700">Analysis results</H2>
        <P className="mt-2 text-sm text-slate-500">
          Upload a photo above and the AI assessment will appear here.
        </P>
      </Section>
    );
  }

  const { result, image_url } = analysis;

  return (
    <Section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <Div className="flex items-start justify-between gap-4">
        <Div>
          <H2 className="text-lg font-semibold text-slate-800">Analysis results</H2>
          {/*
            The model version used to sit here. It is an answer to a question a
            pet owner did not ask, and it was the first thing under the heading.
            It is still available — on the analysis's own page, under "Technical
            details" — for the one conversation that needs it.
          */}
          <P className="text-xs text-slate-400">What the app thinks, from the photo</P>
        </Div>
        <Img
          src={image_url}
          alt="Analyzed pet"
          className="h-16 w-16 rounded-lg object-cover ring-1 ring-slate-200"
        />
      </Div>

      <Dl className="mt-5 grid grid-cols-2 gap-4">
        <Div className="rounded-xl bg-slate-50 p-4">
          <Dt className="text-xs font-medium uppercase tracking-wide text-slate-500">Species</Dt>
          <Dd className="mt-1 text-xl font-semibold text-slate-800">
            {capitalize(result.species)}
          </Dd>
          <Dd className="mt-1">
            <Span
              className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${confidencePill(
                result.species_confidence,
              )}`}
            >
              {confidenceLabel(result.species_confidence)}
            </Span>
            {/*
              The figure survives, one size down and after the word. Removing it
              outright would be hiding something an owner is entitled to see;
              leading with it is what made "91%" read as an accuracy rate.
            */}
            <Span className="ml-2 text-xs text-slate-400">
              {formatMatchScore(result.species_confidence)} match
            </Span>
          </Dd>
          {/*
            The confidence figure is a choice BETWEEN dog and cat, not a
            judgement that the photo contains either. The model has two classes,
            so a rabbit, a hamster or a houseplant all come back as one of them
            with a number beside it, and the number is the most convincing part
            of the answer. A pet profile catches this before the upload; an
            unlinked photo has nothing to catch it with, so the card says it.
          */}
          <Dd className="mt-2 text-xs leading-relaxed text-slate-400">
            This model chooses between dog and cat only. It will name one of them for any photo,
            including of another animal.
          </Dd>
        </Div>

        <Div className="rounded-xl bg-slate-50 p-4">
          <Dt className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Estimated age
          </Dt>
          <Dd className="mt-1 text-xl font-semibold text-slate-800">
            {capitalize(result.age_estimate.category)}
          </Dd>
          <Dd className="text-xs text-slate-500">
            {formatYearsRange(result.age_estimate.min_years, result.age_estimate.max_years)}
          </Dd>
          <Dd className="mt-1">
            <Span
              className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${confidencePill(
                result.age_estimate.confidence,
              )}`}
            >
              {confidenceLabel(result.age_estimate.confidence)}
            </Span>
            <Span className="ml-2 text-xs text-slate-400">
              {formatMatchScore(result.age_estimate.confidence)} match
            </Span>
          </Dd>
        </Div>
      </Dl>

      <Div className="mt-5">
        <H3 className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Breed candidates
        </H3>
        <Ul className="mt-2 space-y-3">
          {result.breed_candidates.map((candidate) => (
            <Li key={candidate.breed}>
              <Div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
                <Span className="font-medium text-slate-700">{candidate.breed}</Span>
                <Span className="text-xs text-slate-500">
                  {confidenceLabel(candidate.confidence)}{" "}
                  <Span className="text-slate-400">
                    ({formatMatchScore(candidate.confidence)} match)
                  </Span>
                </Span>
              </Div>
              <ConfidenceBar value={candidate.confidence} />
            </Li>
          ))}
        </Ul>
      </Div>

      {result.characteristics.length > 0 && (
        <Div className="mt-5">
          <H3 className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Observed characteristics
          </H3>
          <Ul className="mt-2 flex flex-wrap gap-2">
            {result.characteristics.map((trait) => (
              <Li
                key={trait}
                className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700"
              >
                {trait}
              </Li>
            ))}
          </Ul>
        </Div>
      )}

      {/*
        Said once, near the bands rather than buried at the bottom, because a
        reader who has just seen "Strong match" three times needs to know what
        the word is a measurement of before they act on it.
      */}
      <P className="mt-5 text-xs leading-relaxed text-slate-500">{CONFIDENCE_EXPLANATION}</P>

      <P className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
        AI estimates are informational only and not a substitute for a veterinary examination.
      </P>
    </Section>
  );
}
