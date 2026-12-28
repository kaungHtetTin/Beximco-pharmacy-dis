import React, { useState, useRef, useEffect } from "react";
import { MapPin, Navigation } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export function devicePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation)
      return reject(
        Error("Device location requires HTTPS and a GPS-enabled browser."),
      );
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        resolve(coords.latitude.toFixed(7) + "," + coords.longitude.toFixed(7)),
      (e) =>
        reject(
          Error(
            e.code === 1
              ? "Allow location access in your browser and device settings, then try again."
              : "Unable to get your position. Turn on device location and try again.",
          ),
        ),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 },
    );
  });
}
export function RepPosition({ record, kind, edit, role }) {
  const [preview, setPreview] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState("");
  async function locate() {
    setWaiting(true);
    setError("");
    try {
      setPreview(await devicePosition());
    } catch (e) {
      setError(e.message);
    } finally {
      setWaiting(false);
    }
  }
  return (
    <>
      {!record.id && (
        <div className="box stack device-fields">
          <strong>{role} device location</strong>
          <sub>
            Required at submission.{" "}
            {role === "RSM"
              ? "Only you and the office can see this position."
              : role === "TM"
                ? "Only you, your RSM and the office can see this position."
                : "Only you, your TM, your RSM and the office can see this position."}
          </sub>
          <button type="button" disabled={waiting} onClick={locate}>
            <Navigation />
            {waiting ? "Locating…" : "Preview device location"}
          </button>
          {error && (
            <div className="error" role="alert">
              {error}
            </div>
          )}
          {kind === "Orders" && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!record.logVisit}
                onChange={(e) => edit({ logVisit: e.target.checked })}
              />
              Also add to visit log
            </label>
          )}
        </div>
      )}
      <Locations
        rows={[
          {
            ...record,
            ownerRole: role,
            kind,
            saleGps: record.id ? record.saleGps : preview,
          },
        ]}
        preview={!record.id}
      />
    </>
  );
}
function points(rows, preview) {
  return rows.flatMap((r) => {
    const role = r.ownerRole || "MPO";
    const customer = ["Orders", "Visits", "Customers"].includes(r.kind);
    return [
      [r.gps, customer ? "Customer" : "Clinic", "#1460e8"],
      [
        r.saleGps,
        preview
          ? role + " preview"
          : r.kind === "Calls"
            ? role + " at doctor call"
            : r.kind === "Visits" && !r.orderId
              ? role + " at visit"
              : "MPO at order",
        "#08765a",
      ],
    ].flatMap(([gps, label, color]) => {
      if (!gps || !/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(gps)) return [];
      const coords = gps.split(",").map(Number);
      if (Math.abs(coords[0]) > 90 || Math.abs(coords[1]) > 180) return [];
      return [{ gps, label, coords, color }];
    });
  });
}
export function mpoDistance(record) {
  const pins = points([record], false);
  if (pins.length !== 2) return null;
  const metres = L.latLng(pins[0].coords).distanceTo(pins[1].coords);
  if (!Number.isFinite(metres)) return null;
  return metres < 1000
    ? Math.round(metres) + " m"
    : (metres / 1000).toFixed(2) + " km";
}

function googleMaps(gps) {
  return (
    "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(gps)
  );
}
function MapPanel({ pins }) {
  const node = useRef(null);
  const [failed, setFailed] = useState(false);
  const data = JSON.stringify(pins);
  useEffect(() => {
    const map = L.map(node.current, { scrollWheelZoom: false });
    const grouped = new Map();
    for (const p of JSON.parse(data)) {
      const key = p.coords.join(",");
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(p);
    }
    const positions = [...grouped.values()].map((g) => g[0].coords);
    if (positions.length === 2) {
      L.polyline(positions, {
        color: "#284b7a",
        weight: 3,
        dashArray: "6 6",
        interactive: false,
      }).addTo(map);
    }
    map.fitBounds(positions, { padding: [30, 30], maxZoom: 16 });
    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        referrerPolicy: "origin",
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      },
    );
    tiles.on("tileerror", () => setFailed(true)).addTo(map);
    for (const group of grouped.values()) {
      const p = group[0];
      const marker = L.circleMarker(p.coords, {
        color: "white",
        weight: 2,
        fillColor: p.color,
        fillOpacity: 1,
        radius: 9,
      }).addTo(map);

      marker.bindTooltip(
        group.map((pin) => pin.label).join(" / ") + " · Open in Google Maps",
      );
      marker.on("click", () =>
        window.open(googleMaps(p.gps), "_blank", "noopener,noreferrer"),
      );
    }
    const resize = new ResizeObserver(() => map.invalidateSize());
    resize.observe(node.current);
    return () => {
      resize.disconnect();
      map.remove();
    };
  }, [data]);
  return (
    <>
      <div className="gps-map" ref={node} aria-label="Location map" />
      {failed && (
        <small>
          Map tiles unavailable. Use a location link to open Google Maps.
        </small>
      )}
    </>
  );
}
export function Locations({ rows, preview = false }) {
  const [open, setOpen] = useState(false);
  const pins = points(rows, preview);
  if (!pins.length) return null;
  const distance = mpoDistance(rows[0]);
  return (
    <div className="gps-block">
      {distance && (
        <div className="between box" aria-live="polite">
          <span>
            {preview ? "Preview · " : ""}
            {rows[0].ownerRole || "MPO"} to{" "}
            {rows[0].kind === "Calls" ? "clinic" : "customer"}
            <sub>Straight-line distance</sub>
          </span>
          <strong
            style={{ color: "var(--blue)", whiteSpace: "nowrap", fontSize: 16 }}
          >
            {distance}
          </strong>
        </div>
      )}
      {pins.map((p) => (
        <a
          key={p.label}
          className="link"
          style={{ color: p.color }}
          href={googleMaps(p.gps)}
          target="_blank"
          rel="noreferrer"
        >
          {p.label} · {p.gps}
          <span
            style={{
              display: "inline-block",
              textDecoration: "underline",
              marginLeft: 8,
            }}
          >
            Open in Google Maps
          </span>
        </a>
      ))}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <MapPin />
        {open ? "Hide map" : "Map view"}
      </button>
      {open && <MapPanel pins={pins} />}
    </div>
  );
}
