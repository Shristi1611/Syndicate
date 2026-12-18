import { useEffect, useState } from "react";
import { API } from "../api.js";
import "./HotelPicker.css";

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

export default function HotelPicker({ city, value, onChange }) {
  const [hotels, setHotels] = useState([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`${API}/hotels?destination=${encodeURIComponent(city)}`)
      .then((r) => r.json())
      .then((list) => setHotels([...list].sort((a, b) => a.list_price - b.list_price)))
      .catch(() => setFailed(true));
  }, [city]);

  if (failed || (!hotels.length && !value)) return null;

  return (
    <div className="hotels">
      <h4>Hotel</h4>
      <div className="hotel-row">
        <button type="button" data-hover="" className={!value ? "hotel on" : "hotel"}
          aria-pressed={!value} onClick={() => onChange(null)}>
          <strong>Let the agent choose</strong>
          <small>Best match for you</small>
        </button>
        {hotels.map((h) => (
          <button key={h.id} type="button" data-hover=""
            className={value === h.id ? "hotel on" : "hotel"}
            aria-pressed={value === h.id} onClick={() => onChange(h.id)}>
            <strong>{h.name}</strong>
            <small>
              {"★".repeat(h.star)} · {rupees(h.list_price)} a night
              {h.stairs_free ? " · step-free" : ""}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}