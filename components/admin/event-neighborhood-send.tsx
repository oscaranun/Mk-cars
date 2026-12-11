"use client"

import { useId, useMemo, useState, useTransition, type FormEvent } from "react"
import { Check, Copy, MessageCircle, Search, UserX } from "lucide-react"
import {
  markFlyerSent,
  markFlyerSentBulk,
  searchNeighborhoodClients,
  setWhatsappOptOut,
  type NeighborhoodClient,
} from "@/app/admin/(panel)/event-broadcast-actions"
import { fieldClass, primaryButtonClass, secondaryButtonClass } from "@/components/admin/ui"
import { isMobileDevice, openWhatsapp } from "@/components/admin/whatsapp-action"

type Props = { eventId: string; defaultQuery: string; defaultMessage: string }

const NAME_TOKEN = "{nombre}"

function firstName(full: string) {
  const first = full.trim().split(/\s+/)[0] ?? ""
  return first ? first.charAt(0).toUpperCase() + first.slice(1).toLowerCase() : ""
}

function isSendable(c: NeighborhoodClient) {
  return Boolean(c.phone) && !c.optedOut && !c.sentAt
}

function formatDay(iso: string | null) {
  if (!iso) return ""
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short", year: "2-digit", timeZone: "America/Argentina/Buenos_Aires" }).format(new Date(iso))
}

export function EventNeighborhoodSend({ eventId, defaultQuery, defaultMessage }: Props) {
  const ids = useId()
  const [query, setQuery] = useState(defaultQuery)
  const [message, setMessage] = useState(defaultMessage)
  const [clients, setClients] = useState<NeighborhoodClient[] | null>(null)
  const [variants, setVariants] = useState<{ name: string; count: number }[]>([])
  const [activeVariants, setActiveVariants] = useState<Set<string>>(new Set())
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [onlyConsent, setOnlyConsent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searching, startSearch] = useTransition()
  const [marking, startMarking] = useTransition()
  const [copied, setCopied] = useState(false)

  function search(e: FormEvent) {
    e.preventDefault()
    setError(null)
    startSearch(async () => {
      const result = await searchNeighborhoodClients(eventId, query)
      if (!result.ok) {
        setError(result.message)
        return
      }
      setClients(result.clients)
      setVariants(result.variants)
      setActiveVariants(new Set(result.variants.map((v) => v.name)))
      setOnlyConsent(false)
      setSelected(new Set(result.clients.filter(isSendable).map((c) => c.id)))
    })
  }

  const inHood = useMemo(
    () => (clients ?? []).filter((c) => c.neighborhoods.some((n) => activeVariants.has(n))),
    [clients, activeVariants],
  )
  const consentCount = inHood.filter((c) => c.promoConsent && !c.optedOut).length
  const visible = onlyConsent ? inHood.filter((c) => c.promoConsent) : inHood

  function changeOnlyConsent(value: boolean) {
    setOnlyConsent(value)
    setSelected(new Set(inHood.filter((c) => isSendable(c) && (!value || c.promoConsent)).map((c) => c.id)))
  }
  const queue = visible.filter((c) => selected.has(c.id) && isSendable(c))
  const sentCount = visible.filter((c) => c.sentAt).length
  const next = queue[0]

  function patchClient(id: string, patch: Partial<NeighborhoodClient>) {
    setClients((list) => list?.map((c) => (c.id === id ? { ...c, ...patch } : c)) ?? null)
  }

  async function send(client: NeighborhoodClient) {
    const text = message.replaceAll(NAME_TOKEN, firstName(client.name)).trim()
    patchClient(client.id, { sentAt: new Date().toISOString() })
    // Phones leave the page for WhatsApp, so the record is saved first; PCs open a new tab
    // first because browsers block popups opened after an await.
    if (isMobileDevice()) {
      const result = await markFlyerSent(eventId, client.id)
      if (!result.ok) setError(result.message)
      openWhatsapp(client.phone, text)
      return
    }
    openWhatsapp(client.phone, text)
    const result = await markFlyerSent(eventId, client.id)
    if (!result.ok) setError(result.message)
  }

  async function copyNumbers() {
    const numbers = queue.map((c) => c.phone).filter(Boolean).join("\n")
    try {
      await navigator.clipboard.writeText(numbers)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      setError("No se pudieron copiar los números.")
    }
  }

  function markQueueSent() {
    const ids = queue.map((c) => c.id)
    setError(null)
    startMarking(async () => {
      const result = await markFlyerSentBulk(eventId, ids)
      if (!result.ok) {
        setError(result.message)
        return
      }
      const now = new Date().toISOString()
      setClients((list) => list?.map((c) => (ids.includes(c.id) ? { ...c, sentAt: now } : c)) ?? null)
    })
  }

  async function toggleOptOut(client: NeighborhoodClient) {
    const optOut = !client.optedOut
    patchClient(client.id, { optedOut: optOut })
    if (optOut) setSelected((s) => new Set([...s].filter((id) => id !== client.id)))
    const result = await setWhatsappOptOut(client.id, optOut)
    if (!result.ok) {
      patchClient(client.id, { optedOut: !optOut })
      setError(result.message)
    }
  }

  function toggle(set: Set<string>, value: string) {
    const copy = new Set(set)
    if (copy.has(value)) copy.delete(value)
    else copy.add(value)
    return copy
  }

  return (
    <details className="rounded-2xl border border-border p-4">
      <summary className="cursor-pointer text-sm font-medium">Enviar a clientes de un barrio</summary>
      <div className="mt-4 flex flex-col gap-5">
        <form onSubmit={search} className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor={`${ids}-q`} className="text-xs font-medium text-muted-foreground">
              Barrio
            </label>
            <input
              id={`${ids}-q`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ej: Palmares"
              maxLength={80}
              className={fieldClass}
            />
          </div>
          <button type="submit" disabled={searching} className={`${secondaryButtonClass} disabled:opacity-60`}>
            <Search className="size-4" aria-hidden="true" />
            {searching ? "Buscando..." : "Buscar clientes"}
          </button>
        </form>

        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}

        {clients && variants.length === 0 && (
          <p className="text-sm text-muted-foreground">No hay clientes con turnos en un barrio que coincida.</p>
        )}

        {variants.length > 1 && (
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-xs font-medium text-muted-foreground">Barrios encontrados (destildá los que no correspondan)</legend>
            <div className="flex flex-wrap gap-2">
              {variants.map((v) => (
                <label key={v.name} className="flex items-center gap-2 rounded-full border border-border px-3 py-1.5 text-sm">
                  <input
                    type="checkbox"
                    checked={activeVariants.has(v.name)}
                    onChange={() => setActiveVariants((s) => toggle(s, v.name))}
                    className="size-4 accent-primary"
                  />
                  {v.name}
                  <span className="text-xs text-muted-foreground">({v.count})</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        {inHood.length > 0 && (
          <div className="flex flex-col gap-2 rounded-2xl border border-border p-3">
            <label className={`flex items-start gap-3 text-sm ${consentCount === 0 ? "opacity-60" : ""}`}>
              <input
                type="checkbox"
                checked={onlyConsent}
                disabled={consentCount === 0 && !onlyConsent}
                onChange={(e) => changeOnlyConsent(e.target.checked)}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span>
                Solo los que aceptaron promociones ({consentCount} de {inHood.length})
              </span>
            </label>
            {consentCount === 0 ? (
              <p className="text-pretty text-xs text-muted-foreground">
                Todavía ningún cliente de este barrio aceptó promociones al reservar, así que se muestran todos. Conviene
                cerrar el mensaje con la opción de responder BAJA.
              </p>
            ) : (
              !onlyConsent && (
                <p className="text-pretty text-xs text-muted-foreground">
                  Estás incluyendo clientes que no dieron permiso. Conviene cerrar el mensaje con la opción de responder BAJA.
                </p>
              )
            )}
          </div>
        )}

        {inHood.length > 0 && visible.length === 0 && (
          <p className="text-sm text-muted-foreground">Ningún cliente de estos barrios aceptó promociones todavía.</p>
        )}

        {visible.length > 0 && (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor={`${ids}-msg`} className="text-xs font-medium text-muted-foreground">
                Mensaje ({NAME_TOKEN} se reemplaza por el nombre de cada cliente)
              </label>
              <textarea
                id={`${ids}-msg`}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={7}
                className={`${fieldClass} py-2.5 text-base leading-relaxed md:text-sm`}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">
                  {visible.length} {visible.length === 1 ? "cliente" : "clientes"} · {sentCount} ya enviados
                </p>
                <div className="flex gap-3 text-xs">
                  <button
                    type="button"
                    className="underline underline-offset-2"
                    onClick={() => setSelected(new Set(visible.filter(isSendable).map((c) => c.id)))}
                  >
                    Marcar todos
                  </button>
                  <button type="button" className="underline underline-offset-2" onClick={() => setSelected(new Set())}>
                    Ninguno
                  </button>
                </div>
              </div>

              <ul className="flex flex-col divide-y divide-border rounded-2xl border border-border">
                {visible.map((c) => {
                  const disabled = !c.phone || c.optedOut
                  return (
                    <li key={c.id} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <label className={`flex min-w-0 items-start gap-3 ${disabled ? "opacity-60" : ""}`}>
                        <input
                          type="checkbox"
                          checked={selected.has(c.id) && !disabled}
                          disabled={disabled || Boolean(c.sentAt)}
                          onChange={() => setSelected((s) => toggle(s, c.id))}
                          className="mt-1 size-4 shrink-0 accent-primary"
                        />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-sm font-medium">{c.name}</span>
                          <span className="text-xs text-muted-foreground">
                            {[c.phone ?? "Sin teléfono", c.neighborhoods.join(", "), c.lastServiceAt && `Último: ${formatDay(c.lastServiceAt)}`]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                          {c.optedOut ? (
                            <span className="text-xs text-destructive">No quiere recibir avisos</span>
                          ) : (
                            c.promoConsent && <span className="text-xs text-primary">Aceptó promociones</span>
                          )}
                          {c.sentAt && !c.optedOut && (
                            <span className="flex items-center gap-1 text-xs text-emerald-400">
                              <Check className="size-3" aria-hidden="true" />
                              Enviado {formatDay(c.sentAt)}
                            </span>
                          )}
                        </span>
                      </label>
                      <div className="flex shrink-0 gap-2 pl-7 sm:pl-0">
                        {c.phone && !c.optedOut && (
                          <button type="button" onClick={() => send(c)} className={`${secondaryButtonClass} text-xs`}>
                            <MessageCircle className="size-4 text-emerald-400" aria-hidden="true" />
                            {c.sentAt ? "Reenviar" : "Enviar"}
                          </button>
                        )}
                        <button type="button" onClick={() => toggleOptOut(c)} className={`${secondaryButtonClass} text-xs`}>
                          <UserX className="size-4" aria-hidden="true" />
                          {c.optedOut ? "Reactivar" : "Dio de baja"}
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={!next || !message.trim()}
                onClick={() => next && send(next)}
                className={`${primaryButtonClass} w-full sm:w-fit disabled:opacity-60`}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                {next ? `Enviar a ${firstName(next.name)} (quedan ${queue.length})` : "No quedan clientes marcados"}
              </button>
              <p className="text-pretty text-xs text-muted-foreground">
                Se abre WhatsApp con el mensaje listo para cada cliente; vos tocás enviar y volvés para el siguiente. El panel
                recuerda a quién ya se lo mandaste.
              </p>
            </div>

            <div className="flex flex-col gap-3 rounded-2xl border border-border p-3">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-medium">Enviar a todos juntos (lista de difusión)</p>
                <p className="text-pretty text-xs text-muted-foreground">
                  Copiá los números de los {queue.length} marcados y pegalos en una lista de difusión de WhatsApp Business.
                  Cada uno lo recibe como mensaje privado, sin ver a los demás. Solo les llega a quienes tienen agendado el
                  número de MK. Después tocá &quot;Marcar como enviados&quot;.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <button
                  type="button"
                  disabled={queue.length === 0}
                  onClick={copyNumbers}
                  className={`${secondaryButtonClass} disabled:opacity-60`}
                >
                  {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
                  {copied ? "Números copiados" : `Copiar ${queue.length} números`}
                </button>
                <button
                  type="button"
                  disabled={queue.length === 0 || marking}
                  onClick={markQueueSent}
                  className={`${secondaryButtonClass} disabled:opacity-60`}
                >
                  <Check className="size-4" aria-hidden="true" />
                  {marking ? "Guardando..." : "Marcar como enviados"}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </details>
  )
}
