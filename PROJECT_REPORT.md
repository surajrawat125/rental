# PROJECT REPORT ON
# "RentMate - Student Rental Sharing Platform"

**Live Deployment:** https://rentmate-rental.vercel.app  
**Source Repository:** https://github.com/surajrawat125/rental  
**Academic Year:** 2026–2027  

---

## 1. ABSTRACT

**RentMate - Student Rental Sharing Platform** is a full-stack, student-focused peer-to-peer rental sharing web application designed to enable affordable, secure short-term access to essential items such as laptops, smartphones, bicycles, cameras, textbooks, and lab gear. By combining multi-layer identity verification (Mobile SMS OTP, Gmail/Email verification, **12-digit Aadhaar Card + OTP authentication** with masked storage and SHA-256 duplicate protection, and Admin-reviewed Student ID verification), **Admin listing approval confirmation**, signed **Digital Rental Agreements**, escrow security deposit tracking, pre- and post-rental condition logging, two-way reviews, built-in student messaging, and dispute resolution, RentMate fosters trust, lowers costs, and promotes sustainable resource sharing among students. The platform provides separate **Student** and **Admin** portals, complete with on-screen SMS/Gmail OTP delivery previews, password recovery, user profile management, data visualizations, and responsive desktop and mobile support.

---

## 2. INTRODUCTION

Students frequently need specialized equipment—such as laptops for hackathons, DSLR cameras for events, bicycles for commuting, graphing calculators, or semester textbooks—for short durations. Purchasing these items outright is expensive for temporary needs, while many fellow students own similar items that sit unused.

**RentMate - Student Rental Sharing Platform** bridges this gap by offering a structured, verified marketplace where students can list underutilized items and borrow needed gear for specific date ranges. Unlike informal social media or messaging groups, RentMate enforces strict user authentication (including Aadhaar Card OTP and Student ID checks), requires Administrator confirmation before newly listed items go live, records digital agreements and security deposits, tracks handover and return condition notes, sends automatic return reminders, and maintains a transparent audit trail of every rental and transaction.

---

## 3. OBJECTIVES

1. To build a dedicated, mobile-responsive peer-to-peer rental sharing platform exclusively for students.
2. To enable verified students to monetize unused items safely while giving peers affordable short-term access.
3. To enforce multi-factor identity trust through Mobile SMS OTP, Gmail/Email verification, **Aadhaar Card + OTP authentication**, and Admin-approved Student ID checks.
4. To require **Admin approval confirmation** for newly submitted rental listings before they become publicly visible and bookable.
5. To prevent booking conflicts and informal disputes using date-overlap validation, **Digital Rental Agreements**, security deposit escrow records, and handover/return condition logs.
6. To provide built-in student-to-student communication, two-way ratings, automatic return reminders, password recovery, and profile management.
7. To provide a separate **Admin Portal** featuring full user & Aadhaar detail inspection, listing approvals, dispute/report resolution, category management, and interactive dashboard visualizations.

---

## 4. EXISTING SYSTEM VS PROPOSED SYSTEM

### Existing System (Informal Sharing)
- Borrowing informally from friends and classmates without written terms.
- Expensive local rental shops not tailored to student budgets or schedules.
- Unstructured social media and WhatsApp groups with no search, availability tracking, or identity checks.
- No verification, security deposit protection, condition tracking, or dispute resolution.

### Proposed & Implemented System (RentMate)
- **Multi-Layer Identity & Aadhaar Verification:** Mobile SMS OTP, Gmail/Email code, 12-digit Aadhaar Card + OTP authentication (masked + SHA-256 hashed), and Admin-approved Student ID.
- **On-Screen SMS & Gmail OTP Delivery Cards:** Simulated SMS and Gmail inbox cards render verification and password-reset OTPs directly in the interface for immediate verification.
- **Admin Listing Confirmation:** Newly added rental listings remain in `pending` status until confirmed and approved by an administrator.
- **Search, Filter & Browse:** Keyword search, category pills, availability, condition, max price filter, and sorting (newest, price low-to-high, price high-to-low, top rated).
- **Online Booking, Cancellation & Digital Rental Agreements:** Automatic day/cost/deposit calculation, date-overlap prevention, unique agreement codes (`RM-AGR-...`), digital consent, and booking cancellation.
- **Security Deposit Escrow & Transaction Ledger:** Tracks `rental_payment`, `deposit_hold`, `deposit_refund`, and `damage_deduction` records.
- **Pre & Post-Rental Condition Recording:** Owners record handover condition before activating a rental and return condition upon completion.
- **Automatic Return Reminders:** Dynamic notifications alert renters when rentals are due tomorrow, due today, or overdue.
- **Two-Way Ratings, Messaging & Disputes:** Built-in chat threads, mutual `renter_to_item` and `owner_to_renter` reviews, plus damage/lost/unreturned dispute handling.
- **Separate Student & Admin Portals with Visualizations:** Dedicated Admin Console with full user profile & Aadhaar inspection, listing approval queue, and SVG/bar data visualizations.

---

## 5. USER VERIFICATION AND SECURITY

1. **Duplicate Account Prevention:** Enforces uniqueness on Email, Mobile Number, Student ID Number, and SHA-256 Aadhaar Hash (`409 Conflict` on duplicates).
2. **Mobile SMS OTP Verification:** Generates a time-limited 6-digit OTP (`10` minutes) displayed in the on-screen SMS delivery card.
3. **Gmail / Email Verification:** Sends a 6-character verification code displayed in the on-screen Gmail delivery card.
4. **Aadhaar Card Authentication & OTP:**
   - Validates 12-digit Aadhaar format (`[2-9]\d{11}`, rejecting identical-digit sequences).
   - Never exposes raw Aadhaar numbers—stores only masked format (`XXXX-XXXX-1234`) and a cryptographic SHA-256 hash (`aadhaar_hash`), plus optional Aadhaar card copy upload.
   - Authenticates ownership via a 6-digit Aadhaar OTP with 10-minute expiry.
5. **Student ID Verification (Admin Approval):** Students upload their Student ID document and notes; Admins inspect and approve or reject submissions.
6. **Verified Access Gate:** Unverified student accounts are restricted from publishing listings or submitting rental requests (`403 VERIFICATION_REQUIRED`).
7. **Authentication & Recovery:** PBKDF2-SHA256 password hashing (`werkzeug.security`), signed timed bearer tokens (`itsdangerous.URLSafeTimedSerializer`), Forgot/Reset Password via OTP, and violation-based account suspension/deactivation.

---

## 6. MODULES AND FEATURES

### 1. Student Registration, Login & Forgot Password (`AuthPage.jsx`)
- Separate **Student Portal** and **Admin Portal** login tabs.
- Registration validates unique email, phone, and Student ID.
- **Forgot Password** flow sends a 15-minute reset OTP displayed in an on-screen SMS/Gmail delivery card so users can reset their password directly.

### 2. Student Verification & Aadhaar Authentication (`VerificationPage.jsx`, `OtpDeliveryCard.jsx`)
- Visual 4-step verification progress bar (`0/4` to `4/4`).
- Mobile SMS OTP, Gmail/Email code, Aadhaar Card + OTP authentication, and Student ID upload/submission.

### 3. User Profile Management (`ProfilePage.jsx`)
- View and edit Full Name, Campus/Institution Info, and Department.
- Change password securely (`POST /api/auth/change-password`).
- View verification checklist, masked Aadhaar status, rating summary, and violation count.

### 4. Item Listing & Admin Approval Workflow (`ListingsPage.jsx`)
- Verified students can add, edit, toggle availability (`available`/`unavailable`), and remove listings, including image uploads (`/api/uploads`).
- Newly added listings start with `approval_status = "pending"` and display a **Pending Admin Approval** badge until confirmed by Admin.

### 5. Item Search, Browse & Details (`BrowsePage.jsx`, `ItemModal.jsx`)
- Displays only Admin-approved, non-removed items in the public marketplace.
- Supports keyword search, category filtering, availability, condition, max price, and sorting.
- Detailed modal shows images, description, owner verification & **Aadhaar Verified** badge, booked dates, reviews, chat trigger, listing report form, and booking calculator.

### 6. Rental Request, Booking & Cancellation (`RentalsPage.jsx`)
- Renters select dates, review the **Digital Rental Agreement** preview, and accept terms.
- Prevents overlapping bookings on `accepted`/`active` dates; allows renters to cancel `pending` or `accepted` bookings with automatic deposit refund records.

### 7. Owner Management & Condition Tracking (`RentalsPage.jsx`)
- Owners accept or reject incoming requests (signing the digital agreement and creating payment/escrow records).
- Record pre-rental handover notes (`accepted` → `active`) and post-rental return notes with optional damage deduction (`active` → `completed`).

### 8. User Communication (`MessagesPage.jsx`)
- Thread-based messaging between renters and owners linked to items/rentals with unread counters.

### 9. Rental History, Transaction Ledger & Return Reminders
- Dedicated tabs for Borrowed Rentals, Incoming Owner Requests, and Transaction Ledger (`rental_payment`, `deposit_hold`, `deposit_refund`, `damage_deduction`).
- Automatic due-tomorrow, due-today, and overdue return reminder notifications (`sync_return_reminders`).

### 10. Two-Way Reviews, Disputes & Reports
- Mutual 1–5 star ratings (`renter_to_item` and `owner_to_renter`) updating item and user averages.
- Damage, lost item, unreturned item, and deposit disputes, plus user/listing reports routed to Admin.

### 11. Separate Admin Portal, Full User Inspection & Visualizations (`AdminPage.jsx`)
- **Modern Desktop Sidebar & Dashboard Visualizations:** KPI cards, SVG verification donut & funnel bars, rental status breakdown bars, and category distribution charts.
- **Listing Approvals Tab:** Admin confirms (**Confirm & Approve**) or rejects (`Reject` with optional reason) student rental listings and notifies owners.
- **Users & Aadhaar Tab:** Displays verification checks and a **View All Details** modal (`GET /api/admin/users/<id>`) showing full user profile, Aadhaar details/document, Student ID document, listed items, rentals, transactions, and disputes.
- **Disputes, Reports & Categories:** Resolve disputes (with deposit deductions and violation penalties), review reports, and perform Category CRUD.

### 12. Mobile Responsiveness (`styles.css`)
- Bootstrap 5 responsive grid, collapsible navigation bar, adaptive Admin sidebar (`< 992px`), and horizontally scrollable tables for smartphones and tablets.

---

## 7. SYSTEM ARCHITECTURE & DATABASE DESIGN

The system follows a clean client–server REST architecture:
- **Frontend:** React 18 SPA styled with Bootstrap 5, Bootstrap Icons, and custom CSS (`frontend/src/`), built via Vite (`frontend/dist/`).
- **Backend:** Python Flask REST API (`backend/app.py`) with SQLAlchemy ORM (`backend/models.py`) and token auth (`backend/auth.py`).
- **Database Tables (10 Core Entities in `backend/schema.sql`):**
  1. `users` (profile, credentials, verification flags, masked Aadhaar & SHA-256 hash, reset code, ratings, violations)
  2. `categories` (name, slug, description, icon)
  3. `items` (pricing, deposit, condition, availability, `approval_status`, `approval_note`, `approved_at`, images)
  4. `rental_requests` (dates, totals, `agreement_code`, dual consent flags, handover/return condition logs)
  5. `transactions` (`rental_payment`, `deposit_hold`, `deposit_refund`, `damage_deduction`)
  6. `messages` (renter–owner chat threads)
  7. `reviews` (two-way ratings and comments)
  8. `disputes` (damage/lost/unreturned claims and admin resolutions)
  9. `reports` (user/item moderation reports)
  10. `notifications` (verification, approval, return reminders, messages, disputes)
- **Cloud Deployment:** Deployed on **Vercel** via `api/index.py` (Python serverless WSGI entrypoint) and `vercel.json` (static Vite output + `/api/*` and `/uploads/*` rewrites).

---

## 8. HARDWARE AND SOFTWARE REQUIREMENTS

### Hardware Requirements
- **Processor:** Dual-core processor or above
- **RAM:** Minimum 4 GB RAM
- **Storage:** Minimum 20 GB available storage
- **Network:** Stable Internet connection for cloud deployment and web access
- **Testing Device:** Desktop/Laptop and Smartphone for responsive UI testing

### Software Requirements
- **Frontend:** HTML5, CSS3, JavaScript (ES6+), React.js 18, Bootstrap 5.3, Bootstrap Icons, Vite 5
- **Backend:** Python 3.9+, Flask 3.0, Flask-CORS, SQLAlchemy 2.0, Werkzeug, PyMySQL
- **Database:** SQLite (local/serverless zero-config) / MySQL 8+ (`backend/schema.sql`)
- **Testing & Tooling:** pytest, Git, GitHub, Visual Studio Code, Vercel CLI
- **Web Browsers:** Google Chrome, Microsoft Edge, Mobile Browsers

---

## 9. TESTING AND VERIFICATION

All core workflows were verified through automated backend integration tests (`pytest` in `backend/tests/test_rentmate.py`), frontend production builds (`npm run build`), and live Vercel deployment checks:

| Functionality Tested | Verified Behavior |
|---|---|
| User Registration & Login | Duplicate detection on email, phone, Student ID; Student & Admin portal login |
| Forgot Password | Reset OTP generated, shown on-screen, verified, and password updated |
| Aadhaar Card Authentication & OTP | 12-digit validation, SHA-256 duplicate block, masked storage, OTP verification |
| Add Rental Property / Item | Blocked for unverified users; created as `pending` until Admin confirms approval |
| Edit & Delete Property / Item | Owner edits details, toggles availability, or removes unbooked items |
| Search & Filter Properties | Keyword, category, availability, condition, max price, and sort filters |
| View Property Details | Full details, owner Aadhaar badge, booked dates, and reviews |
| Booking & Cancellation | Overlap check, Digital Rental Agreement, deposit hold, and cancellation refund |
| User Profile Management | Update profile info, change password, inspect verification checklist |
| Admin Dashboard & Visualizations | KPIs, SVG funnel/charts, listing approval queue, full user details modal |
| Mobile Responsiveness | Responsive Bootstrap 5 layout, collapsible navbar, adaptive Admin sidebar |

---

## 10. CONCLUSION

**RentMate - Student Rental Sharing Platform** delivers a complete, trustworthy, and modern solution for peer-to-peer student rentals. By integrating Aadhaar Card OTP authentication, Student ID verification, Admin listing confirmation, Digital Rental Agreements, escrow security deposit tracking, condition logging, and separate Student and Admin portals with visual analytics, the platform successfully transforms informal campus item sharing into a secure, organized, and accessible rental ecosystem.
