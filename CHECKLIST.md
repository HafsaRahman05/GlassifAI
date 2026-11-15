# Requirement Audit — Eynak Online

Cross-checked against the Final Project Specification and both master
prompts before this project is considered complete. "Tested" means an
automated test actually ran and passed (unit test or end-to-end smoke test
against a real request/response cycle) — not "the code looks right."
Where something could only be verified by build/type-check rather than a
running assertion, that's stated plainly rather than counted as tested.

## Customer Features

| Requirement | Implemented | Tested | Notes |
|---|---|---|---|
| Registration / Login | Yes | Yes | Full auth flow, incl. duplicate email, wrong password, protected routes |
| Home | Yes | Build-verified | New arrivals pulled live from the catalog |
| Shop (listing) | Yes | Yes | Filtering, sorting, pagination all tested against real queries |
| Product Details | Yes | Build-verified | Related products, gallery, stock state |
| Search | Yes | Yes | Both the Shop page's `search` param and Smart Search in chat |
| Filters | Yes | Yes | Category, frame shape, color, gender, price range |
| Wishlist | Yes | Yes | Add/remove/list, including empty state |
| Cart | Yes | Yes | Add/update/remove; cumulative stock-limit bug found and fixed during testing |
| Checkout | Yes | Yes | Empty-cart rejection, correct totals, stock decrement, cart clearing |
| Order Confirmation | Yes | Build-verified | Shown on the order detail page via a `?confirmed=1` banner |
| My Orders | Yes | Yes | List, ownership scoping (can't see others' orders) |
| Order Tracking | Yes | Yes | Visual timeline; forward-only status enforcement verified, incl. skip-ahead and backward-move rejection |
| Reviews | Yes | Yes | Duplicate-review prevention, rating recomputation verified with real math |
| Profile | Yes | Build-verified | Added during Phase 15 — was missing from the original 15-phase plan despite being in the spec; caught during this audit, not before |

## Admin Features

| Requirement | Implemented | Tested | Notes |
|---|---|---|---|
| Dashboard | Yes | Yes | Revenue, order count, customer count, low-stock count all verified against known seeded values |
| Product CRUD | Yes | Yes | Create/update/delete, admin-only enforcement tested (401/403) |
| Inventory | Partial | Yes (as part of product CRUD) | Stock is edited via the product form and shown with in-stock/low-stock/out-of-stock badges; there's no separate bulk-inventory screen — judged unnecessary scope for an academic project on top of product editing |
| Orders (admin) | Yes | Yes | Lists orders across *all* customers (unlike customer-facing `/orders`); status advancement tested |
| Customers | Yes | Yes | Per-customer order count/total spend verified correct; admin account itself correctly excluded |
| Analytics | Yes | Yes | 7-day revenue chart (Recharts) fed by the same tested `/admin/analytics/summary` data |

## AI Features

| Requirement | Implemented | Tested | Notes |
|---|---|---|---|
| AI Shopping Assistant (text-only) | Yes | Yes | 6 end-to-end scenarios, incl. genuine "LLM unavailable" fallback path (no Ollama running in this environment) |
| AI Agent + backend tools | Yes | Yes | All 6 tools from the spec implemented; agent never touches MongoDB directly, only through tools |
| LLM never invents data | Yes | Yes | Verified specifically: chatbot reports a real order's real status, not a guess, with no LLM running |
| Smart Search (inside chatbot, not a separate page) | Yes | Yes | 4 filter-extraction cases, incl. a no-false-positives check |
| Chatbot order tracking | Yes | Yes | Anonymous users are asked to log in rather than given data; logged-in users get their real order |
| 2D Virtual Try-On | Yes | Partial | Placement math unit-tested (4 geometric cases); camera permission flows, real-time tracking, and visual alignment on an actual face are not verified — no browser/camera in this environment |
| AI Stylist | Yes | Yes (logic) / Partial (feel) | Face-shape classification (5 cases) and compatibility matrix (11 cases) fully unit-tested; whether it "feels right" on a real face is untested, same as Try-On |
| No fake AI accuracy percentages | Yes | Yes | Explicitly asserted in a test — the Stylist's fallback text contains no NN percent pattern |
| TTS (Stylist only, not main chatbot) | Yes | Partial | Voice-selection fallback logic unit-tested (5 cases); actual audio playback untested. Architecture note: implemented via the browser's Web Speech API instead of the originally planned server-side Piper — reasoning documented in README |
| Main chatbot stays text-only | Yes | Yes | No voice input/output anywhere in ChatWidget |

## Non-Functional / Cross-Cutting

| Requirement | Implemented | Tested | Notes |
|---|---|---|---|
| English only, LTR | Yes | Yes | Automated scan of every .ts/.tsx/.py/.md file in the project for Arabic/Persian Unicode ranges — zero matches |
| Original logo/branding preserved | Yes | Visual review | "eynak onliine" wordmark and the glasses-icon mark recreated in Logo.tsx, kept exactly as in the source design, translated content around it |
| Admin dashboard uses site branding, not the reference kit's colors | Yes | Visual review | Reference kit (Dealport) used for layout/structure only, documented explicitly in README |
| JWT authentication | Yes | Yes | Token issuance, validation, expiry field present |
| Password hashing | Yes | Yes | bcrypt via passlib, verified round-trip |
| Protected routes | Yes | Yes | 401 without a token, verified on cart/orders/wishlist/etc. |
| Role-based authorization | Yes | Yes | 403 for non-admins on every /admin/* and admin-only product/order route |
| Backend input validation | Yes | Yes (implicitly, via 422s in tests) | Pydantic models on every request body |
| No hardcoded secrets | Yes | Visual review | .env/.env.example pattern throughout, .gitignore excludes real .env files |
| MongoDB schema (users/products/orders/reviews/wishlist + carts) | Yes | Yes | Indexes created on startup, verified via the unique-email constraint test |
| REST API structure | Yes | Yes | Matches the architecture review's proposed structure |
| Free-first AI | Yes | N/A | Local Ollama (optional, graceful fallback) + browser Web Speech API — no paid API calls anywhere in the codebase |
| Error handling (camera, AI unavailable, no face, etc.) | Yes | Partial | All error states from spec Section 17 are implemented with user-facing messages; the ones requiring a real browser/camera are untested (see Try-On/Stylist rows above) |
| Stock decrement without DB transactions | Yes (documented trade-off) | N/A | Mongo transactions need a replica set — extra infra for an academic project; documented as a known limitation, not hidden |

## Summary

Nothing in this table is marked "Implemented: Yes" without also being true.
Where testing is partial, it's because this development environment has no
browser or camera — not because the test was skipped out of convenience.
The Profile page gap is disclosed here specifically because it was found
during this audit, not before — which is what this audit step is for.
