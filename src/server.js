require("dotenv").config();
const express = require("express");
const path = require("path");
const {
  pool,
  initDb,
  getISTNow,
  addDaysToDateStr,
  ensureRollingSlots,
  getBookableDatesForDoctor,
  getBookableSlotsForDoctorAndDate,
  bookSlotForPatient,
} = require("./db");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get(["/", "/admin"], (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});

const ADMIN_KEY = process.env.ADMIN_KEY || "admin123";
const RECEPTION_KEY = process.env.RECEPTION_KEY || "reception123";

/* ---------- Role Authentication Middleware ---------- */
function resolveRole(req) {
  const key = (req.headers["x-role-key"] || req.query.key || "").trim();
  if (key === ADMIN_KEY) return "admin";
  if (key === RECEPTION_KEY) return "reception";
  return null;
}

function requireStaff(req, res, next) {
  const role = resolveRole(req);
  if (!role) {
    return res.status(401).json({ error: "Invalid or missing role password." });
  }
  req.userRole = role;
  next();
}

function requireAdmin(req, res, next) {
  const role = resolveRole(req);
  if (role !== "admin") {
    return res
      .status(403)
      .json({
        error:
          "Admin password required to publish, edit, or remove future slots.",
      });
  }
  req.userRole = "admin";
  next();
}

/* ---------- Auth Verification Endpoint ---------- */
app.post("/api/auth/verify", (req, res) => {
  const { role, password } = req.body || {};
  if (role === "admin" && password === ADMIN_KEY) {
    return res.json({ ok: true, role: "admin" });
  }
  if (role === "reception" && password === RECEPTION_KEY) {
    return res.json({ ok: true, role: "reception" });
  }
  return res
    .status(401)
    .json({ ok: false, error: "Incorrect password for selected role." });
});

/* ---------- Full Dashboard Bootstrap Payload ---------- */
app.get("/api/admin/state", requireStaff, async (req, res) => {
  try {
    await ensureRollingSlots();
    const ist = getISTNow();
    const [doctorsRes, slotsRes, followupsRes, handoffsRes] = await Promise.all(
      [
        pool.query("SELECT * FROM doctors ORDER BY doctor_id ASC"),
        pool.query(
          "SELECT * FROM slots ORDER BY date ASC, time ASC, slot_id ASC",
        ),
        pool.query("SELECT * FROM followups ORDER BY created_at DESC, id DESC"),
        pool.query("SELECT * FROM handoffs ORDER BY id DESC"),
      ],
    );

    res.json({
      role: req.userRole,
      ist,
      doctors: doctorsRes.rows,
      slots: slotsRes.rows,
      followups: followupsRes.rows,
      handoffs: handoffsRes.rows,
    });
  } catch (err) {
    console.error("GET /api/admin/state error:", err);
    res.status(500).json({ error: "Failed to load OPD dashboard state." });
  }
});

/* ---------- Reception & Admin: Mark Present / Undo Present ---------- */
app.patch(
  "/api/admin/slots/:slotId/attendance",
  requireStaff,
  async (req, res) => {
    try {
      const { slotId } = req.params;
      const { attendance_status } = req.body || {};
      if (!["Present", "Pending"].includes(attendance_status)) {
        return res
          .status(400)
          .json({ error: "attendance_status must be Present or Pending." });
      }

      const { rows } = await pool.query(
        `UPDATE slots
       SET attendance_status = $2
       WHERE slot_id = $1 AND status = 'Booked'
       RETURNING *`,
        [slotId, attendance_status],
      );
      if (!rows[0]) {
        return res.status(404).json({ error: "Booked slot not found." });
      }

      // If reverting check-in to Pending, also remove any follow-up created from this visit
      if (attendance_status === "Pending") {
        await pool.query("DELETE FROM followups WHERE source_slot_id = $1", [
          slotId,
        ]);
      }

      res.json({ ok: true, slot: rows[0] });
    } catch (err) {
      console.error("PATCH attendance error:", err);
      res.status(500).json({ error: "Failed to update attendance." });
    }
  },
);

/* ---------- Reception & Admin: Release Booked Slot ---------- */
app.post("/api/admin/slots/:slotId/release", requireStaff, async (req, res) => {
  try {
    const { slotId } = req.params;
    const { rows } = await pool.query(
      `UPDATE slots
       SET status = 'Free',
           appointment_id = NULL,
           patient_name = NULL,
           patient_age = NULL,
           patient_phone = NULL,
           attendance_status = 'Pending'
       WHERE slot_id = $1
       RETURNING *`,
      [slotId],
    );
    if (!rows[0]) return res.status(404).json({ error: "Slot not found." });
    res.json({ ok: true, slot: rows[0] });
  } catch (err) {
    console.error("POST release error:", err);
    res.status(500).json({ error: "Failed to release slot." });
  }
});

/* ---------- Reception & Admin: Restore Released Booking (Undo) ---------- */
app.post("/api/admin/slots/:slotId/restore", requireStaff, async (req, res) => {
  try {
    const { slotId } = req.params;
    const {
      appointment_id,
      patient_name,
      patient_age,
      patient_phone,
      attendance_status,
    } = req.body || {};
    const { rows } = await pool.query(
      `UPDATE slots
       SET status = 'Booked',
           appointment_id = $2,
           patient_name = $3,
           patient_age = $4,
           patient_phone = $5,
           attendance_status = $6
       WHERE slot_id = $1
       RETURNING *`,
      [
        slotId,
        appointment_id,
        patient_name,
        patient_age || null,
        patient_phone,
        attendance_status || "Pending",
      ],
    );
    res.json({ ok: true, slot: rows[0] });
  } catch (err) {
    console.error("POST restore error:", err);
    res.status(500).json({ error: "Failed to restore booking." });
  }
});

/* ---------- Reception & Admin: Follow-Up Queue Endpoints ---------- */
app.get("/api/admin/followups", requireStaff, async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM followups ORDER BY created_at DESC, id DESC",
    );
    res.json({ followups: rows });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch follow-ups." });
  }
});

app.post("/api/admin/followups", requireStaff, async (req, res) => {
  try {
    const { source_slot_id, interval_days } = req.body || {};
    const days = Number(interval_days);
    if (![7, 14, 28].includes(days)) {
      return res
        .status(400)
        .json({ error: "interval_days must be 7, 14, or 28." });
    }

    const { rows: slotRows } = await pool.query(
      `SELECT s.*, d.name AS doctor_name, d.department
       FROM slots s
       JOIN doctors d ON d.doctor_id = s.doctor_id
       WHERE s.slot_id = $1 AND s.status = 'Booked'`,
      [source_slot_id],
    );
    const slot = slotRows[0];
    if (!slot) {
      return res
        .status(404)
        .json({ error: "Checked-in appointment slot not found." });
    }

    const followupDate = addDaysToDateStr(slot.date, days);
    const followupCode = `FU-${Math.floor(100 + Math.random() * 900)}`;

    // Replace any prior follow-up scheduled for the same visit
    await pool.query("DELETE FROM followups WHERE source_slot_id = $1", [
      source_slot_id,
    ]);

    const { rows } = await pool.query(
      `INSERT INTO followups (
        followup_code, source_slot_id, appointment_id, patient_name, patient_phone,
        doctor_id, doctor_name, department, visit_date, interval_days, followup_date
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      RETURNING *`,
      [
        followupCode,
        slot.slot_id,
        slot.appointment_id,
        slot.patient_name,
        slot.patient_phone,
        slot.doctor_id,
        slot.doctor_name,
        slot.department,
        slot.date,
        days,
        followupDate,
      ],
    );

    res.json({ ok: true, followup: rows[0] });
  } catch (err) {
    console.error("POST /api/admin/followups error:", err);
    res.status(500).json({ error: "Failed to schedule follow-up." });
  }
});

app.delete(
  "/api/admin/followups/:followupCode",
  requireStaff,
  async (req, res) => {
    try {
      const { followupCode } = req.params;
      await pool.query("DELETE FROM followups WHERE followup_code = $1", [
        followupCode,
      ]);
      res.json({ ok: true });
    } catch (err) {
      console.error("DELETE follow-up error:", err);
      res.status(500).json({ error: "Failed to undo follow-up." });
    }
  },
);

/* ---------- ADMIN ONLY: Publish, Edit, and Remove Future Slots ---------- */
app.post("/api/admin/slots/bulk", requireAdmin, async (req, res) => {
  try {
    const { doctor_id, date, start_time, count } = req.body || {};
    const blocks = Math.min(Math.max(Number(count) || 1, 1), 15);
    if (!doctor_id || !date || !start_time) {
      return res
        .status(400)
        .json({ error: "doctor_id, date, and start_time are required." });
    }

    const { rows: maxRow } = await pool.query(
      `SELECT COALESCE(MAX(NULLIF(regexp_replace(slot_id, '[^0-9]', '', 'g'), '')::int), 100) AS max_id FROM slots`,
    );
    let nextNum = (maxRow[0].max_id || 100) + 1;
    const [startH, startM] = start_time.split(":").map(Number);
    const created = [];

    for (let i = 0; i < blocks; i++) {
      const mins = startH * 60 + startM + i * 20;
      const hh = String(Math.floor(mins / 60)).padStart(2, "0");
      const mm = String(mins % 60).padStart(2, "0");
      const slotId = `S${nextNum++}`;
      const { rows } = await pool.query(
        `INSERT INTO slots (slot_id, doctor_id, date, time, status, attendance_status)
         VALUES ($1, $2, $3, $4, 'Free', 'Pending')
         RETURNING *`,
        [slotId, doctor_id, date, `${hh}:${mm}`],
      );
      created.push(rows[0]);
    }

    res.json({ ok: true, slots: created });
  } catch (err) {
    console.error("POST bulk slots error:", err);
    res.status(500).json({ error: "Failed to publish slots." });
  }
});

app.patch("/api/admin/slots/:slotId", requireAdmin, async (req, res) => {
  try {
    const { slotId } = req.params;
    const { doctor_id, date, time } = req.body || {};
    const { rows } = await pool.query(
      `UPDATE slots
       SET doctor_id = COALESCE($2, doctor_id),
           date = COALESCE($3, date),
           time = COALESCE($4, time)
       WHERE slot_id = $1 AND status = 'Free'
       RETURNING *`,
      [slotId, doctor_id, date, time],
    );
    if (!rows[0]) {
      return res
        .status(400)
        .json({ error: "Only unbooked (Free) slots can be edited." });
    }
    res.json({ ok: true, slot: rows[0] });
  } catch (err) {
    console.error("PATCH slot error:", err);
    res.status(500).json({ error: "Failed to update slot." });
  }
});

app.delete("/api/admin/slots/:slotId", requireAdmin, async (req, res) => {
  try {
    const { slotId } = req.params;
    const { rows } = await pool.query(
      `DELETE FROM slots WHERE slot_id = $1 AND status = 'Free' RETURNING *`,
      [slotId],
    );
    if (!rows[0]) {
      return res
        .status(400)
        .json({ error: "Release the booking before removing this slot." });
    }
    res.json({ ok: true, removed: rows[0] });
  } catch (err) {
    console.error("DELETE slot error:", err);
    res.status(500).json({ error: "Failed to remove slot." });
  }
});

/* ---------- Reception & Admin: Escalations ---------- */
app.patch("/api/admin/handoffs/:id", requireStaff, async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const { rows } = await pool.query(
      "UPDATE handoffs SET status = $2 WHERE id = $1 RETURNING *",
      [id, status || "Resolved"],
    );
    res.json({ ok: true, handoff: rows[0] });
  } catch (err) {
    res.status(500).json({ error: "Failed to update escalation." });
  }
});

/* ---------- WhatsApp Bot Booking API (+2 Hour IST Lead-Time Buffer) ---------- */
app.get("/api/bot/doctors", async (req, res) => {
  try {
    const { rows } = await pool.query(
      "SELECT * FROM doctors ORDER BY doctor_id ASC",
    );
    res.json({ doctors: rows });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch doctors." });
  }
});

app.get("/api/bot/dates/:doctorId", async (req, res) => {
  try {
    const dates = await getBookableDatesForDoctor(req.params.doctorId);
    res.json({ ist: getISTNow(), dates });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch available dates." });
  }
});

app.get("/api/bot/slots/:doctorId/:date", async (req, res) => {
  try {
    const slots = await getBookableSlotsForDoctorAndDate(
      req.params.doctorId,
      req.params.date,
    );
    res.json({ ist: getISTNow(), slots });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch available slots." });
  }
});

app.post("/api/bot/book", async (req, res) => {
  try {
    const { slot_id, patient_name, patient_age, patient_phone } =
      req.body || {};
    if (!slot_id || !patient_name || !patient_phone) {
      return res
        .status(400)
        .json({
          error: "slot_id, patient_name, and patient_phone are required.",
        });
    }
    const result = await bookSlotForPatient({
      slotId: slot_id,
      patientName: patient_name,
      patientAge: patient_age,
      patientPhone: patient_phone,
    });
    if (!result.ok) {
      return res.status(409).json(result);
    }
    res.json(result);
  } catch (err) {
    console.error("POST /api/bot/book error:", err);
    res.status(500).json({ error: "Booking failed." });
  }
});

const PORT = process.env.PORT || 3000;
initDb()
  .then(() => {
    app.listen(PORT, () => {
      console.log(
        `CityCare OPD server running on port ${PORT} (IST: ${getISTNow().dateStr} ${getISTNow().timeStr})`,
      );
    });
  })
  .catch((err) => {
    console.error("Database initialization failed:", err);
    process.exit(1);
  });
