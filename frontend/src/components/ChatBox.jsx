import { useState } from "react";
import { API } from "../api.js";
import "./ChatBox.css";

export default function ChatBox({ city, getProfile, onProfile }) {
  const [messages, setMessages] = useState([
    { who: "agent", text: `Tell me about your trip to ${city}. For example: "4 nights for 2, around 60k, we love food and quiet places".` },
  ]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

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
      <div className="chat-log">
        {messages.map((m, i) => (
          <p key={i} className={m.who}>{m.text}</p>
        ))}
      </div>
      <form onSubmit={send}>
        <input value={text} onChange={(e) => setText(e.target.value)}
          placeholder="Type about your trip…" aria-label="Tell the agent about your trip" />
        <button type="submit" disabled={busy}>{busy ? "…" : "Send"}</button>
      </form>
    </div>
  );
}