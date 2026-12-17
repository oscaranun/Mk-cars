"use client"

import { useState } from "react"
import Link from "next/link"
import { CloudRain } from "lucide-react"
import { claimRainWarranty } from "@/app/admin/(panel)/warranty-actions"
import { ActionForm } from "@/components/admin/action-form"
import { Badge, Card, Field, SectionTitle, fieldClass } from "@/components/admin/ui"
import { formatDateTime, money } from "@/lib/admin/format"
import { RAIN_WARRANTY_HOME_PRICE, RAIN_WARRANTY_MODE, type WarrantyInfo } from "@/lib/admin/warranty"
import { cn } from "@/lib/utils"

type Props = {
  appointmentId: string
  status: string
  balance: number
  warranty: WarrantyInfo
  today: string
  now: string
}

export function WarrantyPanel({ appointmentId, status, balance, warranty, today, now }: Props) {
  const [mode, setMode] = useState<"local" | "domicilio">("local")

  if (warranty.kind === "repaso") {
    return (
      <Card className="flex flex-col gap-3">
        <SectionTitle aside={<Badge tone="info">Garantía</Badge>}>Garantía Lluvia</SectionTitle>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Repaso {RAIN_WARRANTY_MODE[warranty.mode]?.toLowerCase() ?? warranty.mode} del lavado del{" "}
          {formatDateTime(warranty.sourceStart)}.
        </p>
        <Link href={`/admin/turnos/${warranty.sourceId}`} className="text-sm font-medium text-electric hover:underline">
          Ver lavado original
        </Link>
      </Card>
    )
  }

  if (status !== "realizado") return null

  const { claim, deadline } = warranty
  const expired = deadline ? now > deadline : true

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle
        aside={
          claim ? (
            <Badge tone="success">Usada</Badge>
          ) : expired ? (
            <Badge tone="neutral">Vencida</Badge>
          ) : (
            <Badge tone="info">Vigente</Badge>
          )
        }
      >
        Garantía Lluvia
      </SectionTitle>

      {claim ? (
        <div className="flex flex-col gap-2 text-sm">
          <p className="leading-relaxed text-muted-foreground">
            Repaso {RAIN_WARRANTY_MODE[claim.mode]?.toLowerCase() ?? claim.mode} agendado para el {formatDateTime(claim.start)}.
          </p>
          <Link href={`/admin/turnos/${claim.id}`} className="font-medium text-electric hover:underline">
            Ver turno del repaso
          </Link>
        </div>
      ) : balance > 0 ? (
        <p className="text-sm leading-relaxed text-muted-foreground">
          El lavado tiene saldo pendiente ({money(balance)}). La garantía aplica solo a lavados pagos.
        </p>
      ) : (
        <>
          <p className="flex items-start gap-2 text-sm leading-relaxed text-muted-foreground">
            <CloudRain className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {expired
              ? `Venció el ${formatDateTime(deadline)}. Solo podés otorgarla como excepción, indicando el motivo.`
              : `Vigente hasta el ${formatDateTime(deadline)}. Un repaso por lavado.`}
          </p>

          <ActionForm action={claimRainWarranty} submitLabel="Usar Garantía Lluvia" confirmText="¿Registrar el repaso de Garantía Lluvia?">
            <input type="hidden" name="appointment_id" value={appointmentId} />
            <input type="hidden" name="mode" value={mode} />

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-1.5 text-sm font-medium">Dónde se hace</legend>
              <div className="grid grid-cols-2 gap-2">
                {(["local", "domicilio"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={mode === m}
                    onClick={() => setMode(m)}
                    className={cn(
                      "flex min-h-14 flex-col items-start justify-center rounded-2xl border px-3 py-2 text-left text-sm transition-colors",
                      mode === m ? "border-primary bg-primary/15" : "border-border bg-surface/60 hover:border-primary/50",
                    )}
                  >
                    <span className="font-medium">{m === "local" ? "En nuestro punto" : "A domicilio"}</span>
                    <span className="text-xs text-muted-foreground">{m === "local" ? "Gratis" : money(RAIN_WARRANTY_HOME_PRICE)}</span>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Fecha del repaso" htmlFor="warranty-date">
                <input id="warranty-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
              </Field>
              <Field label="Hora" htmlFor="warranty-time">
                <input id="warranty-time" name="time" type="time" required className={fieldClass} />
              </Field>
            </div>

            {expired && (
              <Field label="Motivo de la excepción" htmlFor="warranty-exception">
                <input
                  id="warranty-exception"
                  name="exception"
                  required
                  minLength={5}
                  maxLength={300}
                  placeholder="Ej.: avisó por WhatsApp dentro del plazo"
                  className={fieldClass}
                />
              </Field>
            )}

            <label className="flex items-start gap-2 text-sm leading-relaxed">
              <input type="checkbox" name="rain_confirmed" required className="mt-1 size-4 accent-primary" />
              Confirmo que llovió en la zona del cliente dentro de las 24 h posteriores al lavado.
            </label>
          </ActionForm>
        </>
      )}
    </Card>
  )
}
