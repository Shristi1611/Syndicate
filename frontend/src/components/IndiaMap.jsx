import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { FRAME_H, FRAME_W, geometryToPath, project } from "../geo.js";
import "./IndiaMap.css";
import "./CityTab.css";
import "./MapLook.css";

// Where each city sits: [longitude, latitude]
const SPOTS = {
  Delhi: [77.21, 28.61], Agra: [78.01, 27.18], Amritsar: [74.87, 31.63], Manali: [77.19, 32.24],
  Rishikesh: [78.27, 30.09], Leh: [77.58, 34.15], Jaipur: [75.79, 26.91], Udaipur: [73.71, 24.59],
  Mumbai: [72.88, 19.08], Goa: [73.95, 15.45], Varanasi: [82.97, 25.32], Kolkata: [88.36, 22.57],
  Darjeeling: [88.26, 27.04], Kerala: [76.27, 9.93], Andaman: [92.73, 11.62], Meghalaya: [91.88, 25.58],
};

const BADGE_STYLE = {
  position: "fixed",
  zIndex: 50,
  bottom: 24,
  left: "50%",
  transform: "translateX(-50%)",
  padding: "10px 20px",
  borderRadius: 999,
  background: "#f5c451",
  color: "#111",
  fontWeight: 600,
};

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const photoFor = (name) => `/cities/${name.toLowerCase()}.jpg`;
const isNorth = (s) => s.kind === "extra" || s.name === "Ladakh" || s.name === "Jammu and Kashmir";

function classFor(shape, active) {
  const names = ["state"];
  if (shape.ours) names.push("ours");
  if (shape.ours && active === shape.ours) names.push("hot");
  if (isNorth(shape)) names.push("north");
  return names.join(" ");
}

// The zoom that puts one state in the middle of the picture.
function viewFor(features, name) {
  const points = features
    .filter((f) => f.properties.ours === name)
    .flatMap((f) => {
      const flat = f.geometry.coordinates.flat(Infinity);
      const out = [];
      for (let i = 0; i < flat.length; i += 2) out.push(project(flat[i], flat[i + 1]));
      return out;
    });
  if (!points.length) return { k: 1, x: 0, y: 0 };
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = clamp(Math.min((FRAME_W * 0.5) / (x2 - x1), (FRAME_H * 0.6) / (y2 - y1)), 1.6, 3.5);
  return {
    k,
    x: clamp(FRAME_W / 2 - ((x1 + x2) / 2) * k, FRAME_W * (1 - k), 0),
    y: clamp(FRAME_H / 2 - ((y1 + y2) / 2) * k, FRAME_H * (1 - k), 0),
  };
}

export default function IndiaMap({ geo, states, onPickCity }) {
  const [zoomed, setZoomed] = useState(null); // state name, or null for all of India
  const [tip, setTip] = useState(null); // the hover tab
  const [picked, setPicked] = useState(null);

  const shapes = useMemo(
    () =>
      geo.features.map((f) => ({
        kind: f.properties.kind,
        name: f.properties.name,
        ours: f.properties.ours,
        d: geometryToPath(f.geometry),
      })),
    [geo],
  );
  const outline = shapes.find((s) => s.kind === "outline");
  const pieces = shapes.filter((s) => s.kind !== "outline");

  const view = useMemo(
    () => (zoomed ? viewFor(geo.features, zoomed) : { k: 1, x: 0, y: 0 }),
    [geo, zoomed],
  );

  // Scrolling goes back to all of India.
  useEffect(() => {
    if (!zoomed) return undefined;
    const back = () => {
      setZoomed(null);
      setTip(null);
    };
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, [zoomed]);

  const place = (lon, lat) => {
    const p = project(lon, lat);
    return {
      left: `${((p.x * view.k + view.x) / FRAME_W) * 100}%`,
      top: `${((p.y * view.k + view.y) / FRAME_H) * 100}%`,
    };
  };

  function zoomTo(name) {
    setZoomed(name);
    setTip(null);
  }

  function showState(name, x, y) {
    setTip({ state: name, x, y });
  }

  function showCity(city, el) {
    const box = el.getBoundingClientRect();
    setTip({ city, x: box.left + box.width / 2, y: box.top + box.height / 2 });
  }

  function pick(city) {
    setPicked(city.name);
    onPickCity?.({ ...city, state: zoomed });
  }

  const centre = (el) => {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };

  const cities = zoomed
    ? (states.find((s) => s.name === zoomed)?.cities || []).filter((c) => SPOTS[c.name])
    : [];

  return (
    <>
      <svg className="india-svg" viewBox={`0 0 ${FRAME_W} ${FRAME_H}`}>
        <g
          className="zoom-layer"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        >
          <image
            className={zoomed ? "zoom-photo on" : "zoom-photo"}
            href="/earth_zoom_poster.jpg"
            width={FRAME_W}
            height={FRAME_H}
          />
          <path className="outside" d={`M0 0H${FRAME_W}V${FRAME_H}H0Z ${outline.d}`} fillRule="evenodd" />
          {pieces.map((s) => (
            <path
              key={s.name}
              d={s.d}
              fillRule="evenodd"
              vectorEffect="non-scaling-stroke"
              className={classFor(s, tip?.state || zoomed)}
              data-hover={s.ours && !zoomed ? "" : undefined}
              onMouseMove={s.ours && !zoomed ? (e) => showState(s.ours, e.clientX, e.clientY) : undefined}
              onMouseLeave={!zoomed ? () => setTip(null) : undefined}
              onClick={s.ours ? () => zoomTo(s.ours) : undefined}
            />
          ))}
          <path className="india-outline" d={outline.d} fillRule="evenodd" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      <div className="pins">
        {!zoomed &&
          states.map((s) => (
            <button
              key={s.name}
              type="button"
              className="map-pin"
              style={place(s.lon, s.lat)}
              data-hover=""
              aria-label={s.name}
              onMouseEnter={(e) => showState(s.name, ...centre(e.currentTarget))}
              onMouseLeave={() => setTip(null)}
              onFocus={(e) => showState(s.name, ...centre(e.currentTarget))}
              onBlur={() => setTip(null)}
              onClick={() => zoomTo(s.name)}
            >
              <span className="pin-dot" />
            </button>
          ))}

        {cities.map((c) => (
          <button
            key={c.name}
            type="button"
            className={picked === c.name ? "map-pin city-pin active" : "map-pin city-pin"}
            style={place(...SPOTS[c.name])}
            data-hover=""
            aria-label={`Pick ${c.name}`}
            aria-pressed={picked === c.name}
            onMouseEnter={(e) => showCity(c, e.currentTarget)}
            onMouseLeave={() => setTip(null)}
            onFocus={(e) => showCity(c, e.currentTarget)}
            onBlur={() => setTip(null)}
            onClick={() => pick(c)}
          >
            <span className="pin-dot" />
            <span className="pin-label">{c.name}</span>
          </button>
        ))}
      </div>

      {zoomed &&
        createPortal(
          <button type="button" className="back-india" data-hover="" onClick={() => zoomTo(null)}>
            ← India
          </button>,
          document.body,
        )}

      {picked && createPortal(<div style={BADGE_STYLE}>✓ {picked} selected</div>, document.body)}

      {tip &&
        createPortal(
          <div
            className={tip.y < 240 ? "city-tab below" : "city-tab"}
            style={{ left: clamp(tip.x, 120, window.innerWidth - 120), top: tip.y }}
          >
            {tip.city && (
              <img
                key={tip.city.name}
                src={photoFor(tip.city.name)}
                alt=""
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            )}
            <h3>{tip.city ? tip.city.name : tip.state}</h3>
            <p>{tip.city ? (picked === tip.city.name ? "Selected" : "Click to pick") : "Click to explore"}</p>
          </div>,
          document.body,
        )}
    </>
  );
}