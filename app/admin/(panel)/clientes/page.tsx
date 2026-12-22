import type { Metadata } from "next"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { REVIEW_STATUS, reviewTone } from "@/lib/admin/reviews"
import {
  Badge,
  EmptyState,
  ExportLink,
  Field,
  FilterBar,
  PageHeader,
  TableWrap,
  TextLink,
  fieldClass,
  tdClass,
  thClass,
} from "@/components/admin/ui"
import { ClientRowActions } from "@/components/admin/client-row-actions"
import { resolveClientZona, zonaLabel } from "@/lib/zona"
import { requireAdmin } from "@/lib/admin/auth"
import { formatDate, formatWhatsapp, money, sanitizeSearch } from "@/lib/admin/format"
import { VEHICLE_CATEGORY } from "@/lib/admin/labels"

export const metadata: Metadata = { title: "Clientes" }

type ClientRow = {
  id: string
  full_name: string
  whatsapp: string
  email: string | null
  source: string
  created_at: string
  review_status: string
  marketing_consent: boolean
  whatsapp_opt_out_at: string | null
  vehicles: { category: string; brand: string | null; model: string | null }[]
  inquiries: { created_at: string }[]
  services: { amount_paid: number }[]
  appointments: { address: string | null; neighborhood: string | null }[]
}

const normalizeText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()

type SearchParams = Promise<{
  q?: string
  zona?: string
  origen?: string
  lavados?: string
  orden?: string
  estado?: string
  eliminado?: string
  resena?: string
  promos?: string
}>

export default async function ClientsPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams
  const { supabase } = await requireAdmin()
  const q = sanitizeSearch(params.q)
  const archived = params.estado === "archivados"

  let query = supabase
    .from("clients")
    .select(
      "id, full_name, whatsapp, email, source, created_at, review_status, marketing_consent, whatsapp_opt_out_at, vehicles(category, brand, model), inquiries(created_at), services(amount_paid), appointments(address, neighborhood)",
    )
    .order("created_at", { ascending: false })
    .limit(1000)
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null)
  if (q) {
    const digits = q.replace(/\D/g, "")
    const terms = [`full_name.ilike.*${q}*`, `email.ilike.*${q}*`]
    if (digits.length >= 3) terms.push(`whatsapp.ilike.*${digits}*`)
    query = query.or(terms.join(","))
  }
  if (params.origen) query = query.eq("source", params.origen.slice(0, 40))
  if (params.resena && params.resena in REVIEW_STATUS) query = query.eq("review_status", params.resena)
  if (params.promos === "acepta") query = query.eq("marketing_consent", true).is("whatsapp_opt_out_at", null)
  if (params.promos === "no") query = query.eq("marketing_consent", false).is("whatsapp_opt_out_at", null)
  if (params.promos === "baja") query = query.not("whatsapp_opt_out_at", "is", null)

  const [{ data, error }, sources] = await Promise.all([
    query.returns<ClientRow[]>(),
    supabase.from("clients").select("source").limit(2000),
  ])
  if (error) console.error("[admin] clients query failed:", error.code)

  const sourceOptions = Array.from(new Set((sources.data ?? []).map((s) => s.source))).sort()

  let rows = (data ?? []).map((c) => {
    const neighborhoods = Array.from(new Set(c.appointments.map((a) => a.neighborhood?.trim()).filter((n): n is string => Boolean(n))))
    const addresses = Array.from(new Set(c.appointments.map((a) => a.address?.trim()).filter((a): a is string => Boolean(a))))
    return {
      ...c,
      neighborhoods,
      addresses,
      zona: resolveClientZona(c.appointments),
      locationText: normalizeText([...neighborhoods, ...addresses].join(" | ")),
      firstInquiry: c.inquiries.reduce<string | null>((min, i) => (!min || i.created_at < min ? i.created_at : min), null),
      washes: c.services.length,
      paid: c.services.reduce((sum, s) => sum + Number(s.amount_paid), 0),
    }
  })

  const neighborhoodOptions = Array.from(new Set(rows.flatMap((r) => r.neighborhoods))).sort((a, b) => a.localeCompare(b, "es"))
  const zona = normalizeText(String(params.zona ?? "").slice(0, 80))
  if (zona) rows = rows.filter((r) => r.locationText.includes(zona))
  if (params.lavados === "sin") rows = rows.filter((r) => r.washes === 0)
  if (params.lavados === "con") rows = rows.filter((r) => r.washes >= 1)
  if (params.lavados === "recurrentes") rows = rows.filter((r) => r.washes >= 2)
  if (params.orden === "pagado") rows.sort((a, b) => b.paid - a.paid)
  if (params.orden === "lavados") rows.sort((a, b) => b.washes - a.washes)
  if (params.orden === "nombre") rows.sort((a, b) => a.full_name.localeCompare(b.full_name, "es"))

  return (
    <>
      <PageHeader
        title="Clientes"
        description={`${rows.length} cliente${rows.length === 1 ? "" : "s"}${archived ? " archivado" + (rows.length === 1 ? "" : "s") : ""}`}
        actions={<ExportLink entity="clientes" />}
      />

      {params.eliminado === "1" && (
        <p role="status" className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
          Cliente eliminado definitivamente. Quedó una copia en el registro de auditoría.
        </p>
      )}

      <nav aria-label="Estado de clientes" className="flex gap-2">
        {[
          { href: "/admin/clientes", label: "Activos", active: !archived },
          { href: "/admin/clientes?estado=archivados", label: "Archivados", active: archived },
        ].map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={tab.active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-9 items-center rounded-full border px-4 text-sm font-medium transition",
              tab.active
                ? "border-primary/40 bg-primary/15 text-electric"
                : "border-border bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        ))}
      </nav>

      <FilterBar resetHref={archived ? "/admin/clientes?estado=archivados" : "/admin/clientes"}>
        {archived && <input type="hidden" name="estado" value="archivados" />}
        <Field label="Buscar" htmlFor="q" className="md:w-64">
          <input id="q" name="q" type="search" defaultValue={params.q} placeholder="Nombre, WhatsApp o correo" className={fieldClass} />
        </Field>
        <Field label="Dirección / barrio" htmlFor="zona" className="md:w-56">
          <input
            id="zona"
            name="zona"
            type="search"
            list="zona-opciones"
            maxLength={80}
            autoComplete="off"
            defaultValue={params.zona}
            placeholder="Barrio o calle"
            className={fieldClass}
          />
          <datalist id="zona-opciones">
            {neighborhoodOptions.map((n) => (
              <option key={n} value={n} />
            ))}
          </datalist>
        </Field>
        <Field label="Origen" htmlFor="origen" className="md:w-40">
          <select id="origen" name="origen" defaultValue={params.origen ?? ""} className={fieldClass}>
            <option value="">Todos</option>
            {sourceOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Lavados" htmlFor="lavados" className="md:w-44">
          <select id="lavados" name="lavados" defaultValue={params.lavados ?? ""} className={fieldClass}>
            <option value="">Todos</option>
            <option value="sin">Sin lavados</option>
            <option value="con">Con al menos 1</option>
            <option value="recurrentes">Recurrentes (2 o más)</option>
          </select>
        </Field>
        <Field label="Reseña Google" htmlFor="resena" className="md:w-48">
          <select id="resena" name="resena" defaultValue={params.resena ?? ""} className={fieldClass}>
            <option value="">Todas</option>
            {Object.entries(REVIEW_STATUS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Promociones" htmlFor="promos" className="md:w-48">
          <select id="promos" name="promos" defaultValue={params.promos ?? ""} className={fieldClass}>
            <option value="">Todos</option>
            <option value="acepta">Aceptan promociones</option>
            <option value="no">No aceptaron</option>
            <option value="baja">Pidieron la baja</option>
          </select>
        </Field>
        <Field label="Ordenar por" htmlFor="orden" className="md:w-44">
          <select id="orden" name="orden" defaultValue={params.orden ?? ""} className={fieldClass}>
            <option value="">Más recientes</option>
            <option value="nombre">Nombre</option>
            <option value="lavados">Más lavados</option>
            <option value="pagado">Más pagado</option>
          </select>
        </Field>
      </FilterBar>

      {rows.length ? (
        <TableWrap>
          <thead>
            <tr>
              <th className={thClass}>Cliente</th>
              <th className={thClass}>Contacto</th>
              <th className={thClass}>Primera consulta</th>
              <th className={thClass}>Vehículos</th>
              <th className={`${thClass} text-right`}>Lavados</th>
              <th className={`${thClass} text-right`}>Total pagado</th>
              <th className={`${thClass} text-right`}>
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="transition hover:bg-sky/40">
                <td className={tdClass}>
                  <TextLink href={`/admin/clientes/${c.id}`}>{c.full_name}</TextLink>
                  <p className="text-xs text-muted-foreground">Origen: {c.source}</p>
                  {c.addresses.length > 0 && (
                    <p className="max-w-64 truncate text-xs text-muted-foreground" title={c.addresses.join(" · ")}>
                      {c.addresses[0]}
                    </p>
                  )}
                  {c.zona && <p className="max-w-64 truncate text-xs font-medium">{zonaLabel(c.zona)}</p>}
                  {(c.review_status !== "pendiente" || c.marketing_consent || c.whatsapp_opt_out_at) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.review_status !== "pendiente" && (
                        <Badge tone={reviewTone(c.review_status)}>{REVIEW_STATUS[c.review_status] ?? c.review_status}</Badge>
                      )}
                      {c.whatsapp_opt_out_at ? (
                        <Badge tone="danger">Pidió la baja</Badge>
                      ) : c.marketing_consent ? (
                        <Badge tone="success">Acepta promos</Badge>
                      ) : null}
                    </div>
                  )}
                </td>
                <td className={tdClass}>
                  <p className="tabular-nums">{formatWhatsapp(c.whatsapp)}</p>
                  <p className="text-xs text-muted-foreground">{c.email ?? "Sin correo"}</p>
                </td>
                <td className={`${tdClass} tabular-nums`}>{formatDate(c.firstInquiry ?? c.created_at)}</td>
                <td className={tdClass}>
                  {c.vehicles.length
                    ? c.vehicles
                        .map((v) => [VEHICLE_CATEGORY[v.category] ?? v.category, v.brand, v.model].filter(Boolean).join(" "))
                        .join(" · ")
                    : "—"}
                </td>
                <td className={`${tdClass} text-right tabular-nums`}>{c.washes}</td>
                <td className={`${tdClass} text-right tabular-nums`}>{money(c.paid)}</td>
                <td className={`${tdClass} text-right`}>
                  <ClientRowActions client={c} archived={archived} />
                </td>
              </tr>
            ))}
          </tbody>
        </TableWrap>
      ) : (
        <EmptyState>{archived ? "No hay clientes archivados." : "No hay clientes que coincidan con los filtros."}</EmptyState>
      )}
    </>
  )
}
