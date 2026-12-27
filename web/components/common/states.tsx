import { AlertTriangle, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/http";
import { STATUS_META, TONES } from "@/lib/status";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-md bg-slate-200", className)} />;
}

export function EmptyState({ icon: Icon, title, children, action }: { icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <Icon aria-hidden className="mb-4 size-10 text-slate-400" />
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {children && <p className="mt-1 max-w-sm text-sm text-slate-600">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = "This couldn't be loaded" }: { error: unknown; onRetry?: () => void; title?: string }) {
  const reference = error instanceof ApiError ? error.correlationId : undefined;
  return (
    <div role="alert" className="flex flex-col items-center px-6 py-16 text-center">
      <AlertTriangle aria-hidden className="mb-4 size-10 text-red-700" />
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      <p className="mt-1 max-w-sm text-sm text-slate-700">{errorMessage(error)}</p>
      {reference && <p className="mt-2 font-mono text-xs text-slate-500">Reference {reference}</p>}
      {onRetry && (
        <Button variant="outline" className="mt-5" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function StatusBadge({ status, prefix }: { status: string; prefix?: string }) {
  const { tone, icon: Icon } = STATUS_META[status] ?? { tone: "slate" as const };
  return (
    <span className={cn("inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold", TONES[tone])}>
      {Icon && <Icon aria-hidden className="size-3.5" />}
      {prefix && <span className="font-normal">{prefix}</span>}
      {status}
    </span>
  );
}

export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-950">{title}</h1>
        {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-700">{children}</kbd>;
}
