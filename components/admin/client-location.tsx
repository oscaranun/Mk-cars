import { MapPin } from "lucide-react"
import { type Zona, zonaLabel } from "@/lib/zona"
import { AddressMap } from "@/components/admin/address-map"
import { ClientBarrioForm } from "@/components/admin/client-barrio-form"

export function ClientLocation({
  address,
  zona,
  appointmentId,
  hasStoredBarrio = false,
  clientId,
}: {
  address?: string | null
  zona: Zona | null
  appointmentId?: string | null
  hasStoredBarrio?: boolean
  clientId?: string
}) {
  if (!address?.trim() && !zona) return null
  return (
    <div className="flex items-start gap-1.5 text-sm">
      <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {address?.trim() && <span className="text-muted-foreground">{address}</span>}
        <span className={zona ? "font-medium text-foreground" : "text-muted-foreground italic"}>
          {zona ? zonaLabel(zona) : "Barrio a verificar"}
        </span>
        {clientId && <ClientBarrioForm clientId={clientId} current={zona?.name} />}
        {address?.trim() && (
          <AddressMap address={address.trim()} appointmentId={appointmentId} hasBarrio={hasStoredBarrio} />
        )}
      </div>
    </div>
  )
}
