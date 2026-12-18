# Syndicate

**A network of agents that negotiates your trip.**

Most travel assistants search a catalogue and show you a list. Syndicate sends an
agent to bargain for you.

A traveller agent learns your budget, dates and dealbreakers through conversation,
then negotiates in real time with a network of supplier agents, each with hidden
price floors, perks and cancellation rules. It trades one thing for another and
returns a finished itinerary with the savings it won.

**LLMs negotiate, code enforces.** Language and reasoning come from the models, but
every price and term passes through a deterministic Rules Guard checked against
inventory, so no deal is ever invented. The same guard re-checks every price again
at booking time, so a tampered request is rejected.

**It doesn't stop at booking.** Cancellations, refunds and disruptions (cancelled
flight, overbooked hotel, heavy rain) are handled in two steps: the agent proposes
options with their cost, and nothing changes until the traveller approves one.

Built for the TBO Hackathon, Virtual Travel Agent track.

## The experience

1. **Scroll story.** Scroll and the Earth turns to India, then the camera dives in.
   State borders and pins appear on the real terrain.
2. **Pick a place.** Hover a state for its name, click to fly into it, then hover a
   city for a photo tab and click to pick it.
3. **Tell the agent about your trip** by chat, by a traveller card (solo, couple,
   family, old age, children) or with the form. Choose a hotel or let the agent choose.
4. **Watch the negotiation.** A split screen shows your agent and the seller, bargaining
   round by round, with a live savings counter and a DEAL! stamp.
5. **Book in two steps.** Price check first, then an explicit confirm. You get a ticket.
6. **When things go wrong.** Flight cancelled, heavy rain or hotel overbooked: the agent
   shows options with costs and waits for your approval. Cancelling shows the refund first.
7. **Demo controls.** A Quiet / Normal / Busy switch makes a city's prices and
   availability move. A badge shows whether the live AI or the offline practice mode is running.

## How it works

```
 Traveller chat
      |
      v
 Profile (code decides what to ask next; the model only extracts details)
      |
      v
 Planner (code) -- picks hotel, flights, transfer, activities that fit needs and budget
      |
      v
 Negotiation engine -----> Traveller agent  <---- rounds ---->  Supplier agents
      |                    (code sets the                        (LLM, hidden floor
      |                     target price)                         price and perks)
      |                                                                |
      |                                  every offer ---> Rules Guard (code):
      |                                                   no price below floor,
      |                                                   no invented perks,
      |                                                   capped rounds
      v
 Quote  --(traveller approves)-->  Booking  -->  Cancel / disruption options
        (server re-validates                      (preview first, apply only
         prices and stock)                         after approval)
```

Design rules:

- **The model talks, the code decides.** Prices, floors, refunds, stock and totals
  are computed in code. The model never sets a number that is not validated.
- **Never trust the client.** The browser sends choices, not prices. Totals and
  prices are recalculated and re-checked on the server.
- **Ask before consequential actions.** Booking, cancelling and changing a trip
  each need an explicit confirmation step.
- **Safe to retry.** Confirming a quote, cancelling a booking or applying a
  disruption option twice never double-charges or double-books.
- **Hidden terms stay hidden.** Floor prices and supplier terms never leave the server.
- **Reproducible simulation.** The data generators use a fixed seed.
- **Know when a human must decide.** Changes the system cannot do safely are refused
  with a message to hand over to a human agent.

## What works today

- Conversation that turns free text into a structured trip profile
- Rule-based planner (step-free filter, interests, budget fit, optional flights, seasonal prices)
- Supplier agents with personalities and hidden terms, guarded by the Rules Guard
- Live negotiation of a whole trip, streamed round by round (Server-Sent Events)
- Simulated market: other travellers fill rooms, and prices follow demand
- Two-step booking with price and stock validation, vouchers, SQLite storage
- Two-step cancellation with per-supplier refund windows
- Disruptions (overbooked hotel, heavy rain, cancelled flight) with negotiated options
- Reply cache and offline fallback, so a slow or rate-limited model never freezes the demo
- Free mock model for development, so the whole backend runs with no API calls
- Automated tests for the backend
- React frontend: scroll story, India map, city tabs, trip screen, chat, traveller cards,
  hotel picker, split-screen negotiation, booking ticket and after-booking panel

## Known gaps

- The frontend is a desktop experience. The mobile layout is not built yet.
- Hotel swaps proposed after an overbooking use total stock, not per-date availability.
- The Earth is a pre-rendered video, not a rotatable live globe.
- Mock mode is only a stand-in: its sellers concede on a fixed schedule, so its savings
  are optimistic and every seller sounds the same.

## Project structure

```
syndicate/
  backend/
    app/
      main.py            API endpoints (FastAPI)
      config.py          Settings read from .env
      llm.py             Provider-agnostic model wrapper (Gemini, Claude, mock) and cache
      mock_llm.py        Free offline stand-in model
      inventory.py       Loads the seed data, hidden floor prices
      guard.py           Rules Guard: validates every offer in code
      supplier_agent.py  Supplier agent, guarded and retried
      negotiation.py     Traveller-side negotiation loop (streams events)
      profile.py         Trip profile model and missing-field logic
      chat.py            Turns a message into profile updates
      planner.py         Picks hotel, flights, transfer and activities
      trip.py            Negotiates a whole plan and totals the savings
      bookings.py        Quote, confirm, voucher, stock (SQLite)
      postbooking.py     Cancel preview and confirm
      disruptions.py     Disruption proposals and applying an option
      seasons.py, market.py   Seasonal prices and the simulated market
      personas.py, states.py  Traveller presets, and each city's state
    tests/               Automated tests
    requirements.txt
  frontend/              React app (Vite)
    src/components/      Hero (scroll story), IndiaMap, TripScreen, ChatBox,
                         HotelPicker, BookPanel, AfterBooking, MarketSwitch, ModeBadge
  data/                  Synthetic seed data: suppliers, hotels, activities, flights
  docs/                  Planning documents
```

## Setup

You need Python 3.12 or newer and Node.js 20 or newer.

### 1. Configure

Create a file named `.env` in the repo root. It is ignored by git, so your key is
never committed.

```
LLM_PROVIDER=mock
LLM_API_KEY=
LLM_FAST_MODEL=
LLM_STRONG_MODEL=
MARKET_ENABLED=false
```

`LLM_PROVIDER` can be:

- `mock`: free and offline. No API calls. Use this for development and tests.
- `gemini`: needs `LLM_API_KEY` and model names. Free tiers have low daily limits.
- `claude`: needs `LLM_API_KEY` and model names.

Switching provider is a config change, not a code change. Model names change often,
so check your provider's current list. Restart the backend after changing `.env`.

`MARKET_ENABLED=true` turns on the simulated market. It only affects trips that have a
start date, and it is what the Quiet / Normal / Busy switch controls.

### 2. Run the backend

From the repo root (Windows Command Prompt):

```
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

On Mac or Linux, activate with `source .venv/bin/activate`.

Check it at http://127.0.0.1:8000/health, and browse the API at
http://127.0.0.1:8000/docs.

### 3. Run the frontend

In a second terminal:

```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 (the backend only allows ports 5173 and 3000).

### 4. Run the tests

From the `backend` folder with the virtual environment active:

```
python -m pytest -q
```

Tests use a small fixed copy of the data and a temporary database, and force mock
mode with the market off, so they never touch your real bookings or your model quota.

## API overview

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Server status and how replies were produced |
| GET | `/items`, `/hotels`, `/destinations`, `/states` | Public catalogue (never exposes floor prices) |
| GET | `/seasons/{destination}`, `/availability/{hotel_id}` | Seasonal prices and free rooms |
| GET | `/personas` | Ready-made travellers |
| POST | `/chat` | One conversation turn; returns the updated profile and next question |
| POST | `/plan` | Plan a trip at list prices (no model calls) |
| POST | `/trip` | Plan and negotiate every item, return the savings |
| POST | `/trip/stream` | Same, streamed round by round (SSE); `?delay=` slows it for demos |
| POST | `/negotiate` | Negotiate a single item |
| POST | `/book/quote` | Validate a negotiated trip and hold a quote |
| POST | `/book/confirm` | Traveller approval: create the booking |
| GET | `/bookings/{id}` | Booking confirmation and voucher |
| POST | `/bookings/{id}/cancel/preview` | Show the refund; changes nothing |
| POST | `/bookings/{id}/cancel/confirm` | Traveller approval: cancel |
| POST | `/bookings/{id}/disruption` | Propose options for a disruption; changes nothing |
| POST | `/bookings/{id}/disruption/apply` | Traveller approval: apply one option |
| GET | `/market` | Current simulated market |
| POST | `/market/shock`, `/market/reset` | Make a city busy or quiet, or clear it |

## Assumptions

- **All data is synthetic.** Hotels, activities, flights and suppliers are in `data/`.
  No real customer data and no real payment systems are used. Hotel and supplier names
  are fictional.
- **Suppliers are simulated agents**, not real partners. The seed data is shaped like
  a plausible supplier API so it can be swapped for a real one.
- **Flights** run from three hubs (Delhi, Mumbai, Kolkata). Where no flight exists, the
  plan says so and suggests road or rail.
- **Prices are in Indian rupees.** One room sleeps up to three people.

## Security notes

- Secrets live in `.env`, which is never committed.
- The public catalogue never exposes floor prices or supplier terms (tests check this).
- Booking re-validates every price against the Rules Guard on the server, so a
  tampered price is rejected.
- Every API input is validated, and bad input returns a clear 4xx error.

## AI tools used

- **Models inside the product:** the supplier and traveller agents and the chat's detail
  extraction use a configurable model (Gemini, Claude, or the free offline mock). Rules,
  prices, refunds and totals are always decided by code, not by a model.

## Credits and licences

**Imagery**

- Earth video frames were rendered from NASA Blue Marble images (NASA Earth Observatory).
  Sharper textures came from the example images of the open source three-globe project
  (code MIT; images are NASA Blue Marble and city lights).
  *To confirm before publishing: the exact terms for those image files.*
- India map: Natural Earth (public domain), country outline from its India
  point-of-view file and states from its admin-1 file. **This is not an official map.**
  Please compare the borders with a Survey of India map before relying on it.
- City photos: Wikimedia Commons. Each photo's author and licence are listed in
  `frontend/public/cities/credits.txt`. Most are CC BY-SA, which requires attribution.

**Fonts** (SIL Open Font Licence 1.1, via Fontsource): Inter, Playfair Display, Anton.

**Libraries**

| Library | Licence |
|---|---|
| React, React DOM | MIT |
| Vite | MIT |
| FastAPI | MIT |
| Uvicorn | BSD-3-Clause |
| Pydantic, pydantic-settings | MIT |
| python-dotenv | BSD-3-Clause |
| google-genai | Apache-2.0 |
| anthropic (Python SDK) | MIT |
| pytest | MIT |
| httpx | BSD-3-Clause |
| Shapely (used only by the map build script) | BSD-3-Clause |

## Built for

TBO Hackathon, Virtual Travel Agent track.