export const BOOKING_ORIGIN: Record<string, string> = {
  web: "Web",
  whatsapp_flyer: "WhatsApp — Flyer",
}

export function bookingOriginLabel(origin: string | null | undefined) {
  if (!origin) return "Sin identificar"
  if (origin.startsWith("evento:")) return `Flyer evento — ${origin.slice(7)}`
  return BOOKING_ORIGIN[origin] ?? origin
}

export const INQUIRY_STATUS: Record<string, string> = {
  nueva: "Nueva consulta",
  pendiente_respuesta: "Pendiente de respuesta",
  presupuesto_enviado: "Presupuesto enviado",
  convertida: "Convertida en contratación",
  no_contratado: "No contratado",
  turno_solicitado: "Turno solicitado",
  turno_confirmado: "Turno confirmado",
  servicio_realizado: "Servicio realizado",
  cobrado: "Cobrado",
  cancelado: "Cancelado",
  reprogramado: "Reprogramado",
}

/** Statuses an admin can set by hand. The rest are set automatically by appointments, services and payments. */
export const EDITABLE_INQUIRY_STATUSES = [
  "nueva",
  "pendiente_respuesta",
  "presupuesto_enviado",
  "convertida",
  "no_contratado",
] as const

export const CONVERTED_INQUIRY_STATUSES = ["convertida", "turno_confirmado", "servicio_realizado", "cobrado"]

export const APPOINTMENT_STATUS: Record<string, string> = {
  solicitado: "Solicitado",
  confirmado: "Confirmado",
  esperando_cliente: "Esperando aceptación del cliente",
  reprogramado: "Reprogramado",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
  realizado: "Realizado",
}

/** Not yet confirmed: still needs coordination with the client. */
export const PENDING_APPOINTMENT_STATUSES = ["solicitado", "reprogramado", "esperando_cliente"]

export const PAYMENT_STATUS: Record<string, string> = {
  pendiente: "Pendiente",
  parcial: "Pago parcial",
  cobrado: "Cobrado",
  pagado: "Pagado",
}

export const PAYMENT_METHOD: Record<string, string> = {
  lemon: "Lemon",
  transferencia: "Galicia (transferencia)",
  efectivo: "Efectivo",
  mercadopago: "Mercado Pago",
  otro: "Otro",
}

/** Methods offered in the panel selectors, in display order. Mercado Pago and Otro stay valid only to label older records. */
export const PAYMENT_METHOD_OPTIONS = (["lemon", "transferencia", "efectivo"] as const).map(
  (value) => [value, PAYMENT_METHOD[value]] as const,
)

export const EXPENSE_CATEGORY: Record<string, string> = {
  productos: "Productos",
  combustible: "Combustible",
  mantenimiento: "Mantenimiento",
  publicidad: "Publicidad",
  inversion_equipamiento: "Inversión en equipamiento – Reposición extraordinaria",
  otro: "Otro",
}

/** Cash out that is capital spending, not an operating cost: excluded from operating expenses and results. */
export const INVESTMENT_EXPENSE_CATEGORIES = new Set(["inversion_equipamiento"])

export const VEHICLE_CATEGORY: Record<string, string> = {
  auto: "Auto",
  suv: "SUV",
  pickup: "Pick-up",
  pickup_xl: "Pick-up XL",
  }

export const WASH_CATEGORIES = ["auto", "suv", "pickup", "pickup_xl"] as const

/** Only for vehicles added from the panel (moto, cuatriciclo, etc.). Not offered in the public booking form. */
export const PANEL_VEHICLE_CATEGORY: Record<string, string> = { ...VEHICLE_CATEGORY, otro: "Otro" }

export function vehicleCategoryLabel(category: string | null | undefined, customLabel?: string | null) {
  if (!category) return ""
  if (category === "otro") return customLabel?.trim() || "Otro"
  return VEHICLE_CATEGORY[category] ?? category
}


export const WATER_SUPPLY: Record<string, string> = {
  domicilio: "Agua del domicilio",
  propia: "Agua propia de MK",
}

export type Tone = "neutral" | "info" | "success" | "warning" | "danger"

export function appointmentTone(status: string): Tone {
  if (status === "confirmado") return "info"
  if (status === "realizado") return "success"
  if (PENDING_APPOINTMENT_STATUSES.includes(status)) return "warning"
  if (status === "rechazado" || status === "cancelado") return "danger"
  return "neutral"
}

export function inquiryTone(status: string): Tone {
  if (CONVERTED_INQUIRY_STATUSES.includes(status)) return "success"
  if (status === "no_contratado" || status === "cancelado") return "danger"
  if (status === "nueva" || status === "pendiente_respuesta") return "warning"
  return "info"
}

export function paymentTone(status: string): Tone {
  if (status === "cobrado" || status === "pagado") return "success"
  if (status === "parcial") return "info"
  return "warning"
}
