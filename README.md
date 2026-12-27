# Career Journal

A personal journal for daily work reports, side projects, skills and longer-term goals. React and JavaScript provide the interface. FastAPI generates PDF reports and saves your journal in SQLite locally or PostgreSQL on Vercel.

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
backend/
  import_journal.py
  requirements.txt
  app/
    auth.py
    storage.py
    main.py
    schemas.py
    reports.py
  tests/
    test_main.py
```

Run all commands from the repository root. Vite builds into frontend/dist. FastAPI serves that folder and keeps journal.sqlite at the repository root so existing journals remain accessible.

## Run on Windows

Open PowerShell in the project root. This project was built with Node.js 22.18 and Python 3.13.5. If you already completed setup, skip to [Daily use](#daily-use).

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

You can now skip straight to [Start the app](#start-the-app) in this terminal.

### Daily use

#### Activate the virtual environment

Run this once in each new PowerShell session.

```powershell
.\.venv\Scripts\Activate.ps1
```

#### Keep an existing pre-login journal

If you used the original app, stop the old server and back up journal.sqlite first. Before creating an account in the browser, run this once in the activated environment from the project root.

```powershell
python -m backend.import_journal
```

Enter an unused email and a new password of 8 to 256 characters. The password stays hidden while you type. This command creates the account and moves the original journal to it in one transaction. Then start the app and sign in. If you already registered a blank account, use a different email for the import. New installations can skip this step.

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
6. In **Reviews**, create a checklist. Edit the suggested prompts or replace them with your own, one per line. Choose the first review date and an interval in days, weeks or months. Use **Review now** to answer every question. Saving schedules the next review from the completion date. Expand a dated review to read earlier answers. Editing prompts preserves previous answers. When changing frequency, adjust the next date separately if needed. Deleting a checklist also deletes its history. Due dates appear in the app without external reminders. Suggestions are built in and use no AI.
7. Open **Appearance** to change the mode and accent. Use a preset, drag the color wheel, adjust brightness, or select a custom color. Arrow keys on the wheel change hue and saturation. Save to keep the last eight distinct colors in your account. The sign-in page uses the last saved accent and mode on this browser. No email or journal text is stored with these display preferences. The desk illustration follows the accent on both pages. Open **Artwork** for other scenes and palettes.
8. On phones and tablets, use the bottom bar to switch pages. Tap **All areas** or the current area beside the page title to filter, add or edit areas. The settings gear opens appearance, artwork and sign-out options. On desktop, click the panel icon beside the journal logo to hide or restore navigation. This preference is saved per account in this browser.

## Storage and backups

Create an account from the sign-in screen for an empty journal. Each account has its own entries, goals, reviews, exports, and appearance. Use Sign out in the sidebar on shared devices. Sessions expire after 30 days. Email addresses serve as usernames. There is no verification email or password reset yet.

### Using another device

Both browsers must reach the same FastAPI installation and persistent database. The default loopback address works only on this computer. Separate local installations have separate journals. For remote use, serve the built frontend and API together behind an HTTPS gateway on a trusted private network with login throttling. Keep the database outside the web root. Open that same private HTTPS address on each device and sign in with the same credentials. Refresh to see changes saved elsewhere. For Vercel, follow the single-project setup below. The Vite development server is for local development.

## Deploy one app on Vercel

The repository root contains [vercel.json](./vercel.json). It uses [Vercel Services](https://vercel.com/docs/services) (beta) to build Vite from frontend/ and load FastAPI from backend/ as `app.main:app`. The API rewrite comes first and preserves /api/. All other requests go to the frontend. Both use the same origin, so the existing relative API calls and session cookie work without a second domain.

1. Ensure the GitHub branch you import includes vercel.json and the matching backend changes. In Vercel, import **Esther-Idumu/My-Career-Journal** once. If Vercel suggests separate folder projects, choose the full repository. Set **Root Directory** to `./` (the default). Leave project-level framework, install, build and output overrides unset. For an existing project, check its root and remove old folder-specific overrides before redeploying. Keep any existing deployment until the new one is verified.
2. Connect a dedicated [Postgres database through Vercel Marketplace](https://vercel.com/docs/postgres), such as Neon. Set **DATABASE_URL** to its pooled PostgreSQL connection string with TLS enabled in the backend environment. Use a separate database or branch for previews. Never prefix this variable with VITE_ or paste credentials into source files. The database role needs permission to create the accounts and sessions tables. They are created on first use.
3. Deploy or redeploy after changing environment variables. Visit the project URL. A signed-out request to `/api/journal` should return HTTP 401 with JSON. A 404 or an HTML page points to routing problems. For HTTP 500 check the backend logs and database configuration.
4. Register a test account, save an entry, export a PDF and confirm it appears when signing in from another browser. For a personal journal, restrict deployment access before adding real work data. Registration is open to anyone who can access the app.

The SQLite file is excluded from deployment. A new hosted database starts empty. Existing local accounts and journal entries stay on this computer until migrated separately. The legacy import command only works on local SQLite. Leave DATABASE_URL unset locally to continue using SQLite. Use your database provider's backup tools for hosted data.

### Back up local accounts

Passwords are salted and hashed with scrypt. Journal contents are stored as plain text in SQLite. Treat backups as sensitive because they include all accounts and session records. Follow your employer's rules for storing work information.

FastAPI creates journal.sqlite in this folder. Stop the server and copy that file to a private backup location. To restore, stop the server, preserve a copy of the current database, put the backup back as journal.sqlite and restart. PDF exports contain only daily logs. If another tab saves first, copy your draft before refreshing the stale tab.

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
| backend/app/auth.py, storage.py, backend/import_journal.py | Accounts, sessions, SQLite storage and private journal import |
| backend/app/main.py, schemas.py, reports.py | Serve the built frontend, read and update the versioned journal at /api/journal and generate PDFs at /api/report using ReportLab |
| frontend/package.json, package-lock.json, vite.config.js | Define scripts, pin JavaScript dependencies and configure the development proxy |
| backend/requirements.txt | Pin Python runtime and test dependencies |
| backend/tests/test_main.py | Exercise the API against a temporary database |
| .gitignore | Exclude journal data, dependencies, logs and build output from Git |

### Run the frontend tests

```powershell
npm.cmd --prefix frontend test
```

### Run the backend tests

```powershell
.\.venv\Scripts\python.exe -m unittest
```

The tests check persistence, conflicting updates, long PDF output and area and date filtering.

### Check the app in a browser

For a browser smoke test, save two entries in different areas, reload, export just one area and inspect the PDF. Complete a review, edit its questions and check that the previous answers remain. Try a custom accent in both modes and check the week strip at phone width.
