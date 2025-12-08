// scripts/ingest-csv.js
import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const INPUT_FILE = path.join("scripts", "data", "20251207c.txt");
const DEFAULT_DATE = new Date();
const AFLAL = "AFLAL";
const OWNER_ROLES = ["AMBRP","AMBR","MGR P","MGR","P","PD","STD","MGRP","MGRD","VP","CEO","CFO"];

const clean = (s) => (s ? s.replace(/"/g, "").replace(/\s+/g, " ").trim() : null);
const onlyEntityRows = (lines) => lines.filter((l) => /^[A-Z]\d{11}/.test(l.trim()));

function parseOwner(tail) {
  const roleAlt = OWNER_ROLES.map((r) => r.replace(" ", "\\s+")).join("|");
  let m = tail.match(new RegExp(`\\b(${roleAlt})([A-Z][A-Z.'-]+)\\s+([A-Z][A-Z.'-]+)`, "i"));
  if (m) return { ownerRole: m[1].toUpperCase().replace(/\s+/, " "), ownerName: clean(`${m[3]} ${m[2]}`) };
  m = tail.match(new RegExp(`\\b(${roleAlt})\\b\\s+([A-Z][A-Z.'-]+)\\s+([A-Z][A-Z.'-]+)`, "i"));
  if (m) return { ownerRole: m[1].toUpperCase().replace(/\s+/, " "), ownerName: clean(`${m[3]} ${m[2]}`) };
  return { ownerRole: null, ownerName: null };
}

function parseLine(line) {
  const mDoc = line.match(/^([A-Z]\d{11})/);
  if (!mDoc) return { reason: "no-doc" };

  const documentNumber = mDoc[1];
  const afterDoc = line.slice(documentNumber.length);

  const i = afterDoc.indexOf(AFLAL);
  let businessName = i > 0 ? clean(afterDoc.slice(0, i)) : clean(afterDoc.slice(0, 90));
  if (!businessName) businessName = "Unknown";

  let right = i > -1 ? afterDoc.slice(i + AFLAL.length) : "";
  right = right.replace(/\t/g, " ").replace(/\s{3,}/g, "  ");

  let flZip = right.match(/\bFL\s*(\d{5})\b/) || right.match(/\bFL(\d{5})\b/);

  let address = null, city = null, state = "FL", zip = null, ownerRole = null, ownerName = null;

  if (flZip) {
    zip = flZip[1];
    const anchor = flZip.index ?? right.search(/\bFL\s*\d{5}\b|\bFL\d{5}\b/);
    const left = right.slice(0, anchor).trim();
    const tail = right.slice(anchor + flZip[0].length).trim();

    const cityMatch = left.match(/([A-Z .'\-]+)\s*$/);
    if (cityMatch) {
      city = clean(cityMatch[1]);
      const addrEnd = left.length - cityMatch[1].length;
      address = clean(left.slice(0, addrEnd));
    } else {
      const parts = left.split(/ {2,}/);
      city = clean(parts.pop());
      address = clean(parts.join(" "));
    }

    const owner = parseOwner(tail);
    ownerRole = owner.ownerRole;
    ownerName = owner.ownerName;
  } else {
    const anyZip = right.match(/\b(\d{5})\b/);
    if (anyZip) {
      zip = anyZip[1];
      const beforeZip = right.slice(0, anyZip.index).trim();
      const parts = beforeZip.split(/ {2,}/);
      city = clean(parts.pop());
      address = clean(parts.join(" "));
    }
  }

  if (city && city.endsWith(",")) city = city.slice(0, -1);
  if (address && address.endsWith(",")) address = address.slice(0, -1);

  return {
    documentNumber,
    businessName,
    address,
    city,
    state,
    zip,
    ownerRole,
    ownerName,
  };
}

async function main() {
  const raw = fs.readFileSync(INPUT_FILE, "utf8");
  const allLines = raw.split(/\r?\n/).filter(Boolean);
  const lines = onlyEntityRows(allLines);

  console.log(`📄 Total lines: ${allLines.length}`);
  console.log(`✅ Entity rows: ${lines.length}`);

  let inserted = 0, updated = 0, failed = 0, skipped = 0;
  let noDoc = 0, noName = 0;

  // Preview: show the first 5 parsed
  console.log("🔎 Preview:", lines.slice(0, 5).map(parseLine));

  for (const line of lines) {
    const r = parseLine(line);

    // Guard 1: must have documentNumber
    if (!r || !r.documentNumber) { noDoc++; skipped++; continue; }

    // Guard 2: if name parsed as Unknown *and* everything else is empty, skip
    const emptyAddr = !r.address && !r.city && !r.zip;
    if (r.businessName === "Unknown" && emptyAddr) { noName++; skipped++; continue; }

    try {
      const res = await prisma.lead.upsert({
        where: { documentNumber: r.documentNumber },
        update: {
          businessName: r.businessName || "Unknown",
          address: r.address, city: r.city, state: r.state, zip: r.zip,
          ownerName: r.ownerName, ownerRole: r.ownerRole,
          source: "Sunbiz TXT",
        },
        create: {
          documentNumber: r.documentNumber,
          businessName: r.businessName || "Unknown",
          filingDate: DEFAULT_DATE,
          address: r.address, city: r.city, state: r.state, zip: r.zip,
          ownerName: r.ownerName, ownerRole: r.ownerRole,
          source: "Sunbiz TXT",
        },
        select: { id: true }
      });
      if (res?.id) inserted++; else updated++; // Prisma always returns id; this line just keeps counters simple
    } catch (e) {
      failed++;
      if (failed <= 5) {
        console.warn("⚠️ Upsert failed:", e.message);
        console.warn("   Snapshot:", r);
      }
    }
  }

  console.log(`✅ Done.
  Inserted: ${inserted}
  Updated:  ${updated}
  Skipped:  ${skipped} (noDoc=${noDoc}, noName=${noName})
  Failed:   ${failed}`);

  await prisma.$disconnect();
}
main().catch(async (e)=>{console.error(e);await prisma.$disconnect();process.exit(1);});
