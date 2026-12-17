/** Must match the price set by `admin_claim_rain_warranty` in scripts/043_garantia_lluvia.sql. */
export const RAIN_WARRANTY_HOME_PRICE = 10000

export const RAIN_WARRANTY_HOURS = 24

export const RAIN_WARRANTY_MODE: Record<string, string> = {
  local: "En nuestro punto (gratis)",
  domicilio: "A domicilio",
}

export type WarrantyInfo =
  | { kind: "repaso"; mode: string; sourceId: string; sourceStart: string | null }
  | {
      kind: "lavado"
      deadline: string | null
      claim: { id: string; start: string | null; mode: string; status: string } | null
    }

export function warrantyDeadline(start: string | null, durationMinutes: number) {
  if (!start) return null
  return new Date(new Date(start).getTime() + (durationMinutes + RAIN_WARRANTY_HOURS * 60) * 60_000).toISOString()
}
