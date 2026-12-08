# RentMate - Student Rental Sharing Platform

RentMate - Student Rental Sharing Platform is a peer-to-peer student rental sharing platform designed to make essential items (laptops, smartphones, bicycles, cameras, textbooks, and lab gear) affordable and accessible within a verified student ecosystem.

## Tech Stack
- **Frontend:** React.js, Bootstrap 5, Bootstrap Icons, HTML5, CSS3, JavaScript (Vite)
- **Backend:** Python, Flask, SQLAlchemy, Flask-CORS
- **Database:** SQLite (zero-config local default) or MySQL 8+ (via `DATABASE_URL` and `backend/schema.sql`)

## Key Features
1. **Student Registration, Login & Forgot Password:** Duplicate checks on email, mobile number, Aadhaar, and Student ID, plus OTP-based password reset shown directly in simulated SMS/Gmail cards.
2. **Aadhaar Card Authentication & Student Verification:** Mobile SMS OTP, Gmail/Email code verification, 12-digit Aadhaar Card + OTP authentication (masked + SHA-256 hashed), and admin-approved Student ID review.
3. **Admin Listing Approval & Search:** Newly listed items await Admin confirmation/approval before appearing in marketplace search; includes category, keyword, availability, condition, price filters, and sorting.
4. **Rental Requests, Booking & Cancellation:** Date-overlap prevention, automatic rental & deposit calculations, signed Digital Rental Agreements, and booking cancellation.
5. **User Profile Management:** Edit profile details, change password, and track verification progress.
6. **Owner Management & Condition Tracking:** Pre-rental handover notes, post-rental return inspection, and automatic security deposit release/deduction.
7. **Student Messaging, Reviews, Reminders & Disputes:** Renter–owner chat, two-way ratings, return reminders, and dispute/report handling.
8. **Separate Admin Portal & Visualizations:** Dedicated Admin Console with SVG/bar visualizations, listing approval queue, full user & Aadhaar detail inspection, dispute resolution, and category CRUD.

## Running Locally

### 1. Backend (Flask API on `http://127.0.0.1:5000`)
```powershell
cd e:\PAR
.\.venv\Scripts\python.exe backend\app.py
```

### 2. Frontend (React + Vite on `http://localhost:5173`)
```powershell
cd e:\PAR\frontend
npm run dev
```

Or build the frontend once and let Flask serve both the API and built UI on `http://127.0.0.1:5000`:
```powershell
cd e:\PAR\frontend
npm run build
cd e:\PAR
.\.venv\Scripts\python.exe backend\app.py
```

## Optional MySQL Setup
1. Import `backend/schema.sql` into MySQL.
2. Set `DATABASE_URL`:
   ```powershell
   $env:DATABASE_URL="mysql+pymysql://user:password@localhost:3306/rentmate"
   ```

## Demo Accounts (Seeded Automatically)
- **Verified Student:** `aarav@student.local` / `Student@123`
- **Verified Student:** `priya@student.local` / `Student@123`
- **Pending Verification Student:** `sneha@student.local` / `Student@123`
- **Platform Admin:** `admin@rentmate.local` / `Admin@123`

## Running Tests
```powershell
cd e:\PAR
.\.venv\Scripts\pytest.exe backend\tests -v
```
