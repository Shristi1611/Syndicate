import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { FRAME_H, FRAME_W, geometryToPath, project } from "../geo.js";
import "./IndiaMap.css";
import "./CityTab.css";
import "./MapLook.css";
import "./ZoomHud.css";

// Where each city sits: [longitude, latitude]
const SPOTS = {
  Delhi: [77.21, 28.61], Agra: [78.01, 27.18], Amritsar: [74.87, 31.63], Manali: [77.19, 32.24],
  Rishikesh: [78.27, 30.09], Leh: [77.58, 34.15], Jaipur: [75.79, 26.91], Udaipur: [73.71, 24.59],
  Mumbai: [72.88, 19.08], Goa: [73.95, 15.45], Varanasi: [82.97, 25.32], Kolkata: [88.36, 22.57],
  Darjeeling: [88.26, 27.04], Kerala: [76.27, 9.93], Andaman: [92.73, 11.62], Meghalaya: [91.88, 25.58],
};

const DIVE_K = 6; // how close the camera gets when you pick a city
const PICK_DELAY_MS = 150; // how soon the trip journey starts after you click a city. Smaller is quicker.
const KM_PER_FRAME_PX = 6371 / 1595.31; // the Earth's radius in km over its radius in picture pixels
const SCALE_STEPS = [10, 25, 50, 100, 200, 500];

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);
const photoFor = (name) => `/cities/${name.toLowerCase()}.jpg`;
const isNorth = (s) => s.kind === "extra" || s.name === "Ladakh" || s.name === "Jammu and Kashmir";

// Thin latitude and longitude lines, drawn once.
const GRID = (() => {
  const line = (points) => points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  const out = [];
  for (let lon = 60; lon <= 104; lon += 4) {
    const pts = [];
    for (let lat = 0; lat <= 40; lat += 2) pts.push(project(lon, lat));
    out.push(line(pts));
  }
  for (let lat = 0; lat <= 40; lat += 4) {
    const pts = [];
    for (let lon = 60; lon <= 104; lon += 2) pts.push(project(lon, lat));
    out.push(line(pts));
  }
  return out.join(" ");
})();

function classFor(shape, hovered, zoomed) {
  const names = ["state"];
  if (shape.ours) names.push("ours");
  if (!zoomed && shape.ours && hovered === shape.ours) names.push("hot");
  if (zoomed && shape.ours === zoomed) names.push("chosen");
  if (zoomed && shape.ours !== zoomed) names.push("dim");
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

// The zoom that centres one place.
function viewForPoint(lon, lat, k) {
  const p = project(lon, lat);
  return {
    k,
    x: clamp(FRAME_W / 2 - p.x * k, FRAME_W * (1 - k), 0),
    y: clamp(FRAME_H / 2 - p.y * k, FRAME_H * (1 - k), 0),
  };
}

export default function IndiaMap({ geo, states, onPickCity }) {
  const [zoomed, setZoomed] = useState(null); // state name, or null for all of India
  const [focus, setFocus] = useState(null); // city name while the camera dives in
  const [tip, setTip] = useState(null); // what is under the pointer: a city or a state, and where
  const [picked, setPicked] = useState(null);
  const timers = useRef([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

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

  const view = useMemo(() => {
    if (focus && SPOTS[focus]) return viewForPoint(...SPOTS[focus], DIVE_K);
    if (zoomed) return viewFor(geo.features, zoomed);
    return { k: 1, x: 0, y: 0 };
  }, [geo, zoomed, focus]);

  // Scrolling goes back to all of India.
  useEffect(() => {
    if (!zoomed) return undefined;
    const back = () => {
      if (focus) return;
      setZoomed(null);
      setTip(null);
    };
    window.addEventListener("scroll", back, { passive: true });
    return () => window.removeEventListener("scroll", back);
  }, [zoomed, focus]);

  const place = (lon, lat) => {
    const p = project(lon, lat);
    return {
      left: `${((p.x * view.k + view.x) / FRAME_W) * 100}%`,
      top: `${((p.y * view.k + view.y) / FRAME_H) * 100}%`,
    };
  };

  function zoomTo(name) {
    if (focus) return;
    setZoomed(name);
    setTip(null);
  }

  // Picking a city: the camera starts diving, and the journey to the trip screen begins at once.
  function dive(city) {
    if (focus) return;
    setPicked(city.name);
    setFocus(city.name);
    setTip(null);
    const from = zoomed;
    timers.current.push(
      setTimeout(() => onPickCity?.({ ...city, state: from }), PICK_DELAY_MS),
      setTimeout(() => setFocus(null), 2200),
    );
  }

  const centre = (el) => {
    const box = el.getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  };

  const showCity = (city, el) => setTip({ city, x: centre(el)[0], y: centre(el)[1] });
  const showState = (name, x, y) => setTip({ state: name, x, y });

  const stateData = zoomed ? states.find((s) => s.name === zoomed) : null;
  const cities = stateData ? stateData.cities.filter((c) => SPOTS[c.name]) : [];
  const hoveredState = tip?.state || null;
  const hoveredData = hoveredState ? states.find((s) => s.name === hoveredState) : null;

  // The card under the pointer: a city, or a state shown with the photo of its first city.
  const card = tip?.city
    ? { photo: tip.city.name, title: tip.city.name, note: "Click to travel there" }
    : hoveredData
      ? {
          photo: hoveredData.cities[0]?.name,
          title: hoveredData.name,
          note:
            (hoveredData.cities.length === 1 ? "1 destination" : `${hoveredData.cities.length} destinations`) +
            " · click to explore",
        }
      : null;

  // A scale bar that matches the zoom (approximate).
  const stagePx = Math.max(window.innerWidth, (window.innerHeight * 16) / 9) / FRAME_W;
  const kmPerPx = KM_PER_FRAME_PX / (view.k * stagePx);
  const km = SCALE_STEPS.filter((s) => s / kmPerPx <= 190).pop() ?? SCALE_STEPS[0];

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
          <path className={zoomed ? "graticule on" : "graticule"} d={GRID} />
          {pieces.map((s) => (
            <path
              key={s.name}
              d={s.d}
              fillRule="evenodd"
              vectorEffect="non-scaling-stroke"
              className={classFor(s, hoveredState, zoomed)}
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
            onMouseEnter={(e) => showCity(c, e.currentTarget)}
            onMouseLeave={() => setTip(null)}
            onFocus={(e) => showCity(c, e.currentTarget)}
            onBlur={() => setTip(null)}
            onClick={() => dive(c)}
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

      {zoomed &&
        createPortal(
          <div className={focus ? "zoom-hud diving" : "zoom-hud"}>
            <div className="hud-scale">
              {km} km
              <i style={{ width: km / kmPerPx }} />
            </div>
          </div>,
          document.body,
        )}

      {card &&
        createPortal(
          <div
            className={tip.y < 300 ? "city-tab below" : "city-tab"}
            style={{ left: clamp(tip.x, 120, window.innerWidth - 120), top: tip.y }}
          >
            <img
              key={card.photo}
              src={photoFor(card.photo || "")}
              alt=""
              onError={(e) => (e.currentTarget.style.display = "none")}
            />
            <h3>{card.title}</h3>
            <p>{card.note}</p>
          </div>,
          document.body,
        )}
    </>
  );
}