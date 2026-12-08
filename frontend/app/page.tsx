"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AlertCircle, BookOpen, CheckSquare, FilePenLine, TrendingUp } from "lucide-react";
import { AIStatusCard } from "@/components/shared/AIStatusCard";
import { StatusBanner } from "@/components/shared/StatusBanner";
import { api } from "@/services/api";

export default function DashboardPage() {
  const dashQuery = useQuery({
    queryKey: ["dashboard"],
    queryFn: api.getDashboard,
  });

  const data = dashQuery.data;

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-8">
      <StatusBanner />

      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Local-first Azure certification training across Notes, MCQ Lab, and Written Exam Lab.
        </p>
      </header>

      <AIStatusCard />

      {dashQuery.isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900"
            />
          ))}
        </div>
      )}

      {dashQuery.isError && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          Unable to load dashboard metrics from the backend API. Ensure PostgreSQL and FastAPI are
          running.
        </div>
      )}

      {data && (
        <>
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Progress Metrics">
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Total Exams Completed</p>
              <p className="mt-1 text-2xl font-bold">{data.total_exams_completed}</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Average Practice Score</p>
              <p className="mt-1 text-2xl font-bold text-sky-600 dark:text-sky-400">
                {data.average_practice_score}%
              </p>
              <p className="text-[11px] text-slate-500">Platform score (not Microsoft scaled)</p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Incorrect Questions</p>
              <p className="mt-1 text-2xl font-bold text-rose-600 dark:text-rose-400">
                {data.unresolved_incorrect_count}{" "}
                <span className="text-xs font-normal text-slate-500">
                  unresolved / {data.incorrect_question_count} total
                </span>
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <p className="text-xs text-slate-500">Revision Progress</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {data.revision_progress_pct}%
              </p>
            </div>
          </section>

          <section className="space-y-3" aria-label="Certifications">
            <h2 className="text-lg font-semibold">Azure Certifications</h2>
            <div className="grid gap-4 md:grid-cols-3">
              {data.certifications.map((cert) => (
                <article
                  key={cert.id}
                  className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 p-5 dark:border-slate-800"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="rounded bg-sky-100 px-2 py-0.5 font-mono text-xs font-bold text-sky-800 dark:bg-sky-900/40 dark:text-sky-300">
                        {cert.code}
                      </span>
                      <span className="text-xs capitalize text-slate-500">{cert.level}</span>
                    </div>
                    <h3 className="text-base font-semibold">{cert.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{cert.description}</p>
                    {cert.retirement_date && (
                      <p className="rounded bg-amber-100 px-2.5 py-1 text-xs text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                        Retiring {cert.retirement_date} (Successor: AZ-401)
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="grid grid-cols-4 gap-1 text-center text-[11px] text-slate-500">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {cert.resource_count}
                        </p>
                        Sources
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {cert.note_count}
                        </p>
                        Notes
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {cert.approved_mcq_count}
                        </p>
                        MCQs
                      </div>
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {cert.written_question_count}
                        </p>
                        Written
                      </div>
                    </div>

                    <div className="flex gap-2 text-xs">
                      <Link
                        href="/notes"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 py-1.5 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Notes
                      </Link>
                      <Link
                        href="/mcq-lab"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded bg-sky-600 py-1.5 font-medium text-white hover:bg-sky-700"
                      >
                        <CheckSquare className="h-3.5 w-3.5" />
                        MCQ Lab
                      </Link>
                      <Link
                        href="/written-exam"
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-slate-200 py-1.5 hover:bg-slate-100 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <FilePenLine className="h-3.5 w-3.5" />
                        Written
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <TrendingUp className="h-4 w-4 text-sky-600" />
                Recent Exam History
              </div>
              {data.recent_exam_history.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No exams completed yet. Upload study resources in Notes, then start an MCQ exam.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  {data.recent_exam_history.map((exam) => (
                    <li key={exam.session_id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-medium">{exam.title}</p>
                        <p className="text-slate-500">
                          {exam.certification_code} · {exam.session_type} · {exam.status}
                        </p>
                      </div>
                      <span className="font-mono font-semibold">
                        {exam.percentage_score !== null ? `${exam.percentage_score}%` : "In Progress"}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 p-5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <AlertCircle className="h-4 w-4 text-amber-600" />
                Weak Topics
              </div>
              {data.weak_topics.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Topic accuracy metrics will appear here once you complete your first exam.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 text-xs dark:divide-slate-800">
                  {data.weak_topics.map((t) => (
                    <li key={t.topic_id} className="flex items-center justify-between py-2.5">
                      <span>{t.topic_name}</span>
                      <span className="font-mono font-semibold text-amber-700 dark:text-amber-300">
                        {t.accuracy_pct}% ({t.correct_attempts}/{t.total_attempts})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
