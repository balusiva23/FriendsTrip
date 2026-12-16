"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ArrowLeft, Loader2, PlaneTakeoff } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { createTrip } from "@/lib/firestore";
import { AppShell } from "@/components/layout/AppShell";
import { SUPPORTED_CURRENCIES, toMinorUnits } from "@/utils/currency";
import type { CurrencyCode } from "@/types";

const createTripSchema = z
  .object({
    name: z.string().trim().min(2, "Trip name must be at least 2 characters.").max(80),
    destination: z.string().trim().min(2, "Destination is required.").max(100),
    startDate: z.string().min(1, "Start date is required."),
    endDate: z.string().min(1, "End date is required."),
    description: z.string().max(500).optional(),
    coverImage: z
      .string()
      .trim()
      .refine(
        (val) => !val || val.startsWith("https://") || val.startsWith("http://"),
        "Cover image must be a valid http(s) URL or left blank."
      )
      .optional(),
    currency: z.enum(["INR", "USD", "EUR", "GBP", "THB", "AED", "SGD"]),
    estimatedBudget: z
      .string()
      .refine((val) => {
        const n = Number(val);
        return Number.isFinite(n) && n >= 0;
      }, "Enter a valid budget amount (0 or higher)."),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "Return date must be on or after the departure date.",
    path: ["endDate"],
  });

type CreateTripFormValues = z.infer<typeof createTripSchema>;

export default function CreateTripPage() {
  const router = useRouter();
  const { userProfile } = useAuth();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateTripFormValues>({
    resolver: zodResolver(createTripSchema),
    defaultValues: {
      name: "",
      destination: "",
      startDate: "",
      endDate: "",
      description: "",
      coverImage: "",
      currency: (userProfile?.preferredCurrency as CurrencyCode) || "INR",
      estimatedBudget: "50000",
    },
  });

  const onSubmit = async (values: CreateTripFormValues) => {
    if (!userProfile) return;
    try {
      const { tripId } = await createTrip(
        {
          name: values.name,
          destination: values.destination,
          startDate: values.startDate,
          endDate: values.endDate,
          description: values.description || "",
          coverImage: values.coverImage || "",
          currency: values.currency,
          estimatedBudgetPaise: toMinorUnits(values.estimatedBudget),
        },
        userProfile
      );

      toast.success("Trip created! You are the Primary Admin.");
      router.push(`/trips/${tripId}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create trip.");
    }
  };

  return (
    <AppShell
      title="Create a New Trip"
      subtitle="You will automatically become Primary Admin and get a private invite code to share with friends."
      actions={
        <Link
          href="/trips"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Trips
        </Link>
      }
    >
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Trip Name *
            </label>
            <input
              type="text"
              placeholder="e.g. Andaman Trip 2027"
              {...register("name")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.name ? (
              <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Destination *
            </label>
            <input
              type="text"
              placeholder="e.g. Port Blair & Havelock Island"
              {...register("destination")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.destination ? (
              <p className="mt-1 text-xs text-red-600">{errors.destination.message}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Departure Date *
            </label>
            <input
              type="date"
              {...register("startDate")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.startDate ? (
              <p className="mt-1 text-xs text-red-600">{errors.startDate.message}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Return Date *
            </label>
            <input
              type="date"
              {...register("endDate")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.endDate ? (
              <p className="mt-1 text-xs text-red-600">{errors.endDate.message}</p>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Currency *
            </label>
            <select
              {...register("currency")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            >
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.symbol} — {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Estimated Total Budget *
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              placeholder="50000"
              {...register("estimatedBudget")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.estimatedBudget ? (
              <p className="mt-1 text-xs text-red-600">{errors.estimatedBudget.message}</p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Description
            </label>
            <textarea
              rows={3}
              placeholder="Short summary of the plan, flights, or meetup notes..."
              {...register("description")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              Cover Image URL (Optional)
            </label>
            <input
              type="url"
              placeholder="https://example.com/beach.jpg (leave blank for default theme)"
              {...register("coverImage")}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
            {errors.coverImage ? (
              <p className="mt-1 text-xs text-red-600">{errors.coverImage.message}</p>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            href="/trips"
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
          >
            {isSubmitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <PlaneTakeoff className="h-4 w-4" />
            )}
            <span>{isSubmitting ? "Creating..." : "Create Trip"}</span>
          </button>
        </div>
      </form>
    </AppShell>
  );
}
