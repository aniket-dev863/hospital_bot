require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost")
    ? false
    : { rejectUnauthorized: false },
  max: 10,
});

async function initDB() {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // 1. Doctors
    await client.query(`
      CREATE TABLE IF NOT EXISTS doctors (
        doctor_id VARCHAR(20) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        department VARCHAR(80) NOT NULL,
        languages VARCHAR(120) NOT NULL,
        fee INT NOT NULL,
        days_available VARCHAR(50) NOT NULL
      );
    `);

    // 2. Slots
    await client.query(`
      CREATE TABLE IF NOT EXISTS slots (
        slot_id VARCHAR(20) PRIMARY KEY,
        doctor_id VARCHAR(20) NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
        date VARCHAR(20) NOT NULL,
        time VARCHAR(20) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Free' CHECK (status IN ('Free', 'Booked')),
        appointment_id VARCHAR(25)
      );
    `);

    // 3. Appointments
    await client.query(`
      CREATE TABLE IF NOT EXISTS appointments (
        appointment_id VARCHAR(25) PRIMARY KEY,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        patient_name VARCHAR(100) NOT NULL,
        age INT NOT NULL,
        phone VARCHAR(25) NOT NULL,
        doctor_id VARCHAR(20) NOT NULL REFERENCES doctors(doctor_id),
        slot_id VARCHAR(20) NOT NULL REFERENCES slots(slot_id),
        date VARCHAR(20) NOT NULL,
        time VARCHAR(20) NOT NULL,
        reason VARCHAR(120) NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Confirmed', 'Cancelled'))
      );
    `);

    // Prevent double-booking on the same slot_id
    await client.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_confirmed_slot
      ON appointments (slot_id)
      WHERE status = 'Confirmed';
    `);

    // 4. FAQ
    await client.query(`
      CREATE TABLE IF NOT EXISTS faq (
        id SERIAL PRIMARY KEY,
        question VARCHAR(120) NOT NULL,
        answer TEXT NOT NULL,
        keywords VARCHAR(200) NOT NULL
      );
    `);

    // 5. Handoffs
    await client.query(`
      CREATE TABLE IF NOT EXISTS handoffs (
        id SERIAL PRIMARY KEY,
        timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        phone VARCHAR(25) NOT NULL,
        message TEXT NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Resolved'))
      );
    `);

    // Seed Doctors & 20-Minute Slots
    const { rows: docCheck } = await client.query(
      "SELECT COUNT(*)::int AS count FROM doctors",
    );
    if (docCheck[0].count === 0) {
      await client.query(`
        INSERT INTO doctors (doctor_id, name, department, languages, fee, days_available) VALUES
          ('D1', 'Dr. Sharma', 'General Physician', 'Hindi, English', 300, 'Mon-Sat'),
          ('D2', 'Dr. Iyer',   'Dentist',           'English, Tamil', 500, 'Mon-Sat'),
          ('D3', 'Dr. Khan',   'Pediatrician',      'Hindi, English', 400, 'Mon-Fri');
      `);

      const dates = [
        "2026-12-05",
        "2026-12-07",
        "2026-12-08",
        "2026-12-09",
        "2026-12-10",
      ];
      const times = ["10:00", "10:20", "10:40", "11:00", "11:20"];
      const doctorIds = ["D1", "D2", "D3"];
      let counter = 101;

      for (const docId of doctorIds) {
        for (const dt of dates) {
          for (const tm of times) {
            const slotId = `S${counter++}`;
            await client.query(
              `INSERT INTO slots (slot_id, doctor_id, date, time, status, appointment_id)
               VALUES ($1, $2, $3, $4, 'Free', NULL)`,
              [slotId, docId, dt, tm],
            );
          }
        }
      }
      console.log("Seeded 3 doctors and 75 twenty-minute slots (S101 - S175).");
    }

    // Seed FAQ
    const { rows: faqCheck } = await client.query(
      "SELECT COUNT(*)::int AS count FROM faq",
    );
    if (faqCheck[0].count === 0) {
      await client.query(`
        INSERT INTO faq (question, answer, keywords) VALUES
          ('OPD timings', 'OPD is open 9 AM to 6 PM, Monday to Saturday.', 'timing hours open'),
          ('Address', 'CityCare Multi-Specialty Hospital, 42 MG Road, Vellore. Landmark: Near Main Bus Terminus.', 'address location'),
          ('Emergency', 'Emergency ward is open 24x7. Call +91-416-2220108.', 'emergency'),
          ('Documents', 'Please bring a photo ID and any previous medical reports.', 'documents'),
          ('Insurance', 'We accept Star Health, HDFC Ergo, ICICI Lombard, and CGHS. Please carry your insurance card.', 'insurance cashless');
      `);
      console.log("Seeded 5 hospital FAQs.");
    }

    await client.query("COMMIT");
    console.log("PostgreSQL tables ready.");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("DB Initialization Error:", err);
    process.exit(1);
  } finally {
    client.release();
  }
}

if (require.main === module) {
  initDB().then(() => pool.end());
}

module.exports = { pool, initDB };
