import type { ReactNode } from "react";
import { Div, H2, P, Section } from "@/dom/dom";

interface CardProps {
  title?: string;
  description?: string;
  /** Rendered on the right side of the header row (e.g. an action button). */
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
}

export default function Card({ title, description, action, className = "", children }: CardProps) {
  return (
    <Section className={`rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200 ${className}`}>
      {(title || action) && (
        <Div className="flex items-start justify-between gap-4">
          <Div>
            {title && <H2 className="text-lg font-semibold text-slate-800">{title}</H2>}
            {description && <P className="mt-1 text-sm text-slate-500">{description}</P>}
          </Div>
          {action}
        </Div>
      )}
      {children}
    </Section>
  );
}
