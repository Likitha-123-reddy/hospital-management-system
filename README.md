# Carewell Hospital Management System

A responsive hospital care portal with patient self-registration, pending doctor and receptionist applications, administrator approval, JWT authentication, and appointment request and scheduling workflows.

## Stack

- Frontend: React 18, Vite, React Router, Axios, Lucide, responsive CSS
- Backend: Node.js 20+, Express, Mongoose, MongoDB
- Security: bcrypt password hashing, signed JWTs, role and approval checks, Helmet, CORS allowlist, and rate-limited authentication endpoints

## Requirements

- Node.js 20.19 or newer and npm
- MongoDB Community running locally, MongoDB Atlas, or another MongoDB URI

## Run locally

1. Copy `backend/.env.example` to `backend/.env`. Set `MONGODB_URI`, a random `JWT_SECRET` of at least 32 characters, and a long random `ADMIN_BOOTSTRAP_KEY`. Keep `PORT=5001` and set `CLIENT_ORIGIN=http://localhost:5173` for local development.
2. Install and start the API:

   ```sh
   cd backend
   npm install
   npm run dev
   ```

   The API listens on `http://localhost:5001`; `GET /api/health` checks that the server is running. MongoDB must be reachable before the server starts.

3. In another terminal, copy `frontend/.env.example` to `frontend/.env` (change `VITE_API_URL` if the API runs elsewhere), then start the UI:

   ```sh
   cd frontend
   npm install
   npm run dev
   ```

   Open the Vite URL, normally `http://localhost:5173`.

## Administrator setup and staff approval

There is no public administrator signup. Create the first administrator once, using the bootstrap key configured in the backend environment:

```sh
curl -X POST http://localhost:5001/api/admin/bootstrap \
  -H 'Content-Type: application/json' \
  -H 'x-bootstrap-key: YOUR_ADMIN_BOOTSTRAP_KEY' \
  -d '{"name":"Hospital Admin","email":"admin@example.com","password":"use-a-unique-password-of-12-chars-or-more"}'
```

The bootstrap endpoint refuses requests without the configured key and refuses to create another admin once one exists. Sign in with `POST /api/admin/login` to receive a JWT. Use it as `Authorization: Bearer <token>` for `GET /api/admin/pending` and `PATCH /api/admin/users/:id/approval` with `{"status":"approved"}` or `{"status":"rejected"}`. Keep the bootstrap key secret and remove or rotate it after setup. The web app provides a review dashboard for an administrator session; create the admin session through the API/Postman first.

Patients can register and receive a session immediately. Doctor and receptionist registrations are stored as pending and cannot sign in or use protected APIs until an administrator approves them. Rejected staff applications cannot sign in.

## Main workflows

- Choose a role, register or sign in, and use the role-specific portal.
- Patients request future appointments, see only their own requests, and cancel only their own requests that have not been confirmed.
- Doctors see and manage only appointments explicitly assigned to them. New and existing appointments stay unassigned until a receptionist selects an active, approved doctor.
- Receptionists can review the appointment queue, assign or clear doctor assignments, and manage appointment status.
- The administrator reviews and approves or declines pending staff accounts.
- Sign out removes the JWT and user session from browser storage. Expired or invalid sessions are rejected by the API and cleared in the UI.

## API overview

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Health check |
| POST | `/api/auth/register` | Public | Register patient, doctor, or receptionist |
| POST | `/api/auth/login` | Public | Sign in as a selected non-admin role |
| GET | `/api/auth/me` | Signed in | Read current account |
| POST | `/api/admin/bootstrap` | Bootstrap key | Create first administrator once |
| POST | `/api/admin/login` | Public | Administrator sign-in |
| GET | `/api/admin/pending` | Admin | List pending staff applications |
| PATCH | `/api/admin/users/:id/approval` | Admin | Approve or decline a pending application |
| GET | `/api/users/dashboard` | Signed in | Role-aware dashboard summary |
| GET | `/api/users/patient` | Patient | Patient-only API example |
| GET | `/api/users/doctor` | Approved doctor | Doctor-only API example |
| GET | `/api/users/receptionist` | Approved receptionist | Receptionist-only API example |
| GET | `/api/appointments` | Patient, approved doctor, or approved receptionist | Patients see their own requests; doctors see only assigned appointments; receptionists see the management queue |
| GET | `/api/appointments/doctors` | Approved receptionist | List active, approved doctors for explicit assignment |
| POST | `/api/appointments` | Patient | Request an appointment |
| PATCH | `/api/appointments/:id/assignment` | Approved receptionist | Assign or clear an appointment's doctor |
| PATCH | `/api/appointments/:id` | Patient or approved staff | Cancel own pending request, or update a visit they may manage |

All protected routes use `Authorization: Bearer <JWT>`. `postman/HMS-API-Collection.json` includes example requests and token variables.

## Security and deployment notes

- Never commit `.env` files. Keep the JWT and bootstrap keys private; use distinct, random values in production.
- Passwords are hashed with bcrypt cost 12 and excluded from normal user queries and JSON responses.
- Do not put sensitive clinical information in the appointment reason field. This starter does not implement a medical record system, clinical data retention controls, email delivery, password recovery, or OTP. Add those with appropriate operational and legal safeguards before using it with real patient data.
- JWTs expire according to `JWT_EXPIRES_IN` (default `1d`). For production, serve over HTTPS, use a production MongoDB deployment with access controls and backups, set exact trusted origins in `CLIENT_ORIGIN`, and rotate credentials.
- Role protections are enforced on the server as well as in React. A user cannot gain staff access by changing client state.
- OTP is not required by the implemented sign-in flow; staff approval is the additional gate for staff accounts.

## Build and verify

```sh
cd frontend && npm run build
```

Backend API integration requires a reachable MongoDB instance and configured environment. Start backend and frontend as above, then exercise registration, role-matched sign-in, pending staff rejection/approval, role access controls, appointment request and cancellation, staff confirmation, and sign-out. A Postman collection is provided for API checks.
