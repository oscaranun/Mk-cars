export type NavGroup = "operacion" | "clientes" | "analisis" | "config"

export const NAV_GROUPS: { key: NavGroup; label: string }[] = [
  { key: "operacion", label: "Operación" },
  { key: "clientes", label: "Clientes" },
  { key: "analisis", label: "Análisis" },
  { key: "config", label: "Configuración" },
]

type Section = { key: string; href: string; label: string; group?: NavGroup; hidden?: boolean }

/**
 * Order defines the sidebar. `hidden` sections keep their route, data and permission
 * key (links from other screens still work) but no longer appear in the menu.
 */
export const SECTIONS: readonly Section[] = [
  { key: "hoy", href: "/admin", label: "Hoy", group: "operacion" },
  { key: "turnos", href: "/admin/turnos", label: "Turnos", group: "operacion" },
  { key: "finanzas", href: "/admin/finanzas", label: "Finanzas", group: "operacion" },
  { key: "eventos", href: "/admin/eventos", label: "Flyers de eventos", group: "clientes" },
  { key: "clientes", href: "/admin/clientes", label: "Clientes", group: "clientes" },
  { key: "estadisticas", href: "/admin/estadisticas", label: "Estadísticas", group: "analisis" },
  { key: "flujo-de-fondos", href: "/admin/flujo-de-fondos", label: "Flujo de fondos", group: "analisis" },
  { key: "configuracion", href: "/admin/configuracion", label: "Ajustes", group: "config" },
  { key: "actividad", href: "/admin/actividad", label: "Historial de cambios", hidden: true },
  { key: "precios", href: "/admin/precios", label: "Lista de precios", hidden: true },
  { key: "agenda-servicios", href: "/admin/agenda-servicios", label: "Agenda de servicios", hidden: true },
  { key: "zonas", href: "/admin/zonas", label: "Zonas y recorridos", hidden: true },
  { key: "barrios", href: "/admin/barrios", label: "Barrios", hidden: true },
]

export const USERS_SECTION = { key: "usuarios", href: "/admin/usuarios", label: "Usuarios" } as const

export const SECTION_KEYS: string[] = SECTIONS.map((s) => s.key)

export type AdminRole = "owner" | "staff"
export type AdminProfile = { role: AdminRole; permissions: string[]; full_name: string | null }

/** Screens folded into another section share its permission. */
const ALIASES: Record<string, string> = {
  "/admin/agenda": "turnos",
  "/admin/movimientos": "finanzas",
  "/admin/campanas": "clientes",
}

export function sectionForPath(pathname: string): string | null {
  if (pathname === USERS_SECTION.href || pathname.startsWith(`${USERS_SECTION.href}/`)) return USERS_SECTION.key
  for (const [href, key] of Object.entries(ALIASES)) {
    if (pathname === href || pathname.startsWith(`${href}/`)) return key
  }
  for (const s of SECTIONS) {
    if (s.href === "/admin" ? pathname === "/admin" : pathname === s.href || pathname.startsWith(`${s.href}/`)) {
      return s.key
    }
  }
  return null
}

export function canAccess(profile: AdminProfile | null, key: string | null) {
  if (!profile) return false
  if (profile.role === "owner") return true
  if (key === USERS_SECTION.key) return false
  if (key === null) return true
  return profile.permissions.includes(key)
}

export function allowedKeys(profile: AdminProfile | null): string[] {
  if (!profile) return []
  if (profile.role === "owner") return [...SECTION_KEYS, USERS_SECTION.key]
  return SECTION_KEYS.filter((k) => profile.permissions.includes(k))
}
