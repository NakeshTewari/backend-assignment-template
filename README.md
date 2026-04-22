# Waygood Study Abroad Platform — Backend Assignment

A study-abroad platform backend built with Node.js, Express, and MongoDB.  
All 6 required tasks completed.

---

## Setup Instructions

### Prerequisites
- Node.js v18+
- MongoDB running locally on port 27017

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd backend-assignment-template
```

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Configure environment
```bash
copy .env.example .env
```

Edit `backend/.env`:


### 4. Seed the database
```bash
npm run seed
```

### 5. Start the server
```bash
npm run dev
```

Server runs at: `http://localhost:4000`

### 6. Run tests
```bash
npm test
```

### 7. Frontend setup (optional)
```bash
cd frontend
npm install
npm run dev
```

---

## Sample Seed Credentials

| Email | Password | Role |
|-------|----------|------|
| aarav@example.com | Candidate123! | student |
| sara@example.com | Candidate123! | student |
| counselor@example.com | Candidate123! | counselor |

---

## API Endpoints

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | No | Register new user |
| POST | `/api/auth/login` | No | Login, returns JWT |
| GET | `/api/auth/me` | Yes | Get own profile |

### Universities
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/universities` | No | List with filters, pagination, sorting |
| GET | `/api/universities/popular` | No | Top 6 popular (cached) |

**Query params for `/api/universities`:**  
`country`, `partnerType`, `scholarshipAvailable`, `q` (search), `sortBy` (name/ranking/popular), `page`, `limit`

### Programs
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/programs` | No | List with filters, pagination, sorting |

**Query params:** `country`, `degreeLevel`, `field`, `intake`, `maxTuition`, `scholarshipAvailable`, `q`, `sortBy`, `page`, `limit`

### Recommendations
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/recommendations/:studentId` | No | Personalized program recommendations (cached) |

### Applications
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/applications` | No | List applications (filter by studentId, status) |
| POST | `/api/applications` | No | Create application |
| PATCH | `/api/applications/:id/status` | No | Update application status |

**POST `/api/applications` body:**
```json
{
  "studentId": "<id>",
  "programId": "<id>",
  "intake": "September"
}
```

**PATCH `/api/applications/:id/status` body:**
```json
{
  "status": "submitted",
  "note": "Optional note"
}
```

---

## Architecture Decisions

### Authentication
- JWT stateless auth with bcrypt password hashing (10 salt rounds)
- Token verified via `Authorization: Bearer <token>` header
- `requireAuth` middleware protects routes and attaches `req.user`

### Recommendation Engine
- Built entirely as a **MongoDB Aggregation Pipeline** — no JavaScript scoring
- Scoring weights:
  - Country match: **35 pts**
  - Field of study match: **30 pts**
  - Within budget: **20 pts**
  - Preferred intake available: **10 pts**
  - IELTS score meets requirement: **5 pts**
- All filtering, scoring, sorting, and limiting happens inside MongoDB
- Results cached per student to avoid repeated aggregation on the same data

- Invalid transitions return `400` with a clear error message
- Every status change appends an entry to the `timeline` array on the document
- Duplicate applications (same student + program + intake) blocked at DB level via unique compound index and return `409`

### Caching
- In-memory TTL cache (default 300s via `CACHE_TTL_SECONDS`)
- Redis-ready: swap `cacheService` implementation if `REDIS_URL` is provided
- Cached: `GET /api/universities/popular` and `GET /api/recommendations/:studentId`
- Cache keys: `popular-universities`, `recommendations:<studentId>`

---

## Indexing Strategy

| Collection | Index | Purpose |
|------------|-------|---------|
| Student | `email` (unique) | Fast login lookup |
| University | `country` | Country filter queries |
| University | `popularScore` | Popular sort |
| University | `name, country, city` (text) | Full-text search via `q` param |
| Program | `country, degreeLevel, field, tuitionFeeUsd` (compound) | Multi-filter discovery queries |
| Application | `student, program, intake` (unique compound) | Duplicate prevention |
| Application | `student` | Per-student application listing |
| Application | `status` | Status filter queries |

---

## Testing

12 tests across 2 suites — all passing.

### Auth tests (`auth.test.js`)
- ✅ Register new user returns 201 + token
- ✅ Duplicate email returns 409
- ✅ Missing fields returns 400
- ✅ Login returns 200 + token
- ✅ Wrong password returns 401
- ✅ `/me` with valid token returns profile
- ✅ `/me` with no token returns 401

### Application tests (`application.test.js`)
- ✅ Create application returns 201 with draft status
- ✅ Duplicate application returns 409
- ✅ Missing fields returns 400
- ✅ Valid status transition updates status + timeline
- ✅ Invalid status transition returns 400

---

## Assumptions

- A student can apply to the same program for different intakes (separate applications)
- Recommendations require at least one `targetCountry` set in the student profile
- IELTS score defaults to 0 if not set — programs with `minimumIelts: 0` will still match
- In-memory cache used instead of Redis since `REDIS_URL` is optional in the starter
- Role-based access (counselor vs student) is modelled in the schema but full route-level enforcement is not added — can be layered on top of `requireAuth`

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Runtime | Node.js + Express |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcryptjs |
| Testing | Jest + Supertest |
| Caching | In-memory TTL cache (Redis-ready) |
| Dev tooling | Nodemon |