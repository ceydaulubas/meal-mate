import type { ReactNode } from 'react';

interface AuthCardProps {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function AuthCard({ title, description, children, footer }: AuthCardProps) {
  return (
    <section className="mx-auto w-full max-w-md">
      <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-9">
        <h1 className="text-center text-2xl font-semibold tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-3 text-center text-sm leading-6 text-slate-500">{description}</p>
        <div className="mt-8">{children}</div>
      </div>
      {footer ? <div className="mt-5 text-center text-sm text-slate-600">{footer}</div> : null}
    </section>
  );
}
