"use client";

import React from "react";
import Link from "next/link";
import { Clock } from "lucide-react";

export function UpcomingPhaseCard({
  phase,
  title,
  description,
  tripId,
}: {
  phase: string;
  title: string;
  description: string;
  tripId: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
        <Clock className="h-6 w-6" />
      </div>
      <p className="mt-4 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
        {phase}
      </p>
      <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      <Link
        href={`/trips/${tripId}`}
        className="mt-5 inline-flex items-center rounded-xl bg-blue-900 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
      >
        Back to Trip Overview
      </Link>
    </div>
  );
}
