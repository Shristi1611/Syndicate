import { useEffect, useMemo, useRef } from "react";
import "../Flythrough.css";

// All the cities that fly past. The one you picked is always last, so the camera ends on it.
export const CITIES = [
  "Delhi", "Agra", "Amritsar", "Manali", "Rishikesh", "Leh", "Jaipur", "Udaipur",
  "Mumbai", "Goa", "Varanasi", "Kolkata", "Darjeeling", "Kerala", "Andaman", "Meghalaya",
];

// How long the camera flight takes, in seconds. Bigger is slower. App.jsx reads this too.
export const FLY_SECONDS = 7;

// The scene is designed on a 1920 x 1080 screen, then scaled to fit your window.
const DESIGN_W = 1920;
const DESIGN_H = 1080;
const FLOOR = 360;   // how far below the middle of the screen the lane lies
const LANE_W = 1700;
const SLAB_W = 860;  // the flat screens along the lane
const SLAB_L = 520;
const GAP = 1000;    // distance between them
const FIRST = 400;   // how far in front of the camera the first one starts
const GATE_W = 1100; // the big card standing at the end, for the city you picked
const GATE_H = 680;

const STEP = 3;      // one particle for every STEP x STEP pixels of the card
const LIFE = 1.3;    // seconds each particle takes to drift away and fade
const HOLD = 0.25;   // seconds the card holds still before it breaks up

export const artUrl = (name) => `/art/${name.toLowerCase()}.jpg`;

// How much to shrink the scene so it fits the window.
const fit = () => Math.min(window.innerHeight / DESIGN_H, (window.innerWidth * 0.9) / GATE_W);

function Face({ name, index, total, gate }) {
  return (
    <div className={gate ? "fly-face gate" : "fly-face"} style={{ backgroundImage: `url("${artUrl(name)}")` }}>
      <small>
        {String(index + 1).padStart(2, "0")} / {total}
      </small>
      <b>{name}</b>
    </div>
  );
}

export default function Flythrough({ city, leaving }) {
  const names = useMemo(() => [...CITIES.filter((n) => n !== city.name), city.name], [city.name]);
  const last = names.length - 1;
  const laneLength = FIRST + last * GAP + SLAB_L + 2500;
  const travel = FIRST + last * GAP; // ends with the card exactly at the screen, at its natural size
  const scale = useMemo(fit, []);

  return (
    <div className={leaving ? "fly leaving" : "fly"} aria-hidden="true">
      <div className="fly-scene" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
        <div className="fly-track" style={{ "--travel": `${travel}px`, animationDuration: `${FLY_SECONDS}s` }}>
          <div
            className="fly-lane"
            style={{
              width: LANE_W,
              height: laneLength,
              transform: `translate3d(${-LANE_W / 2}px, ${FLOOR - laneLength}px, 700px) rotateX(90deg)`,
            }}
          />
          {names.map((name, i) =>
            i < last ? (
              <div
                key={name}
                className="fly-slab"
                style={{
                  width: SLAB_W,
                  height: SLAB_L,
                  transform: `translate3d(${-SLAB_W / 2}px, ${FLOOR - SLAB_L - 2}px, ${-(FIRST + i * GAP)}px) rotateX(90deg)`,
                }}
              >
                <Face name={name} index={i} total={names.length} />
              </div>
            ) : (
              <div
                key={name}
                className="fly-gate"
                style={{
                  width: GATE_W,
                  height: GATE_H,
                  transform: `translate3d(${-GATE_W / 2}px, ${FLOOR - GATE_H}px, ${-(FIRST + i * GAP)}px)`,
                }}
              >
                <Face name={name} index={i} total={names.length} gate />
              </div>
            ),
          )}
        </div>
      </div>
      <p className="fly-caption">Taking you to {city.name}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// The card turns into tiny round particles that scatter in every direction and fade into space.
// They are drawn on the graphics card (WebGL), so thousands of them move smoothly.

const VERTEX = `
attribute vec2 a_pos;
attribute vec3 a_col;
attribute vec4 a_rnd;
attribute vec2 a_vel;
uniform float u_t;
uniform float u_life;
uniform float u_size;
uniform float u_dpr;
uniform vec2 u_res;
varying vec3 v_col;
varying float v_alpha;
void main() {
  float age = u_t - a_rnd.x;
  float a = max(age, 0.0);
  float u = clamp(age / u_life, 0.0, 1.0);
  vec2 pos = a_pos + a_vel * a;
  pos += vec2(sin(a * 4.0 + a_rnd.y * 6.283), cos(a * 3.0 + a_rnd.z * 6.283)) * 10.0 * u;
  pos.y -= 40.0 * a * a;
  v_col = a_col;
  v_alpha = age < 0.0 ? 1.0 : (1.0 - u) * (1.0 - u);
  float size = age < 0.0 ? u_size : u_size * mix(1.0, 0.3, u) * (0.5 + a_rnd.w);
  gl_PointSize = max(size * u_dpr, 1.5);
  vec2 clip = pos / u_res * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`;

const FRAGMENT = `
precision mediump float;
varying vec3 v_col;
varying float v_alpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(v_col, v_alpha * smoothstep(0.5, 0.22, d));
}`;

function program(gl) {
  const make = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const p = gl.createProgram();
  gl.attachShader(p, make(gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

export function Finale({ city }) {
  const holderRef = useRef(null);

  useEffect(() => {
    // A fresh canvas every time this runs. (In development React runs effects twice, and a canvas
    // whose graphics context was closed cannot be used again.)
    const holder = holderRef.current;
    const canvas = document.createElement("canvas");
    canvas.className = "finale-canvas";
    holder.appendChild(canvas);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = window.innerWidth;
    const H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);

    let frame = 0;
    let cancelled = false;
    const cleanup = () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      canvas.remove();
    };

    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: false, antialias: false });
    const prog = gl ? program(gl) : null;
    if (!gl || !prog) return cleanup; // no WebGL: the card simply fades out with the tunnel

    const s = fit();
    const cw = Math.round(GATE_W * s);
    const ch = Math.round(GATE_H * s);
    const left = W / 2 - cw / 2;
    const top = H / 2 + (FLOOR - GATE_H) * s;

    function start(img) {
      if (cancelled) return;

      // Paint the card the way it looks on screen, then read its colours.
      const card = document.createElement("canvas");
      card.width = cw;
      card.height = ch;
      const c = card.getContext("2d", { willReadFrequently: true });
      c.scale(s, s);
      c.fillStyle = "#1b2a8a";
      c.fillRect(0, 0, GATE_W, GATE_H);
      if (img) {
        const k = Math.max(GATE_W / img.width, GATE_H / img.height);
        c.drawImage(img, (GATE_W - img.width * k) / 2, (GATE_H - img.height * k) / 2, img.width * k, img.height * k);
      }
      const font = getComputedStyle(document.documentElement).getPropertyValue("--display").trim() || "Anton, Impact, sans-serif";
      c.shadowColor = "rgba(0, 0, 0, 0.85)";
      c.shadowBlur = 22;
      c.fillStyle = "#fff";
      c.font = `22px ${font}`;
      if ("letterSpacing" in c) c.letterSpacing = "6.6px";
      c.fillText(`${CITIES.length} / ${CITIES.length}`, 52, 64);
      if ("letterSpacing" in c) c.letterSpacing = "0px";
      c.font = `170px ${font}`;
      c.fillText(city.name.toUpperCase(), 52, GATE_H - 72);
      c.shadowBlur = 0;
      c.strokeStyle = "rgba(255, 255, 255, 0.92)";
      c.lineWidth = 8;
      c.strokeRect(4, 4, GATE_W - 8, GATE_H - 8);
      const pixels = c.getImageData(0, 0, cw, ch).data;

      // One particle for each small square of the card. Each flies outward from the middle of the card.
      const cols = Math.floor(cw / STEP);
      const rows = Math.floor(ch / STEP);
      const FLOATS = 11;
      const data = new Float32Array(cols * rows * FLOATS);
      const cx = cw / 2;
      const cy = ch / 2;
      const maxDist = Math.hypot(cx, cy);
      let end = 0;
      let n = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let q = 0; q < cols; q += 1) {
          const px = q * STEP + STEP / 2;
          const py = r * STEP + STEP / 2;
          const at = (Math.floor(py) * cw + Math.floor(px)) * 4;
          const dx = px - cx;
          const dy = py - cy;
          const dist = Math.hypot(dx, dy) || 1;
          const speed = 160 + Math.random() * 520;
          const delay = HOLD + Math.random() * 0.5 + (dist / maxDist) * 0.35;
          end = Math.max(end, delay + LIFE);
          const o = n * FLOATS;
          data[o] = left + px;
          data[o + 1] = top + py;
          data[o + 2] = pixels[at] / 255;
          data[o + 3] = pixels[at + 1] / 255;
          data[o + 4] = pixels[at + 2] / 255;
          data[o + 5] = delay;
          data[o + 6] = Math.random();
          data[o + 7] = Math.random();
          data[o + 8] = Math.random();
          data[o + 9] = (dx / dist) * speed + (Math.random() - 0.5) * 120;
          data[o + 10] = (dy / dist) * speed + (Math.random() - 0.5) * 120 - 50;
          n += 1;
        }
      }

      gl.useProgram(prog);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const bytes = FLOATS * 4;
      const attribute = (name, size, offset) => {
        const where = gl.getAttribLocation(prog, name);
        gl.enableVertexAttribArray(where);
        gl.vertexAttribPointer(where, size, gl.FLOAT, false, bytes, offset * 4);
      };
      attribute("a_pos", 2, 0);
      attribute("a_col", 3, 2);
      attribute("a_rnd", 4, 5);
      attribute("a_vel", 2, 9);
      gl.uniform1f(gl.getUniformLocation(prog, "u_life"), LIFE);
      gl.uniform1f(gl.getUniformLocation(prog, "u_size"), STEP * 1.6);
      gl.uniform1f(gl.getUniformLocation(prog, "u_dpr"), dpr);
      gl.uniform2f(gl.getUniformLocation(prog, "u_res"), W, H);
      const time = gl.getUniformLocation(prog, "u_t");

      const draw = (t) => {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(time, t);
        gl.drawArrays(gl.POINTS, 0, n);
      };

      // Show the card as particles first, then take the real card away, so nothing flickers.
      draw(0);
      document.querySelector(".fly .fly-gate")?.style.setProperty("visibility", "hidden");
      document.querySelector(".fly .fly-caption")?.style.setProperty("visibility", "hidden");

      const begin = performance.now();
      const tick = (now) => {
        if (cancelled) return;
        const t = (now - begin) / 1000;
        draw(t);
        if (t < end) frame = requestAnimationFrame(tick);
        else gl.clear(gl.COLOR_BUFFER_BIT);
      };
      frame = requestAnimationFrame(tick);
    }

    const img = new Image();
    img.onload = () => start(img);
    img.onerror = () => start(null);
    img.src = artUrl(city.name);

    return cleanup;
  }, [city.name]);

  return <div ref={holderRef} aria-hidden="true" />;
}