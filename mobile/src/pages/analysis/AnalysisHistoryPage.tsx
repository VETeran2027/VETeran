import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "@/dom/router";
import { ApiError, getAnalyses, getAnimals } from "../../api/client";
import {
  ArrowLeftIcon,
  Badge,
  Button,
  ChevronRightIcon,
  EmptyState,
  Select,
  Spinner,
} from "../../components/ui";
import { capitalize, formatRelativeTime } from "../../lib/format";
import { confidenceLabel, confidencePill } from "../../lib/confidence";
import type { AnalysisHistoryItem, Animal } from "../../types";
import { Div, H1, Button as HButton, Img, Li, P, Span, Time, Ul } from "@/dom/dom";

const ALL_PETS = "";

function HistoryRow({ item, backTo }: { item: AnalysisHistoryItem; backTo: string }) {
  const { result } = item;
  const topBreed = result.breed_candidates[0];
  return (
    <Li>
      <Link
        to={`/analysis/${item.id}`}
        state={{ from: backTo }}
        className="group flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition hover:border-primary-300 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
      >
        <Img
          src={item.image_url}
          alt={`Analyzed ${result.species}`}
          className="h-16 w-16 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
        />
        <Div className="min-w-0 flex-1">
          <Div className="flex flex-wrap items-center gap-2">
            <Span className="font-semibold text-slate-800 group-hover:text-primary-700">
              {capitalize(result.species)}
            </Span>
            {/*
              The band, not the bare percentage. This row said "91% confidence",
              which reads as "right 91% of the time" — a claim about measured
              accuracy that nobody has measured. The figure is still on the
              analysis's own page, after the word that frames it.
            */}
            <Span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${confidencePill(
                result.species_confidence,
              )}`}
            >
              {confidenceLabel(result.species_confidence)}
            </Span>
            {item.animal ? (
              <Badge variant="primary">{item.animal.name}</Badge>
            ) : (
              <Badge variant="neutral">Not linked</Badge>
            )}
            {/*
              So a corrected row is recognisable without opening it. The list is
              where an owner goes looking for the one they fixed, and every row
              otherwise shows the app's own guess as though nobody had disagreed.
            */}
            {item.correction && <Badge variant="primary">Corrected</Badge>}
            {/*
              Only the serious ones earn a badge here. A breed disagreement is
              routine for any mixed-breed rescue, and a list where most rows
              carry a warning is a list where the warning means nothing - which
              would cost exactly the species and age rows this is for.
            */}
            {item.conflicts.some((conflict) => conflict.severity === "high") && (
              <Badge variant="warning">Does not match profile</Badge>
            )}
            {item.triage && (
              <Badge
                variant={
                  item.triage.level === "red"
                    ? "danger"
                    : item.triage.level === "amber"
                      ? "warning"
                      : // Only an explicit `green` earns the success styling.
                        // `unassessed` — and any level a stored verdict carries
                        // that this build does not know — stays neutral.
                        item.triage.level === "green"
                        ? "success"
                        : "neutral"
                }
              >
                {item.triage.headline}
              </Badge>
            )}
          </Div>
          <P className="mt-1 truncate text-sm text-slate-600">
            {/*
              "Likely X (62%)" hard-coded the word "Likely" regardless of how
              weak the match was, then put a bare percentage beside it. The word
              now comes from the figure instead of contradicting it.
            */}
            {topBreed
              // Breed first. "Strong match: Beagle" led with our own bookkeeping;
              // the reader is scanning for the breed, and the strength of the
              // match qualifies it rather than announcing it.
              ? `${topBreed.breed} — ${confidenceLabel(topBreed.confidence).toLowerCase()}`
              : "No breed estimate"}
            {" / "}
            {result.age_estimate.category} age
          </P>
        </Div>
        <Div className="flex shrink-0 items-center gap-2 text-slate-400">
          <Time className="hidden text-xs sm:block" dateTime={item.created_at}>
            {formatRelativeTime(item.created_at)}
          </Time>
          <ChevronRightIcon className="h-5 w-5 transition group-hover:translate-x-0.5 group-hover:text-primary-600" />
        </Div>
      </Link>
    </Li>
  );
}

export default function AnalysisHistoryPage() {
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const petFilter = searchParams.get("pet") ?? ALL_PETS;

  const [items, setItems] = useState<AnalysisHistoryItem[]>([]);
  const [pets, setPets] = useState<Animal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    getAnimals()
      .then(setPets)
      .catch(() => setPets([]));
  }, []);

  const loadItems = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setItems(await getAnalyses(petFilter === ALL_PETS ? null : petFilter));
    } catch (err) {
      setLoadError(
        err instanceof ApiError ? err.message : "Could not load the history. Is the backend running?",
      );
    } finally {
      setIsLoading(false);
    }
  }, [petFilter]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const filterOptions = useMemo(
    () => [
      { value: ALL_PETS, label: "All analyses" },
      ...pets.map((pet) => ({ value: pet.id, label: `${pet.name} (${capitalize(pet.species)})` })),
    ],
    [pets],
  );

  return (
    <Div className="mx-auto max-w-3xl">
      <Link
        to="/analyze"
        className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-primary-600 hover:text-primary-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-600"
      >
        <ArrowLeftIcon className="h-4 w-4" />
        Back to analyze
      </Link>
      <Div className="flex flex-wrap items-end justify-between gap-4">
        <Div>
          <H1 className="text-2xl font-bold text-slate-800">Analysis history</H1>
          <P className="mt-1 text-sm text-slate-500">
            Select an analysis to inspect its full results and reported symptoms.
          </P>
        </Div>
        <Div className="w-56">
          <Select
            label="Filter by pet"
            value={petFilter}
            onChange={(event) => {
              const value = event.target.value;
              setSearchParams(value === ALL_PETS ? {} : { pet: value });
            }}
            options={filterOptions}
          />
        </Div>
      </Div>

      <Div className="mt-6">
        {isLoading && (
          <Div className="flex justify-center py-16">
            <Spinner />
          </Div>
        )}

        {!isLoading && loadError && (
          <Div className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700" role="alert">
            {loadError}{" "}
            <HButton onClick={() => void loadItems()} className="font-medium underline">
              Retry
            </HButton>
          </Div>
        )}

        {!isLoading && !loadError && items.length === 0 && (
          <EmptyState
            title={petFilter === ALL_PETS ? "No analyses yet" : "No analyses for this pet yet"}
            description="Upload a photo and the result will be stored here automatically."
            action={
              <Link to={petFilter === ALL_PETS ? "/analyze" : `/analyze?pet=${petFilter}`}>
                <Button>Analyze a photo</Button>
              </Link>
            }
          />
        )}

        {!isLoading && !loadError && items.length > 0 && (
          <Ul className="space-y-3">
            {items.map((item) => (
              <HistoryRow
                key={item.id}
                item={item}
                backTo={`${location.pathname}${location.search}`}
              />
            ))}
          </Ul>
        )}
      </Div>
    </Div>
  );
}
