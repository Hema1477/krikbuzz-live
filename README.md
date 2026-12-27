# Krikbuzz Live 🏏

A mobile-first real-time cricket match centre with live ball updates, reconnect replay, predictions, fan chat, leaderboard and AI-assisted match features.

## Stack
- React + Vite frontend
- Node.js + Express API
- SQLite persistence (`better-sqlite3`)
- Native WebSockets (`ws`)
- JWT authentication + bcrypt password hashing
- Gemini API optional for AI commentary, grounded Q&A and chat moderation

## Run locally
Requirements: Node.js 20+.

```bash
npm install
npm install --prefix server
npm install --prefix client
cp server/.env.example server/.env
# Edit server/.env and set JWT_SECRET. GEMINI_API_KEY is optional.
npm run dev
```
Frontend: http://localhost:5173  
API: http://localhost:4000/api/health

Production build and run:
```bash
npm run build
npm start
```
The Express server serves `client/dist` and the WebSocket endpoint from the same origin.

## Environment variables
See `server/.env.example`.
- `JWT_SECRET`: set a long random secret.
- `ADMIN_EMAIL`: that email receives the admin role when signing up. Set before creating the account.
- `GEMINI_API_KEY`: optional. Without it, commentary and moderation use local fallbacks and Ask the Match answers common stat questions directly from SQLite.
- `DB_PATH`: SQLite file path. On Render, attach a persistent disk and point this to its mount path.
- `SIMULATOR_INTERVAL_MS`: defaults to 2500 ms.

## Demo account
Create an account using the signup screen. To create an admin, set `ADMIN_EMAIL` to the exact email before signup. Do not commit real credentials or API keys.

## API contract
- `GET /api/health`
- `POST /api/auth/signup` `{email,password,name}`
- `POST /api/auth/login` `{email,password}`
- `GET /api/matches`
- `GET /api/matches/:id/balls?since=<seq>`
- `GET /api/matches/:id/score`
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/predictions` `{innings,over,bucket}`
- `GET /api/matches/:id/chat`
- `POST /api/matches/:id/chat` `{text}`
- `POST /api/matches/:id/ask` `{question}`
- `POST /api/matches/:id/simulate` (admin bearer token only)
- WebSocket `/ws?matchId=demo&since=<seq>`

## Live and reconnect behaviour
Each persisted delivery has a monotonically increasing global `seq`. A WebSocket client supplies its last received sequence in `since`. The server synchronously queries and sends every later delivery in ascending order, then registers the socket for live fan-out. Since this setup occurs in one Node.js event-loop turn, a simulator callback cannot interleave between replay and subscription. Every live delivery is persisted before it is broadcast. The UI also periodically refreshes the score as a recovery safety net.

## Scoring and data
- Overs are calculated from legal deliveries only.
- Predictions are unique per user, match, innings and over; a prediction is rejected after the over starts.
- Exact bucket: 10 points; adjacent bucket: 3 points; otherwise 0.
- Chat limit: 5 accepted messages per user per rolling 10 seconds; abusive text returns HTTP 422.
- AI commentary is generated asynchronously after the ball has already been broadcast, so model latency does not hold up the live feed.
- Ask the Match uses stored score/batter/bowler/last-ball facts and refuses unsupported question types rather than fabricating stats.

## Feature status
- [x] Signup/login, JWT and server-side fan/admin roles
- [x] Always-running `demo` simulator (one delivery every 2.5 seconds)
- [x] Persisted sequenced deliveries and score calculations
- [x] WebSocket broadcast and ordered reconnect replay
- [x] Prediction uniqueness, lock checks, scoring and leaderboard
- [x] Realtime chat, rate limiting and moderation hook
- [x] AI commentary hook and grounded match Q&A
- [x] Responsive UI, loading/empty/error feedback and accessible labels
- [ ] Redis pub/sub multi-instance scaling
- [ ] Push notifications and offline PWA

## AI usage log
Gemini is optional and called server-side only. It is used for short commentary constrained to delivery facts, a moderation verdict, and match Q&A constrained to a JSON object built from stored match data. If no API key is configured or the model call fails, deterministic/local fallback behaviour is used. Never expose the API key in frontend code.

## Deployment (Render)
1. Push this repository to GitHub.
2. In Render, create a **Blueprint** and select this repository (it reads `render.yaml`).
3. Set `ADMIN_EMAIL` (optional) and `GEMINI_API_KEY` (optional) in the service environment.
4. The included free Render configuration uses the local SQLite file. On free instances, local data may reset on redeploy/restart. For durable persistence, attach a paid persistent disk mounted at `/opt/render/project/src/server/data` and set `DB_PATH=/opt/render/project/src/server/data/krikbuzz.sqlite`.
5. Wait for deploy. Check `https://YOUR-SERVICE.onrender.com/api/health` returns `{"status":"ok"}`.
6. Open the service URL in a private/incognito window and create a fan account.

Free hosting may sleep or have limits depending on the provider's current plan. Verify the deployed service remains available for the required judging window.

## Important limitations
This is a single-instance MVP. In-memory WebSocket subscriber sets and chat rate-limit counters are per process. For multi-instance production traffic, add Redis pub/sub, shared rate limiting, connection draining and load testing. The demo simulator is intentionally synthetic and is not a real match feed.
