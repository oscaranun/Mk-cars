"use client"

import { useRef, useState, useTransition } from "react"
import { Check, ClipboardList, Copy, Share2, X } from "lucide-react"
import { getWasherSchedule } from "@/app/admin/(panel)/washer-actions"
import { fieldClass, labelClass, primaryButtonClass, secondaryButtonClass } from "@/components/admin/ui"
import { cn } from "@/lib/utils"

async function copyText(text: string) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text)
    return
  }
  const textarea = document.createElement("textarea")
  textarea.value = text
  textarea.setAttribute("readonly", "")
  textarea.style.position = "fixed"
  textarea.style.opacity = "0"
  document.body.appendChild(textarea)
  textarea.select()
  const ok = document.execCommand("copy")
  document.body.removeChild(textarea)
  if (!ok) throw new Error("copy failed")
}

export function WasherScheduleButton({
  defaultDate,
  showDatePicker = false,
  className,
}: {
  defaultDate: string
  showDatePicker?: boolean
  className?: string
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [date, setDate] = useState(defaultDate)
  const [text, setText] = useState("")
  const [count, setCount] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [pending, startTransition] = useTransition()
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function"

  function load(day: string) {
    setError(null)
    setCopied(false)
    startTransition(async () => {
      const result = await getWasherSchedule(day)
      if (result.ok) {
        setText(result.text)
        setCount(result.count)
      } else {
        setText("")
        setCount(0)
        setError(result.message)
      }
    })
  }

  function open() {
    dialogRef.current?.showModal()
    load(date)
  }

  async function handleCopy() {
    try {
      await copyText(text)
      setCopied(true)
    } catch {
      setError("No se pudo copiar. Seleccioná el texto y copialo a mano.")
    }
  }

  async function handleShare() {
    try {
      await navigator.share({ text })
    } catch {
      /* the user closed the share sheet */
    }
  }

  return (
    <>
      <button type="button" onClick={open} className={cn(secondaryButtonClass, "min-h-9 gap-2 px-4", className)}>
        <ClipboardList className="size-4" aria-hidden="true" />
        Copiar turnos para lavadores
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby="washer-schedule-title"
        className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-3xl border border-border bg-card p-0 text-foreground backdrop:bg-background/80"
      >
        <div className="flex flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <h2 id="washer-schedule-title" className="text-lg font-semibold tracking-tight">
                Turnos para lavadores
              </h2>
              <p className="text-sm text-muted-foreground text-pretty">
                Revisá el texto antes de enviarlo. Podés editarlo, por ejemplo para sacar notas internas.
              </p>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-full p-2 text-muted-foreground transition hover:bg-surface hover:text-foreground"
            >
              <X className="size-4" aria-hidden="true" />
              <span className="sr-only">Cerrar</span>
            </button>
          </div>

          {showDatePicker && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="washer-schedule-date" className={labelClass}>
                Día
              </label>
              <input
                id="washer-schedule-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value)
                  if (e.target.value) load(e.target.value)
                }}
                className={fieldClass}
              />
            </div>
          )}

          <label htmlFor="washer-schedule-text" className="sr-only">
            Texto para enviar
          </label>
          <textarea
            id="washer-schedule-text"
            value={pending ? "Cargando turnos..." : text}
            onChange={(e) => {
              setText(e.target.value)
              setCopied(false)
            }}
            readOnly={pending}
            rows={14}
            className={cn(fieldClass, "min-h-64 resize-y font-mono text-sm leading-relaxed")}
          />

          {error && (
            <p role="alert" className="text-sm text-red-200">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm text-muted-foreground" aria-live="polite">
              {pending ? "Cargando..." : copied ? `Copiado (${count} turnos)` : `${count} turnos confirmados`}
            </span>
            <div className="flex flex-wrap gap-2">
              {canShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  disabled={pending || !text}
                  className={cn(secondaryButtonClass, "min-h-9 gap-2 px-4")}
                >
                  <Share2 className="size-4" aria-hidden="true" />
                  Compartir
                </button>
              )}
              <button
                type="button"
                onClick={handleCopy}
                disabled={pending || !text}
                className={cn(primaryButtonClass, "min-h-9 gap-2 px-4")}
              >
                {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                {copied ? "Copiado" : "Copiar"}
              </button>
            </div>
          </div>
        </div>
      </dialog>
    </>
  )
}
