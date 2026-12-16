import { useEffect, useMemo, useRef, useState } from "react";

import IndiaMap from "./IndiaMap.jsx";
import "./Hero.css";

const INTRO_SRC = "/earth_scrub.mp4";        // the Earth appears and turns to India
const ZOOM_SRC = "/earth_zoom.mp4";          // carries straight on: the camera dives into India
const POSTER_SRC = "/earth_zoom_poster.jpg"; // the last frame of the zoom, for people who ask for less motion
const GEO_SRC = "/data/india.json";
const FPS = 30;
const EASE = 0.14; // how quickly the picture catches up with the scroll bar

// The whole journey is one scroll, from 0 to 1. This is where each part happens.
const INTRO_SHARE = 0.46; // 0.00 to 0.46: the Earth appears and turns to India
const ZOOM_SHARE = 0.3;   // 0.46 to 0.76: the camera dives into India, on the same Earth
const REVEAL_AT = 0.72;   // the state borders are drawn onto the photo as the dive slows to a stop
const REVEAL_LEN = 0.08;
const PINS_AT = 0.78;     // then the state markers appear
const PINS_LEN = 0.07;
const READY_AT = 0.86;    // after this the map answers to the mouse

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

// Moves a video to the frame that matches an amount from 0 to 1. Only seeks when the frame changes.
function makeSeeker(video) {
  let last = -1;
  return (amount) => {
    if (!video || !video.duration) return;
    const frames = Math.round(video.duration * FPS);
    const index = Math.round(clamp01(amount) * (frames - 1));
    if (index !== last) {
      video.currentTime = (index + 0.5) / FPS;
      last = index;
    }
  };
}

export default function Hero({ states = [], onPickCity }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const introRef = useRef(null);
  const zoomRef = useRef(null);
  const wordRef = useRef(null);
  const cueRef = useRef(null);
  const hintRef = useRef(null);
  const [geo, setGeo] = useState(null);
  const [failed, setFailed] = useState(false);

  // People who ask for less motion get the still picture instead of scrubbed videos.
  const still = useMemo(
    () => failed || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [failed],
  );

  useEffect(() => {
    let cancelled = false;
    fetch(GEO_SRC)
      .then((res) => {
        if (!res.ok) throw new Error("map file missing");
        return res.json();
      })
      .then((data) => {
        if (!cancelled) setGeo(data);
      })
      .catch(() => {}); // without the map file the Earth still plays, it just has no borders
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const word = wordRef.current;
    const cue = cueRef.current;
    const hint = hintRef.current;
    const introEl = stage.querySelector(".intro-media"); // null when we show the still picture
    const zoomEl = stage.querySelector(".zoom-media");
    const svg = stage.querySelector(".india-svg");
    const pins = stage.querySelector(".pins");
    const seekIntro = makeSeeker(introRef.current);
    const seekZoom = makeSeeker(zoomRef.current);

    // Draw the whole screen for one scroll position, p, from 0 to 1.
    const apply = (p) => {
      // Two videos, one after the other. The zoom starts on the exact last frame of the first,
      // so swapping them is invisible.
      seekIntro(p / INTRO_SHARE);
      seekZoom((p - INTRO_SHARE) / ZOOM_SHARE);
      if (introEl) introEl.style.opacity = p < INTRO_SHARE ? "1" : "0";
      zoomEl.style.opacity = p < INTRO_SHARE ? "0" : "1";

      // The wordmark melts away as the Earth arrives.
      const away = smooth(p / 0.07);
      word.style.opacity = String(1 - away);
      word.style.transform = `translate(-50%, -50%) scale(${1 + 0.14 * away})`;
      word.style.filter = `blur(${(away * 10).toFixed(1)}px)`;
      cue.style.opacity = String(1 - smooth(p / 0.025));

      // Borders and markers are drawn on the photo, once the dive has slowed to a stop.
      if (svg) svg.style.opacity = String(smooth((p - REVEAL_AT) / REVEAL_LEN));
      if (pins) pins.style.opacity = String(smooth((p - PINS_AT) / PINS_LEN));
      stage.classList.toggle("ready", Boolean(geo) && p >= READY_AT);
      hint.style.opacity = geo ? String(smooth((p - READY_AT) / 0.05)) : "0";
    };

    if (still) {
      apply(1); // no scrolling story: show the finished picture
      return;
    }

    let target = 0; // where the scroll bar says we are, from 0 to 1
    let shown = 0;  // where the picture is, easing towards the target
    let frame = 0;

    const measure = () => {
      const range = track.offsetHeight - window.innerHeight;
      target = range > 0 ? clamp01(-track.getBoundingClientRect().top / range) : 0;
    };

    const tick = () => {
      shown += (target - shown) * EASE;
      if (Math.abs(target - shown) < 0.0004) shown = target;
      apply(shown);
      frame = requestAnimationFrame(tick);
    };

    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    measure();
    shown = target; // a reload halfway down the page starts in the right place
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [still, geo, states]);

  return (
    <div className={still ? "journey journey-still" : "journey"} ref={trackRef}>
      <div className="screen">
        <div className="map-stage" ref={stageRef}>
          {still ? (
            <img className="zoom-media" src={POSTER_SRC} alt="" />
          ) : (
            <>
              <video
                ref={introRef}
                className="intro-media"
                src={INTRO_SRC}
                muted
                playsInline
                preload="auto"
                aria-hidden="true"
                onError={() => setFailed(true)}
              />
              <video
                ref={zoomRef}
                className="zoom-media"
                src={ZOOM_SRC}
                muted
                playsInline
                preload="auto"
                aria-hidden="true"
                onError={() => setFailed(true)}
              />
            </>
          )}
          {geo && states.length > 0 && <IndiaMap geo={geo} states={states} onPickCity={onPickCity} />}
        </div>

        <h1 className="wordmark" ref={wordRef}>
          Synd<em>icate</em>
        </h1>

        <div className="cue" ref={cueRef}>
          <s />
          Scroll
        </div>

        <div className="hint" ref={hintRef}>
          Hover a state to see its cities
        </div>
      </div>
    </div>
  );
}