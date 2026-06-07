# Prestige Club – User Matching API

A simplified user-matching backend built with **Node.js**, **Fastify**, and **PostgreSQL**.

---

## How to Run

### Prerequisites

- Node.js ≥ 18
- PostgreSQL ≥ 13

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

### 3. Create the database

```bash
psql -U postgres -c "CREATE DATABASE prestige_club;"
```

### 4. Run migrations

```bash
npm run migrate
```

### 5. Start the server

```bash
npm start          # production
npm run dev        # watch mode (Node 18+)
```

The API will be available at `http://localhost:3000`.

---

## API Endpoints

### `POST /users` – Create a user

**Request body:**

```json
{
  "name": "Alice",
  "age": 28,
  "city": "Tehran",
  "educationLevel": "master",
  "goals": ["fitness", "travel", "reading"],
  "score_selfGrowth": 85
}
```

Valid `educationLevel` values: `high_school`, `associate`, `bachelor`, `master`, `doctorate`, `other`.

**Response `201`:** the created user object.

---

### `GET /users` – List all users

**Response `200`:** array of user objects.

---

### `GET /users/:id/match` – Get top 3 matches

**Response `200`:**

```json
{
  "userId": "uuid",
  "matches": [
    {
      "user": { ... },
      "compatibilityScore": 76.5,
      "breakdown": {
        "city": 100,
        "age": 80,
        "goals": 66.67,
        "selfGrowth": 90
      }
    }
  ]
}
```

### `GET /health` – Health check

---

## Compatibility Score Logic

The total score **S** (0–100) is a weighted sum of four components:

```
S = 0.2·C + 0.2·A + 0.3·G + 0.3·Sg
```

| Component | Weight | Formula |
|---|---|---|
| **City (C)** | 20 % | `100` if cities match (case-insensitive), `0` otherwise |
| **Age (A)** | 20 % | `100 × max(0, 1 − |Δage| / 20)` — zero at ≥ 20-year gap |
| **Goals (G)** | 30 % | `100 × |Goals₁ ∩ Goals₂| / |Goals₁ ∪ Goals₂|` (Jaccard similarity) |
| **Self-growth (Sg)** | 30 % | `100 − |Δscore|` — direct score gap penalty |

**Why these weights?**  
Goals (30 %) and self-growth (30 %) are given higher weight because they represent deep personal alignment. City (20 %) matters for proximity. Age (20 %) allows for some generational gap while not being a dealbreaker.

**Why Jaccard for goals?**  
Jaccard penalises users who list many unrelated goals, not just those who share few. Two users who both list only `["travel"]` score 100 %; two users who each list 10 goals with 1 overlap score only 5 %.

---

## Database Schema

```sql
CREATE TYPE education_level AS ENUM (
  'high_school', 'associate', 'bachelor', 'master', 'doctorate', 'other'
);

CREATE TABLE users (
  id                UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  name              VARCHAR(255) NOT NULL,
  age               INTEGER      NOT NULL CHECK (age BETWEEN 18 AND 120),
  city              VARCHAR(255) NOT NULL,
  education_level   education_level NOT NULL,
  goals             TEXT[]       NOT NULL DEFAULT '{}',
  score_self_growth INTEGER      NOT NULL CHECK (score_self_growth BETWEEN 0 AND 100),
  created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

### Suggested Indexes

| Index | Reason |
|---|---|
| `idx_users_city` | Filters candidates by city in the matching query |
| `idx_users_score_self_growth` | Range scan for close self-growth scores |
| `idx_users_age` | Range scan for age-proximity pre-filtering |
| `idx_users_city_score` | Composite index for combined city + score filter at scale |

---

## Scaling to 1 M+ Users

At large scale, computing compatibility against every other user for each request becomes a bottleneck (O(N) per request). Here are the optimisations I would apply:

### 1. Pre-filter candidates in SQL before scoring in application code

Instead of fetching all users, filter in the query:

```sql
SELECT * FROM users
WHERE id != $1
  AND age BETWEEN $target_age - 15 AND $target_age + 15
  AND score_self_growth BETWEEN $target_score - 30 AND $target_score + 30
LIMIT 1000;
```

This reduces the candidate pool dramatically before the in-memory sort.

### 2. Persist pre-computed match scores

Add a `user_matches` table that stores the top-K matches for each user and is refreshed asynchronously (e.g. via a background job or event after a user updates their profile). Reads become an O(1) index lookup instead of O(N) computation.

### 3. Approximate Nearest Neighbour (ANN)

Encode users as feature vectors `[cityHash, age/120, score/100, goalEmbedding…]` and use a vector similarity index (pgvector, Milvus, Pinecone) for sub-linear ANN search.

### 4. Horizontal read scaling

Route `GET /users/:id/match` reads to read replicas; writes go to the primary. Add a connection pool (PgBouncer) in front of PostgreSQL.

### 5. Pagination

The current `GET /users` endpoint returns all rows. At scale, add `LIMIT` / `OFFSET` or keyset pagination.

---

## Where Would Caching Be Useful?

| Cache target | Strategy | TTL |
|---|---|---|
| `GET /users/:id/match` | Cache top-3 results per user in Redis after first computation | Invalidate on profile update |
| `GET /users` | Short-lived cache (5–30 s) for listing page | Fixed TTL |
| User profile reads inside the matching loop | In-memory LRU cache within a single request | Request-scoped |
| City lookup/validation | Static in-memory map | App startup |

A **write-through** strategy keeps cache and DB in sync: on `POST /users` or profile update, clear or update the affected user's match cache immediately.

---

## Project Structure

```
prestige-club/
├── migrations/
│   └── 001_create_users.sql     # Schema + indexes
├── scripts/
│   └── migrate.js               # Migration runner
├── src/
│   ├── config/
│   │   └── database.js          # pg Pool singleton
│   ├── controllers/
│   │   └── userController.js    # Request handlers
│   ├── routes/
│   │   └── users.js             # Route definitions + JSON Schema validation
│   ├── services/
│   │   └── matchingService.js   # Compatibility algorithm
│   └── app.js                   # Fastify setup + entry point
├── .env.example
├── package.json
└── README.md
```
