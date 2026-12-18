import { useState } from "react";
import { API } from "../api.js";
import "./ChatBox.css";

// Who is travelling. Each card fills in the form; you can still change anything.
const GROUPS = [
  { id: "solo", name: "Solo", note: "1 traveller, lively and food",
    profile: { travellers: 1, nights: 4, budget_total: 30000, stairs_free: false, interests: ["lively", "food"] } },
  { id: "couple", name: "Couple", note: "2 travellers, romantic and views",
    profile: { travellers: 2, nights: 4, budget_total: 80000, stairs_free: false, interests: ["romantic", "views", "quiet"] } },
  { id: "family", name: "Family", note: "4 travellers, family and food",
    profile: { travellers: 4, nights: 5, budget_total: 120000, stairs_free: false, interests: ["family", "food"] } },
  { id: "old", name: "Old age", note: "2 travellers, step-free and quiet",
    profile: { travellers: 2, nights: 5, budget_total: 90000, stairs_free: true, interests: ["quiet", "heritage"] } },
  { id: "children", name: "Children", note: "4 travellers, pool and family",
    profile: { travellers: 4, nights: 4, budget_total: 100000, stairs_free: false, interests: ["family", "pool", "food"] } },
];

export default function ChatBox({ city, getProfile, onProfile }) {
  const [messages, setMessages] = useState([
    { who: "agent", text: `Who is travelling to ${city}? Pick a card, or tell me, for example: "4 nights for 2, around 60k, we love food and quiet places".` },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [chosen, setChosen] = useState(null);

  function pickGroup(group) {
    setChosen(group.id);
    onProfile(group.profile);
    setMessages((all) => [
      ...all,
      { who: "agent", text: `Filled in for: ${group.name}. Change anything below, then press Negotiate.` },
    ]);
  }

  async function send(e) {
    e.preventDefault();
    const message = text.trim();
    if (!message || busy) return;
    setText("");
    setBusy(true);
    setMessages((all) => [...all, { who: "you", text: message }]);
    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, profile: getProfile() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error("I could not read that. Please try again.");
      onProfile(data.profile);
      const other = data.profile.destination && data.profile.destination !== city;
      const extra = other ? ` (You mentioned ${data.profile.destination}. Go back to the map and pick it to plan that trip.)` : "";
      setMessages((all) => [...all, { who: "agent", text: data.reply + extra }]);
    } catch (err) {
      setMessages((all) => [...all, { who: "agent", text: err.message }]);
    }
    setBusy(false);
  }

  return (
    <div className="chat">
      <div className="personas">
        {GROUPS.map((g) => (
          <button key={g.id} type="button" data-hover=""
            className={chosen === g.id ? "persona on" : "persona"}
            aria-pressed={chosen === g.id} onClick={() => pickGroup(g)}>
            <strong>{g.name}</strong>
            <small>{g.note}</small>
          </button>
        ))}
      </div>
      <div className="chat-log">
        {messages.map((m, i) => (
          <p key={i} className={m.who}>{m.text}</p>
        ))}
      </div>
      <form onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Or type about your trip…" aria-label="Tell the agent about your trip" />
        <button type="submit" disabled={busy}>{busy ? "…" : "Send"}</button>
      </form>
    </div>
  );
}