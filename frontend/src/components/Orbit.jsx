import { useEffect, useMemo, useState } from "react";
import "./Orbit.css";

// States that have their own art pictures (made by get_state_art.py).
const STATE_ART = {
  Rajasthan: "rajasthan",
  "Uttar Pradesh": "uttar-pradesh",
  Maharashtra: "maharashtra",
  "West Bengal": "west-bengal",
  Punjab: "punjab",
  Kerala: "kerala",
  "Himachal Pradesh": "himachal-pradesh",
  Ladakh: "ladakh",
  Goa: "goa",
};

export const FRAME = 44; // thickness of the picture frame round the screen, in pixels
const SPEED = 36;        // how fast the pictures move, in pixels a second

// Each side of the frame moves its own way, so the pictures circle the screen like a square.
const MOVES = { top: "runRight", right: "runDown", bottom: "runLeft", left: "runUp" };

// Checks which pictures exist, so there are no broken tiles.
function loadable(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(src);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

const ZOOMS = [1, 2.2, 3.4]; // later laps of the same picture show closer crops, so neighbours differ

// One side of the frame: a row of square pictures, doubled, sliding round so it never ends.
function Strip({ side, count, pool, seed }) {
  const vertical = side === "left" || side === "right";
  const tiles = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const n = i + seed * 7;
        const x = (n * 37) % 100;
        const y = (n * 61) % 100;
        return {
          src: pool[n % pool.length],
          x,
          y,
          zoom: ZOOMS[Math.floor(n / pool.length) % ZOOMS.length],
        };
      }),
    [count, pool, seed],
  );
  const distance = count * FRAME;

  return (
    <div className={`orbit-strip ${side}`}>
      <div
        className={vertical ? "orbit-track vertical" : "orbit-track"}
        style={{
          "--dist": `${distance}px`,
          animation: `${MOVES[side]} ${distance / SPEED}s linear infinite`,
        }}
      >
        {[...tiles, ...tiles].map((t, i) => (
          <div key={i} className="orbit-tile" style={{ width: FRAME, height: FRAME }}>
            <img
              src={t.src}
              alt=""
              style={{
                objectPosition: `${t.x}% ${t.y}%`,
                transformOrigin: `${t.x}% ${t.y}%`,
                transform: `scale(${t.zoom})`,
              }}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function Orbit({ city, siblings = [] }) {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [pool, setPool] = useState([]);

  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const wanted = useMemo(() => {
    const lower = (n) => n.toLowerCase();
    const slug = STATE_ART[city.state];
    return [
      ...(slug ? [1, 2, 3, 4].map((n) => `/art/${slug}-${n}.jpg`) : []),
      `/art/${lower(city.name)}.jpg`,
      `/cities/${lower(city.name)}.jpg`,
      ...siblings.flatMap((n) => [`/cities/${lower(n)}.jpg`, `/art/${lower(n)}.jpg`]),
    ].filter((s, i, all) => all.indexOf(s) === i);
  }, [city.name, city.state, siblings]);

  useEffect(() => {
    let cancelled = false;
    Promise.all(wanted.map(loadable)).then((found) => {
      if (!cancelled) setPool(found.filter(Boolean));
    });
    return () => {
      cancelled = true;
    };
  }, [wanted]);

  if (!pool.length) return <div className="orbit" aria-hidden="true" />;

  // Enough tiles that one run is a little longer than its side, so the loop has no seam.
  const across = Math.ceil(size.w / FRAME) + 1;
  const down = Math.ceil((size.h - FRAME * 2) / FRAME) + 1;

  return (
    <div className="orbit" aria-hidden="true" style={{ "--frame": `${FRAME}px` }}>
      <Strip side="top" count={across} pool={pool} seed={0} />
      <Strip side="right" count={down} pool={pool} seed={1} />
      <Strip side="bottom" count={across} pool={pool} seed={2} />
      <Strip side="left" count={down} pool={pool} seed={3} />
    </div>
  );
}