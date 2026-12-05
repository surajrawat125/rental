# RentMate — Student Rental Sharing Platform

RentMate is a peer-to-peer student rental sharing platform designed to make essential items (laptops, smartphones, bicycles, cameras, textbooks, and lab gear) affordable and accessible within a verified student ecosystem.

## Tech Stack
- **Frontend:** React.js, Bootstrap 5, Bootstrap Icons, HTML5, CSS3, JavaScript (Vite)
- **Backend:** Python, Flask, SQLAlchemy, Flask-CORS
- **Database:** SQLite (zero-config local default) or MySQL 8+ (via `DATABASE_URL` and `backend/schema.sql`)

## Key Features
1. **Student Registration & Login:** Duplicate checks on email, mobile number, and Student ID.
2. **Student Verification & Security:** OTP mobile verification, email verification, and admin-approved Student ID review. Unverified accounts are blocked from listing or renting.
3. **Item Listing & Search:** Category filtering, keyword search, availability/condition/price filters, sorting, and image uploads.
4. **Rental Requests & Digital Agreements:** Date-overlap prevention, automatic rental & deposit calculations, and signed Digital Rental Agreements.
5. **Owner Management & Condition Tracking:** Pre-rental handover notes, post-rental return inspection, and automatic security deposit release/deduction.
6. **Student Messaging:** Built-in renter–owner communication threads.
7. **Rental History, Transactions & Reminders:** Complete rental history, transaction ledger, and automatic due/overdue return reminders.
8. **Two-Way Reviews, Disputes & Reports:** Mutual rating system, damage/lost/unreturned disputes, and user/listing reporting.
9. **Admin Management Console:** System monitoring KPIs, student verification queue, user suspension/activation, item moderation, dispute resolution, report handling, and category CRUD.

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
