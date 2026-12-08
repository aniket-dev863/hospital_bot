const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("localhost")
      ? { rejectUnauthorized: false }
      : false,
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS doctors (
      doctor_id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      fee INTEGER NOT NULL,
      languages TEXT NOT NULL,
      days_available TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS slots (
      slot_id TEXT PRIMARY KEY,
      doctor_id TEXT NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Free',
      appointment_id TEXT
    );

    CREATE TABLE IF NOT EXISTS appointments (
      appointment_id TEXT PRIMARY KEY,
      patient_name TEXT NOT NULL,
      age INTEGER NOT NULL,
      phone TEXT NOT NULL,
      doctor_id TEXT NOT NULL REFERENCES doctors(doctor_id),
      slot_id TEXT NOT NULL REFERENCES slots(slot_id),
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      reason TEXT,
      status TEXT NOT NULL DEFAULT 'Confirmed',
      attendance_status TEXT NOT NULL DEFAULT 'Pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS faq (
      id SERIAL PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS handoffs (
      id SERIAL PRIMARY KEY,
      phone TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Open',
      timestamp TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Safe migration for existing databases created prior to attendance tracking
  await pool.query(`
    ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS attendance_status TEXT NOT NULL DEFAULT 'Pending'
  `);

  // Seed default doctors if empty
  const { rows: docCount } = await pool.query(
    "SELECT COUNT(*)::int AS cnt FROM doctors",
  );
  if (docCount[0].cnt === 0) {
    await pool.query(`
      INSERT INTO doctors (doctor_id, name, department, fee, languages, days_available) VALUES
        ('D1', 'Dr. Rajesh Sharma', 'General Physician', 500, 'EN, HI, MR', 'Mon-Sat'),
        ('D2', 'Dr. Priya Patel', 'Cardiologist', 900, 'EN, HI, GU', 'Mon-Fri'),
        ('D3', 'Dr. Amit Verma', 'Dentist', 600, 'EN, HI', 'Tue-Sun')
    `);

    const tomorrow = new Date(Date.now() + 86400000)
      .toISOString()
      .split("T")[0];
    const dayAfter = new Date(Date.now() + 2 * 86400000)
      .toISOString()
      .split("T")[0];

    await pool.query(
      `INSERT INTO slots (slot_id, doctor_id, date, time, status) VALUES
        ('S101', 'D1', $1, '10:00', 'Free'),
        ('S102', 'D1', $1, '10:20', 'Free'),
        ('S103', 'D1', $1, '10:40', 'Free'),
        ('S104', 'D1', $2, '11:00', 'Free'),
        ('S105', 'D2', $1, '11:00', 'Free'),
        ('S106', 'D2', $1, '11:20', 'Free'),
        ('S107', 'D2', $2, '10:00', 'Free'),
        ('S108', 'D3', $1, '16:00', 'Free'),
        ('S109', 'D3', $1, '16:20', 'Free'),
        ('S110', 'D3', $2, '16:00', 'Free')`,
      [tomorrow, dayAfter],
    );
  }

  // Seed default FAQs if empty
  const { rows: faqCount } = await pool.query(
    "SELECT COUNT(*)::int AS cnt FROM faq",
  );
  if (faqCount[0].cnt === 0) {
    await pool.query(`
      INSERT INTO faq (id, question, answer) VALUES
        (1, 'OPD Timings', 'OPD operates Monday to Saturday from 9:00 AM to 8:00 PM. Sunday emergency care is open 24/7.'),
        (2, 'Hospital Address', 'CityCare Hospital, 2nd Floor, Lotus Medical Plaza, MG Road. Free valet parking available at Gate 1.'),
        (3, 'Insurance & Cashless', 'We accept Star Health, HDFC ERGO, ICICI Lombard, Bajaj Allianz, and CGHS/ECHS panels. Bring your policy card 15 mins early.'),
        (4, 'Emergency & Ambulance', 'For 24/7 emergency or ambulance dispatch, call +91-98765-00108 immediately.')
    `);
  }
}

module.exports = { pool, initDB };
