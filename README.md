# 🤖 AI Agent Based Tourist Chat Assistant System

A full-stack MERN application with a chat-based tourist assistant powered by keyword-based NLP (no external AI APIs required). Optionally supercharged with Google Gemini AI.

---

## 📁 Project Structure

```
Ai-agent--main/
├── backend/
│   ├── middleware/
│   │   └── auth.js                  # JWT authentication middleware
│   ├── models/
│   │   ├── User.js                  # User schema (admin/traveler)
│   │   ├── Destination.js           # Tourist destination schema
│   │   ├── Booking.js               # Trip booking schema
│   │   ├── TripPlan.js              # Trip packages schema
│   │   ├── Payment.js               # ✅ NEW — Payment records
│   │   ├── Review.js                # ✅ NEW — User reviews & ratings
│   │   └── Memory.js                # ✅ NEW — Conversation memory
│   ├── routes/
│   │   ├── auth.js                  # Register, Login, /me
│   │   ├── destinations.js          # CRUD for destinations
│   │   ├── bookings.js              # Create, view, update bookings
│   │   ├── tripPlans.js             # CRUD for trip packages
│   │   ├── chat.js                  # ✅ ENHANCED — Keyword NLP + Gemini
│   │   ├── payments.js              # ✅ NEW — Simulated payment processing
│   │   ├── reviews.js               # ✅ NEW — Submit & fetch reviews
│   │   └── memory.js                # ✅ NEW — Session memory API
│   ├── server.js                    # Express app entry point
│   ├── seed.js                      # ✅ ENHANCED — Seeds DB with admin + data
│   ├── .env.example                 # Environment variable template
│   └── package.json
│
└── frontend/
    └── src/
        ├── components/
        │   ├── Chatbot.jsx           # ✅ ENHANCED — Memory, itinerary, payment API
        │   ├── TripTable.jsx         # Trip packages with Add to Cart
        │   ├── CartPage.jsx          # Shopping cart
        │   ├── LoginRegister.jsx     # User auth
        │   ├── TravelerDashboard.jsx # My bookings
        │   ├── AdminLogin.jsx        # Admin login
        │   ├── AdminDashboard.jsx    # Admin layout
        │   ├── AdminDestinations.jsx # Manage destinations
        │   ├── AdminTripPlans.jsx    # Manage trip packages
        │   └── AdminBookings.jsx     # Manage bookings
        └── App.jsx
```

---

## 🚀 Setup & Run

### 1. Prerequisites
- Node.js v18+
- MongoDB (local or Atlas)

### 2. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
# Edit .env: set MONGO_URI and JWT_SECRET
npm run dev   # or: node server.js
```

### 3. Seed the Database

```bash
cd backend
node seed.js
```

This creates:
- **Admin account**: `username: admin` / `password: admin123`
- 9 destinations (beaches, mountains, historical)
- 8 trip packages

### 4. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login (returns JWT) |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/destinations` | List all destinations |
| POST | `/api/destinations` | Add destination (admin) |
| PUT | `/api/destinations/:id` | Update destination (admin) |
| DELETE | `/api/destinations/:id` | Delete destination (admin) |
| POST | `/api/chat` | Send chat message |
| GET | `/api/bookings/my` | My bookings |
| GET | `/api/bookings` | All bookings (admin) |
| POST | `/api/bookings` | Create booking |
| PUT | `/api/bookings/:id/complete` | Save transport/stay/food/payment |
| PUT | `/api/bookings/:id/status` | Update status (admin) |
| **POST** | **`/api/payments`** | **Process simulated payment** |
| **GET** | **`/api/payments/booking/:id`** | **Get payment for booking** |
| **POST** | **`/api/reviews`** | **Submit a review** |
| **GET** | **`/api/reviews/destination/:id`** | **Reviews for a destination** |
| **GET** | **`/api/memory/:sessionId`** | **Get user preferences/history** |
| **POST** | **`/api/memory/:sessionId`** | **Save preferences/history** |
| GET | `/api/tripplans` | List trip packages |
| POST | `/api/tripplans` | Add package (admin) |

---

## 🧠 Features Implemented

### ✅ Core Features
1. **Keyword-based Chatbot** — No external AI APIs required
2. **Intent Detection** — Greeting, recommendation, booking, itinerary, trips, bye
3. **Personalized Recommendations** — Filter by budget, days, interests
4. **Itinerary Generation** — Day-wise plan based on destination category
5. **Booking System** — Transport, hotel, food selection via chat
6. **Simulated Payment** — 90% success rate simulation, transaction IDs
7. **Review System** — Star rating + comment, saved to MongoDB
8. **Conversation Memory** — Budget, days, interests stored in MongoDB
9. **Admin Panel** — Manage destinations, bookings, trip packages

### ✅ MongoDB Models
- `User` — Auth + roles
- `Destination` — Tourist places (beach/mountain/historical)
- `Booking` — Full trip booking with transport/stay/food/payment/review
- `TripPlan` — Pre-made packages
- `Payment` — Payment records with transaction IDs
- `Review` — Ratings and feedback
- `Memory` — Session-based conversation memory + preferences

### ✅ Optional: Google Gemini AI
Add `GEMINI_API_KEY=your_key` to `.env` for AI-powered global recommendations.
Without it, the system works perfectly with keyword-based NLP.

---

## 🔑 Admin Access
- URL: `http://localhost:5173/admin`
- Username: `admin`
- Password: `admin123`
