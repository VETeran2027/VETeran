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
    <Section className={`rounded-2xl border border-white/80 bg-white p-6 shadow-lg ${className}`}>
      {(title || action) && (
        <Div className="flex items-start justify-between gap-4">
          <Div>
            {title && <H2 className="text-lg font-semibold tracking-tight text-slate-900">{title}</H2>}
            {title && <Div aria-hidden className="mt-1.5 h-1 w-11 rounded-full bg-primary-500" />}
            {description && <P className="mt-1 text-sm text-slate-500">{description}</P>}
          </Div>
          {action}
        </Div>
      )}
      {children}
    </Section>
  );
}
