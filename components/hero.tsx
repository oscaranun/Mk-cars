import Image from "next/image"
import { ArrowRight, CloudRain, Droplets, MapPin, MessageCircle } from "lucide-react"
import { HowItWorks } from "@/components/how-it-works"
import { COVERAGE_ZONES, formatARS, whatsappUrl } from "@/lib/site"

export function Hero({ fromPrice }: { fromPrice: number | null }) {
  return (
    <section
      id="inicio"
      className="relative isolate overflow-hidden rounded-b-[2.5rem] bg-deep pb-14 pt-[15.5rem] text-white md:rounded-b-[3.5rem] md:pb-24 md:pt-[19.75rem]"
    >
      <div
        className="absolute -top-32 left-1/2 -z-10 size-[38rem] -translate-x-1/2 rounded-full bg-primary/30 blur-[120px]"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-primary/15 to-transparent"
        aria-hidden="true"
      />

      <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-[1fr_1.1fr] md:items-stretch md:gap-14 md:px-8">
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
          <p
            className="animate-fade-up inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2 text-base font-medium text-white/80 backdrop-blur lg:text-[21px]"
            style={{ animationDelay: "100ms" }}
          >
            <Droplets className="size-5 text-electric" aria-hidden="true" />
            Lavado premium a domicilio
          </p>

          <h1
            className="animate-fade-up mt-5 text-balance text-[1.82rem] font-bold leading-[1.02] tracking-[-0.045em] sm:text-[2.625rem] md:text-[3.15rem]"
            style={{ animationDelay: "200ms" }}
          >
            Tu auto impecable.
            <span className="text-gradient-water block pb-1">Sin moverte de donde estás.</span>
          </h1>

          <p
            className="animate-fade-up mt-4 max-w-sm text-pretty leading-relaxed text-white/65 md:text-lg"
            style={{ animationDelay: "300ms" }}
          >
            Lavado de autos a domicilio en Mendoza. Vamos hasta tu casa o trabajo.
          </p>
        </div>

        <div className="animate-fade-up md:flex md:flex-col" style={{ animationDelay: "350ms" }}>
          <div className="relative aspect-[762/460] overflow-hidden md:aspect-auto md:min-h-72 md:flex-1 rounded-[1.75rem] bg-white/5 shadow-2xl shadow-black/40 ring-1 ring-white/10">
            <Image
              src="/images/mk-van.webp"
              alt="Camioneta de MK Car Wash ploteada con el logo, WhatsApp e Instagram de la marca"
              fill
              priority
              sizes="(min-width: 768px) 55vw, 100vw"
              className="animate-hero-zoom object-cover"
            />
          </div>
        </div>
      </div>

      {fromPrice != null && (
        <p
          className="animate-fade-up mx-auto mt-12 flex w-fit items-center gap-4 px-5 text-electric md:mt-16"
          style={{ animationDelay: "400ms" }}
        >
          <Droplets className="size-8" aria-hidden="true" />
          <span className="flex flex-col leading-tight">
            <span className="text-lg font-medium">Desde</span>
            <span className="text-3xl font-bold tabular-nums">{formatARS(fromPrice)}</span>
          </span>
        </p>
      )}

      <div className="mx-auto mt-12 grid max-w-6xl gap-10 px-5 md:mt-16 md:grid-cols-[1fr_1.1fr] md:items-start md:gap-14 md:px-8">
        <div className="flex flex-col items-center text-center md:items-start md:text-left">
          <div
            className="animate-fade-up flex w-full flex-col gap-3 sm:w-auto sm:flex-row"
            style={{ animationDelay: "400ms" }}
          >
            <a
              href="#reservar"
              className="group inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-primary px-8 text-base font-semibold text-primary-foreground shadow-glow transition-transform active:scale-[0.98]"
            >
              Reservar lavado
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </a>
            <a
              href="#reservar"
              className="inline-flex min-h-14 items-center justify-center rounded-full border border-white/15 bg-white/5 px-8 text-base font-medium text-white transition-colors hover:bg-white/10"
            >
              Ver precios
            </a>
          </div>

          <a
            href="#garantia-lluvia"
            className="animate-fade-up mt-4 inline-flex min-h-9 items-center gap-2 rounded-full border border-electric/40 bg-electric/10 px-4 text-sm font-medium text-electric transition-colors hover:bg-electric/20"
            style={{ animationDelay: "450ms" }}
          >
            <CloudRain className="size-4" aria-hidden="true" />
            Incluye Garantía Lluvia 24 h
          </a>

          <div
            id="cobertura"
            className="animate-fade-up mt-7 flex scroll-mt-32 flex-col items-center gap-1.5 md:items-start"
            style={{ animationDelay: "500ms" }}
          >
            <p className="flex items-center gap-1.5 text-sm font-semibold text-white/90">
              <MapPin className="size-4 text-electric" aria-hidden="true" />
              Lavamos en todo el Gran Mendoza
            </p>
            <ul
              className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-white/60 md:justify-start"
              aria-label="Departamentos con cobertura"
            >
              {COVERAGE_ZONES.map((zone, i) => (
                <li key={zone} className="flex items-center gap-2">
                  {i > 0 && (
                    <span aria-hidden="true" className="text-white/30">
                      {"·"}
                    </span>
                  )}
                  {zone}
                </li>
              ))}
            </ul>
            <a
              href={whatsappUrl("Hola MK Cars, ¿llegan a mi zona?")}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex min-h-8 items-center gap-1.5 text-xs font-medium text-electric transition-opacity hover:opacity-80"
            >
              <MessageCircle className="size-3.5" aria-hidden="true" />
              ¿Otra zona? Consultanos
            </a>
          </div>
        </div>

        <div className="animate-fade-up" style={{ animationDelay: "600ms" }}>
          <HowItWorks />
        </div>
      </div>
    </section>
  )
}
