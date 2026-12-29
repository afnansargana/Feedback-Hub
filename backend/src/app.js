import express from 'express';
import helmet from 'helmet';
import cookies from 'cookie-parser';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { rateLimit } from 'express-rate-limit';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { pool } from './config/db.js';

// ==========================================
// 1. APP CONFIGURATION
// ==========================================

export const app = express();

app.use(helmet());
app.use(express.json({ limit: '20kb' }));
app.use(cookies());

// ==========================================
// 2. CONSTANTS & HELPER FUNCTIONS
// ==========================================

const CATS = [
    'Complaint',
    'Suggestion',
    'Compliment',
    'Product',
    'Service',
    'Other'
];

const STATUS = [
    'Pending',
    'In Progress',
    'Resolved'
];

// Custom error handler
const fail = (status, message) => {
    throw Object.assign(new Error(message), { status });
};

// Database query helper
const q = async (sql, params = []) => {
    const [rows] = await pool.execute(sql, params);
    return rows;
};

// Input validation
const text = (value, label, min, max) => {
    const str = typeof value === 'string' ? value.trim() : '';

    if (str.length < min || str.length > max) {
        fail(400, `${label}: ${min}-${max} characters required`);
    }

    return str;
};

// Cookie configuration
const cookieOptions = {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production'
};

// Rate limiter
const limit = (max) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: max,
    message: {
        error: 'Too many attempts. Try again later.'
    }
});

// ==========================================
// 3. HEALTH CHECK API
// ==========================================

app.get('/api/health', async (req, res) => {
    await q('SELECT 1');

    res.json({
        status: 'ok'
    });
});

// ==========================================
// 4. PUBLIC FEEDBACK API
// ==========================================

app.post('/api/feedback', limit(30), async (req, res) => {

    const body = req.body || {};

    const anonymous = body.is_anonymous === true;

    const name = anonymous
        ? null
        : text(body.name, 'Name', 2, 100);

    const phone = anonymous
        ? null
        : text(body.phone, 'Phone', 7, 20);

    const email = anonymous
        ? null
        : text(body.email, 'Email', 5, 190);

    // Validate phone
    if (phone && !/^[+\d\s-]+$/.test(phone)) {
        fail(400, 'Enter a valid phone number');
    }

    // Validate email
    if (email && !/^\S+@\S+\.\S+$/.test(email)) {
        fail(400, 'Enter a valid email');
    }

    // Validate category
    if (!CATS.includes(body.category)) {
        fail(400, 'Choose a category');
    }

    // Validate rating
    if (![1, 2, 3, 4, 5].includes(body.rating)) {
        fail(400, 'Choose a rating');
    }

    // Generate unique feedback reference
    const referenceId =
        'FH-' + randomBytes(5).toString('hex').toUpperCase();

    await q(
        `INSERT INTO feedback
        (
            reference_id,
            name,
            phone,
            email,
            category,
            rating,
            subject,
            message,
            is_anonymous
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            referenceId,
            name,
            phone,
            email,
            body.category,
            body.rating,
            text(body.subject, 'Subject', 3, 150),
            text(body.message, 'Message', 10, 2000),
            anonymous
        ]
    );

    res.status(201).json({
        reference_id: referenceId
    });
});


// PUBLIC ADMIN SIGNUP: every registered account gets full admin access.
app.post('/api/admin/signup', limit(5), async (req, res) => {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !/^\S+@\S+\.\S+$/.test(email.trim())) {
        fail(400, 'Enter a valid email address');
    }
    if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
        fail(400, 'Password must be 8-72 characters');
    }
    const normalizedEmail = email.trim().toLowerCase();
    const passwordHash = await bcrypt.hash(password, 12);
    try {
        await q('INSERT INTO admins (email, password_hash) VALUES (?, ?)', [normalizedEmail, passwordHash]);
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') fail(409, 'An account with this email already exists');
        throw error;
    }
    res.status(201).json({ ok: true, message: 'Account created. Please log in.' });
});

// ==========================================
// ADMIN LOGIN API
// ==========================================

app.post('/api/admin/login', limit(10), async (req, res) => {

    const { email, password } = req.body || {};

    if (
        typeof email !== 'string' ||
        !/^\S+@\S+\.\S+$/.test(email.trim())
    ) {
        fail(400, 'Enter a valid email address');
    }

    if (typeof password !== 'string' || !password) {
        fail(400, 'Password is required');
    }

    // Find admin by email
    const admins = await q(
        'SELECT * FROM admins WHERE email = ?',
        [email.trim()]
    );

    const adminUser = admins[0];

    // Verify password
    if (
        !adminUser ||
        !(await bcrypt.compare(password, adminUser.password_hash))
    ) {
        fail(401, 'Wrong email or password');
    }

    // Check JWT configuration
    if (!process.env.JWT_SECRET) {
        fail(500, 'JWT_SECRET is missing from environment configuration');
    }

    // Generate authentication token
    const token = jwt.sign(
        {
            id: adminUser.id,
            v: adminUser.token_version
        },
        process.env.JWT_SECRET,
        {
            expiresIn: '8h',
            algorithm: 'HS256'
        }
    );

    // Save token in secure cookie
    res.cookie('fh', token, {
        ...cookieOptions,
        maxAge: 8 * 60 * 60 * 1000
    });

    res.json({
        ok: true
    });
});

// ==========================================
// 6. ADMIN AUTHENTICATION MIDDLEWARE
// ==========================================

const admin = express.Router();

admin.use(async (req, res, next) => {

    let token;

    // Verify JWT token
    try {
        token = jwt.verify(
            req.cookies.fh,
            process.env.JWT_SECRET,
            {
                algorithms: ['HS256']
            }
        );
    } catch {
        fail(401, 'Please log in');
    }

    // Verify admin account and token version
    const admins = await q(
        'SELECT id FROM admins WHERE id = ? AND token_version = ?',
        [token.id, token.v]
    );

    if (!admins.length) {
        fail(401, 'Please log in');
    }

    req.adminId = admins[0].id;

    next();
});

// ==========================================
// 7. ADMIN LOGOUT API
// ==========================================

admin.post('/logout', async (req, res) => {

    await q(
        `UPDATE admins
         SET token_version = token_version + 1
         WHERE id = ?`,
        [req.adminId]
    );

    res.clearCookie('fh', cookieOptions);

    res.json({
        ok: true
    });
});

// ==========================================
// 8. ADMIN DASHBOARD STATISTICS
// ==========================================

admin.get('/stats', async (req, res) => {

    const [totals] = await q(`
        SELECT
            COUNT(*) AS total,

            SUM(category = 'Complaint') AS complaints,

            SUM(
                category = 'Complaint'
                AND status = 'Pending'
            ) AS pending,

            SUM(
                category = 'Complaint'
                AND status = 'In Progress'
            ) AS progress,

            SUM(
                category = 'Complaint'
                AND status = 'Resolved'
            ) AS resolved,

            ROUND(AVG(rating), 1) AS average

        FROM feedback
    `);

    // Reusable grouping function
    const group = (expression, where = '') => {
        return q(`
            SELECT
                ${expression} AS name,
                COUNT(*) AS count

            FROM feedback

            ${where}

            GROUP BY name
            ORDER BY name
        `);
    };

    res.json({

        totals,

        trend: await group(
            "DATE_FORMAT(created_at, '%m-%d')",
            'WHERE created_at >= CURDATE() - INTERVAL 29 DAY'
        ),

        ratings: await group('rating'),

        categories: await group('category'),

        monthly: await group(
            "DATE_FORMAT(created_at, '%Y-%m')",
            'WHERE created_at >= CURDATE() - INTERVAL 11 MONTH'
        )

    });
});

// ==========================================
// 9. GET ALL FEEDBACK
// ==========================================

admin.get('/feedback', async (req, res) => {

    const filters = req.query;

    const conditions = [];
    const params = [];

    // Add filter conditions
    const addFilter = (sql, ...values) => {
        conditions.push(sql);
        params.push(...values.map(String));
    };

    // Search filter
    if (filters.search) {

        const search = `%${filters.search}%`;

        addFilter(
            '(name LIKE ? OR email LIKE ? OR reference_id LIKE ?)',
            search,
            search,
            search
        );
    }

    // Category, rating and status filters
    for (const key of ['category', 'rating', 'status']) {

        if (filters[key]) {
            addFilter(`${key} = ?`, filters[key]);
        }
    }

    // Date filters
    if (filters.from) {
        addFilter('created_at >= ?', filters.from);
    }

    if (filters.to) {
        addFilter(
            'created_at < DATE_ADD(?, INTERVAL 1 DAY)',
            filters.to
        );
    }

    // Sorting options
    const sortingOptions = {
        newest: 'created_at DESC, id DESC',
        oldest: 'created_at ASC, id ASC',
        high: 'rating DESC',
        low: 'rating ASC'
    };

    const order = sortingOptions[filters.sort] ||
        'created_at DESC, id DESC';

    const where = conditions.length
        ? `WHERE ${conditions.join(' AND ')}`
        : '';

    const feedback = await q(
        `SELECT *
         FROM feedback
         ${where}
         ORDER BY ${order}`,
        params
    );

    res.json(feedback);
});

// ==========================================
// 10. GET SINGLE FEEDBACK
// ==========================================

admin.param('id', async (req, res, next, id) => {

    const feedback = await q(
        'SELECT * FROM feedback WHERE id = ?',
        [id]
    );

    if (!feedback.length) {
        fail(404, 'Feedback not found');
    }

    req.item = feedback[0];

    next();
});

admin.get('/feedback/:id', async (req, res) => {

    const notes = await q(
        `SELECT id, note, created_at
         FROM admin_notes
         WHERE feedback_id = ?
         ORDER BY id`,
        [req.item.id]
    );

    res.json({
        ...req.item,
        notes
    });
});

// ==========================================
// 11. UPDATE FEEDBACK STATUS
// ==========================================

admin.patch('/feedback/:id', async (req, res) => {

    const status = req.body?.status;

    if (!STATUS.includes(status)) {
        fail(400, 'Invalid status');
    }

    await q(
        'UPDATE feedback SET status = ? WHERE id = ?',
        [status, req.item.id]
    );

    res.json({
        ok: true
    });
});

// ==========================================
// 12. ADD ADMIN NOTES
// ==========================================

admin.post('/feedback/:id/notes', async (req, res) => {

    const note = text(
        req.body?.note,
        'Note',
        1,
        1000
    );

    await q(
        `INSERT INTO admin_notes
         (feedback_id, admin_id, note)
         VALUES (?, ?, ?)`,
        [
            req.item.id,
            req.adminId,
            note
        ]
    );

    res.status(201).json({
        ok: true
    });
});

// ==========================================
// 13. DELETE FEEDBACK
// ==========================================

admin.delete('/feedback/:id', async (req, res) => {

    await q(
        'DELETE FROM feedback WHERE id = ?',
        [req.item.id]
    );

    res.json({
        ok: true
    });
});

// ==========================================
// 14. REGISTER ADMIN ROUTES
// ==========================================

app.use('/api/admin', admin);

// ==========================================
// 15. API NOT FOUND
// ==========================================

app.use('/api', (req, res) => {

    res.status(404).json({
        error: 'API endpoint not found'
    });
});

// ==========================================
// 16. FRONTEND BUILD
// ==========================================

const dist = fileURLToPath(
    new URL('../../frontend/dist', import.meta.url)
);

app.use(express.static(dist));

app.get('/{*path}', (req, res) => {

    res.sendFile('index.html', {
        root: dist
    });
});

// ==========================================
// 17. GLOBAL ERROR HANDLER
// ==========================================

app.use((error, req, res, next) => {

    if (!error.status) {
        console.error('Server Error:', error);
    }

    res.status(error.status || 500).json({
        error: error.status
            ? error.message
            : 'Server error'
    });
});
