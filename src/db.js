const { Pool } = require("pg");

const isNeon = Boolean(
  process.env.DATABASE_URL && process.env.DATABASE_URL.includes("neon.tech"),
);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    isNeon || process.env.NODE_ENV === "production"
      ? { rejectUnauthorized: true }
      : false,
});

// Prevent unhandled 'error' events on idle Neon clients from crashing the Node process
pool.on("error", (err) => {
  console.error("Idle PostgreSQL client error:", err.message);
});

/* ---------- Timezone-Independent IST (Asia/Kolkata) Helpers ---------- */
function getISTNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());

  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const year = Number(map.year);
  const month = Number(map.month);
  const day = Number(map.day);
  const hours = Number(map.hour === "24" ? "00" : map.hour);
  const minutes = Number(map.minute);

  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    minutesFromMidnight: hours * 60 + minutes,
    timeStr: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
    epochMs: Date.UTC(year, month - 1, day, hours, minutes, 0),
  };
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split("T")[0];
}

function slotToISTEpochMs(slotDate, slotTime) {
  const [y, m, d] = String(slotDate).slice(0, 10).split("-").map(Number);
  const [hh, mm] = String(slotTime).slice(0, 5).split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh, mm, 0);
}

/* ---------- Schema, Sequences, Constraints & Non-Destructive Migrations ---------- */
async function ensureSchemaObjects(client = pool) {
  await client.query(`
    CREATE SEQUENCE IF NOT EXISTS slot_seq START 1000;
    CREATE SEQUENCE IF NOT EXISTS appointment_seq START 5000;
    CREATE SEQUENCE IF NOT EXISTS followup_seq START 1000;

    CREATE TABLE IF NOT EXISTS schema_migrations (
      migration_id VARCHAR(80) PRIMARY KEY,
      applied_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS doctors (
      doctor_id VARCHAR(20) PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      department VARCHAR(80) NOT NULL,
      fee INT NOT NULL DEFAULT 500,
      languages VARCHAR(80) DEFAULT 'EN, HI',
      days VARCHAR(60) DEFAULT 'Mon–Sat'
    );

    CREATE TABLE IF NOT EXISTS slots (
      slot_id VARCHAR(20) PRIMARY KEY,
      doctor_id VARCHAR(20) NOT NULL REFERENCES doctors(doctor_id) ON DELETE CASCADE,
      date VARCHAR(10) NOT NULL,
      time VARCHAR(5) NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Free',
      appointment_id VARCHAR(30),
      patient_name VARCHAR(120),
      patient_age INT,
      patient_phone VARCHAR(25),
      attendance_status VARCHAR(20) NOT NULL DEFAULT 'Pending',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS followups (
      id SERIAL PRIMARY KEY,
      followup_code VARCHAR(24) UNIQUE NOT NULL,
      source_slot_id VARCHAR(20) NOT NULL,
      appointment_id VARCHAR(30) NOT NULL,
      patient_name VARCHAR(120) NOT NULL,
      patient_phone VARCHAR(25) NOT NULL,
      doctor_id VARCHAR(20) NOT NULL,
      doctor_name VARCHAR(120) NOT NULL,
      department VARCHAR(80) NOT NULL,
      visit_date VARCHAR(10) NOT NULL,
      interval_days INT NOT NULL CHECK (interval_days IN (7, 14, 28)),
      followup_date VARCHAR(10) NOT NULL,
      reminder_status VARCHAR(30) NOT NULL DEFAULT 'Queued',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS handoffs (
      id SERIAL PRIMARY KEY,
      phone VARCHAR(25) NOT NULL,
      message TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Open',
      time VARCHAR(20) NOT NULL DEFAULT 'Just now',
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Non-destructive column upgrades
  await client.query(`
    ALTER TABLE doctors ADD COLUMN IF NOT EXISTS languages VARCHAR(80) DEFAULT 'EN, HI';
    ALTER TABLE doctors ADD COLUMN IF NOT EXISTS days VARCHAR(60) DEFAULT 'Mon–Sat';
    ALTER TABLE doctors ADD COLUMN IF NOT EXISTS fee INT NOT NULL DEFAULT 500;

    ALTER TABLE slots ADD COLUMN IF NOT EXISTS appointment_id VARCHAR(30);
    ALTER TABLE slots ADD COLUMN IF NOT EXISTS patient_name VARCHAR(120);
    ALTER TABLE slots ADD COLUMN IF NOT EXISTS patient_age INT;
    ALTER TABLE slots ADD COLUMN IF NOT EXISTS patient_phone VARCHAR(25);
    ALTER TABLE slots ADD COLUMN IF NOT EXISTS attendance_status VARCHAR(20) NOT NULL DEFAULT 'Pending';
    ALTER TABLE slots ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

    ALTER TABLE followups ADD COLUMN IF NOT EXISTS reminder_status VARCHAR(30) NOT NULL DEFAULT 'Queued';
    ALTER TABLE followups ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();

    ALTER TABLE handoffs ADD COLUMN IF NOT EXISTS time VARCHAR(20) NOT NULL DEFAULT 'Just now';
    ALTER TABLE handoffs ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW();
  `);

  // Sync slot_seq past any existing numeric slot_id so sequence never collides
  await client.query(`
    SELECT setval(
      'slot_seq',
      GREATEST(
        1000,
        COALESCE((SELECT MAX(NULLIF(regexp_replace(slot_id, '[^0-9]', '', 'g'), '')::bigint) FROM slots), 1000)
      )
    );
  `);

  // Deduplicate any historical (doctor_id, date, time) rows before creating unique index
  await client.query(`
    DELETE FROM slots a
    USING slots b
    WHERE a.ctid < b.ctid
      AND a.doctor_id = b.doctor_id
      AND a.date = b.date
      AND a.time = b.time
      AND a.status = 'Free';
  `);

  // Unique & performance indexes
  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS slots_doc_date_time_uidx ON slots (doctor_id, date, time);
    CREATE UNIQUE INDEX IF NOT EXISTS slots_appointment_id_uidx ON slots (appointment_id) WHERE appointment_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS slots_doc_date_status_idx ON slots (doctor_id, date, status);
    CREATE INDEX IF NOT EXISTS slots_patient_phone_idx ON slots (patient_phone) WHERE patient_phone IS NOT NULL;
  `);
}

async function initDb() {
  await ensureSchemaObjects(pool);

  // Only allow the one-time legacy wipe outside production or if explicitly requested via ALLOW_INITIAL_WIPE=true
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_INITIAL_WIPE === "true"
  ) {
    const { rows: migRows } = await pool.query(
      `SELECT 1 FROM schema_migrations WHERE migration_id = 'v2_clean_slate_wipe'`,
    );
    if (migRows.length === 0) {
      console.log(
        "Running one-time clean-slate wipe of legacy pre-update tables...",
      );
      await wipeAndReinitializeFresh();
      await pool.query(
        `INSERT INTO schema_migrations (migration_id) VALUES ('v2_clean_slate_wipe') ON CONFLICT DO NOTHING`,
      );
      return;
    }
  }

  await seedDefaultDoctorsIfFirstInstall();
  await ensureRollingSlots();
}

/* ---------- Complete Wipe & Clean Slate Initialization (Admin Reset) ---------- */
async function wipeAndReinitializeFresh() {
  await pool.query(`
    DROP TABLE IF EXISTS followups CASCADE;
    DROP TABLE IF EXISTS handoffs CASCADE;
    DROP TABLE IF EXISTS slots CASCADE;
    DROP TABLE IF EXISTS doctors CASCADE;
    DROP SEQUENCE IF EXISTS slot_seq;
    DROP SEQUENCE IF EXISTS appointment_seq;
    DROP SEQUENCE IF EXISTS followup_seq;
  `);

  await ensureSchemaObjects(pool);
  await seedDefaultDoctorsIfFirstInstall(true);
  await ensureRollingSlots();
}

async function seedDefaultDoctorsIfFirstInstall(force = false) {
  if (!force) {
    const { rows: seededFlag } = await pool.query(
      `SELECT 1 FROM schema_migrations WHERE migration_id = 'v1_default_doctors_seeded'`,
    );
    if (seededFlag.length > 0) return;
  }

  await pool.query(`
    INSERT INTO doctors (doctor_id, name, department, fee, languages, days) VALUES
      ('D1', 'Dr. Rajesh Sharma', 'General Physician', 500, 'EN, HI, MR', 'Mon–Sat'),
      ('D2', 'Dr. Priya Patel', 'Cardiologist', 900, 'EN, HI, GU', 'Mon–Fri'),
      ('D3', 'Dr. Amit Verma', 'Dentist', 600, 'EN, HI', 'Tue–Sun')
    ON CONFLICT (doctor_id) DO NOTHING;

    INSERT INTO schema_migrations (migration_id)
    VALUES ('v1_default_doctors_seeded')
    ON CONFLICT DO NOTHING;
  `);
}

/* ---------- Rolling 4-Day Top-Up with Advisory Lock & Sequence IDs ---------- */
async function ensureRollingSlots() {
  const ist = getISTNow();
  const d0 = ist.dateStr;
  const d1 = addDaysToDateStr(d0, 1);
  const d2 = addDaysToDateStr(d0, 2);
  const d3 = addDaysToDateStr(d0, 3);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Transaction-scoped advisory lock prevents concurrent callers from racing on seeding
    await client.query("SELECT pg_advisory_xact_lock(74829103)");

    const { rows: existingDocs } = await client.query(
      "SELECT doctor_id FROM doctors",
    );
    const docSet = new Set(existingDocs.map((r) => r.doctor_id));

    const rollingSchedule = [
      // Today Evening OPD (17:00 – 18:00 IST)
      ["D1", d0, "17:00"],
      ["D1", d0, "17:20"],
      ["D1", d0, "17:40"],
      ["D1", d0, "18:00"],
      ["D2", d0, "17:00"],
      ["D2", d0, "17:30"],
      ["D3", d0, "18:00"],

      // Day +1 (d1)
      ["D1", d1, "10:00"],
      ["D1", d1, "10:20"],
      ["D2", d1, "11:00"],
      ["D3", d1, "17:00"],
      ["D3", d1, "17:20"],

      // Day +2 (d2)
      ["D1", d2, "10:20"],
      ["D2", d2, "10:00"],
      ["D3", d2, "17:00"],

      // Day +3 (d3)
      ["D1", d3, "17:00"],
      ["D2", d3, "17:20"],
      ["D3", d3, "17:40"],
    ];

    for (const [docId, dt, tm] of rollingSchedule) {
      if (!docSet.has(docId)) continue;
      await client.query(
        `INSERT INTO slots (slot_id, doctor_id, date, time, status, attendance_status)
         VALUES ('S' || nextval('slot_seq'), $1, $2, $3, 'Free', 'Pending')
         ON CONFLICT (doctor_id, date, time) DO NOTHING`,
        [docId, dt, tm],
      );
    }

    await client.query("COMMIT");
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

/* ---------- Patient Bot Slot Queries (True Cross-Midnight +2h IST Buffer) ---------- */
function isSlotBookableNow(
  slotDate,
  slotTime,
  istNow = getISTNow(),
  leadMinutes = 120,
) {
  const slotEpochMs = slotToISTEpochMs(slotDate, slotTime);
  const earliestAllowedEpochMs = istNow.epochMs + leadMinutes * 60 * 1000;
  return slotEpochMs >= earliestAllowedEpochMs;
}

async function getBookableDatesForDoctor(doctorId) {
  await ensureRollingSlots();
  const istNow = getISTNow();
  const { rows } = await pool.query(
    `SELECT DISTINCT date, time
     FROM slots
     WHERE doctor_id = $1 AND status = 'Free' AND date >= $2
     ORDER BY date ASC, time ASC`,
    [doctorId, istNow.dateStr],
  );

  const validDates = new Set();
  for (const row of rows) {
    if (isSlotBookableNow(row.date, row.time, istNow, 120)) {
      validDates.add(row.date);
    }
  }
  return Array.from(validDates).slice(0, 7);
}

async function getBookableSlotsForDoctorAndDate(doctorId, dateStr) {
  await ensureRollingSlots();
  const istNow = getISTNow();
  const { rows } = await pool.query(
    `SELECT slot_id, doctor_id, date, time, status
     FROM slots
     WHERE doctor_id = $1 AND date = $2 AND status = 'Free'
     ORDER BY time ASC`,
    [doctorId, dateStr],
  );

  return rows.filter((row) =>
    isSlotBookableNow(row.date, row.time, istNow, 120),
  );
}

/* ---------- Atomic Booking with Sequence Appointment ID & Duplicate Guard ---------- */
async function bookSlotForPatient({
  slotId,
  patientName,
  patientAge,
  patientPhone,
}) {
  const istNow = getISTNow();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "SELECT * FROM slots WHERE slot_id = $1 FOR UPDATE",
      [slotId],
    );
    const slot = rows[0];
    if (!slot || slot.status !== "Free") {
      await client.query("ROLLBACK");
      return { ok: false, reason: "SLOT_UNAVAILABLE" };
    }
    if (!isSlotBookableNow(slot.date, slot.time, istNow, 120)) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "LEAD_TIME_EXPIRED" };
    }

    // Prevent the same phone from booking duplicate/overlapping appointments at the exact same date & time
    const { rows: clashRows } = await client.query(
      `SELECT 1 FROM slots
       WHERE patient_phone = $1 AND status = 'Booked' AND date = $2 AND time = $3`,
      [patientPhone, slot.date, slot.time],
    );
    if (clashRows.length > 0) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "DUPLICATE_TIME_BOOKING" };
    }

    const { rows: updated } = await client.query(
      `UPDATE slots
       SET status = 'Booked',
           appointment_id = 'APT-' || nextval('appointment_seq'),
           patient_name = $2,
           patient_age = $3,
           patient_phone = $4,
           attendance_status = 'Pending'
       WHERE slot_id = $1
       RETURNING *`,
      [slotId, patientName, patientAge || null, patientPhone],
    );
    await client.query("COMMIT");
    return { ok: true, slot: updated[0] };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  initDb,
  wipeAndReinitializeFresh,
  getISTNow,
  addDaysToDateStr,
  ensureRollingSlots,
  isSlotBookableNow,
  getBookableDatesForDoctor,
  getBookableSlotsForDoctorAndDate,
  bookSlotForPatient,
};
