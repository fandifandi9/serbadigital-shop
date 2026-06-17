"use client"

import Link from "next/link"
import { useApp } from "@/context/AppContext"
import { BRAND_NAME } from "@/lib/siteBrand"
import { LEGAL_NAV_ORDER, LEGAL_PAGES, type LegalPageKey } from "@/lib/legalContent"

export default function LegalPageShell({
  pageKey,
}: {
  pageKey: LegalPageKey
}) {
  const { lang } = useApp()
  const isEn = lang === "EN"
  const def = LEGAL_PAGES[pageKey]
  const copy = isEn ? def.en : def.id

  const updatedAt = new Date().toLocaleDateString(isEn ? "en-US" : "id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })

  return (
    <section className="mx-auto max-w-5xl px-4 py-10 sm:px-6 md:py-16">
      <header className="mb-8 md:mb-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">{BRAND_NAME}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 md:text-4xl">{copy.title}</h1>
        {copy.intro ? (
          <p className="mt-4 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">{copy.intro}</p>
        ) : null}
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_220px] lg:items-start">
        <article className="space-y-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:p-8">
          {copy.sections.map((section) => (
            <section key={section.title} className="scroll-mt-24">
              <h2 className="text-lg font-semibold text-slate-900 md:text-xl">{section.title}</h2>
              {section.paragraphs?.map((p) => (
                <p key={p.slice(0, 48)} className="mt-3 text-sm leading-7 text-slate-700 md:text-base">
                  {p}
                </p>
              ))}
              {section.list && section.list.length > 0 ? (
                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-700 md:text-base">
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : null}
              {section.subsections?.map((sub) => (
                <div key={sub.title} className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-4 md:p-5">
                  <h3 className="text-base font-semibold text-slate-900">{sub.title}</h3>
                  {sub.paragraphs?.map((p) => (
                    <p key={p.slice(0, 48)} className="mt-2 text-sm leading-7 text-slate-700">
                      {p}
                    </p>
                  ))}
                  {sub.list && sub.list.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-7 text-slate-700">
                      {sub.list.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ))}

          <p className="border-t border-slate-100 pt-6 text-xs leading-6 text-slate-500">
            {isEn
              ? "This document may be updated from time to time to reflect operational policies and applicable legal requirements. Last updated: "
              : "Dokumen ini dapat diperbarui sewaktu-waktu untuk menyesuaikan kebijakan operasional dan ketentuan hukum yang berlaku. Terakhir diperbarui: "}
            {updatedAt}.
          </p>
        </article>

        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-24">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            {isEn ? "Related documents" : "Dokumen terkait"}
          </p>
          <nav className="mt-3 space-y-1" aria-label={isEn ? "Policy navigation" : "Navigasi kebijakan"}>
            {LEGAL_NAV_ORDER.map((key) => {
              const item = LEGAL_PAGES[key]
              const label = isEn ? item.navLabel.en : item.navLabel.id
              const active = key === pageKey
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`block rounded-lg px-3 py-2 text-sm transition ${
                    active
                      ? "bg-slate-900 font-medium text-white"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                  aria-current={active ? "page" : undefined}
                >
                  {label}
                </Link>
              )
            })}
          </nav>
          <Link
            href="/contact"
            className="mt-4 block text-center text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            {isEn ? "Contact us" : "Hubungi kami"}
          </Link>
        </aside>
      </div>
    </section>
  )
}
