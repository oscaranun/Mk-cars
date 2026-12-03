"use client"

import { useRef, useState, useTransition, type FormEvent, type ReactNode } from "react"
import { ArrowRight, CheckCircle2, ChevronDown, Loader2 } from "lucide-react"
import { submitBooking } from "@/app/actions/booking"
import { AddressInput, type CoverageStatus } from "@/components/address-input"
import { Reveal } from "@/components/reveal"
import { SectionHeading } from "@/components/section-heading"
import { BookingVehicles, emptyVehicle, type BookingVehicle } from "@/components/booking-vehicles"
import { ServiceIncludes } from "@/components/service-includes"
import {
  VehicleCondition,
  conditionSummary,
  defaultVehicleCondition,
  type VehicleConditionValue,
} from "@/components/vehicle-condition"
import { WhatsAppIcon } from "@/components/whatsapp-icon"
import { EXTRAS, SERVICE_DAYS, TIME_SLOTS, VEHICLES, whatsappUrl } from "@/lib/site"
import { WHATSAPP_DEFAULT_PREFIX } from "@/lib/booking"
import type { VehiclePrices } from "@/lib/prices"
import { cn } from "@/lib/utils"
import { ZoneDatePicker } from "@/components/zone-date-picker"
import type { Point } from "@/lib/zones/geometry"
import type { ServiceType } from "@/lib/zones/types"

const fieldClass =
  "min-h-14 w-full rounded-2xl border border-border bg-surface px-4 text-base text-foreground outline-none transition placeholder:text-muted-foreground/60 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10"

function todayISO() {
  const d = new Date()
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 10)
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })
}

function isSunday(iso: string) {
  const [y, m, d] = iso.split("-").map(Number)
  return new Date(y, m - 1, d).getDay() === 0
}

function vehicleDetail(v: BookingVehicle) {
  if (v.catalogId || v.mode === "manual") return { brand: v.brand.trim(), model: v.model.trim() }
  return { brand: "", model: v.query.trim() }
}

export function Booking({
  prices,
  blockedDates = [],
  standalone = false,
  zoneBookingEnabled = false,
  zoneServices = [],
  origin,
}: {
  prices: VehiclePrices | null
  blockedDates?: string[]
  standalone?: boolean
  zoneBookingEnabled?: boolean
  zoneServices?: ServiceType[]
  origin?: string
}) {
  const [vehicles, setVehicles] = useState<BookingVehicle[]>([emptyVehicle(0)])
  const [condition, setCondition] = useState<VehicleConditionValue>(defaultVehicleCondition)
  const [error, setError] = useState<string | null>(null)
  const [whatsappMessage, setWhatsappMessage] = useState<string | null>(null)
  const [coverage, setCoverage] = useState<CoverageStatus>("unknown")
  const [point, setPoint] = useState<Point | null>(null)
  const [serviceId, setServiceId] = useState(
    () => zoneServices.find((s) => s.is_default)?.id ?? zoneServices[0]?.id ?? "",
  )
  const [formKey, setFormKey] = useState(0)
  const [pending, startTransition] = useTransition()
  const startedAt = useRef(0)
  const nextKey = useRef(1)
  const basePrice = prices
    ? vehicles.reduce((sum, v) => sum + (prices[v.category as keyof VehiclePrices] ?? 0), 0)
    : 0

  function addVehicle() {
    const last = vehicles[vehicles.length - 1]
    setVehicles([
      ...vehicles,
      { ...emptyVehicle(nextKey.current++), category: last && !last.lockedCategory ? last.category : "" },
    ])
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = new FormData(form)
    const name = String(data.get("name") ?? "").trim()
    const phone = String(data.get("phone") ?? "").trim()
    const address = String(data.get("address") ?? "").trim()
    const date = String(data.get("date") ?? "")
    const time = String(data.get("time") ?? "")
    const notes = String(data.get("notes") ?? "").trim()
    const conditionLines = conditionSummary(condition, basePrice)
    const noWater = Boolean(data.get("noWater"))
    const extras = data
      .getAll("extras")
      .map((id) => EXTRAS.find((x) => x.id === id)?.name)
      .filter(Boolean)

    if (!name || !address || !phone) {
      setError("Completá todos los campos obligatorios para solicitar el lavado.")
      return
    }
    if (zoneBookingEnabled && (!point || data.get("zoneAvailabilityReady") !== "yes")) {
      setError("Validá tu dirección y elegí un día disponible para continuar.")
      return
    }
    if (coverage === "outside") {
      setError("La dirección está fuera de nuestra zona de cobertura. Escribinos por WhatsApp y lo vemos.")
      return
    }
    if (vehicles.some((v) => !v.category)) {
      setError("Elegí el tipo de cada vehículo.")
      return
    }
    if (zoneBookingEnabled && date && blockedDates.includes(date)) {
      setError("Ese día no tenemos turnos disponibles. Elegí otra fecha.")
      return
    }
    setError(null)

    const params = new URLSearchParams(window.location.search)
    data.set("startedAt", String(startedAt.current))
    data.set("utmSource", params.get("utm_source") ?? "")
    data.set("ref", params.get("ref") ?? "")
    data.set("referrer", document.referrer)
    data.set("origen", origin ?? (params.get("origen") === "whatsapp_flyer" ? "whatsapp_flyer" : "web"))
    data.set("notes", [notes, conditionLines.join("\n")].filter(Boolean).join("\n\n"))
    data.set(
      "vehicles",
      JSON.stringify(vehicles.map((v) => ({ category: v.category, catalog_id: v.catalogId, ...vehicleDetail(v) }))),
    )

    const vehicleLines = vehicles.map((v, i) => {
      const type = VEHICLES.find((x) => x.id === v.category)?.name ?? v.category
      const { brand, model } = vehicleDetail(v)
      const detail = [brand, model].filter(Boolean).join(" ")
      return `${vehicles.length > 1 ? `${i + 1}. ` : ""}${type}${detail ? ` (${detail})` : ""}`
    })

    const message = [
      "Hola MK Cars, envié una solicitud de turno desde la web.",
      "",
      `Nombre: ${name}`,
      ...(vehicles.length > 1
        ? [`Vehículos (${vehicles.length}):`, ...vehicleLines]
        : [`Vehículo: ${vehicleLines[0]}`]),
      ...conditionLines.slice(1),
      `Agua: ${noWater ? "Sin agua en el domicilio" : "Agua del domicilio"}`,
      ...(extras.length ? [`Lavado en detalle: ${extras.join(", ")}`] : []),
      `Dirección: ${address}`,
      ...(data.get("lat") && data.get("lng")
        ? [`Ubicación: https://www.google.com/maps?q=${data.get("lat")},${data.get("lng")}`]
        : []),
      ...(zoneBookingEnabled ? [`Servicio: ${zoneServices.find((s) => s.id === serviceId)?.name ?? "Lavado"}`] : []),
      zoneBookingEnabled && date
        ? `Día solicitado: ${formatDate(date)} · horario a coordinar`
        : "Día y horario: espero las opciones de MK Cars",
      ...(data.get("waitlist") === "on" ? ["Solicitud en lista de espera, sin confirmación."] : []),
      ...(notes ? [`Observaciones: ${notes}`] : []),
    ].join("\n")

    startTransition(async () => {
      try {
        const result = await submitBooking(data)
        if (!result.ok) {
          setError(result.error)
          return
        }
        setWhatsappMessage(message)
        form.reset()
        setCoverage("unknown")
        setPoint(null)
        setFormKey((k) => k + 1)
        setVehicles([emptyVehicle(nextKey.current++)])
        setCondition(defaultVehicleCondition())
      } catch {
        setError("No pudimos guardar tu solicitud. Revisá tu conexión y volvé a intentar.")
      }
    })
  }

  const customerFields = (
    <>
      <Field label="Nombre y apellido" htmlFor="name" required>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Tu nombre y apellido"
          className={fieldClass}
          required
        />
      </Field>

      <Field label="WhatsApp" htmlFor="phone" required>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={WHATSAPP_DEFAULT_PREFIX}
          placeholder="+54 9 261 000-0000"
          aria-describedby="phone-hint"
          className={fieldClass}
          required
        />
        <p id="phone-hint" className="text-xs text-muted-foreground">
          ¿Sos de otro país o provincia? Editá el código del principio.
        </p>
      </Field>
    </>
  )
  const vehicleFields = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <SectionLabel>Vehículos</SectionLabel>
        <p className="text-sm text-muted-foreground">Agregá todos los autos que quieras lavar en el mismo turno.</p>
      </div>
      <BookingVehicles vehicles={vehicles} prices={prices} onChange={setVehicles} onAdd={addVehicle} />
      <VehicleCondition value={condition} onChange={setCondition} basePrice={basePrice} />
      <ServiceIncludes />
    </div>
  )

  return (
    <section
      id="reservar"
      aria-label={standalone ? "Formulario de reserva" : undefined}
      className={cn("mx-auto max-w-6xl px-5 md:px-8", standalone ? "pb-12 md:pb-20" : "py-16 md:py-28")}
    >
      <div className="flex flex-col gap-8 md:gap-10">
        {!standalone && (
          <SectionHeading eyebrow="Reserva" title="Reservá en un minuto." description="Te confirmamos por WhatsApp." />
        )}

        <Reveal>
          {whatsappMessage ? (
            <div
              role="status"
              className="flex flex-col gap-5 rounded-[2rem] border border-border bg-card p-6 shadow-soft sm:p-8"
            >
              <CheckCircle2 className="size-10 text-primary" aria-hidden="true" />
              <div className="flex flex-col gap-2">
                <h3 className="text-xl font-semibold tracking-tight">Solicitud recibida</h3>
                <p className="leading-relaxed text-muted-foreground">
                  ¡Recibimos tu solicitud! Te vamos a enviar por WhatsApp un enlace con las opciones de turno y el precio. Tu
                  turno queda confirmado cuando aceptes.
                </p>
              </div>
              <a
                href={whatsappUrl(whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground shadow-glow transition-transform active:scale-[0.98]"
              >
                <WhatsAppIcon className="size-5" />
                Continuar por WhatsApp
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={() => setWhatsappMessage(null)}
                className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:underline"
              >
                Enviar otra solicitud
              </button>
            </div>
          ) : (
            <form
              key={formKey}
              onSubmit={handleSubmit}
              onFocusCapture={() => {
                if (!startedAt.current) startedAt.current = Date.now()
              }}
              noValidate
              className="flex flex-col gap-8 rounded-[2rem] border border-border bg-card p-5 shadow-soft sm:p-8"
            >
              <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
                <label htmlFor="website">No completar</label>
                <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
              </div>

              {zoneBookingEnabled && vehicleFields}

              <div className="flex flex-col gap-5">
                <SectionLabel>Datos para tu turno</SectionLabel>
                <div className="grid gap-5 md:grid-cols-2 md:gap-x-6">
                  {!zoneBookingEnabled && customerFields}

                  {zoneBookingEnabled && (
                    <Field label="Servicio" htmlFor="service-type" required>
                      <select
                        id="service-type"
                        name="service_type_id"
                        value={serviceId}
                        onChange={(e) => setServiceId(e.target.value)}
                        className={fieldClass}
                        required
                      >
                        {!zoneServices.length && <option value="">No hay servicios disponibles</option>}
                        {zoneServices.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} · {s.minutes_per_vehicle} min por vehículo
                          </option>
                        ))}
                      </select>
                    </Field>
                  )}

                  <Field label="Dirección" htmlFor="address" required>
                    <AddressInput className={fieldClass} onStatusChange={setCoverage} onLocationChange={setPoint} />
                  </Field>
                  {zoneBookingEnabled && (
                    <ZoneDatePicker
                      point={point}
                      vehicles={vehicles.length}
                      fieldClass={fieldClass}
                      serviceId={serviceId}
                    />
                  )}
                  {zoneBookingEnabled && customerFields}
                </div>
              </div>

              {!zoneBookingEnabled && vehicleFields}

              <fieldset className="flex flex-col gap-3">
                <legend className="sr-only">Lavado en detalle</legend>
                <details className="group rounded-2xl border border-border bg-surface/60 open:bg-surface">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-4 text-sm font-medium text-primary transition hover:text-primary/80 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/20 [&::-webkit-details-marker]:hidden">
                    <span className="flex flex-col py-2">
                      Sumar lavado en detalle
                      <span className="text-xs font-normal text-muted-foreground">Tapizados y motor · Opcional</span>
                    </span>
                    <ChevronDown
                      className="size-4 shrink-0 transition-transform group-open:rotate-180"
                      aria-hidden="true"
                    />
                  </summary>
                  <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
                    {EXTRAS.map((extra) => (
                      <label
                        key={extra.id}
                        className="flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border border-border bg-background/40 px-4 transition-colors has-[:checked]:border-primary has-[:checked]:bg-sky has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/40"
                      >
                        <input type="checkbox" name="extras" value={extra.id} className="size-5 accent-primary" />
                        <span className="flex-1 text-sm font-medium text-white">{extra.name}</span>
                        <span className="text-xs text-muted-foreground">Consultar</span>
                      </label>
                    ))}
                  </div>
                </details>
                <label className="mt-1 flex cursor-pointer items-start gap-3 px-1">
                  <input type="checkbox" name="noWater" className="mt-0.5 size-4 accent-primary" />
                  <span className="flex flex-col">
                    <span className="text-sm text-white">No tengo agua en el domicilio</span>
                    <span className="text-xs text-muted-foreground">MK puede llevarte agua.</span>
                  </span>
                </label>
              </fieldset>

              <label className="flex cursor-pointer items-start gap-3 px-1">
                <input type="checkbox" name="marketing" className="mt-0.5 size-4 accent-primary" />
                <span className="flex flex-col">
                  <span className="text-sm text-white">Quiero recibir promociones por WhatsApp</span>
                  <span className="text-xs text-muted-foreground">
                    Ofertas y avisos de MK en tu barrio. Podés darte de baja cuando quieras respondiendo BAJA.
                  </span>
                </span>
              </label>

              <div className="flex flex-col gap-2 rounded-2xl bg-surface px-4 py-3 text-sm">
                <p className="text-white text-pretty">
                  No elegís fecha ni hora: te enviamos por WhatsApp las opciones de turno disponibles para que aceptes la que
                  prefieras.
                </p>
                <p className="text-muted-foreground text-pretty">
                  El pago se realiza por transferencia (alias) una vez confirmado el turno.
                </p>
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-sky px-4 py-3 text-sm text-white">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={pending}
                className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-primary px-6 text-base font-medium text-primary-foreground shadow-glow transition-transform active:scale-[0.98] disabled:opacity-70"
              >
                {pending ? (
                  <>
                    <Loader2 className="size-5 animate-spin" aria-hidden="true" />
                    Enviando solicitud
                  </>
                ) : (
                  <>
                    Solicitar lavado
                    <ArrowRight
                      className="size-4 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </>
                )}
              </button>
            </form>
          )}
        </Reveal>
      </div>
    </section>
  )
}

function SectionLabel({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <p className={cn("text-xs font-medium uppercase tracking-wider", muted ? "text-muted-foreground" : "text-primary")}>
      {children}
    </p>
  )
}

function Field({
  label,
  htmlFor,
  required,
  className,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-2", className)}>
      <label htmlFor={htmlFor} className={cn("text-sm", required ? "font-medium text-white" : "text-muted-foreground")}>
        {label}
        {required && (
          <span className="text-primary" aria-hidden="true">
            {" *"}
          </span>
        )}
      </label>
      {children}
    </div>
  )
}

function SelectWrap({ children }: { children: ReactNode }) {
  return (
    <div className="relative">
      {children}
      <ChevronDown
        className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
    </div>
  )
}
