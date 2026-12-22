import { Link } from "react-router";
import { Compass } from "lucide-react";
import { Card } from "../components/ui/card";

export function NotFoundPage() {
  return (
    <Card className="mx-auto flex max-w-xl flex-col items-center gap-4 p-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-white/5 dark:text-slate-500">
        <Compass aria-hidden="true" className="size-7" />
      </span>
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Page not found</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          The page you are looking for doesn't exist or has been moved.
        </p>
      </div>
      <Link
        to="/"
        className="inline-flex h-10 items-center rounded-xl bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500"
      >
        Back to dashboard
      </Link>
    </Card>
  );
}