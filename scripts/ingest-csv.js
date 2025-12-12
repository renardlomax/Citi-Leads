// scripts/ingest-csv.js
import "dotenv/config";
import fs from "fs";
import path from "path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---- multiple files support ----
// CLI usage (recommended):
//   node scripts/ingest-csv.js scripts/data/20251209c.txt scripts/data/20251207c.txt
// If no args, these two are used by default:
const DEFAULT_FILES = [
  path.join("scripts", "data", "20251209c.txt"),
  path.join("scripts", "data", "20251207c.txt"),
];
const FILES = process.argv.length > 2
  ? process.argv.slice(2).map(p => path.resolve(p))
  : DEFAULT_FILES.map(p => path.resolve(p));
// --------------------------------

const DEFAULT_DATE = new Date();
const AFLAL = "AFLAL";
const OWNER_ROLES = ["AMBRP","AMBR","MGR P","MGR","P","PD","STD","MGRP","MGRD","VP","CEO","CFO"];

const clean = (s) => (s ? s.replace(/"/g, "").replace(/\s+/g, " ").trim() : null);
const onlyEntityRows = (lines) => lines.filter((l) => /^[A-Z]\d{11}/.test(l.trim()));

// ---------- helpers to improve address/city parsing ----------
function titleCase(s) {
  return s
    ? s
        .toLowerCase()
        .replace(/\b([a-z])/g, (m, ch) => ch.toUpperCase())
        .replace(/\b(Ii|Iii|Iv|Vi|Vii|Viii)\b/gi, m => m.toUpperCase())
    : s;
}

// City = trailing 1–3 tokens (letters/punct only) before "FL 12345".
function splitAddressCity(left) {
  const tokens = left.trim().split(/\s+/);
  const cityTokens = [];
  for (let i = tokens.length - 1; i >= 0; i--) {
    const t = tokens[i];
    const looksLikeCity = /^[A-Z.'-]+$/.test(t); // no digits
    if (!looksLikeCity) break;
    cityTokens.unshift(t);
    if (cityTokens.length === 3) break; // cap city length
  }
  if (cityTokens.length === 0) {
    cityTokens.unshift(tokens[tokens.length - 1] || "");
  }
  const city = cityTokens.join(" ").trim();
  const addrEnd = tokens.length - cityTokens.length;
  const address = tokens.slice(0, addrEnd).join(" ").trim();
  return { address, city };
}
// ------------------------------------------------------------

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

  // Business name: up to AFLAL (if present), otherwise the first ~90 chars.
  const i = afterDoc.indexOf(AFLAL);
  let businessName = i > 0 ? afterDoc.slice(0, i) : afterDoc.slice(0, 90);
  businessName = clean(businessName) || "Unknown";

  // Right-hand tail after AFLAL; normalize spaces
  let right = i > -1 ? afterDoc.slice(i + AFLAL.length) : afterDoc.slice(90);
  right = right.replace(/\t/g, " ").replace(/\s{3,}/g, "  ").trim();

  // Find first FL+ZIP; ignore anything after (often duplicate noise)
  const mFLZip = right.match(/\bFL\s*(\d{5})\b/) || right.match(/\bFL(\d{5})\b/);

  let address = null, city = null, state = "FL", zip = null, ownerRole = null, ownerName = null;

  if (mFLZip) {
    zip = mFLZip[1];
    const flZipIndex = mFLZip.index ?? right.search(/\bFL\s*\d{5}\b|\bFL\d{5}\b/);
    const left = right.slice(0, flZipIndex).trim();
    const tail = right.slice(flZipIndex + mFLZip[0].length).trim();

    // Address/city split that avoids digits in city
    const split = splitAddressCity(left);
    address = clean(split.address);
    city = clean(split.city);

    const owner = parseOwner(tail);
    ownerRole = owner.ownerRole;
    ownerName = owner.ownerName;

    // Tidy punctuation
    if (city && city.endsWith(",")) city = city.slice(0, -1);
    if (address && address.endsWith(",")) address = address.slice(0, -1);

    // Normalize casing for display
    businessName = titleCase(businessName);
    city = titleCase(city);
    address = address
      ? address
          .toLowerCase()
          .replace(/\b([a-z])/g, (m, ch) => ch.toUpperCase())
          .replace(/\b(Nw|Ne|Sw|Se)\b/gi, (m) => m.toUpperCase())
      : address;
  } else {
    // Fallback using any ZIP
    const anyZip = right.match(/\b(\d{5})\b/);
    if (anyZip) {
      zip = anyZip[1];
      const beforeZip = right.slice(0, anyZip.index).trim();
      const split = splitAddressCity(beforeZip);
      address = clean(split.address);
      city = titleCase(clean(split.city));
      address = address
        ? address
            .toLowerCase()
            .replace(/\b([a-z])/g, (m, ch) => ch.toUpperCase())
        : address;
    }
  }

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

async function ingestFile(INPUT_FILE) {
  if (!fs.existsSync(INPUT_FILE)) {
    console.warn(`⚠️  Skipping: file not found -> ${INPUT_FILE}`);
    return { inserted: 0, updated: 0, failed: 0, skipped: 0, noDoc: 0, noName: 0 };
  }

  console.log(`\n=== Processing ${INPUT_FILE} ===`);
  const raw = fs.readFileSync(INPUT_FILE, "utf8");
  const allLines = raw.split(/\r?\n/).filter(Boolean);
  const lines = onlyEntityRows(allLines);

  console.log(`📄 Total lines: ${allLines.length}`);
  console.log(`✅ Entity rows: ${lines.length}`);
  console.log("🔎 Preview:", lines.slice(0, 5).map(parseLine));

  let inserted = 0, updated = 0, failed = 0, skipped = 0;
  let noDoc = 0, noName = 0;

  for (const line of lines) {
    const r = parseLine(line);

    if (!r || !r.documentNumber) { noDoc++; skipped++; continue; }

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
        select: { id: true },
      });
      if (res?.id) inserted++; else updated++;
    } catch (e) {
      failed++;
      if (failed <= 5) {
        console.warn("⚠️ Upsert failed:", e.message);
        console.warn("   Snapshot:", r);
      }
    }
  }

  console.log(`✅ Done for ${path.basename(INPUT_FILE)}.
  Inserted: ${inserted}
  Updated:  ${updated}
  Skipped:  ${skipped} (noDoc=${noDoc}, noName=${noName})
  Failed:   ${failed}`);

  return { inserted, updated, skipped, failed, noDoc, noName };
}

async function main() {
  await prisma.$connect();

  const total = { inserted: 0, updated: 0, skipped: 0, failed: 0, noDoc: 0, noName: 0 };
  for (const f of FILES) {
    const stats = await ingestFile(f);
    for (const k of Object.keys(total)) total[k] += stats[k];
  }

  console.log(`\n=== Aggregate totals ===
Inserted: ${total.inserted}
Updated:  ${total.updated}
Skipped:  ${total.skipped} (noDoc=${total.noDoc}, noName=${total.noName})
Failed:   ${total.failed}`);
}

main()
  .catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
