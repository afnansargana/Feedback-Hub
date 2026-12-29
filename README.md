# FeedbackHub setup (Windows)

1. Start the MySQL/MariaDB service you already use.
2. In MySQL, run `backend/database/schema.sql`. It creates/uses only `feedbackhub_db`.
3. In the backend folder, copy `.env.example` to `.env`. Set DB_PASSWORD if required. Keep DB_NAME=feedbackhub_db.
4. Backend terminal:
   ```bash
   npm install
   npm run setup
   npm run dev
   ```
   `npm run setup` generates JWT_SECRET if missing and creates the first admin if none exists.
5. Open a second terminal in frontend:
   ```bash
   npm install
   npm run dev
   ```
6. Open the Vite URL printed in the terminal (normally http://localhost:5173). Admin page: `/admin`.

Public admin signup is enabled. Every registered account has full admin access to all feedback records and dashboard actions. Only enable this on a site where that is genuinely intended.

Do not share `.env`; it contains credentials and the JWT signing secret. It is excluded from this ZIP.
