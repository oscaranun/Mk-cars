import { Check, CloudRain, Home, MapPin, MessageCircle } from "lucide-react"
import { Reveal } from "@/components/reveal"
import { SectionHeading } from "@/components/section-heading"
import { RAIN_WARRANTY_HOME_PRICE, RAIN_WARRANTY_HOURS } from "@/lib/admin/warranty"
import { formatARS, whatsappUrl } from "@/lib/site"

const OPTIONS = [
  {
    icon: MapPin,
    label: "En nuestro punto",
    price: "Gratis",
    text: "Pasás por nuestro domicilio y en 20 minutos lo tenés listo de nuevo.",
    highlight: true,
  },
  {
    icon: Home,
    label: "En tu casa",
    price: formatARS(RAIN_WARRANTY_HOME_PRICE),
    text: "Vamos nosotros a donde esté el auto y hacemos el repaso ahí mismo.",
    highlight: false,
  },
]

const CONDITIONS = [
  `Válida dentro de las ${RAIN_WARRANTY_HOURS} h posteriores a tu lavado.`,
  "La lluvia tiene que estar registrada en tu zona ese día.",
  "Incluye repaso exterior: carrocería, vidrios y llantas. No incluye interior.",
  "Se pide por WhatsApp dentro del plazo, con tu nombre o patente.",
  "Un repaso por lavado, para el mismo vehículo. Sujeto a disponibilidad de horario.",
]

export function RainGuarantee() {
  return (
    <section id="garantia-lluvia" className="scroll-mt-8 py-16 md:py-28">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-[1fr_1.1fr] md:gap-14 md:px-8">
        <div className="flex flex-col gap-6">
          <SectionHeading
            eyebrow="Garantía Lluvia incluida"
            title="¿Llovió después del lavado? Te lo repasamos."
            description={`Si llueve dentro de las ${RAIN_WARRANTY_HOURS} horas posteriores a tu lavado, volvemos a dejar tu auto impecable con un repaso exterior.`}
          />
          <Reveal className="flex items-center gap-4">
            <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-sky text-electric">
              <CloudRain className="size-7" aria-hidden="true" />
            </span>
            <p className="flex flex-col leading-tight">
              <span className="text-3xl font-bold tabular-nums text-electric">{RAIN_WARRANTY_HOURS} h</span>
              <span className="text-sm text-muted-foreground">de cobertura desde que terminamos</span>
            </p>
          </Reveal>
        </div>

        <div className="flex flex-col gap-4">
          <Reveal className="grid gap-4 sm:grid-cols-2">
            {OPTIONS.map((o) => (
              <div
                key={o.label}
                className={
                  o.highlight
                    ? "flex flex-col gap-3 rounded-3xl border border-primary bg-sky p-6 shadow-glow"
                    : "flex flex-col gap-3 rounded-3xl border border-border bg-card p-6"
                }
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <o.icon className="size-4 text-electric" aria-hidden="true" />
                    {o.label}
                  </span>
                  {o.highlight && (
                    <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-semibold text-primary-foreground">
                      Recomendado
                    </span>
                  )}
                </div>
                <p className="text-3xl font-bold tabular-nums tracking-tight">{o.price}</p>
                <p className="text-sm leading-relaxed text-muted-foreground">{o.text}</p>
              </div>
            ))}
          </Reveal>

          <Reveal>
            <details className="group rounded-3xl border border-border bg-card p-6 open:pb-6">
              <summary className="flex min-h-6 cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                Condiciones
                <span className="text-xs font-medium text-electric group-open:hidden">Ver</span>
                <span className="hidden text-xs font-medium text-electric group-open:inline">Ocultar</span>
              </summary>
              <ul className="mt-4 flex flex-col gap-2.5">
                {CONDITIONS.map((c) => (
                  <li key={c} className="flex items-start gap-2.5 text-sm leading-relaxed text-muted-foreground">
                    <Check className="mt-0.5 size-4 shrink-0 text-electric" aria-hidden="true" />
                    {c}
                  </li>
                ))}
              </ul>
            </details>
          </Reveal>

          <Reveal className="flex flex-col gap-3 sm:flex-row">
            <a
              href="#reservar"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-primary px-7 text-sm font-semibold text-primary-foreground transition-transform active:scale-[0.98]"
            >
              Reservar mi lavado
            </a>
            <a
              href={whatsappUrl("Hola MK Cars, llovió después de mi lavado y quiero usar la Garantía Lluvia. Mi nombre / patente es: ")}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-border px-7 text-sm font-medium transition-colors hover:bg-sky"
            >
              <MessageCircle className="size-4 text-whatsapp" aria-hidden="true" />
              Usar mi garantía
            </a>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
