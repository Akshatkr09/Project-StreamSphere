# StreamSphere

StreamSphere is a streaming-platform portfolio demo. Browse a curated collection of open films, create an account, play a title, and continue watching from where you left off.

## Live demo

- **Web app:** https://streamsphere-web.vercel.app
- **API:** https://streamsphere-api-jj1b.onrender.com
- **API health:** https://streamsphere-api-jj1b.onrender.com/health
- **Frontend/API integration check:** https://streamsphere-web.vercel.app/api/backend-check
- **GitHub:** https://github.com/Akshatkr09/Project-StreamSphere

## Demo account

- **Email:** `demo@streamsphere.app`
- **Password:** `StreamSphereDemo2026!`

You can also register a separate demo account.

## What you can try

- Browse a catalogue of four Blender Foundation open movies.
- Search by title or description and filter by genre.
- View creator attribution and Creative Commons licence links.
- Browse film details without signing in; playback URLs are only returned to authenticated users.
- Sign in or create an account to watch, then log out from the shared navigation.
- Play a film in the built-in HTML5 video player.
- Register and sign in using email and password.
- Start a playback session, save progress, and resume a film.
- View your account and continue-watching history.
- Explore featured films and the demo plan cards.

The films are independently produced open movies, not commercial streaming titles. The app is not affiliated with or endorsed by the Blender Foundation.

## Film rights and credits

Film attribution and licence details are shown in the catalogue and playback pages. The complete source and licence notes are in [CREDITS.md](./CREDITS.md). All four films are released under Creative Commons Attribution licences; each has a link to its official source and licence.

## Technology

| Layer | Stack |
| --- | --- |
| Web application | Next.js 15, React 19, TypeScript, responsive CSS |
| API | Node.js, Express |
| Authentication | JWT, bcrypt |
| Database support | PostgreSQL / Neon |
| Media processor demo | Python, FastAPI |
| Deployment | Vercel (web), Render (API and processor) |

## Architecture

- `apps/web`: Next.js application, catalogue, account, authentication and video player.
- `apps/api`: Express REST API, authentication, catalogue and playback sessions.
- `apps/processor`: separate FastAPI demonstration for media metadata and recommendation workflows.

The current playback flow streams open-film MP4 files directly from public media mirrors. The processor is not in the playback path and does not perform production transcoding.

## API endpoints

Base path: `/api/v1`

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/catalog` | List, search and filter films |
| GET | `/catalog/:slug` | Get public film details (no video URL) |
| GET | `/catalog/:slug/playback` | Get the protected video URL (authenticated) |
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Sign in |
| POST | `/playback/sessions` | Start or resume playback and receive the video URL (authenticated) |
| PATCH | `/playback/sessions/:id` | Update playback progress (authenticated) |
| GET | `/me` | Get the signed-in user's profile (authenticated) |
| GET | `/me/continue-watching` | Get recent viewing sessions (authenticated) |
| GET | `/recommendations` | Get featured/recent recommendations |

The API also exposes `/health`.

## Run locally

Requirements: Node.js 20+ and npm.

1. Clone and install:

   ```bash
   git clone https://github.com/Akshatkr09/Project-StreamSphere.git
   cd Project-StreamSphere
   npm install
   ```

2. Start the API in one terminal:

   ```bash
   cd apps/api
   npm start
   ```

   The API listens on port `4000` by default.

3. In another terminal, set `NEXT_PUBLIC_API_URL=http://localhost:4000/api/v1` for the web app and run from the repository root:

   ```bash
   npm run dev:web
   ```

4. Open http://localhost:3000.

## Environment variables

### API

| Variable | Description |
| --- | --- |
| `PORT` | API port; defaults to `4000` |
| `WEB_ORIGINS` | Comma-separated browser origins allowed by CORS. Defaults to the production Vercel site and `http://localhost:3000`.
| `JWT_SECRET` | Secret used to sign authentication tokens. Set a long random value. |
| `DATABASE_URL` | Optional PostgreSQL connection string. When configured, the API initializes and uses PostgreSQL. |
| `DEMO_USER_EMAIL` | Optional seeded demo account email |
| `DEMO_USER_PASSWORD` | Optional seeded demo account password |

### Web

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | API base URL, including `/api/v1` |

## Deployment mode and limitations

The currently deployed API runs in **demo-memory mode** because a persistent PostgreSQL connection is not attached to the Render service. It seeds four open films and a demo account on startup. Registration, login, playback sessions and watch progress work, but accounts and playback history can reset whenever the service restarts or sleeps.

The repository also contains PostgreSQL support. For durable accounts and viewing history, configure `DATABASE_URL` on the API service. The separate media processor is a demonstration service; it does not currently transcode or package videos for adaptive streaming.

## Tests

The API integration tests and media-processor tests are run in GitHub Actions on pushes and pull requests. To run them locally:

```bash
npm install
npm run test:api
```

For the Python processor suite, install its dependencies first:

```bash
python -m pip install -r apps/processor/requirements.txt
npm run test:processor
```

Or run both suites with `npm test` after installing both Node and Python dependencies.

## Before production use

This is a portfolio demonstration, not a commercial streaming service. A production release would need persistent database hosting, managed secrets, rate limiting, stricter CORS policy, robust media storage/CDN delivery, actual transcoding and adaptive bitrate streaming, monitoring, and automated end-to-end tests.
