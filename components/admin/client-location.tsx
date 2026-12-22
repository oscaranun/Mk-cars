import { MapPin } from "lucide-react"
import { type Zona, zonaLabel } from "@/lib/zona"

export function ClientLocation({ address, zona }: { address?: string | null; zona: Zona | null }) {
  if (!address?.trim() && !zona) return null
  return (
    <div className="flex items-start gap-1.5 text-sm">
      <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <div className="flex flex-col">
        {address?.trim() && <span className="text-muted-foreground">{address}</span>}
        <span className={zona ? "font-medium text-foreground" : "text-muted-foreground italic"}>
          {zona ? zonaLabel(zona) : "Barrio a verificar"}
        </span>
      </div>
    </div>
  )
}
