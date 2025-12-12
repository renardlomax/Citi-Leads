// app/leads/page.jsx (or wherever your LeadsPage lives)
"use client";
import { useEffect, useMemo, useState } from "react";

async function fetchJSON(url) {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(await r.text());
  return r.json();
}

export default function LeadsPage() {
  // per-column filters
  const [doc, setDoc] = useState("");
  const [name, setName] = useState("");
  const [owner, setOwner] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [zip, setZip] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize] = useState(50);

  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(false);

  // load leads whenever filters/pagination change
  useEffect(() => {
    const params = new URLSearchParams();
    if (doc) params.set("doc", doc);
    if (name) params.set("name", name);
    if (owner) params.set("owner", owner);
    if (address) params.set("address", address);
    if (city) params.set("city", city);
    if (state) params.set("state", state);
    if (zip) params.set("zip", zip);
    params.set("page", String(page));
    params.set("pageSize", String(pageSize));

    setLoading(true);
    fetchJSON(`/api/leads?${params.toString()}`)
      .then((j) => {
        setRows(j.rows || []);
        setTotal(j.total || 0);
        setPages(j.pages || 1);
      })
      .catch(() => {
        setRows([]);
        setTotal(0);
        setPages(1);
      })
      .finally(() => setLoading(false));
  }, [doc, name, owner, address, city, state, zip, page, pageSize]);

  function resetFilters() {
    setDoc("");
    setName("");
    setOwner("");
    setAddress("");
    setCity("");
    setState("");
    setZip("");
    setPage(1);
  }

  const header = useMemo(
    () => (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          alignItems: "end",
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 600 }}>Leads</div>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={resetFilters}
            style={{
              border: "1px solid #ddd",
              borderRadius: 6,
              padding: "8px 12px",
            }}
          >
            Reset Filters
          </button>
        </div>
      </div>
    ),
    []
  );

  const pagination = useMemo(
    () => (
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 14,
          color: "#555",
        }}
      >
        <div>{loading ? "Loading" : `${total.toLocaleString()} results`}</div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1 || loading}
            style={{
              border: "1px solid #ddd",
              borderRadius: 6,
              padding: "6px 10px",
              opacity: page <= 1 || loading ? 0.5 : 1,
            }}
          >
            Prev
          </button>
          <span>
            Page {page} / {pages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(pages, p + 1))}
            disabled={page >= pages || loading}
            style={{
              border: "1px solid #ddd",
              borderRadius: 6,
              padding: "6px 10px",
              opacity: page >= pages || loading ? 0.5 : 1,
            }}
          >
            Next
          </button>
        </div>
      </div>
    ),
    [page, pages, loading, total]
  );

  return (
    <div style={{ padding: 24, maxWidth: 1200, margin: "0 auto" }}>
      {header}
      <div style={{ marginTop: 10 }}>{pagination}</div>

      {/* Filter row */}
      <div
        style={{
          marginTop: 12,
          border: "1px solid #eee",
          borderRadius: 8,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "minmax(160px,1fr) minmax(220px,1.5fr) minmax(140px,1fr) minmax(100px,.6fr) minmax(240px,1.6fr) minmax(110px,.7fr) minmax(220px,1.2fr)",
            gap: 8,
            padding: 10,
            background: "#fafafa",
            borderBottom: "1px solid #eee",
          }}
        >
          <input
            placeholder="Doc #"
            value={doc}
            onChange={(e) => { setDoc(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="Business name"
            value={name}
            onChange={(e) => { setName(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="City"
            value={city}
            onChange={(e) => { setCity(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="State"
            value={state}
            onChange={(e) => { setState(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="Address"
            value={address}
            onChange={(e) => { setAddress(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="Zip"
            value={zip}
            onChange={(e) => { setZip(e.target.value); setPage(1); }}
            style={inp}
          />
          <input
            placeholder="Owner"
            value={owner}
            onChange={(e) => { setOwner(e.target.value); setPage(1); }}
            style={inp}
          />
        </div>

        {/* Data table */}
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", fontSize: 14 }}>
            <thead style={{ background: "#fff" }}>
              <tr>
                <Th>Business Name</Th>
                <Th>City</Th>
                <Th>State</Th>
                <Th>Address</Th>
                <Th>Zip</Th>
                <Th>Owner</Th>
                <Th>Doc #</Th>
                <Th>Filed</Th>
                <Th>Domain</Th>
                <Th>Facebook</Th>
                <Th>Instagram</Th>
                <Th>TikTok</Th>
                <Th>Source</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} style={{ borderTop: "1px solid #f0f0f0" }}>
                  <Td>{r.businessName}</Td>
                  <Td>{r.city || "—"}</Td>
                  <Td>{r.state || "—"}</Td>
                  <Td>{r.address || "—"}</Td>
                  <Td>{r.zip || "—"}</Td>
                  <Td>
                    {r.ownerName || "—"}
                    {r.ownerRole ? ` (${r.ownerRole})` : ""}
                  </Td>
                  <Td>{r.documentNumber || "—"}</Td>
                  <Td>{r.filingDate ? new Date(r.filingDate).toLocaleDateString() : "—"}</Td>
                  <Td>{r.domain || r.website || "—"}</Td>
                  <Td>{linkWithBadge(r.facebookUrl, r.facebookConfidence)}</Td>
                  <Td>{linkWithBadge(r.instagramUrl, r.instagramConfidence)}</Td>
                  <Td>{linkWithBadge(r.tiktokUrl, r.tiktokConfidence)}</Td>
                  <Td>{r.source || "—"}</Td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr>
                  <td colSpan={13} style={{ padding: 24, textAlign: "center", color: "#888" }}>
                    No results
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ marginTop: 12 }}>{pagination}</div>
    </div>
  );
}

/* small presentational helpers */
const inp = {
  background: "#fff",
  border: "1px solid #d1d5db",
  borderRadius: 10,
  padding: "10px 12px",
  width: "100%",
  boxSizing: "border-box",
  boxShadow: "0 1px 1px rgba(0,0,0,0.03)",
  marginRight: 8,
  marginBottom: 10,
};

function Th({ children }) {
  return (
    <th
      style={{
        textAlign: "left",
        padding: 10,
        borderBottom: "1px solid #eee",
        whiteSpace: "nowrap",
      }}
    >
      {children}
    </th>
  );
}
function Td({ children }) {
  return (
    <td style={{ padding: 10, verticalAlign: "top", whiteSpace: "nowrap" }}>
      {children}
    </td>
  );
}

function linkWithBadge(url, conf) {
  if (!url) return "—";
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <a href={url} target="_blank" rel="noreferrer">Open</a>
      {typeof conf === "number" && (
        <span
          style={{
            fontSize: 12,
            padding: "2px 6px",
            borderRadius: 10,
            border: "1px solid #ddd",
            background:
              conf >= 90 ? "#e8f8ec" : conf >= 80 ? "#f5f9ff" : "#fff8e6",
            color: "#444",
          }}
        >
          {conf}
        </span>
      )}
    </span>
  );
}
