"use client"

import { Check, FileText, Pencil } from "lucide-react"

export type RegisterStep = "terms" | "form" | "done"

type Props = {
  step: RegisterStep
  en?: boolean
}

const STEPS: { id: RegisterStep; labelId: string; labelEn: string; Icon: typeof FileText }[] = [
  { id: "terms", labelId: "Baca Syarat", labelEn: "Read Terms", Icon: FileText },
  { id: "form", labelId: "Isi Formulir", labelEn: "Fill Form", Icon: Pencil },
  { id: "done", labelId: "Selesai", labelEn: "Done", Icon: Check },
]

function stepIndex(s: RegisterStep) {
  return STEPS.findIndex((x) => x.id === s)
}

export default function AffiliateRegisterStepper({ step, en = false }: Props) {
  const current = stepIndex(step)

  return (
    <nav aria-label={en ? "Registration progress" : "Progres pendaftaran"} className="mb-8">
      <ol className="flex items-center justify-center gap-2 sm:gap-4">
        {STEPS.map((s, i) => {
          const done = i < current
          const active = i === current
          const Icon = s.Icon
          return (
            <li key={s.id} className="flex flex-1 max-w-[140px] flex-col items-center gap-2">
              <StepCircle done={done} active={active}>
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </StepCircle>
              <span
                className={`text-center text-xs font-medium sm:text-sm ${
                  active ? "text-gray-900" : done ? "text-gray-600" : "text-gray-400"
                }`}
              >
                {en ? s.labelEn : s.labelId}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function StepCircle({
  done,
  active,
  children,
}: {
  done: boolean
  active: boolean
  children: React.ReactNode
}) {
  const cls = done
    ? "border-emerald-600 bg-emerald-600 text-white"
    : active
      ? "border-gray-900 bg-gray-900 text-white"
      : "border-gray-200 bg-white text-gray-400"
  return (
    <span
      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${cls}`}
    >
      {children}
    </span>
  )
}
