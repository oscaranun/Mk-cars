export type Zona = { kind: "barrio" | "departamento"; name: string }

const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()

/* Barrios before districts ("La Puntilla, Palmares Valley" is Palmares Valley); most specific first. */
const KNOWN_BARRIOS: [RegExp, string][] = [
  [/\bbombal sur\b/, "Bombal Sur"],
  [/\bbombal\b/, "Bombal"],
  [/\bdalvian\b/, "Dalvian"],
  [/\bpal(ma|am)res valley\b/, "Palmares Valley"],
  [/\blas jarillas\b/, "Las Jarillas"],
  [/\b(rincon( de)? |barrio |b )viamonte\b/, "Rincón Viamonte"],
  [/\bpal(ma|am)res\b/, "Palmares"],
  [/\bgran bo(ed|de)o\b/, "Gran Boedo"],
  [/\bolivos (del )?torreon\b/, "Olivos del Torreón"],
]

const KNOWN_DISTRICTS: [RegExp, string][] = [
  [/\bla puntilla\b/, "La Puntilla"],
  [/\bchacras de coria\b/, "Chacras de Coria"],
  [/\bdrummond\b/, "Drummond"],
  [/\bvistalba\b/, "Vistalba"],
  [/\bcarrodilla\b/, "Carrodilla"],
  [/\bperdriel\b/, "Perdriel"],
  [/\bdorrego\b/, "Dorrego"],
  [/\bvilla nueva\b/, "Villa Nueva"],
  [/\bvilla hipodromo\b/, "Villa Hipódromo"],
  [/\btrapiche\b/, "Trapiche"],
  [/\bbenegas\b/, "Benegas"],
  [/\bel challao\b/, "El Challao"],
  [/\bpanquehua\b/, "Panquehua"],
  [/\bsan francisco del monte\b/, "San Francisco del Monte"],
  [/\bpedro molina\b/, "Pedro Molina"],
  [/\bbermejo\b/, "Bermejo"],
  [/\brodeo de la cruz\b/, "Rodeo de la Cruz"],
  [/\bvilla marini\b/, "Villa Marini"],
  [/\brussell\b/, "Russell"],
  [/\bcoquimbito\b/, "Coquimbito"],
  [/\bluzuriaga\b/, "Luzuriaga"],
  [/\blunlunta\b/, "Lunlunta"],
  [/\bcruz de piedra\b/, "Cruz de Piedra"],
  [/\b(quinta|5ta|5a) seccion\b/, "5ta Sección"],
  [/\b(sexta|6ta|6a) seccion\b/, "6ta Sección"],
  [/\b(cuarta|4ta|4a) seccion\b/, "4ta Sección"],
  [/\b(tercera|3ra|3a) seccion\b/, "3ra Sección"],
  [/\bbarrio civico\b/, "Barrio Cívico"],
  [/\bparque central\b/, "Parque Central"],
]

const KNOWN_ZONES = [...KNOWN_BARRIOS, ...KNOWN_DISTRICTS]
const DISTRICT_NAMES = new Set(KNOWN_DISTRICTS.map(([, name]) => name))

const DEPARTMENTS: [RegExp, string][] = [
  [/\bgodoy cruz\b/, "Godoy Cruz"],
  [/\blujan( de cuyo)?\b/, "Luján de Cuyo"],
  [/\bmaipu\b/, "Maipú"],
  [/\b(guaymallen|gllen)\b/, "Guaymallén"],
  [/\blas heras\b/, "Las Heras"],
  [/\blavalle\b/, "Lavalle"],
  [/\b(capital|ciudad de mendoza|cuidad mendoza|ciudad mendoza|mendoza norte)\b|\bm55(00|02)\b/, "Capital"],
]

const match = (text: string, table: [RegExp, string][]) => table.find(([re]) => re.test(text))?.[1] ?? null

function cleanNeighborhood(raw: string | null | undefined) {
  const value = raw?.replace(/^\s*(barrio|b[º°o]?\.)\s+/i, "").trim()
  // Street addresses typed into the barrio field ("Fragata Moyano 252") are not a barrio.
  if (!value || value.length < 3 || /\d{2,}/.test(value)) return null
  return value === value.toLowerCase() ? value.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : value
}

/* "Sáenz Peña 3912 Barrio La Capilla Lote 16" -> "La Capilla" */
function barrioInAddress(address: string) {
  const found = address.match(/\bbarrio\s+([\p{L} .']+?)(?=\s*(?:,|\b(?:casa|lote|mz|manzana|mac|md|dpto|depto)\b|\d|$))/iu)?.[1]
  return cleanNeighborhood(found)
}

/**
 * Most identifiable area for an address: the barrio picked from Google Maps or the list
 * (private or not), else a known public barrio or district in the address, else its department.
 */
export function resolveZona(neighborhood: string | null | undefined, address: string | null | undefined): Zona | null {
  const hood = cleanNeighborhood(neighborhood)
  const hoodText = hood ? normalize(hood) : ""
  const hoodDepartment = hood ? match(hoodText, DEPARTMENTS) : null
  if (hood && !(hoodDepartment && DEPARTMENTS.some(([re]) => hoodText.replace(re, "").trim() === ""))) {
    // Only canonicalize exact names, so "Palmares Valley" or "Cerro La Puntilla" keep their own barrio.
    const canonical = KNOWN_ZONES.find(([re]) => hoodText.replace(re, "").trim() === "")?.[1]
    return { kind: "barrio", name: canonical ?? hood }
  }

  const text = normalize(address ?? "")
  const zone = match(text, KNOWN_ZONES)
  if (zone) return { kind: "barrio", name: zone }
  const written = barrioInAddress(address ?? "")
  if (written) return { kind: "barrio", name: written }
  const department = match(text, DEPARTMENTS) ?? hoodDepartment
  return department ? { kind: "departamento", name: department } : null
}

const zonaRank = (zona: Zona) => (zona.kind === "departamento" ? 2 : DISTRICT_NAMES.has(zona.name) ? 1 : 0)

/** Picks the client's zone from their appointments: a barrio (private or not) over a district, a district over a department. */
export function resolveClientZona(appointments: { neighborhood?: string | null; address?: string | null }[]): Zona | null {
  const zonas = appointments.map((a) => resolveZona(a.neighborhood, a.address)).filter((z): z is Zona => z !== null)
  return zonas.reduce<Zona | null>((best, z) => (best && zonaRank(best) <= zonaRank(z) ? best : z), null)
}

export const zonaLabel = (zona: Zona) => `${zona.kind === "barrio" ? "Barrio" : "Departamento"}: ${zona.name}`
