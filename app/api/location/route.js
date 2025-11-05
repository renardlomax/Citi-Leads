// app/api/locations/route.js
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma"; // <-- changed

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const state = searchParams.get("state")?.trim() || null;

  if (!state) {
    const rows = await prisma.lead.groupBy({
      by: ["state"],
      where: { state: { not: null } },
      _count: { state: true },
      orderBy: { state: "asc" },
    });
    return NextResponse.json({ states: rows.map((r) => r.state).filter(Boolean) });
  }

  const rows = await prisma.lead.groupBy({
    by: ["city"],
    where: { state, city: { not: null } },
    _count: { city: true },
    orderBy: { city: "asc" },
  });
  return NextResponse.json({ state, cities: rows.map((r) => r.city).filter(Boolean) });
}
