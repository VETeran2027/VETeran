import { useEffect, useState } from "react";
import { getSpecialties } from "../api/client";
import type { SpecialtyOption } from "../types";
import { Button, Div, Input, Label, Option, P, Section, Select, Span } from "@/dom/dom";

export interface VetFilterState {
  verifiedOnly: boolean;
  acceptingOnly: boolean;
  specialties: string[];
  openNow: boolean;
  maxFee: number | null;
  hasAvailability: boolean;
  radiusKm: number | null;
  sort: "relevance" | "distance" | "price" | "soonest";
}

export const EMPTY_FILTERS: VetFilterState = {
  verifiedOnly: false,
  acceptingOnly: false,
  specialties: [],
  openNow: false,
  maxFee: null,
  hasAvailability: false,
  radiusKm: null,
  sort: "relevance",
};

/** Where the searcher is, once they have said. */
export interface Position {
  lat: number;
  lng: number;
}

/*
 * The filters, and the sentence that has to sit under them.
 *
 * Every one of these narrows to practices that have PUBLISHED the thing being
 * filtered on, and that is not obvious from a tick-box. A clinic that never
 * entered its opening hours vanishes the moment somebody ticks "open now" —
 * not because it is shut, but because nobody can say. Silently dropping real
 * practices out of a directory an owner is searching in an emergency is the
 * worst thing this feature could do, so the panel says it out loud instead of
 * hoping nobody notices.
 */
export default function VetFilters({
  value,
  onChange,
  position,
  onLocate,
  locating,
  locationError,
}: {
  value: VetFilterState;
  onChange: (next: VetFilterState) => void;
  position: Position | null;
  onLocate: () => void;
  locating: boolean;
  locationError: string | null;
}) {
  const [specialties, setSpecialties] = useState<SpecialtyOption[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // The catalogue comes from the server so this list can never drift from
    // the one the filter actually matches against.
    getSpecialties()
      .then(setSpecialties)
      .catch(() => setSpecialties([]));
  }, []);

  const set = <K extends keyof VetFilterState>(key: K, next: VetFilterState[K]) =>
    onChange({ ...value, [key]: next });

  const toggleSpecialty = (slug: string) =>
    set(
      "specialties",
      value.specialties.includes(slug)
        ? value.specialties.filter((item) => item !== slug)
        : [...value.specialties, slug],
    );

  const activeCount =
    (value.verifiedOnly ? 1 : 0) +
    (value.acceptingOnly ? 1 : 0) +
    value.specialties.length +
    (value.openNow ? 1 : 0) +
    (value.maxFee != null ? 1 : 0) +
    (value.hasAvailability ? 1 : 0) +
    (value.radiusKm != null ? 1 : 0);

  return (
    <Section className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
      <Div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-expanded={open}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700"
        >
          Filters{activeCount > 0 ? ` (${activeCount})` : ""}
        </Button>

        {/*
          Location is asked for, never taken. The browser prompts, and until
          somebody answers it the distance column simply does not exist — which
          is why the sort option below is disabled rather than silently doing
          nothing.
        */}
        <Button
          type="button"
          onClick={onLocate}
          disabled={locating}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-700 disabled:opacity-50"
        >
          {locating
            ? "Finding you…"
            : position
              ? "Update my location"
              : "Use my location"}
        </Button>

        <Span className="ml-auto flex items-center gap-2">
          <Label htmlFor="vet-sort" className="text-xs text-slate-500">
            Sort
          </Label>
          <Select
            id="vet-sort"
            value={value.sort}
            onChange={(event) => set("sort", event.target.value as VetFilterState["sort"])}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs text-slate-700"
          >
            <Option value="relevance">Verified first</Option>
            <Option value="distance" disabled={!position}>
              Nearest {position ? "" : "(needs your location)"}
            </Option>
            <Option value="price">Lowest price</Option>
            <Option value="soonest">Soonest opening</Option>
          </Select>
        </Span>
      </Div>

      {locationError && (
        <P className="mt-2 text-xs text-amber-700" role="alert">
          {locationError}
        </P>
      )}
      {position && (
        <P className="mt-2 text-xs text-slate-500">
          Measuring from your device&apos;s location. Distances are straight-line, not
          driving distance.
        </P>
      )}

      {open && (
        <Div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
          <Div className="flex flex-wrap gap-4 text-sm text-slate-700">
            <Label className="inline-flex items-center gap-2">
              <Input
                type="checkbox"
                checked={value.verifiedOnly}
                onChange={(event) => set("verifiedOnly", event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary-600"
              />
              Verified only
            </Label>
            <Label className="inline-flex items-center gap-2">
              <Input
                type="checkbox"
                checked={value.acceptingOnly}
                onChange={(event) => set("acceptingOnly", event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary-600"
              />
              Taking appointment requests
            </Label>
            <Label className="inline-flex items-center gap-2">
              <Input
                type="checkbox"
                checked={value.openNow}
                onChange={(event) => set("openNow", event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary-600"
              />
              Open right now
            </Label>
            <Label className="inline-flex items-center gap-2">
              <Input
                type="checkbox"
                checked={value.hasAvailability}
                onChange={(event) => set("hasAvailability", event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-primary-600"
              />
              Has published times
            </Label>
          </Div>

          <Div>
            <P className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Specialty
            </P>
            <Div className="flex flex-wrap gap-2">
              {specialties.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  onClick={() => toggleSpecialty(option.value)}
                  aria-pressed={value.specialties.includes(option.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    value.specialties.includes(option.value)
                      ? "bg-primary-600 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {option.label}
                </Button>
              ))}
            </Div>
          </Div>

          <Div className="flex flex-wrap gap-4">
            <Label className="text-sm text-slate-700">
              <Span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Within
              </Span>
              <Select
                value={value.radiusKm ?? ""}
                onChange={(event) =>
                  set("radiusKm", event.target.value ? Number(event.target.value) : null)
                }
                disabled={!position}
                className="mt-1 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm disabled:bg-slate-50 disabled:text-slate-400"
              >
                <Option value="">Any distance</Option>
                <Option value="5">5 km</Option>
                <Option value="10">10 km</Option>
                <Option value="25">25 km</Option>
                <Option value="50">50 km</Option>
              </Select>
              {!position && (
                <Span className="mt-1 block text-xs text-slate-400">
                  Needs your location
                </Span>
              )}
            </Label>

            <Label className="text-sm text-slate-700">
              <Span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                Consultation from, at most
              </Span>
              <Input
                type="number"
                min={0}
                step={50}
                value={value.maxFee ?? ""}
                onChange={(event) =>
                  set("maxFee", event.target.value === "" ? null : Number(event.target.value))
                }
                placeholder="Any price"
                className="mt-1 w-36 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              />
              {/*
                Named precisely. The filter compares the BOTTOM of each
                practice's range, because that is the only figure a clinic
                quoting "400-900" has committed to — and a box labelled just
                "max price" would promise the visit costs no more than this.
              */}
              <Span className="mt-1 block text-xs text-slate-400">
                Matches the lowest price a practice quotes
              </Span>
            </Label>
          </Div>

          <P className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">
            <Span className="font-semibold">These filters narrow to practices that have
            published the detail.</Span>{" "}
            A clinic that has not entered its opening hours is not a closed clinic, one with
            no address on file is not far away, and one with no published times is not fully
            booked — but each disappears while the matching filter is on. Clear the filters to
            see everyone.
          </P>

          {activeCount > 0 && (
            <Button
              type="button"
              onClick={() => onChange({ ...EMPTY_FILTERS, sort: value.sort })}
              className="text-sm font-medium text-primary-600"
            >
              Clear filters
            </Button>
          )}
        </Div>
      )}
    </Section>
  );
}
