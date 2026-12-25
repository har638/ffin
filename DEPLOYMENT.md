# Free hosting plan for FreelanceFin

FreelanceFin has a React frontend, an Express API, and MongoDB data. GitHub Pages can host a
static frontend, but it cannot keep this Express API running. For the complete app, use one
container web service plus a managed MongoDB database.

## Recommended no-cost setup: Render + MongoDB Atlas

This repository includes `render.yaml`, so Render can read the deployment settings from the
repository. The exact free-tier allowances and terms can change; check the current plan before
relying on it for a presentation or a business.

### 1. Create the database

1. Create a free MongoDB Atlas cluster (shared/free tier) and a database user.
2. Allow access from the hosting provider, or use Atlas Network Access appropriate to your setup.
3. Copy the connection string, replacing the username/password placeholders with the database
   user's credentials. Keep it in a secret manager / hosting environment variable, not in Git.
4. A replica set is needed for MongoDB multi-document transactions. Atlas free clusters provide
   the replica-set topology needed by the app; verify this in Atlas before using accept-request.

### 2. Deploy the app

1. Push this branch to GitHub (already done for the current branch).
2. In Render, choose **New + > Blueprint** and connect `har638/ffin`.
3. Select the `arena/83a19439-ffin` branch if Render offers branch selection, then deploy the
   blueprint in `render.yaml`.
4. When prompted for environment variables:
   - `MONGODB_URI`: the Atlas connection string.
   - `CLIENT_URL`: the Render service URL, for example `https://freelancefin.onrender.com`.
   - `JWT_SECRET`: leave the blueprint-generated value, or provide a long random secret.
5. Render runs the build and starts `node server/src/index.js`. `SERVE_CLIENT=true` makes Express
   serve `client/dist` and the SPA routes, while `/api` remains the API.

The resulting service serves both the web app and API on one public URL. No separate frontend
URL or proxy is required.

### 3. Verify the deployed app

- Open `/` and confirm the landing page appears.
- Open `/login`, log in with a test account, and open `/dashboard` directly (tests SPA fallback).
- Open `/api/health` and confirm `"ok":true` and `"backend":"mongoose"`.
- Submit the public request form, accept it, create an invoice, and download its PDF.
- Restart the service and confirm data is still present (this verifies Atlas, not local disk).

## Important free-tier limitations

- A free Render web service can sleep after inactivity and may take time to wake up.
- Render's free service filesystem is ephemeral. Do **not** use `server/data/db.json` as the
  production database; use Atlas. The blueprint sets `SEED_IF_EMPTY=0` and requires Atlas.
- Invoice email uses the development outbox when SMTP variables are absent. Add SMTP variables
  and test delivery before claiming email works in production.
- AI is offline/local unless you provide an OpenAI or Gemini API key. API keys are usage-based,
  not automatically free.
- If you choose Vercel or GitHub Pages instead for the frontend, you still need a separate always
  running API and a separate CORS/API configuration. The included one-service setup is simpler.

## Local production-mode check

```bash
npm --prefix server ci
npm --prefix client ci
npm --prefix client run build
SERVE_CLIENT=true NODE_ENV=production PORT=4010 npm --prefix server start
```

Then open `http://localhost:4010/` and `http://localhost:4010/api/health`.
