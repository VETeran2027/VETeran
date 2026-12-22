import type { ReactNode } from "react";
import { PawIcon } from "./icons";
import { PeekingCard } from "../brand/PeekingAnimal";
import { Div, H3, P, Span } from "@/dom/dom";

interface EmptyStateProps {
  /** An icon element, typically from ui/icons. Defaults to the paw mark. */
  icon?: ReactNode;
  title: string;
  description?: string;
  /** Typically a Button that starts the relevant flow. */
  action?: ReactNode;
}

export default function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <PeekingCard animal="bunny" left="62%">
    <Div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-12 text-center">
      <Span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-primary-700">
        {icon ?? <PawIcon className="h-6 w-6" />}
      </Span>
      <H3 className="mt-3 text-base font-semibold text-slate-700">{title}</H3>
      {description && <P className="mt-1 max-w-sm text-sm text-slate-500">{description}</P>}
      {action && <Div className="mt-4">{action}</Div>}
    </Div>
    </PeekingCard>
  );
}
