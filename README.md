# StreamSphere

StreamSphere is a streaming-platform demo built around a simple idea: browse a catalogue, create an account, play a title, and continue watching from where you left off.

## Live demo

- **Web app:** https://streamsphere-web.vercel.app
- **API:** https://streamsphere-api-jj1b.onrender.com
- **API health:** https://streamsphere-api-jj1b.onrender.com/health
- **Frontend/API integration check:** https://streamsphere-web.vercel.app/api/backend-check
- **GitHub:** https://github.com/Akshatkr09/Project-StreamSphere

The production website is public. Preview deployments remain protected.

## Demo account

Use the following account on the sign-in page:

- **Email:** demo@streamsphere.app
- **Password:** StreamSphereDemo2026!

You can also create a new account from the registration page.

## What you can try

- Browse a seeded catalogue of films and documentaries.
- Search titles and filter the catalogue by genre.
- Open a title detail page and play its sample video.
- Register and sign in using email and password.
- Create playback sessions and update viewing progress.
- Open the account page to view profile details and continue-watching items.
- View featured and recent catalogue recommendations.

The catalogue uses public sample video files and illustrative poster artwork. It is a product-flow demonstration, not a commercial streaming library.

## Technology

| Layer | Stack |
| --- | --- |
| Web application | Next.js, React, TypeScript, responsive custom CSS |
| API | Node.js, Express |
| Authentication | JSON Web Tokens, bcrypt |
| Persistent database support | PostgreSQL / Neon |
| Media processor service | Python, FastAPI |
| Deployment | Vercel (web), Render (API and processor) |

## Architecture

- `apps/web` contains the Next.js client application and responsive interface.
- `apps/api` contains the Express REST API and its PostgreSQL integration.
- `apps/processor` contains a separate FastAPI media-processing demonstration service.

The web application calls the API using `NEXT_PUBLIC_API_URL`. The API exposes catalogue, authentication, playback-session, account, and recommendation endpoints.

## API endpoints

Base path: `/api/v1`

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/catalog` | List and filter catalogue titles |
| GET | `/catalog/:slug` | Get title details and playback source |
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Sign in |
| POST | `/playback/sessions` | Start a playback session (authenticated) |
| PATCH | `/playback/sessions/:id` | Update playback progress (authenticated) |
| GET | `/me` | Get the signed-in user's profile (authenticated) |
| GET | `/me/continue-watching` | Get recent viewing sessions (authenticated) |
| GET | `/recommendations` | Get featured/recent recommendations |

The API also exposes `/health` outside the versioned API path.

## Run locally

Requirements: Node.js 20+ and npm.

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/Akshatkr09/Project-StreamSphere.git
   cd Project-StreamSphere
   npm install
   ```

2. Start the API:

   ```bash
   cd apps/api
   npm start
   ```

   The API listens on port `4000` by default.

3. In another terminal, configure the web app's `NEXT_PUBLIC_API_URL` to `http://localhost:4000/api/v1`, then start the web app from the repository root:

   ```bash
   npm run dev:web
   ```

   Open http://localhost:3000.

## Environment variables

### API

| Variable | Description |
| --- | --- |
| `PORT` | API port; defaults to `4000` |
| `JWT_SECRET` | Secret used to sign authentication tokens |
| `DATABASE_URL` | PostgreSQL connection string. When configured, the API uses PostgreSQL and initializes its tables. |
| `DEMO_USER_EMAIL` | Email for the seeded demo account |
| `DEMO_USER_PASSWORD` | Password for the seeded demo account |

### Web

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Base URL of the API, including `/api/v1` |

## Deployment and demo-mode note

The deployed API currently runs in **demo-memory mode** because a persistent PostgreSQL connection has not been attached to the Render service. In this mode, the API seeds six catalogue titles and a demo account at startup, and supports registration, login, playback sessions, and continue-watching flows in memory.

**Important:** accounts created in demo mode and playback progress are not durable. They can reset when the API restarts or its free service sleeps/restarts. For persistent use, configure `DATABASE_URL` with a PostgreSQL connection string in the Render API service. The API will then use its PostgreSQL-backed implementation.

The media processor is deployed separately as a supporting demonstration service; the current web playback flow uses the sample video URLs returned by the API and does not depend on a transcoding pipeline.

## Project status

This repository is a working portfolio demonstration of a streaming-platform user journey. It is not intended for production customer data or commercial video delivery. Before production use, add persistent storage, managed secrets, rate limiting, stricter CORS rules, robust media delivery/transcoding, monitoring, and automated end-to-end tests.
