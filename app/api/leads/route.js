// app/api/leads/route.js
import { NextResponse } from "next/server";
import { prisma } from "../../../lib/prisma";

function toInt(v, def) {
  const n = parseInt(v ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : def;
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);

  // column filters
  const doc = searchParams.get("doc")?.trim() || null;
  const name = searchParams.get("name")?.trim() || null;
  const owner = searchParams.get("owner")?.trim() || null;
  const address = searchParams.get("address")?.trim() || null;
  const city = searchParams.get("city")?.trim() || null;
  const state = searchParams.get("state")?.trim() || null;
  const zip = searchParams.get("zip")?.trim() || null;

  // pagination
  const page = toInt(searchParams.get("page"), 1);
  const pageSize = Math.min(toInt(searchParams.get("pageSize"), 50), 200);

  const where = {};

  if (doc) where.documentNumber = { contains: doc, mode: "insensitive" };
  if (name) where.businessName = { contains: name, mode: "insensitive" };
  if (owner) where.ownerName = { contains: owner, mode: "insensitive" };
  if (address) where.address = { contains: address, mode: "insensitive" };
  if (city) where.city = { contains: city, mode: "insensitive" };
  if (state) where.state = { contains: state, mode: "insensitive" };
  if (zip) where.zip = { contains: zip, mode: "insensitive" };

  const [total, rows] = await Promise.all([
    prisma.lead.count({ where }),
    prisma.lead.findMany({
      where,
      orderBy: { filingDate: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        documentNumber: true,
        businessName: true,
        filingDate: true,
        address: true,
        city: true,
        state: true,
        zip: true,
        ownerName: true,
        ownerRole: true,
        source: true,
      },
    }),
  ]);

  return NextResponse.json({
    total,
    page,
    pageSize,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    rows,
  });
}

export async function POST(req) {
  try {
    const body = await req.json();
    const created = await prisma.lead.create({
      data: {
        businessName: body.businessName || "Unknown",
        filingDate: new Date(),
        address: body.address || null,
        city: body.city || null,
        state: body.state || null,
        zip: body.zip || null,
        ownerName: body.ownerName || null,
        ownerRole: body.ownerRole || null,
        email: body.email || null,
        phone: body.phone || null,
        website: null,
        aiScore: null,
        source: body.source || "Inbound",
      },
    });
    return NextResponse.json({ ok: true, id: created.id }, { status: 201 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 400 });
  }
}
