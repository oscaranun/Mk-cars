import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET() {
  const supabase = await createClient()
  if (!supabase) return NextResponse.json({ barrios: [] }, { status: 503 })
  const { data, error } = await supabase.from("barrios").select("name").eq("active", true).order("name")
  if (error) return NextResponse.json({ barrios: [] }, { status: 500 })
  return NextResponse.json(
    { barrios: data.map((b) => b.name as string) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } },
  )
}
