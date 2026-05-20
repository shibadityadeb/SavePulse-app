# SavePulse — Emergency Blood Donation Management

Real-time platform connecting blood donors, receivers, hospitals, and blood banks.

## Tech Stack

| Layer | Tech |
|---|---|
| Frontend | React 18 + TypeScript + Tailwind CSS + Vite |
| State | Redux Toolkit |
| Maps | React-Leaflet (OpenStreetMap) |
| Real-time | Socket.io |
| Backend | Node.js + Express + TypeScript |
| Database | MongoDB + Mongoose |
| Auth | JWT (bcrypt hashing) |
| Notifications | Socket.io (FCM-ready) |

## Quick Start (Development)

### Prerequisites
- Node.js 18+
- MongoDB running locally (`mongod`)
- (Optional) Redis for caching

### 1. Backend
```bash
cd backend
cp .env.example .env   # edit if needed
npm install
npm run dev            # starts on :5000
```

### 2. Seed Demo Data
```bash
cd backend
npm run seed
```

### 3. Frontend
```bash
cd frontend
npm install
npm run dev            # starts on :3000
```

### Demo Credentials
| Role | Email | Password |
|---|---|---|
| Donor | donor1@savepulse.demo | demo1234 |
| Receiver | receiver1@savepulse.demo | demo1234 |
| Hospital | hospital1@savepulse.demo | demo1234 |
| Blood Bank Admin | bbadmin@savepulse.demo | demo1234 |

## Docker (Full Stack)
```bash
cp backend/.env.example backend/.env
docker-compose up -d
# Open http://localhost:3000
```

## API Reference

### Auth
```
POST /api/auth/register   — create account
POST /api/auth/login      — get JWT
GET  /api/auth/me         — current user
PATCH /api/auth/me        — update profile
```

### Donors
```
PATCH /api/donors/availability    — toggle ON/OFF (donor only)
GET   /api/donors/nearby?lat&lng  — available donors near coords
GET   /api/donors/history         — donation history
GET   /api/donors/leaderboard     — top donors
POST  /api/donors/record-donation — log donation (blood bank admin)
```

### Blood Requests
```
POST  /api/requests               — create emergency request
GET   /api/requests/my            — receiver's requests
GET   /api/requests/nearby?lat&lng — active requests near you
GET   /api/requests/:id           — request detail
PATCH /api/requests/:id/respond   — donor accept/decline
PATCH /api/requests/:id/cancel    — cancel request
```

### Blood Banks
```
GET   /api/blood-banks/nearby?lat&lng  — nearby banks
GET   /api/blood-banks/:id             — bank detail
POST  /api/blood-banks                 — create bank (admin)
PATCH /api/blood-banks/:id/inventory   — update stock
GET   /api/blood-banks/:id/dashboard   — admin dashboard
```

### Notifications
```
GET   /api/notifications         — get notifications
PATCH /api/notifications/read-all
PATCH /api/notifications/:id/read
DELETE /api/notifications/:id
```

## Phase 1 MVP Features ✅

- [x] JWT Authentication with 4 user types
- [x] Donor availability toggle with health questionnaire
- [x] 56-day donation eligibility check
- [x] Emergency blood request form with 4 urgency levels
- [x] Real-time Socket.io notifications
- [x] Auto-broadcast to matching donors (compatible blood types)
- [x] CRITICAL: rebroadcast every 2 min via cron
- [x] HIGH: rebroadcast every 5 min
- [x] Interactive map (OpenStreetMap) with donors, banks, requests
- [x] Blood bank inventory dashboard
- [x] In-request coordination chat
- [x] Badge system (First Donation, Regular Donor, Super Donor, Emergency Hero)
- [x] Donor leaderboard
- [x] Low inventory alerts (≤5 units)
- [x] Notification center with real-time updates
- [x] Geolocation-based filtering & radius control
- [x] Compatible blood type matching (e.g., O- can donate to all)
- [x] Docker Compose for full-stack deployment

## Phase 2 Roadmap

- [ ] Firebase FCM push notifications
- [ ] Twilio SMS for critical alerts
- [ ] Appointment scheduling system
- [ ] AI demand prediction
- [ ] Mobile (React Native)
- [ ] Government registry integration
- [ ] Advanced analytics dashboard
- [ ] Gamification leaderboards with points

## Project Structure

```
SavePulse/
├── backend/
│   └── src/
│       ├── models/         — Mongoose schemas
│       ├── routes/         — Express API routes
│       ├── services/       — notification + matching logic
│       ├── socket/         — Socket.io setup
│       ├── middleware/      — auth + validation
│       ├── config/         — DB + logger
│       └── scripts/seed.ts — demo data seeder
├── frontend/
│   └── src/
│       ├── pages/          — Route pages
│       ├── components/     — UI + layout components
│       ├── store/          — Redux slices
│       ├── services/       — API + Socket.io clients
│       ├── hooks/          — useGeolocation, useAppDispatch
│       ├── types/          — TypeScript interfaces
│       └── utils/          — helpers + constants
└── docker-compose.yml
```
