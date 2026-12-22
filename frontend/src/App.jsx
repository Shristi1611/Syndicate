import { useEffect, useMemo, useState } from "react";

import Flythrough, { CITIES, Finale } from "./components/Flythrough.jsx";
import Hero from "./components/Hero.jsx";
import MarketSwitch from "./components/MarketSwitch.jsx";
import ModeBadge from "./components/ModeBadge.jsx";
import Orbit from "./components/Orbit.jsx";
import Splash from "./components/Splash.jsx";
import TripScreen from "./components/TripScreen.jsx";
import "./App.css";
import "./Instant.css";

// How long each part of the journey lasts, in milliseconds. Make these smaller for a quicker trip.
const FLY_MS = 3900;   // the camera flies down the lane and stops in front of the card
const BREAK_MS = 2700; // the card turns to particles and scatters while the trip screen builds up

export default function App() {
  const [data, setData] = useState(null);
  const [city, setCity] = useState(null);
  const [stage, setStage] = useState(null); // "fly", "break", "trip", or null

  function pick(next) {
    setCity(next);
    setStage("fly");
  }

  function close() {
    setCity(null);
    setStage(null);
  }

  // Remember the moment of every click, for the stopwatch below.
  useEffect(() => {
    const note = () => {
      window.__downAt = performance.now();
    };
    document.addEventListener("pointerdown", note, true);
    return () => document.removeEventListener("pointerdown", note, true);
  }, []);

  // The stopwatch: how long from your click until the tunnel is on screen. Look in the browser console.
  useEffect(() => {
    if (stage !== "fly") return;
    const t0 = window.__downAt ?? performance.now();
    const mounted = Math.round(performance.now() - t0);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        // eslint-disable-next-line no-console
        console.log(`[syndicate] click to tunnel started: ${mounted} ms, to first painted frame: ${Math.round(performance.now() - t0)} ms`);
      }),
    );
  }, [stage]);

  // Load and decode the art for the tunnel in the background, so nothing pops in late when you pick a city.
  useEffect(() => {
    if (!data) return;
    CITIES.forEach((name) => {
      const img = new Image();
      img.src = `/art/${name.toLowerCase()}.jpg`;
      img.decode?.().catch(() => {});
    });
  }, [data]);

  useEffect(() => {
    if (stage === "fly") {
      const t = setTimeout(() => setStage("break"), FLY_MS);
      return () => clearTimeout(t);
    }
    if (stage === "break") {
      const t = setTimeout(() => setStage("trip"), BREAK_MS);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [stage]);

  // The other cities in the same state, for the pictures round the edge of the trip screen.
  const siblings = useMemo(() => {
    const state = data?.states?.find((s) => s.name === city?.state);
    return state ? state.cities.map((c) => c.name) : [];
  }, [data, city]);

  const flying = stage === "fly" || stage === "break";
  const showTrip = stage === "break" || stage === "trip";

  return (
    <>
      <Hero states={data?.states ?? []} onPickCity={pick} />
      {!data && <Splash onDone={setData} />}
      {city && showTrip && <Orbit city={city} siblings={siblings} />}
      {city && showTrip && <TripScreen city={city} onClose={close} />}
      {city && showTrip && <MarketSwitch city={city.name} />}
      {city && flying && <Flythrough city={city} leaving={stage === "break"} />}
      {city && stage === "break" && <Finale city={city} />}
      {data && <ModeBadge />}
    </>
  );
}