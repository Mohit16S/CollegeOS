# Smart Event & Club Management Platform

A complete full-stack college SaaS platform for clubs, events, registrations, attendance, certificates, notifications, approvals and dashboards.

## Tech Stack

- Frontend: `frontend/index.html`, `frontend/style.css`, `frontend/script.js`
- Backend: Node.js, Express.js, JWT, bcrypt, multer, PDFKit, QRCode, mysql2
- Database: MySQL with normalized relational schema

## Setup

1. Create the database and tables:

```sql
SOURCE /Users/mohit/Desktop/blah/database/schema.sql;
```

You can also paste the contents of `database/schema.sql` into MySQL Workbench or phpMyAdmin.

2. Configure MySQL credentials in:

```text
/Users/mohit/Desktop/blah/backend/.env
```

3. Install backend dependencies:

```bash
cd /Users/mohit/Desktop/blah/backend
npm install
```

4. Seed demo accounts:

```bash
npm run seed
```

Demo logins:

- `admin@college.edu` / `password123`
- `student@college.edu` / `password123`

5. Start the platform:

```bash
npm start
```

Open:

```text
http://localhost:5001
```

## Database Visibility

Every create, update and delete operation is handled by Express APIs and written to MySQL through `mysql2` prepared statements. Open MySQL Workbench or phpMyAdmin and inspect:

- `users`
- `clubs`
- `club_members`
- `club_heads`
- `events`
- `event_registrations`
- `attendance`
- `certificates`
- `notifications`
- `event_approvals`

## Main Workflows

- Students can join clubs, register for approved events, mark attendance, view notifications and download certificates.
- Club heads can create events, manage members, registrations, attendance and certificates.
- Faculty/Admin can approve events and control platform records.
- Admins can manage users, clubs, events, notifications and certificates.

## Notes

- Event banners, club logos and avatars are stored under `/backend/uploads`.
- Generated PDF certificates are stored under `/backend/certificates`.
- Certificate verification links use `APP_URL` from `.env`.
