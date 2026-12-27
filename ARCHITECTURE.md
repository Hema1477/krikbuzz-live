# Krikbuzz Live — Architecture

```mermaid
flowchart LR
  Browser[React mobile-first client] <-->|HTTPS REST| API[Express API]
  Browser <-->|WebSocket /ws| Hub[WebSocket hub]
  API --> DB[(SQLite persistent DB)]
  Hub --> DB
  Sim[Always-on demo ball simulator] --> DB
  Sim --> Hub
  Sim -. async facts-only prompt .-> Gemini[Gemini API optional]
  API -. grounded Q&A / moderation .-> Gemini
```

## Runtime
One Node process hosts the API, WebSocket upgrade handler, simulator and built React assets. This keeps deployment simple and ensures the browser uses a same-origin WebSocket. The simulator writes each ball before broadcasting it. AI commentary runs asynchronously after the ball broadcast.

## Data model
- `users`: unique email, bcrypt password hash, server-controlled `fan` or `admin` role.
- `balls`: match id, monotonically increasing sequence, innings, over/ball, batter, bowler, batter runs, extras, total runs, wicket, legal-ball flag and commentary.
- `predictions`: user/match/innings/over unique key, selected bucket and awarded points.
- `chats`: user, match, display name, text and timestamp.

## Reconnect protocol
Client connects to `/ws?matchId=demo&since=N`. Server reads all rows with `seq > N` in ascending order and sends them before adding the socket to the live subscriber set. The Node event loop cannot run a simulator timer callback in the middle of this synchronous replay/subscription section. Live messages use `{type:"ball", seq:<integer>, ...}`. The client stores the highest received sequence and reconnects with it.

## Score calculation
Score is derived from persisted deliveries. Runs include batter runs and extras; wickets sum wicket flags; overs use legal-ball count only; run rate is total runs divided by legal balls / 6. This avoids treating wides/no-balls as legal deliveries.

## Predictions
The unique constraint prevents duplicate picks. The API rejects predictions for an over already started. The API accepts human-readable, 1-based over numbers and stores them as 0-based indices to match ball records. When the sixth legal delivery completes an over, actual total runs are mapped to the three buckets and predictions are scored: exact = 10, adjacent = 3, otherwise 0.

## AI guardrails
- Commentary prompt receives one delivery object only and asks for one short line; no score context is supplied.
- The ball is broadcast before commentary generation begins.
- Ask the Match builds facts from database-derived score, top scorer, top bowler and last delivery. Common questions are answered deterministically. The LLM is instructed to answer only from these facts and say when unsupported.
- Chat moderation has a local blocklist fallback and optional model verdict. This is a lightweight demo safeguard, not a substitute for a production trust-and-safety pipeline.

## Trade-offs and scaling
SQLite and one process are chosen to minimize deployment and setup time for a short build sprint. At high concurrency, the first bottlenecks are likely the single process's WebSocket fan-out, database write contention, memory per connection and AI API rate/latency. For 100,000 fans, move persistence to managed Postgres, use Redis pub/sub across WebSocket instances, partition match fan-out, apply backpressure, cache score snapshots, use a queue for AI tasks, and enforce distributed rate limits. Load-test with realistic network conditions before claiming scale.
