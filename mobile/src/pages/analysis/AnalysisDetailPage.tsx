import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "@/dom/router";
import { ApiError, getAnalysis } from "../../api/client";
import AnalysisCard from "../../components/AnalysisCard";
import ProfileConflictNotice from "../../components/ProfileConflictNotice";
import AnalysisControls from "../../components/AnalysisControls";
import TriageResultCard from "../../components/TriageResultCard";
import { ArrowLeftIcon, Badge, Button, Card, Spinner } from "../../components/ui";
import { capitalize, formatDateTime } from "../../lib/format";
import type { AnalysisDetail, AnalysisResponse, SymptomIntake } from "../../types";
import { Dd, Details, Div, Dl, Dt, H1, H2, H3, Button as HButton, Img, Li, P, Section, Span, Summary, Ul, getElementById } from "@/dom/dom";

// Was formatting in the reader's locale while the page around it is
// English. `formatDateTime` uses the app's one locale, like everything else.
const formatTimestamp = formatDateTime;

const FRIENDLY_VALUES: Record<string, string> = {
  h12_to_24h: "12 to 24 hours",
  under_12h: "Under 12 hours",
  over_24h: "Over 24 hours",
  days_2_7: "2 to 7 days",
  weeks_1_4: "1 to 4 weeks",
  over_month: "Over a month",
};

function humanize(value: string): string {
  const friendly = FRIENDLY_VALUES[value];
  if (friendly) return friendly;
  const spaced = value.replaceAll("_", " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function IntakeDetails({ intake }: { intake: SymptomIntake }) {
  const rows = [
    ["Main concern", humanize(intake.concern)],
    ["Body area", intake.body_area ? humanize(intake.body_area) : null],
    ["Duration", intake.duration ? humanize(intake.duration) : null],
    ["Trend", intake.trend ? humanize(intake.trend) : null],
    ["Time since eating", intake.time_since_eating ? humanize(intake.time_since_eating) : null],
    ["How much it bothers them", intake.itch_level ? humanize(intake.itch_level) : null],
    ["How widespread", intake.skin_spread ? humanize(intake.skin_spread) : null],
    [
      "Chronic illness",
      intake.has_chronic_illness == null ? null : intake.has_chronic_illness ? "Yes" : "No",
    ],
    [
      "Putting weight on limb",
      intake.weight_bearing == null ? null : intake.weight_bearing ? "Yes" : "No",
    ],
  ].filter((row): row is [string, string] => row[1] !== null);

  return (
    <Card title="Reported symptoms" description="The answers recorded before this photo was analyzed.">
      <Dl className="mt-5 grid gap-4 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <Div key={label}>
            <Dt className="text-xs font-medium uppercase text-slate-500">{label}</Dt>
            <Dd className="mt-1 text-sm font-medium text-slate-800">{value}</Dd>
          </Div>
        ))}
      </Dl>
      {intake.red_flags.length > 0 && (
        <Div className="mt-5 border-t border-slate-200 pt-4">
          <H3 className="text-xs font-medium uppercase text-slate-500">Reported warning signs</H3>
          <Ul className="mt-2 flex flex-wrap gap-2">
            {intake.red_flags.map((flag) => (
              <Li key={flag}>
                <Badge variant="danger">{humanize(flag)}</Badge>
              </Li>
            ))}
          </Ul>
        </Div>
      )}
    </Card>
  );
}

export default function AnalysisDetailPage() {
  const { analysisId } = useParams();
  const location = useLocation();
  const requestedReturn = (location.state as { from?: string } | null)?.from;
  const returnTo = requestedReturn?.startsWith("/analysis/history")
    ? requestedReturn
    : "/analysis/history";

  const [analysis, setAnalysis] = useState<AnalysisDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAnalysis = useCallback(async () => {
    if (!analysisId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      setAnalysis(await getAnalysis(analysisId));
    } catch (error) {
      setLoadError(error instanceof ApiError ? error.message : "Could not load this analysis.");
    } finally {
      setIsLoading(false);
    }
  }, [analysisId]);

  useEffect(() => {
    void loadAnalysis();
  }, [loadAnalysis]);

  const analysisResponse: AnalysisResponse | null = analysis
    ? {
        analysis_id: analysis.id,
        animal_id: analysis.animal?.id ?? null,
        image_url: analysis.image_url,
        created_at: analysis.created_at,
        result: analysis.result,
        triage: analysis.triage,
        conflicts: analysis.conflicts,
      }
    : null;

  return (
    <Div className="mx-auto max-w-3xl">
      <Link
        to={returnTo}
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to analysis history
      </Link>

      {isLoading && <Div className="flex justify-center py-20"><Spinner /></Div>}

      {!isLoading && loadError && (
        <Div className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          {loadError}{" "}
          <HButton onClick={() => void loadAnalysis()} className="font-medium underline">Retry</HButton>
        </Div>
      )}

      {!isLoading && analysis && analysisResponse && (
        <Div className="space-y-6">
          <Div className="flex flex-wrap items-end justify-between gap-4">
            <Div>
              <H1 className="text-2xl font-bold text-slate-800">Analysis details</H1>
              <P className="mt-1 text-sm text-slate-500">{formatTimestamp(analysis.created_at)}</P>
              {analysis.correction && (
                <Badge variant="primary" className="mt-2">
                  Corrected by you
                </Badge>
              )}
            </Div>
            <Link to={analysis.animal ? `/analyze?pet=${analysis.animal.id}` : "/analyze"}>
              <Button variant="secondary">Analyze another photo</Button>
            </Link>
          </Div>

          <Section className="grid overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200 md:grid-cols-[minmax(0,1.35fr)_minmax(16rem,0.65fr)]">
            <Div className="flex min-h-64 items-center justify-center bg-slate-100 p-4">
              <Img
                src={analysis.image_url}
                alt={`Analyzed ${analysis.result.species}`}
                className="max-h-[32rem] w-full rounded-lg object-contain"
              />
            </Div>
            <Div className="p-5">
              <H2 className="text-lg font-semibold text-slate-800">
                {capitalize(analysis.result.species)} analysis
              </H2>
              <Dl className="mt-5 space-y-4">
                <Div>
                  <Dt className="text-xs font-medium uppercase text-slate-500">Linked pet</Dt>
                  <Dd className="mt-1 text-sm font-medium text-slate-800">
                    {analysis.animal ? (
                      <Link to={`/pets/${analysis.animal.id}`} className="text-primary-600 hover:text-primary-700">
                        {analysis.animal.name}
                      </Link>
                    ) : "Not linked to a pet"}
                  </Dd>
                </Div>
                {/*
                  The owner's version, where the model's used to be the only
                  version. Shown first and labelled as theirs, with what the app
                  said kept underneath — the record of the prediction is the
                  point of storing this at all, so it is never removed, only
                  demoted.
                */}
                {analysis.correction && (
                  <Div>
                    <Dt className="text-xs font-medium uppercase text-slate-500">
                      Your correction
                    </Dt>
                    <Dd className="mt-1 space-y-0.5 text-sm text-slate-800">
                      {analysis.correction.species && (
                        <P>
                          <Span className="font-medium">Species:</Span>{" "}
                          {capitalize(analysis.correction.species)}{" "}
                          <Span className="text-xs text-slate-400">
                            (app said {capitalize(analysis.result.species)})
                          </Span>
                        </P>
                      )}
                      {analysis.correction.breed && (
                        <P>
                          <Span className="font-medium">Breed:</Span> {analysis.correction.breed}{" "}
                          {analysis.result.breed_candidates[0] && (
                            <Span className="text-xs text-slate-400">
                              (app said {analysis.result.breed_candidates[0].breed})
                            </Span>
                          )}
                        </P>
                      )}
                      {analysis.correction.age_category && (
                        <P>
                          <Span className="font-medium">Age:</Span>{" "}
                          {capitalize(analysis.correction.age_category)}{" "}
                          <Span className="text-xs text-slate-400">
                            (app said {capitalize(analysis.result.age_estimate.category)})
                          </Span>
                        </P>
                      )}
                      {analysis.correction.note && (
                        <P className="mt-1 text-sm italic text-slate-600">
                          &ldquo;{analysis.correction.note}&rdquo;
                        </P>
                      )}
                    </Dd>
                  </Div>
                )}
              </Dl>

              {/*
                The model version and the record id live here now. Both are real
                and both are occasionally needed — for a support conversation,
                or for somebody checking which build produced a result — but
                neither is something a pet owner opened this page to read, and
                the version string was the first line under the heading.
              */}
              <Details className="mt-5 border-t border-slate-100 pt-4">
                <Summary className="cursor-pointer text-xs font-medium uppercase tracking-wide text-slate-400 hover:text-slate-600">
                  Technical details
                </Summary>
                <Dl className="mt-3 space-y-3">
                  <Div>
                    <Dt className="text-xs font-medium uppercase text-slate-500">Model version</Dt>
                    <Dd className="mt-1 font-mono text-xs text-slate-500">
                      {analysis.result.model_version}
                    </Dd>
                  </Div>
                  <Div>
                    <Dt className="text-xs font-medium uppercase text-slate-500">Record ID</Dt>
                    <Dd className="mt-1 break-all font-mono text-xs text-slate-500">
                      {analysis.id}
                    </Dd>
                  </Div>
                </Dl>
              </Details>
            </Div>
          </Section>

          {/*
            Above the result, not below it. A reader who has already taken in
            "Beagle" and moved on will not go back for a caveat printed
            underneath, and the whole point of this panel is that it is read
            before the number is believed.
          */}
          {analysis.animal && analysis.conflicts.length > 0 && (
            <ProfileConflictNotice
              conflicts={analysis.conflicts}
              petName={analysis.animal.name}
              petId={analysis.animal.id}
              onCorrect={() => {
                const controls = getElementById("analysis-controls");
                if (!controls) return;
                /*
                 * No `behavior: "smooth"`, and focus as well as scroll.
                 *
                 * Smooth scrolling is silently a no-op in some environments -
                 * headless Chrome and several embedded webviews - so the
                 * button did nothing at all when tested, with no error to
                 * explain it. The default jump works everywhere.
                 *
                 * The focus matters more than the scroll: this control says
                 * "correct this analysis", and somebody using a keyboard or a
                 * screen reader needs the caret to arrive there too, not just
                 * the viewport.
                 */
                controls.scrollIntoView({ block: "start" });
                controls.focus();
              }}
            />
          )}

          {analysis.triage && <TriageResultCard triage={analysis.triage} />}
          <AnalysisCard analysis={analysisResponse} />
          {analysis.intake && <IntakeDetails intake={analysis.intake} />}

          {/* `tabIndex={-1}` so the notice above can move focus here without
              putting the wrapper into the tab order for everybody else. */}
          <Div id="analysis-controls" tabIndex={-1} className="scroll-mt-20 outline-none">
            <AnalysisControls analysis={analysis} onChanged={setAnalysis} />
          </Div>
        </Div>
      )}
    </Div>
  );
}
