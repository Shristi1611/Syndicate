import { useState } from "react";
import { API } from "../api.js";

const rupees = (n) => `₹${Math.abs(Number(n)).toLocaleString("en-IN")}`;
const EVENTS = [
  { id: "flight_cancelled", label: "Flight cancelled" },
  { id: "heavy_rain", label: "Heavy rain" },
  { id: "hotel_overbooked", label: "Hotel overbooked" },
];

async function post(path, body) {
  const res = await fetch(`${API}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(typeof data.detail === "string" ? data.detail : "Something went wrong");
  return data;
}

function cost(delta) {
  if (delta > 0) return `you pay ${rupees(delta)} more`;
  if (delta < 0) return `${rupees(delta)} comes back to you`;
  return "no change in price";
}

export default function AfterBooking({ bookingId }) {
  const [proposal, setProposal] = useState(null);
  const [done, setDone] = useState(null);
  const [days, setDays] = useState(10);
  const [refund, setRefund] = useState(null);
  const [cancelled, setCancelled] = useState(null);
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

  const base = `/bookings/${bookingId}`;
  const raise = (event) =>
    run(async () => {
      setDone(null);
      setProposal(await post(`${base}/disruption`, { event }));
    });
  const approve = (option) =>
    run(async () => {
      setDone(await post(`${base}/disruption/apply`, { proposal_id: proposal.proposal_id, option_id: option.option_id }));
      setProposal(null);
    });
  const preview = () => run(async () => setRefund(await post(`${base}/cancel/preview`, { days_before_trip: days })));
  const confirmCancel = () =>
    run(async () => {
      setCancelled(await post(`${base}/cancel/confirm`, { days_before_trip: days }));
      setRefund(null);
    });

  if (cancelled) {
    return (
      <div className="after">
        <h3>Booking cancelled</h3>
        <p>Refund {rupees(cancelled.refund)} · fee {rupees(cancelled.fee)}</p>
      </div>
    );
  }

  return (
    <div className="after">
      <h3>Something goes wrong?</h3>
      <div className="after-row">
        {EVENTS.map((e) => (
          <button key={e.id} type="button" data-hover="" disabled={busy} onClick={() => raise(e.id)}>
            {e.label}
          </button>
        ))}
      </div>

      {proposal && (
        <div className="after-box">
          <p>{proposal.message}</p>
          {proposal.options.map((o) => (
            <div key={o.option_id} className="option">
              <span>{o.label}<small>{cost(o.cost_delta)}</small></span>
              <button type="button" data-hover="" disabled={busy} onClick={() => approve(o)}>Approve</button>
            </div>
          ))}
          <p><small>Nothing changes until you approve one.</small></p>
        </div>
      )}

      {done && (
        <p className="after-done">
          ✓ {done.label}. New total {rupees(done.new_total)} ({cost(done.cost_delta)})
          {done.within_budget ? "" : " · over your budget"}
        </p>
      )}

      <h3>Cancel this booking</h3>
      <div className="after-row">
        <label>
          Days before the trip
          <input type="number" min="0" max="365" value={days}
            onChange={(e) => { setDays(Number(e.target.value)); setRefund(null); }} />
        </label>
        <button type="button" data-hover="" disabled={busy} onClick={preview}>See my refund</button>
      </div>
      {refund && (
        <div className="after-box">
          <p>You paid {rupees(refund.total_paid)}. Refund <strong>{rupees(refund.refund)}</strong>, fee {rupees(refund.fee)}.</p>
          <button type="button" data-hover="" disabled={busy} onClick={confirmCancel}>Confirm cancellation</button>
        </div>
      )}
      {error && <p className="book-error">{error}</p>}
    </div>
  );
}