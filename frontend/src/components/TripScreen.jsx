import { useEffect, useRef, useState } from "react";
import { API } from "../api.js";
import BookPanel from "./BookPanel.jsx";
import ChatBox from "./ChatBox.jsx";
import HotelPicker from "./HotelPicker.jsx";
import "./TripScreen.css";

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;
const HUBS = ["Delhi", "Mumbai", "Kolkata"];
const INTERESTS = ["quiet", "romantic", "lively", "food", "heritage", "family", "views", "pool"];

// Makes a number tick up instead of jumping.
function useCountUp(target) {
  const [shown, setShown] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const start = performance.now();
    const begin = from.current;
    let frame;
    const tick = (now) => {
      const t = Math.max(0, Math.min((now - start) / 600, 1));
      from.current = Math.round(begin + (target - begin) * t);
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export default function TripScreen({ city, onClose }) {
  const [form, setForm] = useState({
    origin: "", start_date: "", nights: 3, travellers: 2,
    budget_total: 50000, stairs_free: false, interests: [], hotel_id: null,
  });
  const [started, setStarted] = useState(false);
  const [plan, setPlan] = useState(null);
  const [now, setNow] = useState(null); // the latest round
  const [deals, setDeals] = useState([]);
  const [closed, setClosed] = useState(false); // show the stamp
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState("");
  const control = useRef(null);

  const saved = deals.length ? deals[deals.length - 1].running_saved : 0;
  const shownSaved = useCountUp(saved);
  const busy = started && !trip && !error;

  useEffect(() => () => control.current?.abort(), []);

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }));
  const toggle = (tag) =>
    set("interests", form.interests.includes(tag)
      ? form.interests.filter((t) => t !== tag)
      : [...form.interests, tag]);

  // What the chat reads and fills in.
  const chatProfile = () => ({
    destination: city.name,
    origin: form.origin || null,
    start_date: form.start_date || null,
    nights: form.nights,
    travellers: form.travellers,
    budget_total: form.budget_total,
    stairs_free: form.stairs_free,
    interests: form.interests,
  });

  function fillFromChat(p) {
    setForm((f) => ({
      ...f,
      origin: p.origin && p.origin !== city.name ? p.origin : f.origin,
      start_date: p.start_date || f.start_date,
      nights: p.nights || f.nights,
      travellers: p.travellers || f.travellers,
      budget_total: p.budget_total || f.budget_total,
      stairs_free: p.stairs_free || f.stairs_free,
      interests: p.interests || f.interests,
    }));
  }

  function reset() {
    control.current?.abort();
    setStarted(false);
    setPlan(null);
    setNow(null);
    setDeals([]);
    setClosed(false);
    setTrip(null);
    setError("");
  }

  function handle(event) {
    if (event.type === "plan") setPlan(event.plan);
    if (event.type === "round") {
      setNow(event);
      setClosed(false);
    }
    if (event.type === "item_done") {
      setDeals((all) => [...all, event]);
      setClosed(true);
    }
    if (event.type === "done") setTrip(event.trip);
    if (event.type === "error") setError(event.message);
  }

  async function start() {
    reset();
    setStarted(true);
    control.current = new AbortController();
    const profile = {
      ...form,
      destination: city.name,
      origin: form.origin || null,
      start_date: form.start_date || null,
    };
    try {
      const res = await fetch(`${API}/trip/stream?delay=1`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
        signal: control.current.signal,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(typeof body.detail === "string" ? body.detail : "Please check your trip details.");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop();
        parts.forEach((part) => handle(JSON.parse(part.replace(/^data: /, ""))));
      }
    } catch (err) {
      if (err.name !== "AbortError") setError(err.message);
    }
  }

  const number = (key, label) => (
    <label>
      {label}
      <input type="number" min="1" value={form[key]}
        onChange={(e) => set(key, Number(e.target.value))} />
    </label>
  );

  const chip = (label, on, click) => (
    <button key={label} type="button" data-hover="" className={on ? "chip on" : "chip"}
      aria-pressed={on} onClick={click}>
      {label}
    </button>
  );

  return (
    <div className="trip">
      <button type="button" className="trip-back" data-hover="" onClick={onClose}>← Map</button>
      <h1>{city.name}</h1>

      {!started ? (
        <>
          <ChatBox city={city.name} getProfile={chatProfile} onProfile={fillFromChat} />
          <div className="trip-form">
            <label>
              Flying from
              <select value={form.origin} onChange={(e) => set("origin", e.target.value)}>
                <option value="">No flights</option>
                {HUBS.filter((h) => h !== city.name).map((h) => <option key={h}>{h}</option>)}
              </select>
            </label>
            <label>
              Start date
              <input type="date" value={form.start_date}
                onChange={(e) => set("start_date", e.target.value)} />
            </label>
            {number("nights", "Nights")}
            {number("travellers", "People")}
            {number("budget_total", "Budget (₹)")}
          </div>
          <div className="trip-form">
            {INTERESTS.map((tag) => chip(tag, form.interests.includes(tag), () => toggle(tag)))}
            {chip("step-free", form.stairs_free, () => set("stairs_free", !form.stairs_free))}
          </div>
          <HotelPicker city={city.name} value={form.hotel_id} onChange={(id) => set("hotel_id", id)} />
          <div className="trip-form">
            <button type="button" data-hover="" onClick={start}>Negotiate my trip</button>
          </div>
        </>
      ) : (
        <>
          <div className="trip-form">
            <button type="button" data-hover="" onClick={reset}>Change details</button>
          </div>

          {plan?.notes.map((note) => <p key={note} className="note">{note}</p>)}
          {error && <p className="trip-error">{error}</p>}

          <p className="item">
            {trip ? "All done" : now ? `${now.item_name} · round ${now.round}` : "Planning your trip…"}
            {plan && ` · ${deals.length} of ${plan.items.length} deals`}
          </p>

          <div className="stage">
            <div className="side you">
              <h3>Your agent</h3>
              {now && <p key={`${now.item_index}-${now.round}`}>{now.traveller}</p>}
            </div>
            <div className="middle">
              <small>You save</small>
              <strong>{rupees(shownSaved)}</strong>
              {closed && busy && <span className="stamp">DEAL!</span>}
            </div>
            <div className="side them">
              <h3>Seller</h3>
              {now && <p key={`${now.item_index}-${now.round}`}>{now.supplier}</p>}
            </div>
          </div>

          <ul className="deals">
            {deals.map((d) => (
              <li key={d.item_index}>
                <span>✓ {d.item_name}</span>
                <span>{d.line.perks.join(", ").replaceAll("_", " ")}</span>
                <span>{rupees(d.line.final_total)}</span>
              </li>
            ))}
          </ul>

          {trip && (
            <>
              <p className="trip-total">
                Total {rupees(trip.final_total)} instead of {rupees(trip.list_total)}
                {trip.within_budget ? "" : " (over your budget)"}
              </p>
              <BookPanel trip={trip} city={city.name} />
            </>
          )}
        </>
      )}
    </div>
  );
}