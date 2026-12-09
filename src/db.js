const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_URL && process.env.DATABASE_URL.includes("neon.tech")
      ? { rejectUnauthorized: false }
      : process.env.NODE_ENV === "production"
        ? { rejectUnauthorized: false }
        : false,
});

/* ---------- IST (Asia/Kolkata) Date & Time Helpers ---------- */
function getISTNow() {
  const now = new Date();
  const istString = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
  const ist = new Date(istString);
  const year = ist.getFullYear();
  const month = String(ist.getMonth() + 1).padStart(2, "0");
  const day = String(ist.getDate()).padStart(2, "0");
  const hours = ist.getHours();
  const minutes = ist.getMinutes();

  return {
    dateStr: `${year}-${month}-${day}`,
    minutesFromMidnight: hours * 60 + minutes,
    timeStr: `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`,
  };
}

function addDaysToDateStr(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().split("T")[0];
}

function timeStrToMinutes(timeStr) {
  const [hh, mm] = String(timeStr).slice(0, 5).split(":").map(Number);
  return hh * 60 + mm;
}

/* ---------- Schema Initialization & Non-Destructive Migrations ---------- */
async function initDb() {
  await pool.query(`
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
      time VARCHAR(20) NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `);

  // Non-destructive column migrations for pre-existing Neon PostgreSQL tables
  await pool.query(`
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

  await ensureDefaultDoctors();
  await ensureRollingSlots();
}

async function ensureDefaultDoctors() {
  const { rows } = await pool.query(
    "SELECT COUNT(*)::int AS count FROM doctors",
  );
  if (rows[0].count > 0) return;

  await pool.query(`
    INSERT INTO doctors (doctor_id, name, department, fee, languages, days) VALUES
      ('D1', 'Dr. Rajesh Sharma', 'General Physician', 500, 'EN, HI, MR', 'Mon–Sat'),
      ('D2', 'Dr. Priya Patel', 'Cardiologist', 900, 'EN, HI, GU', 'Mon–Fri'),
      ('D3', 'Dr. Amit Verma', 'Dentist', 600, 'EN, HI', 'Tue–Sun')
    ON CONFLICT (doctor_id) DO NOTHING;
  `);
}

/* ---------- Rolling Dynamic Dates: Today Evening + Next 3 Days ---------- */
async function ensureRollingSlots() {
  const ist = getISTNow();
  const d0 = ist.dateStr;
  const d1 = addDaysToDateStr(d0, 1);
  const d2 = addDaysToDateStr(d0, 2);
  const d3 = addDaysToDateStr(d0, 3);

  // Check if we already have slots from Today onward
  const { rows: upcoming } = await pool.query(
    "SELECT COUNT(*)::int AS count FROM slots WHERE date >= $1",
    [d0],
  );
  if (upcoming[0].count > 0) return;

  const { rows: maxRow } = await pool.query(
    `SELECT COALESCE(MAX(NULLIF(regexp_replace(slot_id, '[^0-9]', '', 'g'), '')::int), 100) AS max_id FROM slots`,
  );
  let seq = (maxRow[0].max_id || 100) + 1;
  const nextId = () => `S${seq++}`;

  const seedRows = [
    // Today Evening OPD (17:00 – 19:00 IST)
    [
      nextId(),
      "D1",
      d0,
      "17:00",
      "Booked",
      "APT-4812",
      "Aarav Kulkarni",
      34,
      "919820112233",
      "Present",
    ],
    [
      nextId(),
      "D1",
      d0,
      "17:20",
      "Booked",
      "APT-4819",
      "Meera Deshmukh",
      52,
      "919811445566",
      "Pending",
    ],
    [nextId(), "D1", d0, "17:40", "Free", null, null, null, null, "Pending"],
    [nextId(), "D1", d0, "18:00", "Free", null, null, null, null, "Pending"],
    [
      nextId(),
      "D2",
      d0,
      "17:00",
      "Booked",
      "APT-4830",
      "Sneha Mehta",
      46,
      "919825334455",
      "Pending",
    ],
    [nextId(), "D2", d0, "17:30", "Free", null, null, null, null, "Pending"],
    [nextId(), "D3", d0, "18:00", "Free", null, null, null, null, "Pending"],

    // Tomorrow (d1) Morning + Evening
    [
      nextId(),
      "D1",
      d1,
      "10:00",
      "Booked",
      "APT-4841",
      "Vikram Nair",
      38,
      "919920778899",
      "Pending",
    ],
    [nextId(), "D1", d1, "10:20", "Free", null, null, null, null, "Pending"],
    [nextId(), "D2", d1, "11:00", "Free", null, null, null, null, "Pending"],
    [
      nextId(),
      "D3",
      d1,
      "17:00",
      "Booked",
      "APT-4845",
      "Kavita Shah",
      41,
      "919898112244",
      "Pending",
    ],
    [nextId(), "D3", d1, "17:20", "Free", null, null, null, null, "Pending"],

    // Day +2 (d2)
    [
      nextId(),
      "D2",
      d2,
      "10:00",
      "Booked",
      "APT-4852",
      "Pranav Iyer",
      61,
      "919845667788",
      "Pending",
    ],
    [nextId(), "D1", d2, "10:20", "Free", null, null, null, null, "Pending"],
    [nextId(), "D3", d2, "17:00", "Free", null, null, null, null, "Pending"],

    // Day +3 (d3)
    [nextId(), "D1", d3, "17:00", "Free", null, null, null, null, "Pending"],
    [nextId(), "D2", d3, "17:20", "Free", null, null, null, null, "Pending"],
  ];

  for (const r of seedRows) {
    await pool.query(
      `INSERT INTO slots (slot_id, doctor_id, date, time, status, appointment_id, patient_name, patient_age, patient_phone, attendance_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (slot_id) DO NOTHING`,
      r,
    );
  }

  // Seed 1 sample follow-up & 1 sample handoff if empty
  const { rows: fuCount } = await pool.query(
    "SELECT COUNT(*)::int AS count FROM followups",
  );
  if (fuCount[0].count === 0) {
    const firstSlot = seedRows[0][0];
    await pool.query(
      `INSERT INTO followups (followup_code, source_slot_id, appointment_id, patient_name, patient_phone, doctor_id, doctor_name, department, visit_date, interval_days, followup_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (followup_code) DO NOTHING`,
      [
        "FU-901",
        firstSlot,
        "APT-4812",
        "Aarav Kulkarni",
        "919820112233",
        "D1",
        "Dr. Rajesh Sharma",
        "General Physician",
        d0,
        14,
        addDaysToDateStr(d0, 14),
      ],
    );
  }

  const { rows: hoCount } = await pool.query(
    "SELECT COUNT(*)::int AS count FROM handoffs",
  );
  if (hoCount[0].count === 0) {
    await pool.query(`
      INSERT INTO handoffs (phone, message, status, time) VALUES
        ('919811445566', 'Need help locating ultrasound wing on 2nd floor.', 'Open', '02:05 PM'),
        ('919825334455', 'Do you accept Star Health cashless card for ECG?', 'Resolved', '11:30 AM');
    `);
  }
}

/* ---------- Patient Bot Slot Queries (+2 Hour IST Lead-Time Buffer) ---------- */
function isSlotBookableNow(
  slotDate,
  slotTime,
  istNow = getISTNow(),
  leadMinutes = 120,
) {
  if (slotDate > istNow.dateStr) return true;
  if (slotDate < istNow.dateStr) return false;
  const earliestAllowedMinutes = istNow.minutesFromMidnight + leadMinutes;
  return timeStrToMinutes(slotTime) >= earliestAllowedMinutes;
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

    const appointmentId = `APT-${Math.floor(1000 + Math.random() * 9000)}`;
    const { rows: updated } = await client.query(
      `UPDATE slots
       SET status = 'Booked',
           appointment_id = $2,
           patient_name = $3,
           patient_age = $4,
           patient_phone = $5,
           attendance_status = 'Pending'
       WHERE slot_id = $1
       RETURNING *`,
      [slotId, appointmentId, patientName, patientAge || null, patientPhone],
    );
    await client.query("COMMIT");
    return { ok: true, slot: updated[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  initDb,
  getISTNow,
  addDaysToDateStr,
  ensureRollingSlots,
  isSlotBookableNow,
  getBookableDatesForDoctor,
  getBookableSlotsForDoctorAndDate,
  bookSlotForPatient,
};
