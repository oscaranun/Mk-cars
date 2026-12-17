import { BeforeAfter } from "@/components/before-after"
import { Benefits } from "@/components/benefits"
import { Booking } from "@/components/booking"
import { Hero } from "@/components/hero"
import { RainGuarantee } from "@/components/rain-guarantee"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { WhatsAppFloat } from "@/components/whatsapp-float"
import { todayArgentina } from "@/lib/admin/format"
import { getUpcomingBlockedDates } from "@/lib/blocked-dates"
import { getVehiclePrices } from "@/lib/prices"
import { localBusinessJsonLd, websiteJsonLd } from "@/lib/seo"
import { getZoneServices, isZoneBookingEnabled } from "@/lib/zones/server"

export const revalidate = 60

export default async function Page() {
  const [prices, blockedDates, zoneBookingEnabled] = await Promise.all([getVehiclePrices(), getUpcomingBlockedDates(todayArgentina()), isZoneBookingEnabled()])
  const zoneServices = zoneBookingEnabled ? await getZoneServices() : []
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([localBusinessJsonLd(), websiteJsonLd()]).replace(/</g, "\\u003c"),
        }}
      />
      <SiteHeader />
      <main>
        <Hero fromPrice={prices ? Math.min(prices.auto, prices.suv, prices.pickup, prices.pickup_xl) : null} />
        <Benefits />
        <BeforeAfter />
        <RainGuarantee />
        <Booking prices={prices} blockedDates={blockedDates.map((b) => b.day)} zoneBookingEnabled={zoneBookingEnabled} zoneServices={zoneServices} />
      </main>
      <SiteFooter />
      <WhatsAppFloat />
    </>
  )
}
