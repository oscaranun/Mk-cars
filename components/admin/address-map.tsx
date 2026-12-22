"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { ExternalLink, LocateFixed } from "lucide-react"
import { loadGoogleLibrary, onGoogleMapsAuthFailure } from "@/lib/google-maps"
import { saveMapsNeighborhood } from "@/app/admin/(panel)/location-actions"

type Found = { lat: number; lng: number; formatted: string; barrio: string | null }
type State = { status: "idle" | "loading" | "error"; message?: string } | { status: "found"; found: Found }

const BARRIO_TYPES = ["neighborhood", "sublocality_level_1", "sublocality"]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function pickBarrio(components: any[]): string | null {
  for (const type of BARRIO_TYPES) {
    const hit = components.find((c) => c.types.includes(type))
    if (hit?.long_name) return hit.long_name
  }
  return null
}

export function AddressMap({
  address,
  appointmentId,
  hasBarrio,
}: {
  address: string
  appointmentId?: string | null
  hasBarrio: boolean
}) {
  const router = useRouter()
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<State>({ status: "idle" })
  const query = /mendoza/i.test(address) ? address : `${address}, Mendoza, Argentina`
  const searchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`

  useEffect(
    () => onGoogleMapsAuthFailure(() => setState({ status: "error", message: "Google Maps rechazó la clave en este sitio." })),
    [],
  )

  async function locate() {
    setState({ status: "loading" })
    try {
      const { Geocoder } = await loadGoogleLibrary("geocoding")
      const { results } = await new Geocoder().geocode({
        address: query,
        componentRestrictions: { country: "AR", administrativeArea: "Mendoza" },
      })
      const best = results?.[0]
      if (!best) return setState({ status: "error", message: "Google Maps no encontró esta dirección." })
      const found: Found = {
        lat: best.geometry.location.lat(),
        lng: best.geometry.location.lng(),
        formatted: best.formatted_address,
        barrio: pickBarrio(best.address_components),
      }
      setState({ status: "found", found })
      if (found.barrio && !hasBarrio && appointmentId) {
        const saved = await saveMapsNeighborhood(appointmentId, found.barrio)
        if (saved.ok) router.refresh()
      }
    } catch (error) {
      const zero = error instanceof Error && /ZERO_RESULTS/.test(error.message)
      setState({
        status: "error",
        message: zero ? "Google Maps no encontró esta dirección." : "No se pudo consultar Google Maps.",
      })
    }
  }

  const found = state.status === "found" ? state.found : null

  useEffect(() => {
    if (!found || !host.current) return
    let cancelled = false
    Promise.all([loadGoogleLibrary("maps"), loadGoogleLibrary("marker")]).then(([maps, marker]) => {
      if (cancelled || !host.current) return
      const position = { lat: found.lat, lng: found.lng }
      const map = new maps.Map(host.current, {
        center: position,
        zoom: 16,
        disableDefaultUI: true,
        zoomControl: true,
        gestureHandling: "cooperative",
      })
      new marker.Marker({ map, position, title: found.formatted })
    })
    return () => {
      cancelled = true
    }
  }, [found])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button
          type="button"
          onClick={locate}
          disabled={state.status === "loading"}
          className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline disabled:opacity-60"
        >
          <LocateFixed className="size-4" aria-hidden="true" />
          {state.status === "loading" ? "Ubicando…" : found ? "Volver a ubicar" : "Ubicar en el mapa"}
        </button>
        <a
          href={found ? `https://www.google.com/maps?q=${found.lat.toFixed(6)},${found.lng.toFixed(6)}` : searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          <ExternalLink className="size-4" aria-hidden="true" />
          Abrir en Google Maps
        </a>
      </div>
      <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
        {state.status === "error" && state.message}
        {found && (
          <>
            {found.formatted}
            {found.barrio && <> · Google Maps lo ubica en <span className="font-medium text-foreground">{found.barrio}</span></>}
          </>
        )}
      </p>
      {found && (
        <div
          ref={host}
          className="h-56 w-full max-w-md overflow-hidden rounded-lg border border-border bg-muted"
          role="region"
          aria-label={`Mapa de ${found.formatted}`}
        />
      )}
    </div>
  )
}
