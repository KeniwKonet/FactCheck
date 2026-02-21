# FACTCHECK.COM

**Fight misinformation. Verify before you share.**

A production-ready misinformation verification platform with heuristic analysis, domain intelligence, AI-assisted reasoning, and a full admin moderation system.

---

## System Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                         FACTCHECK.COM                                │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────┐     ┌───────────────────────────────────────────┐  │
│  │   Next.js     │────▶│          NestJS API (port 4000)          │  │
│  │   Frontend    │     │                                           │  │
│  │  (port 3000)  │     │  ┌─────────────┐  ┌──────────────────┐  │  │
│  │               │     │  │ Verification │  │  Admin Module    │  │  │
│  │  • Homepage   │     │  │   Engine     │  │  • JWT Auth      │  │  │
│  │  • /check     │     │  │             │  │  • CRUD          │  │  │
│  │  • /results   │     │  │  Orchestrates│  │  • Audit Logs    │  │  │
│  │  • /submit    │     │  │  all modules │  │  • Moderation    │  │  │
│  │  • /about     │     │  └──────┬──────┘  └──────────────────┘  │  │
│  │  • /admin     │     │         │                                │  │
│  └──────────────┘     │    ┌────┴────┬──────────┬────────────┐   │  │
│                        │    ▼         ▼          ▼            ▼   │  │
│                        │ ┌────────┐┌────────┐┌────────┐┌────────┐│  │
│                        │ │Heurist-││Domain  ││ AI     ││Submis- ││  │
│                        │ │ic Svc  ││Intel   ││Reason- ││sion    ││  │
│                        │ │        ││Service ││ing Svc ││Service ││  │
│                        │ │•Clickb ││•Trust  ││•Claude ││•CAPTCHA││  │
│                        │ │•Caps   ││•HTTPS  ││•Summary││•Rate   ││  │
│                        │ │•Urgency││•Imprsn ││•Plausi-││ Limit  ││  │
│                        │ │•Conspir││•TLD    ││ bility ││•Sanitiz││  │
│                        │ │•Health ││•DB     ││•Fallbck││        ││  │
│                        │ └────────┘└────────┘└────────┘└────────┘│  │
│                        └───────────┬──────────┬──────────────────┘  │
│                                    │          │                      │
│                        ┌───────────▼──┐ ┌─────▼────────┐            │
│                        │  PostgreSQL   │ │    Redis      │            │
│                        │  (Prisma ORM) │ │  Cache+Queue  │            │
│                        │               │ │               │            │
│                        │  • fact_checks│ │  • Result     │            │
│                        │  • domains    │ │    cache      │            │
│                        │  • submissions│ │  • Rate limit │            │
│                        │  • admin_users│ │  • BullMQ     │            │
│                        │  • flags      │ │    jobs       │            │
│                        │  • sources    │ │               │            │
│                        │  • audit_logs │ └───────────────┘            │
│                        │  • analytics  │                              │
│                        └──────────────┘                              │
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐    │
│  │                    BullMQ Worker                              │    │
│  │  • Analytics event processing                                 │    │
│  │  • Deep verification background jobs                          │    │
│  └──────────────────────────────────────────────────────────────┘    │
└──────────────────────────────────────────────────────────────────────┘
```

## Verification Algorithm

```
INPUT (claim/headline/URL)
    │
    ▼
┌─── SANITIZE INPUT ────────────────────────────┐
│   Strip HTML, limit length, validate           │
└────────────────────┬──────────────────────────┘
                     │
    ┌────────────────┼────────────────┐
    ▼                ▼                ▼
┌────────┐    ┌────────────┐    ┌──────────┐
│HEURISTIC│    │  DOMAIN    │    │    AI    │
│ANALYSIS │    │INTELLIGENCE│    │ REASONING│
│(weight: │    │ (weight:   │    │(weight:  │
│  0.35)  │    │   0.30)    │    │  0.35)   │
├─────────┤    ├────────────┤    ├──────────┤
│Clickbait│    │Trust score │    │Plausibil-│
│Context  │    │HTTPS check │    │ity score │
│Conspir. │    │Impersonatn │    │Summary   │
│Health   │    │TLD check   │    │Inconsist.│
│Urgency  │    │DB lookup   │    │Explantn  │
└────┬────┘    └─────┬──────┘    └────┬─────┘
     │               │               │
     └───────────────┼───────────────┘
                     ▼
        ┌─── WEIGHTED VERDICT ───────────────┐
        │                                     │
        │  risk = heuristic×0.35              │
        │       + domain_distrust×0.30        │
        │       + ai_implausibility×0.35      │
        │                                     │
        │  risk ≥ 65 ──────▶ FALSE            │
        │  risk ≥ 40 ──────▶ MISLEADING       │
        │  risk < 20 & trust ≥ 80 ──▶ TRUE   │
        │  satire detected ──▶ SATIRE         │
        │  else ───────────▶ UNVERIFIED       │
        └─────────────────────────────────────┘
                     │
                     ▼
            Store in PostgreSQL
            Cache in Redis (15 min)
            Track analytics event
            Return structured response
```

## Project Structure

```
factcheck/
├── docker-compose.yml
├── .env.example
├── package.json
│
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   ├── nest-cli.json
│   ├── prisma/
│   │   ├── schema.prisma          # Full DB schema (8 tables)
│   │   └── seed.ts                # Seed data
│   └── src/
│       ├── main.ts                # NestJS entry + Swagger
│       ├── app.module.ts          # Root module
│       ├── worker.ts              # BullMQ worker
│       ├── common/
│       │   ├── prisma.module.ts
│       │   ├── prisma.service.ts
│       │   ├── redis.module.ts
│       │   └── redis.service.ts
│       └── modules/
│           ├── verification/      # Core verification engine
│           │   ├── verification.module.ts
│           │   ├── verification.controller.ts
│           │   ├── verification.service.ts
│           │   ├── verification.processor.ts
│           │   └── verification.dto.ts
│           ├── heuristic/         # Deterministic checks
│           │   ├── heuristic.module.ts
│           │   └── heuristic.service.ts
│           ├── domain/            # Domain intelligence
│           │   ├── domain.module.ts
│           │   └── domain.service.ts
│           ├── ai/                # AI reasoning (Claude)
│           │   ├── ai.module.ts
│           │   └── ai.service.ts
│           ├── submission/        # Public submissions
│           │   ├── submission.module.ts
│           │   ├── submission.controller.ts
│           │   ├── submission.service.ts
│           │   └── submission.dto.ts
│           ├── admin/             # Admin dashboard
│           │   ├── admin.module.ts
│           │   ├── admin.controller.ts
│           │   ├── admin.service.ts
│           │   ├── admin.dto.ts
│           │   ├── jwt.strategy.ts
│           │   └── jwt-auth.guard.ts
│           └── analytics/         # Event tracking
│               ├── analytics.module.ts
│               ├── analytics.controller.ts
│               └── analytics.service.ts
│
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── tsconfig.json
    ├── tailwind.config.js
    ├── next.config.js
    └── src/
        ├── app/
        │   ├── layout.tsx          # Root layout + SEO
        │   ├── globals.css         # Tailwind + custom
        │   ├── page.tsx            # Homepage
        │   ├── check/page.tsx      # Verify claim
        │   ├── results/[id]/page.tsx # Result page
        │   ├── submit/page.tsx     # Submit claim
        │   ├── about/page.tsx      # Methodology
        │   └── admin/page.tsx      # Admin dashboard
        ├── components/
        │   ├── Nav.tsx
        │   ├── Footer.tsx
        │   ├── VerdictBadge.tsx
        │   └── ConfidenceMeter.tsx
        └── lib/
            ├── api.ts              # Typed API client
            ├── store.ts            # Zustand global state
            ├── schemas.ts          # Zod validation
            └── seo.ts              # Schema.org markup
```

## Database Schema

| Table | Purpose | Key Fields |
|---|---|---|
| `fact_checks` | All verification results | verdict, confidence, scores, explanation, flags, slug |
| `domain_profiles` | Cached domain analysis | hostname, trustScore, isKnownTrusted/Fake, impersonates |
| `flags` | Risk flags per fact-check | type (enum), description, severity |
| `sources` | Evidence sources | url, name, credibilityScore |
| `submissions` | Public submissions | claim, status, priority, assignedTo |
| `admin_users` | Admin accounts | email, passwordHash, role (REVIEWER/EDITOR/SUPER_ADMIN) |
| `audit_logs` | All admin actions | action, entityType/Id, oldValue, newValue, adminId |
| `analytics_events` | Usage tracking | event, factCheckId, ipHash, metadata |

## API Endpoints

### Verification
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/verify` | Verify a claim (rate limited: 10/min) |
| `GET` | `/api/verify/featured` | Get featured fact-checks |
| `GET` | `/api/verify/recent` | Paginated recent checks |
| `GET` | `/api/verify/:id` | Get by ID |
| `GET` | `/api/verify/slug/:slug` | Get by SEO slug |

### Submissions
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/submissions` | Submit claim (rate limited: 5/hr) |
| `GET` | `/api/submissions/stats` | Submission statistics |

### Admin (JWT Protected)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/admin/login` | Authenticate |
| `GET` | `/api/admin/dashboard` | Dashboard stats |
| `GET` | `/api/admin/submissions` | List submissions |
| `PUT` | `/api/admin/submissions/:id` | Approve/reject |
| `PUT` | `/api/admin/factchecks/:id/verdict` | Override verdict |
| `PATCH` | `/api/admin/factchecks/:id/featured` | Toggle featured |
| `GET` | `/api/admin/domains/flagged` | Flagged domains |
| `GET` | `/api/admin/audit-log` | Audit trail |

### Analytics
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/analytics/track` | Track event |
| `POST` | `/api/analytics/share` | Track share |
| `GET` | `/api/analytics/overview` | Analytics overview |

## Quick Start

### 1. Clone & Configure
```bash
cp .env.example .env
# Edit .env with your values (especially ANTHROPIC_API_KEY)
```

### 2. Docker (Recommended)
```bash
docker compose up -d
# API at http://localhost:4000
# Frontend at http://localhost:3000
# Swagger docs at http://localhost:4000/api/docs
```

### 3. Local Development
```bash
# Terminal 1: Start infrastructure
docker compose up postgres redis -d

# Terminal 2: Backend
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run start:dev

# Terminal 3: Frontend
cd frontend
npm install
npm run dev
```

### 4. Default Admin Login
- **Email:** admin@factcheck.com
- **Password:** Admin!2025Secure

## Security Features

- **Rate Limiting:** 30 req/min global, 10/min for verification, 5/hr for submissions
- **JWT Authentication:** Admin routes protected with Passport + JWT
- **Input Sanitization:** All user input stripped of HTML via sanitize-html
- **CAPTCHA:** reCAPTCHA integration on submission form
- **Audit Logging:** Every admin action logged with old/new values
- **Helmet:** Security headers via helmet middleware
- **CORS:** Configurable origin whitelist
- **IP Hashing:** Analytics IPs are SHA-256 hashed for privacy

## Deployment Strategy

### Production (Recommended)
- **Frontend:** Vercel (automatic from Git, zero-config Next.js)
- **Backend:** Railway / Render / AWS ECS (Docker)
- **Database:** Neon / Supabase / AWS RDS (managed PostgreSQL)
- **Redis:** Upstash / Redis Cloud (managed Redis)
- **Worker:** Same Docker image, different CMD

### Environment Variables for Production
```
DATABASE_URL=postgresql://...
REDIS_HOST=...
REDIS_PASSWORD=...
JWT_SECRET=<strong-random-string>
ANTHROPIC_API_KEY=sk-ant-...
CORS_ORIGINS=https://factcheck.com
RECAPTCHA_SECRET_KEY=...
```

## Disclaimer

⚖️ FACTCHECK.COM is a heuristic-based verification aid, not legal or professional advice. Verdicts are generated through algorithmic analysis and should be used as one input in your own assessment of information credibility.
