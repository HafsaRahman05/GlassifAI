# Eynak Online — AI-Powered Eyewear E-Commerce Platform

Final-year Software Engineering project. Monorepo with a Next.js storefront/admin
frontend and a FastAPI backend, backed by MongoDB, a local LLM (Ollama), and a
browser-side MediaPipe Virtual Try-On.

See `/architecture-review.md` (project root, delivered separately) for the full
system design. This README covers **setup and running the project only**.

---

## Requirements

| Tool | Version | Why |
|---|---|---|
| Node.js | 20.x LTS | Next.js frontend |
| Python | 3.11+ | FastAPI backend |
| MongoDB | 7.x (local or Atlas free tier) | Data storage |
| Ollama | latest | Local LLM runtime (installed in Phase 9) |
| Git | any recent | Version control |

You do **not** need Ollama or an LLM model to explore Phases 1–10 — the AI
Shopping Assistant works without it, using template replies. Voice chat uses
the browser's built-in speech APIs; no speech model or additional package is
required.

---

## Project Structure

```
eynak-online/
├── frontend/         Next.js 14 (App Router) + TypeScript + Tailwind
├── backend/          FastAPI + Python
└── README.md
```

---

## 1. Install dependencies

Open **two terminals** — one for frontend, one for backend.

**Terminal 1 — Frontend**
```bash
cd frontend
npm install
```

**Terminal 2 — Backend**
```bash
cd backend
python -m venv venv
venv\Scripts\activate        # Windows
pip install -r requirements.txt
```

---

## 2. Configure environment variables

**Frontend** — copy the template and adjust if needed:
```bash
cd frontend
copy .env.local.example .env.local     # Windows
```

**Backend** — copy the template and fill in secrets:
```bash
cd backend
copy .env.example .env                 # Windows
# cp .env.example .env                 # macOS/Linux
```

At minimum, set a real value for `JWT_SECRET_KEY` in `backend/.env` (any long
random string — do not commit this file).

For local development, the backend accepts both `http://localhost:3000` and
`http://127.0.0.1:3000` when `FRONTEND_ORIGIN` is set to either one. Browser
microphone permission is origin-specific, so allow it for the exact URL you
use to open the site.

Add your Cloudinary credentials to `backend/.env`:
```dotenv
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
CLOUDINARY_FOLDER=GlassifAI
```
The Cloudinary API secret stays on the backend; never put it in frontend
environment variables or commit it.

---

## 3. Start MongoDB

This project connects directly to a local MongoDB server —
`mongodb://localhost:27017` by default (see `MONGODB_URI` in `backend/.env`).

Start MongoDB the way you normally do (e.g. via the "MongoDB Server" Windows
service, or `mongod` directly). You can inspect the data at any time with
MongoDB Compass, pointed at `mongodb://localhost:27017`.

## 4. Seed sample data

Once MongoDB is running, populate it with sample products (needed for every
phase from here on):
```bash
cd backend
venv\Scripts\activate        # if not already active
python -m app.db.seed
```
This resets the `products` collection to the starter catalog each time.

To add the four virtual try-on demo frames without deleting or replacing
existing products, run this instead (or after the starter seed):
```bash
python -m app.db.seed_tryon_demo
```
This uploads the included images to Cloudinary and saves their secure URLs in
MongoDB: product photos go under `GlassifAI/product_image`, try-on PNGs under
`GlassifAI/tryon_image`, the logo mark under `GlassifAI/logo_image`, and the
homepage hero under `GlassifAI/extra_images`. Existing products are preserved;
the four included try-on demo products are added or updated.

In the admin product form, choose one or more product photos and (optionally)
a transparent PNG try-on image. The backend uploads each file to Cloudinary;
the product is saved with the returned Cloudinary URLs. JPEG, PNG, and WebP
product images up to 10 MB are supported.

To upload the supplied 3D eyewear collection and add each model as a product,
run this from `backend`:
```bash
python -m app.db.import_3d_products "C:\Users\DELL\Downloads\3D frames"
```
The importer uploads each `.glb` as a Cloudinary raw asset, saves its secure
URL to `tryon_model_url`, and creates or updates the matching product without
deleting other catalog items. Models larger than Cloudinary's 10 MB per-file
limit are optimized before upload; Node.js/npm is required for this step.
The default generated price is $89 and stock is 20; adjust either value in
Admin → Products after import. Product details load the Cloudinary-hosted 3D
model, and the same URL powers virtual try-on.

Use **Admin → Site Images** to replace the homepage hero or upload a logo.
Both are uploaded to their matching Cloudinary folders, and their URLs are
saved in MongoDB.

## Create your first admin account

There's no signup option for admin accounts on purpose — the register form
always creates a `customer`. To access `/admin`:

1. Register a normal account through the website (or via `POST /auth/register`).
2. Open MongoDB Compass, connect to `mongodb://localhost:27017`, open the
   `eynak_online` database, and the `users` collection.
3. Find your user document and change its `role` field from `"customer"`
   to `"admin"`.
4. Log out and log back in on the site (so your JWT reflects the new role),
   then visit `/admin`.

---

## 5. Set up the local AI model (optional but recommended)

The AI Shopping Assistant works without this step — product search, order
status, and return-policy questions all still work, using template replies
instead of LLM-phrased ones. Installing Ollama makes the replies sound
natural instead of templated.

1. Install Ollama: https://ollama.com/download
2. Pull a model that supports chat well on modest hardware:
   ```bash
   ollama pull llama3.1:8b
   ```
3. Make sure Ollama is running (it starts automatically on most installs;
   otherwise run `ollama serve`).
4. No further config needed — `backend/.env` already points at
   `http://localhost:11434` and `llama3.1:8b` by default. Change
   `OLLAMA_MODEL` if you pulled a different model.

**Note on how the assistant is built:** intent detection ("is this an order
status question, a return question, or a product search?") and Smart Search
filter extraction (colors, price, frame shape, etc. from a sentence like "I
want black glasses under $50") are handled with deterministic pattern
matching, not the LLM. Small local models are not reliable enough at
free-form tool selection to trust with that job. The LLM's only role is
turning already-correct, already-retrieved data into a natural sentence —
it never decides what data to show.

## 6. Run the backend

```bash
cd backend
venv\Scripts\activate        # if not already active
uvicorn app.main:app --reload --port 8000
```

Verify it's working: open `http://localhost:8000/health` — you should see
`{"status": "ok"}`.

Interactive API docs: `http://localhost:8000/docs`

---

## 7. Run the frontend

```bash
cd frontend
npm run dev
```

Open `http://localhost:3000`.

---

## Testing note: Virtual Try-On (Phase 11)

This is the first phase I genuinely could not fully test myself — it needs
a real browser with a real camera, which this development environment
doesn't have. Here's exactly what was and wasn't verified:

**Verified:**
- The glasses-placement math (`lib/faceTryOn.ts`) — position, scale, and
  rotation calculations — was unit-tested against constructed landmark data
  covering a level face, a tilted head, near/far distance scaling, and a
  missing-landmarks edge case. All passed.
- The whole page type-checks cleanly against MediaPipe's real TypeScript
  types (this caught one real bug — an implicitly-`any` variable — before
  it shipped).
- The page bundles and builds successfully in production (`npm run build`),
  including MediaPipe's WASM/model-loading code, which is often where
  bundler issues show up.

**Not verified — please test on your machine:**
- Actual camera permission prompts and both "denied" and "no camera found"
  error states
- Real-time tracking smoothness and visual alignment of the glasses overlay
  on an actual face
- Behavior with zero faces, and with two people in frame at once
- The mirrored video/canvas display (so the try-on feels like a mirror,
  not an inverted camera feed)

Test it at `http://localhost:3000/try-on`. Expect the glasses overlay to
look empty/missing at first — the seed data points at placeholder PNG
paths under `frontend/public/products/tryon/` that don't have real files
yet. Drop a transparent PNG there matching a product's `tryon_image_url`
to see the overlay actually render.

Camera access requires browser permission and a secure context (`localhost`
or HTTPS). On first use, the browser also downloads the MediaPipe runtime and
face model, so allow a moment for the model to load and keep an internet
connection available.

The **"Ask AI Stylist"** button on this same page (Phase 12) was tested
differently and more thoroughly than the camera itself: the face-shape
classification (`lib/faceShape.ts`) and the compatibility matrix
(`backend/app/services/stylist.py`) are both pure, deterministic functions
with no camera or LLM dependency, so I unit-tested them directly — 5
geometric face-shape cases and 11 compatibility-matrix/width-downgrade
assertions, all passing. The full `/stylist/analyze` endpoint was also
tested end-to-end through the genuine "no LLM running" fallback path,
including confirming the response never contains a fake accuracy
percentage (a hard requirement in the spec). What's *not* tested is
whether clicking the button while actually looking at a camera produces a
sensible-feeling result — that's inherently a "does this feel right"
judgment call for you to make.

## Architecture note: Voice features (Phases 13 and 16)

The original architecture review proposed a server-side local TTS engine
(Piper) for the AI Stylist's voice. I changed that during implementation,
and want to explain why rather than let it look like a shortcut.

**What's implemented instead:** the browser's built-in Web Speech APIs.
`speechSynthesis` reads AI Stylist explanations and voice-chat replies;
`SpeechRecognition` (or Chrome's prefixed `webkitSpeechRecognition`) turns
push-to-talk input into text for the existing Shopping Assistant endpoint.
On storefront pages, replies and product cards remain in the chat widget. On
Virtual Try-On, a compact animated stylist avatar replaces the chat popup;
tap the avatar once to start a hands-free listen/respond cycle.

**Why the change:** Piper requires installing a Python TTS package and
downloading a voice model file (tens of MB) before it works at all —
another piece of local infrastructure to set up, on top of Ollama. The Web
Speech API needs zero install, zero model download, and zero server
compute; it's built into every modern browser and costs nothing to run.
that's a better fit for "free-first, don't assume the person has anything
installed" than adding a second local AI service. Voice chat offers English
and Pakistani Urdu recognition/reply preferences. The backend uses the
selected reply language and handles common Urdu shopping keywords; English
text chat remains the default.

**Trade-off, stated plainly:** voice quality and which voices are available
depend on the visitor's OS and browser, rather than being identical for
everyone the way a server-rendered Piper voice would be. For an academic
demo this is a reasonable trade to make; if you'd rather have Piper's
consistency, that's a valid alternative, but it would need a server-side
speech endpoint and changes to both Stylist and chat playback.

Speech recognition support also varies by browser. Latest Chrome or Edge is
recommended; microphone access requires permission and a secure context
(`localhost` or HTTPS). Urdu speech playback requires an Urdu voice installed
on the device; if none is available, the reply remains visible as text.
Depending on the browser, speech recognition may use its online speech
service. This is push-to-talk, not a background wake-word listener.

**Testing note:** the shared TTS helper selects an installed voice matching
the chosen language when available. Actual microphone permission,
speech-recognition accuracy, and English/Urdu playback quality still need
checking on real devices and browsers, just like camera behavior in Phase 11.

## Note: Admin Dashboard design reference (Phase 14)

You shared a "Dealport" e-commerce admin UI kit (Dashboard, Order
Management, Customers, Add Product screens) as a reference. I used it for
**layout and structure only** — sidebar navigation, stat-card rows, table
layouts, status badges, the two-column Add Product form — and deliberately
did *not* carry over its green/white color theme. The admin dashboard uses
the same cream/ink/clay/olive palette and Fraunces/Manrope typography as
the rest of the storefront, so it reads as the same product rather than a
bolted-on template.

## Ports

| Service | Port |
|---|---|
| Frontend (Next.js) | 3000 |
| Backend (FastAPI) | 8000 |
| MongoDB | 27017 |

---

## Phase Status

- [x] **Phase 1 — Project setup**
- [x] **Phase 2 — Database design**
- [x] **Phase 3 — Authentication**
- [x] **Phase 4 — Product catalog**
- [x] **Phase 5 — Product details**
- [x] **Phase 6 — Wishlist & cart**
- [x] **Phase 7 — Checkout & orders**
- [x] **Phase 8 — Order tracking** (built into the order detail page)
- [x] **Reviews**
- [x] **Phase 9 — AI Shopping Assistant**
- [x] **Phase 10 — Smart Search** (built inside the chatbot's message handler, not a separate page, per spec)
- [x] **Phase 11 — 2D Virtual Try-On** (see testing note below — this one genuinely needs your hands on a real camera)
- [x] **Phase 12 — AI Stylist** (structured face/frame compatibility + LLM explanation; TTS/voice output is Phase 13)
- [x] **Phase 13 — Text-to-Speech** (see architecture note below — implemented differently than originally planned, on purpose)
- [x] **Phase 16 — Push-to-talk Shopping Assistant** (chat widget on storefront; animated voice avatar on Virtual Try-On)
- [x] **Phase 14 — Admin Dashboard** (Dashboard, Products CRUD, Orders, Customers, Analytics — see note below on the reference design)
- [x] **Phase 15 — UI/UX refinement & full testing** — see `CHECKLIST.md` for the complete requirement-by-requirement audit

## Known Limitations & Future Improvements

See `CHECKLIST.md` for the full requirement-by-requirement audit. Summary
of what's genuinely left open, rather than buried:

**Content, not code:**
- Four virtual try-on demo frames use the sample glasses image supplied for
  this project. The other starter products still point at placeholder image
  paths under `frontend/public/products/`.

**Deliberate scope decisions, documented as trade-offs, not oversights:**
- Stock is decremented on checkout without a database transaction (Mongo
  transactions need a replica set — extra infrastructure for an academic
  project). Fine for a single-user demo; under concurrent orders for the
  last unit of a product, a race condition is theoretically possible.
- The AI Assistant's intent detection and Smart Search filter extraction
  are deterministic (regex/keyword), not LLM-based — see the AI model
  setup section above for why. Makes the assistant reliable without a
  large model, and it's fully unit-tested.
- The chatbot has no multi-turn memory — each message is handled
  independently.
- Voice recognition and TTS depend on browser/device support and installed
  voices; Urdu free-form product search is limited to the deterministic
  keyword/filter patterns currently supported.
- The AI Stylist's face-shape classification is a simple, explainable
  geometric heuristic, not a trained model — matches the spec's
  requirement that this be presented as a style suggestion, not a precise
  measurement.
- TTS uses the browser's Web Speech API instead of the originally planned
  server-side Piper — see the architecture note above.
- No separate bulk-inventory screen in admin beyond the product edit form.

**Testing gaps that are about the environment, not the code:**
- Virtual Try-On and the AI Stylist's camera-dependent behavior (real-time
  tracking, visual alignment, permission flows) couldn't be tested here —
  no browser or camera in this environment. Everything testable without
  one (placement math, face-shape classification, compatibility logic) was
  tested. Please verify these two features yourself before considering
  them done.
- `npm run build` needs internet access to fetch Fraunces/Manrope from
  Google Fonts; it was verified to compile and build cleanly by
  temporarily swapping in system fonts in this sandboxed environment,
  then restoring the real fonts.

**Worth knowing about, not urgent:**
- `npm audit` flags several high/critical advisories against Next.js
  14.2.35 (the latest available 14.x patch) that are only fixed in
  Next 15/16. Not upgraded this late in the build, since a major-version
  jump risks breaking everything already tested. Fine for a local academic
  demo; worth addressing before any public deployment.

**Possible future enhancements** (none required by the spec):
- Multi-turn chatbot memory
- Bulk inventory management screen
- Password reset flow
- A trained face-shape model instead of the geometric heuristic, if
  higher accuracy is wanted later
