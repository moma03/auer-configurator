import type { ReactNode } from 'react';

interface SectionProps {
  title: string;
  hint?: string;
  children: ReactNode;
}

/** A heading, an optional one-line explanation, then the fields. Rules do the separating. */
export function Section({ title, hint, children }: SectionProps) {
  return (
    <section className="border-t border-rule py-5 first:border-t-0 first:pt-0">
      <h2 className="text-xl leading-tight">{title}</h2>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-3 flex flex-col gap-4">{children}</div>
    </section>
  );
}
