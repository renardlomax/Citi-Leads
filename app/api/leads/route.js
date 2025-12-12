// app/api/leads/route.js
import { prisma } from "../../../lib/prisma";

export const runtime = "nodejs";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("pageSize") || "50", 10)));

    const where = {};
    // (apply filters from searchParams as needed)

    const [total, rows] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        orderBy: { filingDate: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          businessName: true,
          city: true,
          state: true,
          address: true,
          zip: true,
          ownerName: true,
          ownerRole: true,
          documentNumber: true,
          filingDate: true,
          source: true,
          website: true,
          domain: true,
          facebookUrl: true,
          instagramUrl: true,
          tiktokUrl: true,
          facebookConfidence: true,
          instagramConfidence: true,
          tiktokConfidence: true,
          socialCheckedAt: true,
        },
      }),
    ]);

    return new Response(JSON.stringify({ rows, total, pages: Math.max(1, Math.ceil(total / pageSize)) }), { status: 200 });
  } catch (err) {
    console.error(err);
    return new Response(JSON.stringify({ error: "Failed to fetch leads" }), { status: 500 });
  }
}
