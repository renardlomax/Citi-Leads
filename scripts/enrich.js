// scripts/enrich.js
import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const BING_KEY = process.env.BING_KEY;          // Azure Cognitive Services
const SERPAPI_KEY = process.env.SERPAPI_KEY;    // serpapi.com
const HUNTER_API_KEY = process.env.HUNTER_API_KEY; // hunter.io

const BATCH = 50; // leads per run

const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const norm = (s) => (s || "").toLowerCase().replace(/[^\w]+/g, " ").trim();

async function searchWebsite({ name, city, state }) {
  const q = `"${name}" ${city || ""} ${state || ""}`.trim();

  // Prefer Bing if available
  if (BING_KEY) {
    const url = `https://api.bing.microsoft.com/v7.0/search?q=${encodeURIComponent(q)}`;
    const res = await fetch(url, { headers: { "Ocp-Apim-Subscription-Key": BING_KEY }});
    if (res.ok) {
      const j = await res.json();
      const first = j.webPages?.value?.[0];
      if (first?.url) return first.url;
    }
  }

  // Otherwise try SerpAPI's Google search
  if (SERPAPI_KEY) {
    const url = `https://serpapi.com/search.json?engine=google&q=${encodeURIComponent(q)}&api_key=${SERPAPI_KEY}`;
    const res = await fetch(url);
    if (res.ok) {
      const j = await res.json();
      const first = j.organic_results?.[0]?.link;
      if (first) return first;
    }
  }

  return null;
}

function toDomain(url) {
  try {
    const u = new URL(url);
    // strip www.
    return u.hostname.replace(/^www\./, "");
  } catch { return null; }
}

async function hunterFindEmail(domain, personName) {
  if (!HUNTER_API_KEY) return null;
  // Try domain search first
  const searchURL = `https://api.hunter.io/v2/domain-search?domain=${encodeURIComponent(domain)}&api_key=${HUNTER_API_KEY}&limit=1`;
  const r = await fetch(searchURL);
  if (r.ok) {
    const j = await r.json();
    const email = j?.data?.emails?.[0]?.value;
    const confidence = j?.data?.emails?.[0]?.confidence ?? 60;
    if (email) return { email, confidence };
  }

  // If we know a person name, try Email Finder
  if (personName) {
    const [firstName, ...rest] = personName.split(" ");
    const lastName = rest.join(" ");
    if (firstName && lastName) {
      const finderURL = `https://api.hunter.io/v2/email-finder?domain=${encodeURIComponent(domain)}&first_name=${encodeURIComponent(firstName)}&last_name=${encodeURIComponent(lastName)}&api_key=${HUNTER_API_KEY}`;
      const r2 = await fetch(finderURL);
      if (r2.ok) {
        const j2 = await r2.json();
        const email = j2?.data?.email;
        const score = j2?.data?.score ?? 65;
        if (email) return { email, confidence: score };
      }
    }
  }

  return null;
}

async function enrichBatch() {
  const leads = await prisma.lead.findMany({
    where: {
      OR: [
        { website: null },
        { email: null },
        { phone: null },
      ],
    },
    orderBy: { id: "desc" },
    take: BATCH,
  });

  let updated = 0;
  for (const lead of leads) {
    try {
      let website = lead.website;
      let email = lead.email;
      let phone = lead.phone;
      let enrichmentConfidence = lead.enrichmentConfidence ?? null;
      let enrichmentProvider = lead.enrichmentProvider ?? null;

      // 1) Find website
      if (!website && (BING_KEY || SERPAPI_KEY)) {
        const foundUrl = await searchWebsite({
          name: lead.businessName,
          city: lead.city,
          state: lead.state,
        });
        if (foundUrl) {
          website = foundUrl;
          enrichmentConfidence = Math.max(enrichmentConfidence ?? 0, 70);
          enrichmentProvider = enrichmentProvider || (BING_KEY ? "bing" : "serpapi");
        }
        await sleep(300); // be gentle
      }

      // 2) Find email by domain
      if (!email && website && HUNTER_API_KEY) {
        const domain = toDomain(website);
        if (domain) {
          const res = await hunterFindEmail(domain, lead.ownerName);
          if (res?.email) {
            email = res.email;
            enrichmentConfidence = Math.max(enrichmentConfidence ?? 0, res.confidence ?? 65);
            enrichmentProvider = "hunter";
          }
          await sleep(300);
        }
      }

      // 3) Phone discovery (optional placeholder)
      // If you add Google Places later, fetch and set phone here.

      if (website || email || phone) {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            website,
            email,
            phone,
            enrichmentStatus: "done",
            enrichmentConfidence,
            enrichmentProvider,
            enrichmentAttempts: (lead.enrichmentAttempts ?? 0) + 1,
            lastEnrichedAt: new Date(),
          },
        });
        updated++;
      } else {
        await prisma.lead.update({
          where: { id: lead.id },
          data: {
            enrichmentStatus: "skipped",
            enrichmentAttempts: (lead.enrichmentAttempts ?? 0) + 1,
            lastEnrichedAt: new Date(),
          },
        });
      }
    } catch (e) {
      await prisma.lead.update({
        where: { id: lead.id },
        data: {
          enrichmentStatus: "failed",
          enrichmentAttempts: (lead.enrichmentAttempts ?? 0) + 1,
          lastEnrichedAt: new Date(),
        },
      });
    }
  }

  return { scanned: leads.length, updated };
}

(async () => {
  const { scanned, updated } = await enrichBatch();
  console.log(`Enrichment scanned=${scanned}, updated=${updated}`);
  await prisma.$disconnect();
})();
