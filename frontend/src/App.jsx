import { useState } from "react";

import Hero from "./components/Hero.jsx";
import MarketSwitch from "./components/MarketSwitch.jsx";
import ModeBadge from "./components/ModeBadge.jsx";
import Splash from "./components/Splash.jsx";
import TripScreen from "./components/TripScreen.jsx";
import "./App.css";

export default function App() {
  const [data, setData] = useState(null);
  const [city, setCity] = useState(null);

  return (
    <>
      {data ? <Hero states={data.states} onPickCity={setCity} /> : <Splash onDone={setData} />}
      {city && <TripScreen city={city} onClose={() => setCity(null)} />}
      {city && <MarketSwitch city={city.name} />}
      {data && <ModeBadge />}
    </>
  );
}