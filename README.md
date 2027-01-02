# Career Journal

A personal journal for daily work reports, side projects, skills and longer-term goals. React and JavaScript provide the interface. FastAPI generates PDF reports and saves your journal in PostgreSQL for both development and production.

## Project layout

```text
vercel.json
frontend/
  index.html
  package.json
  vite.config.js
  src/
    main.jsx
    App.jsx
    components/
    assets/
    styles/
    utils/
    services/
backend/
  import_journal.py
  requirements.txt
  app/
    core/
    database/
    models/
    schemas/
    routes/
    services/
    main.py
    reports.py
  alembic.ini
  migrations/versions/
  scripts/
  tests/
    test_main.py
    test_import.py
```

Run all commands from the repository root. Vite builds into frontend/dist. FastAPI serves that folder. Localhost requires DEVELOPMENT_DATABASE_URL. Vercel uses DATABASE_URL. There is no SQLite fallback.

## Run on Windows

Open PowerShell in the project root. This project was built with Node.js 22.18 and Python 3.13.5. When upgrading from the JSON journal, reinstall backend dependencies, rebuild the frontend and follow step 6 before starting. Once migrated, skip to [Daily use](#daily-use).

### First-time setup

#### 1. Create the virtual environment

```powershell
python -m venv .venv
```

#### 2. Activate the virtual environment

```powershell
.\.venv\Scripts\Activate.ps1
```

You should see `(.venv)` at the start of your PowerShell prompt.

#### 3. Install backend dependencies

```powershell
python -m pip install -r backend/requirements.txt
```

#### 4. Install frontend dependencies

```powershell
npm.cmd --prefix frontend ci
```

#### 5. Build the frontend

```powershell
npm.cmd --prefix frontend run build
```

#### 6. Initialize or upgrade the database

Stop the existing server with Ctrl+C. In the Neon console, create or reuse one persistent branch named `development` in the Career Journal project. For a private journal, choose the production parent and current data to start from a snapshot. A clone includes all user data and sessions. Use synthetic data instead if other people have journals in production. Disable automatic deletion. Do not change the Vercel connection. New writes are independent on each branch.

On **each laptop**, choose Connect on the development branch, select the matching database and owner, disable pooling and copy the direct PostgreSQL URL. Keep the TLS parameters. You do not need pgAdmin or a local PostgreSQL installation to run the app against Neon.

Clear a leftover production URL in this PowerShell session.

```powershell
Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue
```

Configure localhost. Paste the URL into the hidden prompt. Compare the displayed host to the development endpoint before confirming. The script verifies connectivity and sets DEVELOPMENT_DATABASE_URL in the ignored root .env. It cannot infer the branch name from the hostname. An exported DEVELOPMENT_DATABASE_URL takes precedence over the file. Never put credentials in frontend files.

```powershell
python -m backend.scripts.setup_development
```

Preview the migration and check the row counts. This runs the conversions and validation inside a transaction and rolls back.

```powershell
python -m backend.scripts.migrate_journal_data --dry-run
```

Apply the migration after a successful preview.

```powershell
python -m backend.scripts.migrate_journal_data --apply
```

Alembic records completed revisions. Running the command again skips completed imports. The API does not run migrations on startup. Existing accounts keep their password hashes, sessions and journal content. The previous SQLite files remain untouched. These migrations operate on PostgreSQL only and do not transfer local SQLite records.

You can now skip straight to [Start the app](#start-the-app) in this terminal.

### Daily use

#### Activate the virtual environment

Run this once in each new PowerShell session.

```powershell
.\.venv\Scripts\Activate.ps1
```

#### Start the app

```powershell
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

Open [Career Journal](http://127.0.0.1:8000). Keep this terminal open while using the app. FastAPI serves both the API and the built frontend.

#### Stop the app

Press **Ctrl+C** in the terminal running the server. Wait for the PowerShell prompt to return.

#### Deactivate the virtual environment

```powershell
deactivate
```

### Troubleshooting

If the homepage returns 404, build the frontend and restart the server. If port 8000 is busy, check whether the app is already running.

If PowerShell blocks activation, you can start the app directly with the virtual environment's Python executable.

```powershell
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

## Your first week

1. Use **+** beside Areas to add a job or interest such as Animation. Pick a tag color using a swatch or the color wheel. Use the three dots beside an area to rename it, recolor it, or delete it. If the area contains entries, goals or reviews, choose where to move them before confirming deletion. Select an area to filter the journal, goals and reviews. Choose All areas to clear the filter.
2. In **Daily log**, pick a day in the week strip or click the month to jump to a date. Select **New entry** or **Write an entry**. Record a title, what you accomplished and any next steps. Save before navigating away. Use **New entry** for additional activities on the same day. Dots indicate days with entries.
3. In **History**, search by title, notes, next steps, area or an ISO date such as 2027-01-04. Use the pencil to correct an entry. Deletion is permanent.
4. Choose **Export PDF** from Daily log or History. Set the same date twice for a daily report or select an inclusive range for a weekly or monthly report. Choose Work to exclude personal activities. Export uses the dates and area in the dialog, independent of search text. PDFs contain daily entries, with dates, areas, titles, notes, next steps and page numbers. Some emoji and scripts may be unsupported by the installed font.
5. In **Goals**, create a target such as “Finish a bouncing ball animation” and set a deadline for the end of the week, month or year. Edit the plan as you progress and mark it complete when finished.
6. In **Reviews**, choose **New checklist**. Start with the suggested questions, load a saved set or start blank. Add, reorder or remove questions. Choose Daily, Weekly, Monthly, Quarterly, Yearly or a custom interval in days, weeks or months. Standard periods default to the end of the current period. You can change the first date. Use **Review now** or **Review again** to save a fresh set of answers. Early reviews keep the next date, and late reviews advance to the next scheduled date. **Review history** preserves earlier questions and answers even after edits. **Duplicate checklist** creates an independent copy without answers. Deleting a checklist deletes its history.
7. Open **Appearance** to change the mode and accent. Use a preset, drag the color wheel, adjust brightness, or select a custom color. Arrow keys on the wheel change hue and saturation. Save to keep the last eight distinct colors in your account. The sign-in page uses the last saved accent and mode on this browser. No email or journal text is stored with these display preferences. The desk illustration follows the accent on both pages. Open **Artwork** for other scenes and palettes.
8. On phones and tablets, use the bottom bar to switch pages. Tap **All areas** or the current area beside the page title to filter, add or edit areas. The settings gear opens appearance, artwork and sign-out options. On desktop, click the panel icon beside the journal logo to hide or restore navigation. This preference is saved per account in this browser.

## Storage and backups

Create an account from the sign-in screen for an empty journal. Each account has its own entries, goals, reviews, exports, and appearance. Use Sign out in the sidebar on shared devices. Sessions expire after 30 days. Email addresses serve as usernames. There is no verification email or password reset yet.

### Using another device

For development on two laptops, configure the same development branch on both. They share the database while each runs its own local server. Development and production diverge after branching. For remote use, serve the built frontend and API together behind an HTTPS gateway on a trusted private network with login throttling. Keep the database outside the web root. Open that same private HTTPS address on each device and sign in with the same credentials. Refresh to see changes saved elsewhere. For Vercel, follow the single-project setup below. The Vite development server is for local development.

## Deploy one app on Vercel

The repository root contains [vercel.json](./vercel.json). It uses [Vercel Services](https://vercel.com/docs/services) (beta) to build Vite from frontend/ and load FastAPI from backend/ as `app.main:app`. The API rewrite comes first and preserves /api/. All other requests go to the frontend. Both use the same origin, so the existing relative API calls and session cookie work without a second domain.

1. Ensure the GitHub branch you import includes vercel.json and the matching backend changes. In Vercel, import **Esther-Idumu/My-Career-Journal** once. If Vercel suggests separate folder projects, choose the full repository. Set **Root Directory** to `./` (the default). Leave project-level framework, install, build and output overrides unset. For an existing project, check its root and remove old folder-specific overrides before redeploying. Keep any existing deployment until the new one is verified.
2. Connect a dedicated [Postgres database through Vercel Marketplace](https://vercel.com/docs/postgres), such as Neon. Set **DATABASE_URL** to its pooled PostgreSQL connection string with TLS enabled in the backend environment. Use a separate database or branch for previews. Never prefix this variable with VITE_ or paste credentials into source files. Apply migrations before deploying. The runtime never creates tables automatically.
3. Back up production and follow the explicit production migration commands under Request limits and deployment before releasing this version. The development commands in step 6 target localhost's development database.
4. Deploy or redeploy after changing environment variables. Visit the project URL. A signed-out request to `/api/me` should return HTTP 401 with JSON. A 404 or an HTML page points to routing problems. For HTTP 500 check the backend logs and database configuration.
5. Register a test account, save an entry, export a PDF and confirm it appears when signing in from another browser. For a personal journal, restrict deployment access before adding real work data. Registration is open to anyone who can access the app.

The hosted database never reads your local files. An old pre-login document already staged in the development PostgreSQL journal table can be claimed with `python -m backend.import_journal`. Skip this for a normal Neon branch.

## Back up PostgreSQL accounts

Passwords are salted and hashed with scrypt. Journal contents are stored as plain text in PostgreSQL. Treat backups as sensitive because they include all accounts and session records. Follow your employer's rules for storing work information.

Take a provider backup before production migrations and verify restores on an isolated database. A development branch is a mutable working copy. PDF exports contain only daily logs and do not back up the database.

## Development

### Start the frontend development server

Start the app as described above. In a second PowerShell window at the project root, run the following command.

```powershell
npm.cmd --prefix frontend run dev
```

Open the URL Vite prints. Vite forwards /api requests to FastAPI. [API documentation](http://127.0.0.1:8000/docs) is available while the backend is running.

### Stop the development servers

Press **Ctrl+C** in the Vite terminal, then **Ctrl+C** in the FastAPI terminal.

### Rebuild the frontend after changes

```powershell
npm.cmd --prefix frontend run build
```

Restart FastAPI after Python changes.

### Project files

| Files | Purpose |
| --- | --- |
| frontend/index.html, frontend/src/main.jsx, frontend/src/App.jsx, frontend/src/utils/dates.js | Mount React and implement navigation, forms, search, review scheduling and saves |
| frontend/src/styles/style.css, frontend/src/assets/hills.svg | Responsive layout, theme colors and original calendar artwork |
| frontend/src/components/Account.jsx, Artwork.jsx | Sign-in and calendar gallery |
| backend/app/core/, database/, models/ | Configuration, authentication helpers, SQLAlchemy connections and relational tables |
| backend/app/schemas/, routes/, services/ | Pydantic validation, account and journal endpoints, ownership checks and review scheduling |
| backend/app/main.py, reports.py | Serve the app and generate PDFs at /api/reports/pdf |
| backend/migrations/, scripts/, import_journal.py | Version the database and import existing journals |
| frontend/src/services/journal.js | Load resources and save individual changes |
| frontend/package.json, package-lock.json, vite.config.js | Define scripts, pin JavaScript dependencies and configure the development proxy |
| backend/requirements.txt | Pin Python runtime and test dependencies |
| backend/tests/test_main.py | Exercise the API against a temporary database |
| .gitignore | Exclude journal data, dependencies, logs and build output from Git |

### Run the frontend tests

```powershell
npm.cmd --prefix frontend test
```

### Run the backend tests

Tests create a temporary PostgreSQL cluster with a random password on loopback and separate databases for integration tests. They ignore application connection strings. Install the PostgreSQL server binaries for testing. The runner looks on PATH or under the default PostgreSQL 17 Windows installation. If necessary, set PG_BIN to the directory containing initdb and pg_ctl.

```powershell
$env:PG_BIN = "C:\Program Files\PostgreSQL\17\bin"
```


```powershell
.\.venv\Scripts\python.exe -m unittest
```

The tests check persistence, conflicting updates, long PDF output and area and date filtering.

### Check the app in a browser

For a browser smoke test, save two entries in different areas, reload, export just one area and inspect the PDF. Complete a review, edit its questions and check that the previous answers remain. Try a custom accent in both modes and check the week strip at phone width.

## How data is organized

- users and user_sessions store account and session records. The session cookie identifies the signed-in owner.
- areas store names, tag colors and order. daily_entries, goals and review_checklists reference an area belonging to the same user. Deleting an occupied area requires a destination. Moving items and marking the area deleted happen together.
- review_questions, review_submissions and review_answers preserve each completion and its question wording. Editing questions leaves previous answers intact.
- user_preferences and recent_colors store appearance, timezone and up to eight recent colors.

GET /api/me identifies the account. The client loads /api/areas, /api/preferences, /api/goals, /api/reviews and pages of /api/entries. Entry filters include date, area_id, page and limit. The current UI loads every page for local history search. Resource changes carry X-Journal and X-Account headers. PATCH and DELETE require the current record version. A stale write returns HTTP 409. Submit a review with POST /api/reviews/{id}/submissions.

The original accounts and sessions tables stay in place for recovery. The new app never updates them. Protect those tables like backups. To roll back before accepting new writes, stop the app and restore the backup with the matching old application version. If new writes have occurred, preserve the current database and reconcile those changes first. Never run both versions against the same live database.

## Input validation

React checks form fields before submitting. FastAPI enforces the write rules independently. Keep the limits in `frontend/src/utils/validation.js` aligned with `backend/app/schemas/`. Existing longer records remain readable. Shorten oversized fields before resaving an edited record.

| Input | Limit |
|---|---|
| Email and password | 254 characters for email, 8 to 256 for password |
| Area name and title | 50 and 255 characters respectively |
| Daily work description | 20,000 characters |
| Next steps, goal description and each review answer | 10,000 characters each |
| Checklist | Up to 50 questions of 500 characters each |
| History search | 200 characters |
| PDF export | 500 entries and 500,000 combined title, description and next-step characters per report |

Use smaller date ranges or filter by area for larger reports. Requests with invalid fields return HTTP 422 without echoing the submitted values. JSON bodies are limited to 256 KiB, or 2 MiB for review submissions. Oversized reports and request bodies return HTTP 413. No database migration is required for these validation changes.

## Request limits and deployment

**Apply through revision 0004 before deploying this API.** A single upgrade from 0002 applies both 0003 (rate limits) and 0004 (goal periods, priorities and parent links). Existing goals keep their dates and status as independent custom goals with medium priority. Version 0002 of the application can continue serving requests with the new table present. Back up the target database first. For Neon, use the production database's direct connection in DATABASE_URL and confirm the host and database before applying. Run from the project root with the virtual environment active.

Check the target without displaying credentials.

```powershell
python -c "from backend.app.core.config import database_url; u=database_url(production=True); print(u.drivername, u.host, u.database)"
```

Preview the upgrade.

```powershell
python -m backend.scripts.migrate_journal_data --production --dry-run
```

Apply after checking the preview.

```powershell
python -m backend.scripts.migrate_journal_data --production --apply
```

Verify revision 0004 or later before promoting the release.

```powershell
python -c "from backend.app.core.config import database_url; from backend.app.database.session import make_engine; c=make_engine(database_url(production=True)).connect(); print(c.exec_driver_sql('SELECT version_num FROM alembic_version').scalar()); c.close()"
```

Clear the production connection from this terminal.

```powershell
Remove-Item Env:DATABASE_URL
```

The API checks shared counters in PostgreSQL. Each fixed window starts at the first counted request. A successful login clears its email failure counter. A blocked request returns HTTP 429 with Retry-After in seconds. Waiting does not require leaving the browser open.

| Operation | Limit | Scope |
|---|---|---|
| Failed login | 5 per 15 minutes | Normalized email across networks |
| Login attempts | 30 per 15 minutes | Network |
| Registration attempts | 5 per hour | Network |
| Sign-out | 60 per minute | Network, separate from the journal quota |
| Journal API | 120 per minute | Signed-in user across sessions |
| PDF requests | 10 per 10 minutes | Signed-in user, also subject to journal quota |
| Unauthenticated journal access | 240 per minute | Network |

Tune POLICIES in backend/app/services/limits.py. The counter keys are deterministic hashes of the policy and identifier. Treat them as sensitive. Expired rows are reused or periodically removed during traffic. Database work increases with requests, including blocked traffic. This does not replace edge protection for large floods or requests rejected before route dependencies run.

On Vercel the app uses the platform forwarding headers. Elsewhere it uses the ASGI client address. Only trust proxy headers from known reverse proxies. IPv4 addresses and IPv6 /64 networks share limits across devices on that network. Failed sign-ins can temporarily prevent even the account owner from logging in. Existing sessions remain usable.


## Planning goals

Choose **Goals ? New goal**. Daily goals cover one date. Weekly goals run Monday through Sunday. Monthly, quarterly and yearly goals use calendar boundaries. Custom goals accept an optional start date and a required deadline. These periods do not create repeating goals.

Use **Add subgoal** on a card or select an existing parent in the same area. Parent and child periods can overlap calendar boundaries. Deleting a parent makes its immediate children independent. To move a parent to another area, detach its children first.

The dashboard calculates progress from the lowest-level goals, giving each equal weight and skipping cancelled branches. Paused work still counts. A parent with active children shows automatic progress. When no active children remain, it uses its own saved status. Overdue is calculated using the device's local date. Filter by area, period, priority, status or a date inside the goal period. A custom goal without a start date matches its deadline only.

## Roadmaps

Open **Roadmaps** in the sidebar or mobile navigation. Choose an independent goal or use **New goal** to create one. Switch between **Map** and **List** to see the same milestones. The area filter applies to both views.

Use **Add milestone** to create a direct subgoal. Expand a milestone and select **Add task** to create a goal beneath it. Deeper levels appear as a checklist of the lowest-level goals. A goal without subgoals can be completed directly. Cancelled branches are excluded. Checkboxes update the same records used by Goals. Use Goals to edit or delete them.

**Explore sample** displays an animation roadmap. This sample also appears when the selected area has no eligible goals. Its checkboxes reset when you leave Roadmaps and never write to the database. The roadmap view uses the existing goal schema from revision 0004.
