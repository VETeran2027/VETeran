import EmptyState from "../ui/EmptyState";
import { WrenchIcon } from "../ui/icons";
import { Div, H1 } from "@/dom/dom";

interface PlaceholderPageProps {
  title: string;
  /** Which team member owns building this page. */
  owner: string;
  description: string;
}

/**
 * Route stub so every member's pages are reachable from day one.
 * Replace the stub with the real page component; the route already exists in App.tsx.
 */
export default function PlaceholderPage({ title, owner, description }: PlaceholderPageProps) {
  return (
    <Div className="mx-auto max-w-2xl">
      <H1 className="text-2xl font-bold text-slate-800">{title}</H1>
      <Div className="mt-6">
        <EmptyState
          icon={<WrenchIcon className="h-6 w-6" />}
          title={`Under construction — owned by ${owner}`}
          description={description}
        />
      </Div>
    </Div>
  );
}
