// ==========================================
// 1. IMPORTS
// ==========================================

import fs from 'node:fs';
import readline from 'node:readline/promises';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';

// ==========================================
// 2. ENVIRONMENT CONFIGURATION
// ==========================================

// Check whether .env file exists
if (!fs.existsSync('.env')) {
    throw new Error('.env file not found!');
}

// Generate JWT secret if missing or empty
const envContent = fs.readFileSync('.env', 'utf8');

if (!/^JWT_SECRET=.+$/m.test(envContent)) {

    const secret = randomBytes(48).toString('hex');

    fs.appendFileSync(
        '.env',
        `\nJWT_SECRET=${secret}\n`
    );

    console.log('JWT_SECRET generated successfully.');
}

// ==========================================
// 3. DATABASE CONNECTION
// ==========================================

const { pool } = await import('../src/config/db.js');

// ==========================================
// 4. CHECK ADMIN TABLE
// ==========================================

try {

    // Check whether admins table exists
    const [tables] = await pool.query(
        "SHOW TABLES LIKE 'admins'"
    );

    if (tables.length === 0) {

        throw new Error(
            'Admins table does not exist. Database schema must be created first.'
        );
    }

    // ==========================================
    // 5. CHECK EXISTING ADMIN
    // ==========================================

    const [admins] = await pool.query(
        'SELECT id FROM admins LIMIT 1'
    );

    if (admins.length === 0) {

        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        console.log('\nCreate your admin account');

        let email = '';
        let password = '';

        // Validate email
        while (!/^\S+@\S+\.\S+$/.test(email)) {

            email = (
                await rl.question('Admin Email: ')
            ).trim();
        }

        // Validate password
        while (password.length < 8) {

            password = await rl.question(
                'Password (minimum 8 characters): '
            );
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(
            password,
            12
        );

        // Insert admin account
        await pool.execute(
            `INSERT INTO admins
             (email, password_hash)
             VALUES (?, ?)`,
            [email, hashedPassword]
        );

        console.log('\nAdmin account created successfully!');

        rl.close();

    } else {

        console.log('Admin account already exists.');

    }

} catch (error) {

    console.error('Setup failed:', error.message);

    process.exitCode = 1;

} finally {

    // Close database connection
    await pool.end();

}
