import { useState } from "react";
import { API } from "../api.js";
import AfterBooking from "./AfterBooking.jsx";
import "./BookPanel.css";

const rupees = (n) => `₹${Number(n).toLocaleString("en-IN")}`;

async function post(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.detail || "Something went wrong");
  return data;
}

export default function BookPanel({ trip, city }) {
  const [quote, setQuote] = useState(null);
  const [booking, setBooking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  }

  const getQuote = () => run(async () => setQuote(await post("/book/quote", { trip })));
  const confirm = () =>
    run(async () => setBooking(await post("/book/confirm", { quote_id: quote.quote_id })));

  if (booking) {
    return (
      <>
        <div className="ticket">
          <small>Booking confirmed</small>
          <h2>{city}</h2>
          <p className="ticket-id">{booking.booking_id}</p>
          <ul>
            {booking.voucher.items.map((item) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <span>{rupees(item.final_total)}</span>
              </li>
            ))}
          </ul>
          <p className="ticket-total">Total {rupees(booking.total)}</p>
          <span className="ticket-saved">You saved {rupees(trip.saved)}</span>
        </div>
        <AfterBooking bookingId={booking.booking_id} />
      </>
    );
  }

  return (
    <div className="book">
      {!quote ? (
        <button type="button" data-hover="" disabled={busy} onClick={getQuote}>
          {busy ? "Checking…" : "Book this trip"}
        </button>
      ) : (
        <>
          <p>
            Price checked: <strong>{rupees(quote.total)}</strong>. Nothing is booked yet.
          </p>
          <button type="button" data-hover="" disabled={busy} onClick={confirm}>
            {busy ? "Booking…" : "Confirm booking"}
          </button>
          <button type="button" data-hover="" className="plain" disabled={busy}
            onClick={() => setQuote(null)}>
            Not yet
          </button>
        </>
      )}
      {error && <p className="book-error">{error}</p>}
    </div>
  );
}