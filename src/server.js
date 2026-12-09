require("dotenv").config();
const express = require("express");
const path = require("path");
const {
  pool,
  initDb,
  wipeAndReinitializeFresh,
  getISTNow,
  addDaysToDateStr,
  ensureRollingSlots,
  getBookableDatesForDoctor,
  getBookableSlotsForDoctorAndDate,
  bookSlotForPatient,
} = require("./db");
const {
  TRANSLATIONS,
  getT,
  localizeSpecialty,
  localizeFaq,
} = require("./i18n");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

app.get(["/", "/admin"], (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});

const ADMIN_KEY = process.env.ADMIN_KEY || "admin123";
const RECEPTION_KEY = process.env.RECEPTION_KEY || "reception123";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "citycare_verify_token";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || "";

const userLangs = new Map();
const sessions = new Map();

/* ---------- Meta WhatsApp Cloud API Sender ---------- */
async function sendWhatsApp(to, payload) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.warn(
      "[WhatsApp NOT SENT - Missing WHATSAPP_TOKEN or PHONE_NUMBER_ID in .env]",
      {
        to,
        hasToken: Boolean(WHATSAPP_TOKEN),
        hasPhoneId: Boolean(PHONE_NUMBER_ID),
      },
      JSON.stringify(payload),
    );
    return;
  }
  const cleanTo = String(to).replace(/\D/g, "");
  const res = await fetch(
    `https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${WHATSAPP_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: cleanTo,
        ...payload,
      }),
    },
  );
  const responseText = await res.text();
  if (!res.ok) {
    console.error("❌ WhatsApp Graph API error:", res.status, responseText);
  } else {
    console.log("✅ WhatsApp reply sent to", cleanTo, responseText);
  }
}

async function sendText(to, body) {
  return sendWhatsApp(to, { type: "text", text: { body } });
}

async function sendLanguageMenu(to) {
  return sendWhatsApp(to, {
    type: "interactive",
    interactive: {
      type: "list",
      body: {
        text: "Welcome to *CityCare Hospital* 🏥\nPlease choose your preferred language:\n\nभाषा चुनें · भाषा निवडा · ભાષા પસંદ કરો",
      },
      action: {
        button: "Select Language",
        sections: [
          {
            title: "Languages",
            rows: [
              {
                id: "LANG_en",
                title: "English",
                description: "Continue in English",
              },
              {
                id: "LANG_hi",
                title: "हिन्दी (Hindi)",
                description: "हिन्दी में आगे बढ़ें",
              },
              {
                id: "LANG_mr",
                title: "मराठी (Marathi)",
                description: "मराठीत पुढे जा",
              },
              {
                id: "LANG_gu",
                title: "ગુજરાતી (Gujarati)",
                description: "ગુજરાતીમાં આગળ વધો",
              },
            ],
          },
        ],
      },
    },
  });
}

async function sendMainMenu(to, lang) {
  const t = getT(lang);
  return sendWhatsApp(to, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: t.welcome },
      action: {
        buttons: [
          {
            type: "reply",
            reply: { id: "ACT_BOOK", title: t.bookBtn.slice(0, 20) },
          },
          {
            type: "reply",
            reply: { id: "ACT_MY_APPTS", title: t.myApptsBtn.slice(0, 20) },
          },
          {
            type: "reply",
            reply: { id: "ACT_DESK", title: t.deskBtn.slice(0, 20) },
          },
        ],
      },
    },
  });
}

/* ---------- Meta WhatsApp Webhook Verification & Incoming Handler ---------- */
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("WhatsApp webhook verified successfully.");
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0]?.value;

    // Log delivery/failure statuses from Meta (e.g., error 131030 recipient not allowed)
    if (change?.statuses?.length) {
      for (const st of change.statuses) {
        if (st.status === "failed") {
          console.error(
            "❌ WhatsApp delivery failed:",
            JSON.stringify(st.errors),
          );
        }
      }
      return res.sendStatus(200);
    }

    const msg = change?.messages?.[0];
    if (!msg) return res.sendStatus(200);

    const from = msg.from;
    console.log("📩 Incoming WhatsApp message from", from, "type:", msg.type);
    const interactiveId =
      msg.interactive?.button_reply?.id ||
      msg.interactive?.list_reply?.id ||
      "";
    const textBody = (msg.text?.body || "").trim();
    const upperText = textBody.toUpperCase();

    // Language switch or first-time greeting
    if (interactiveId.startsWith("LANG_")) {
      const chosen = interactiveId.replace("LANG_", "");
      const validLang = TRANSLATIONS[chosen] ? chosen : "en";
      userLangs.set(from, validLang);
      sessions.delete(from);
      const t = getT(validLang);
      await sendText(from, t.langChanged);
      await sendMainMenu(from, validLang);
      return res.sendStatus(200);
    }

    if (
      ["HI", "HELLO", "START", "MENU", "LANGUAGE", "भाषा", "ભાષા"].includes(
        upperText,
      )
    ) {
      sessions.delete(from);
      if (
        !userLangs.has(from) ||
        ["LANGUAGE", "भाषा", "ભાષા"].includes(upperText)
      ) {
        await sendLanguageMenu(from);
      } else {
        await sendMainMenu(from, userLangs.get(from));
      }
      return res.sendStatus(200);
    }

    if (!userLangs.has(from)) {
      await sendLanguageMenu(from);
      return res.sendStatus(200);
    }

    const lang = userLangs.get(from);
    const t = getT(lang);
    const session = sessions.get(from) || {};

    // Main Menu Actions
    if (interactiveId === "ACT_BOOK") {
      const { rows: doctors } = await pool.query(
        "SELECT * FROM doctors ORDER BY doctor_id ASC",
      );
      sessions.set(from, { step: "SELECT_DOCTOR" });
      await sendWhatsApp(from, {
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: t.chooseDoc },
          action: {
            button: t.bookBtn.slice(0, 20),
            sections: [
              {
                title: "OPD Consultants",
                rows: doctors.map((d) => ({
                  id: `DOC_${d.doctor_id}`,
                  title: d.name.slice(0, 24),
                  description:
                    `${localizeSpecialty(lang, d.department)} · ₹${d.fee}`.slice(
                      0,
                      72,
                    ),
                })),
              },
            ],
          },
        },
      });
      return res.sendStatus(200);
    }

    if (interactiveId === "ACT_MY_APPTS") {
      const ist = getISTNow();
      const { rows } = await pool.query(
        `SELECT s.appointment_id, s.patient_name, s.date, s.time, d.name AS doctor_name
         FROM slots s
         JOIN doctors d ON d.doctor_id = s.doctor_id
         WHERE s.patient_phone = $1 AND s.status = 'Booked' AND s.date >= $2
         ORDER BY s.date ASC, s.time ASC`,
        [from, ist.dateStr],
      );
      await sendText(from, rows.length ? t.activeList(rows) : t.noBookings);
      return res.sendStatus(200);
    }

    if (interactiveId === "ACT_DESK") {
      sessions.set(from, { step: "DESK_MESSAGE" });
      await sendText(from, t.askDesk);
      return res.sendStatus(200);
    }

    // Step 1: Doctor Selected -> Show Available Dates (+2h IST buffer applied)
    if (interactiveId.startsWith("DOC_")) {
      const doctorId = interactiveId.replace("DOC_", "");
      const dates = await getBookableDatesForDoctor(doctorId);
      if (!dates.length) {
        await sendText(from, t.noDates);
        await sendMainMenu(from, lang);
        return res.sendStatus(200);
      }
      sessions.set(from, { step: "SELECT_DATE", doctorId });
      await sendWhatsApp(from, {
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: t.chooseDate },
          action: {
            button: "Select Date",
            sections: [
              {
                title: "Available Dates",
                rows: dates.map((dt) => ({
                  id: `DATE_${dt}`,
                  title: dt,
                  description: "OPD slots open (+2h buffer)",
                })),
              },
            ],
          },
        },
      });
      return res.sendStatus(200);
    }

    // Step 2: Date Selected -> Show Available Time Slots (+2h IST buffer applied)
    if (interactiveId.startsWith("DATE_") && session.doctorId) {
      const dateStr = interactiveId.replace("DATE_", "");
      const freeSlots = await getBookableSlotsForDoctorAndDate(
        session.doctorId,
        dateStr,
      );
      if (!freeSlots.length) {
        await sendText(from, t.noSlots);
        return res.sendStatus(200);
      }
      sessions.set(from, { ...session, step: "SELECT_SLOT", dateStr });
      await sendWhatsApp(from, {
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: t.chooseTime },
          action: {
            button: "Select Time",
            sections: [
              {
                title: `${dateStr} Slots`,
                rows: freeSlots.slice(0, 10).map((s) => ({
                  id: `SLOT_${s.slot_id}`,
                  title: `${s.time} IST`,
                  description: `Slot ${s.slot_id}`,
                })),
              },
            ],
          },
        },
      });
      return res.sendStatus(200);
    }

    // Step 3: Time Slot Selected -> Ask Patient Name
    if (interactiveId.startsWith("SLOT_")) {
      const slotId = interactiveId.replace("SLOT_", "");
      sessions.set(from, { ...session, step: "ASK_NAME", slotId });
      await sendText(from, t.askName);
      return res.sendStatus(200);
    }

    // Text Steps: Name -> Age -> Confirm Booking, or Reception Escalation
    if (textBody) {
      if (session.step === "ASK_NAME") {
        const cleanName = textBody.replace(/\s+/g, " ").trim();
        if (cleanName.length < 2) {
          await sendText(from, t.askName);
          return res.sendStatus(200);
        }
        sessions.set(from, {
          ...session,
          step: "ASK_AGE",
          patientName: cleanName,
        });
        await sendText(from, t.askAge);
        return res.sendStatus(200);
      }

      if (session.step === "ASK_AGE") {
        const age = parseInt(textBody, 10);
        if (isNaN(age) || age < 1 || age > 110) {
          await sendText(from, t.invalidAge);
          return res.sendStatus(200);
        }
        const safeName = (session.patientName || "").trim();
        if (!safeName) {
          sessions.set(from, { ...session, step: "ASK_NAME" });
          await sendText(from, t.askName);
          return res.sendStatus(200);
        }
        const booking = await bookSlotForPatient({
          slotId: session.slotId,
          patientName: safeName,
          patientAge: age,
          patientPhone: from,
        });
        sessions.delete(from);
        if (!booking.ok) {
          const reasonMsg =
            booking.reason === "LEAD_TIME_EXPIRED"
              ? t.leadTimeExpired
              : booking.reason === "DUPLICATE_TIME_BOOKING"
                ? t.duplicateTimeBooking
                : t.slotTaken;
          await sendText(from, reasonMsg);
          await sendMainMenu(from, lang);
          return res.sendStatus(200);
        }
        const { rows: docRows } = await pool.query(
          "SELECT name FROM doctors WHERE doctor_id = $1",
          [booking.slot.doctor_id],
        );
        await sendText(
          from,
          t.booked({
            ...booking.slot,
            doctor_name: docRows[0]?.name || "Consultant",
          }),
        );
        return res.sendStatus(200);
      }

      if (session.step === "DESK_MESSAGE") {
        const ist = getISTNow();
        await pool.query(
          `INSERT INTO handoffs (phone, message, status, time) VALUES ($1, $2, 'Open', $3)`,
          [from, textBody, `${ist.timeStr} IST`],
        );
        sessions.delete(from);
        await sendText(from, t.deskLogged);
        return res.sendStatus(200);
      }
    }

    await sendMainMenu(from, lang);
    return res.sendStatus(200);
  } catch (err) {
    console.error("POST /webhook error:", err);
    if (!res.headersSent) return res.sendStatus(200);
  }
});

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

/* ---------- Reception & Admin: Release & Restore Booked Slot ---------- */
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
  const client = await pool.connect();
  try {
    const { source_slot_id, interval_days } = req.body || {};
    const days = Number(interval_days);
    if (![7, 14, 28].includes(days)) {
      return res
        .status(400)
        .json({ error: "interval_days must be 7, 14, or 28." });
    }

    await client.query("BEGIN");
    const { rows: slotRows } = await client.query(
      `SELECT s.*, d.name AS doctor_name, d.department
       FROM slots s
       JOIN doctors d ON d.doctor_id = s.doctor_id
       WHERE s.slot_id = $1 AND s.status = 'Booked'`,
      [source_slot_id],
    );
    const slot = slotRows[0];
    if (!slot) {
      await client.query("ROLLBACK");
      return res
        .status(404)
        .json({ error: "Checked-in appointment slot not found." });
    }

    const followupDate = addDaysToDateStr(slot.date, days);

    await client.query("DELETE FROM followups WHERE source_slot_id = $1", [
      source_slot_id,
    ]);

    const { rows } = await client.query(
      `INSERT INTO followups (
        followup_code, source_slot_id, appointment_id, patient_name, patient_phone,
        doctor_id, doctor_name, department, visit_date, interval_days, followup_date
      ) VALUES ('FU-' || nextval('followup_seq'),$1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
      RETURNING *`,
      [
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
    await client.query("COMMIT");

    res.json({ ok: true, followup: rows[0] });
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    console.error("POST /api/admin/followups error:", err);
    res.status(500).json({ error: "Failed to schedule follow-up." });
  } finally {
    client.release();
  }
});

app.delete(
  "/api/admin/followups/:followupCode",
  requireStaff,
  async (req, res) => {
    try {
      const { followupCode } = req.params;
      const { rows } = await pool.query(
        "DELETE FROM followups WHERE followup_code = $1 RETURNING *",
        [followupCode],
      );
      if (!rows[0]) {
        return res.status(404).json({ error: "Follow-up record not found." });
      }
      res.json({ ok: true, removed: rows[0] });
    } catch (err) {
      console.error("DELETE /api/admin/followups error:", err);
      res.status(500).json({ error: "Failed to remove follow-up." });
    }
  },
);

/* ---------- ADMIN ONLY: Wipe Old Tables & Start Fresh ---------- */
app.post("/api/admin/reset-fresh", requireAdmin, async (req, res) => {
  try {
    sessions.clear();
    await wipeAndReinitializeFresh();
    res.json({
      ok: true,
      message:
        "All old tables dropped and recreated with clean open slots ready for WhatsApp.",
    });
  } catch (err) {
    console.error("POST /api/admin/reset-fresh error:", err);
    res.status(500).json({ error: "Failed to reset database tables." });
  }
});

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

    const [startH, startM] = start_time.split(":").map(Number);
    const created = [];

    for (let i = 0; i < blocks; i++) {
      const mins = startH * 60 + startM + i * 20;
      const hh = String(Math.floor(mins / 60)).padStart(2, "0");
      const mm = String(mins % 60).padStart(2, "0");
      const { rows } = await pool.query(
        `INSERT INTO slots (slot_id, doctor_id, date, time, status, attendance_status)
         VALUES ('S' || nextval('slot_seq'), $1, $2, $3, 'Free', 'Pending')
         ON CONFLICT (doctor_id, date, time) DO NOTHING
         RETURNING *`,
        [doctor_id, date, `${hh}:${mm}`],
      );
      if (rows[0]) created.push(rows[0]);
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

/* ---------- Localized Patient Bot REST APIs (+2h IST Lead-Time Buffer) ---------- */
app.get("/api/bot/menu", (req, res) => {
  const lang = (req.query.lang || "en").toLowerCase();
  const t = getT(lang);
  res.json({
    lang,
    langName: t.langName,
    hospitalName: t.hospitalName,
    welcome: t.welcome,
    openMenuBtn: t.openMenuBtn,
    sectionServices: t.sectionServices,
    items: [
      { id: "book", title: t.menuBookTitle, description: t.menuBookDesc },
      {
        id: "appointments",
        title: t.menuApptTitle,
        description: t.menuApptDesc,
      },
      { id: "faq", title: t.menuFaqTitle, description: t.menuFaqDesc },
      {
        id: "handoff",
        title: t.menuHandoffTitle,
        description: t.menuHandoffDesc,
      },
      { id: "language", title: t.menuLangTitle, description: t.menuLangDesc },
    ],
  });
});

app.get("/api/bot/doctors", async (req, res) => {
  try {
    const lang = (req.query.lang || "en").toLowerCase();
    const { rows } = await pool.query(
      "SELECT * FROM doctors ORDER BY doctor_id ASC",
    );
    const doctors = rows.map((doc) => ({
      ...doc,
      localized_department: localizeSpecialty(lang, doc.department),
    }));
    res.json({ doctors });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch doctors." });
  }
});

app.get("/api/bot/faqs", (req, res) => {
  const lang = (req.query.lang || "en").toLowerCase();
  const t = getT(lang);
  const faqs = [1, 2, 3, 4].map((id) => localizeFaq(lang, { id }));
  res.json({
    header: t.faqHeader,
    body: t.faqBody,
    viewFaqsBtn: t.viewFaqsBtn,
    section: t.faqSection,
    faqs,
  });
});

app.get("/api/bot/dates/:doctorId", async (req, res) => {
  try {
    const lang = (req.query.lang || "en").toLowerCase();
    const t = getT(lang);
    const { rows: docRows } = await pool.query(
      "SELECT * FROM doctors WHERE doctor_id = $1",
      [req.params.doctorId],
    );
    const doc = docRows[0];
    const dates = await getBookableDatesForDoctor(req.params.doctorId);

    res.json({
      ist: getISTNow(),
      dates,
      prompt: doc
        ? dates.length
          ? t.selectDateBody(doc.fee)
          : t.noSlotsDoc(doc.name, localizeSpecialty(lang, doc.department))
        : t.noDocs,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch available dates." });
  }
});

app.get("/api/bot/slots/:doctorId/:date", async (req, res) => {
  try {
    const lang = (req.query.lang || "en").toLowerCase();
    const t = getT(lang);
    const { rows: docRows } = await pool.query(
      "SELECT * FROM doctors WHERE doctor_id = $1",
      [req.params.doctorId],
    );
    const doc = docRows[0];
    const slots = await getBookableSlotsForDoctorAndDate(
      req.params.doctorId,
      req.params.date,
    );

    res.json({
      ist: getISTNow(),
      header: t.slotsOnHeader(req.params.date),
      prompt: doc ? t.chooseSlotBody(doc.name) : "",
      slots,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch available slots." });
  }
});

app.post("/api/bot/book", async (req, res) => {
  try {
    const {
      slot_id,
      patient_name,
      patient_age,
      patient_phone,
      lang = "en",
    } = req.body || {};
    const t = getT(lang);
    const cleanName = String(patient_name || "").trim();
    if (!slot_id || !cleanName || !patient_phone) {
      return res
        .status(400)
        .json({
          error: "slot_id, patient_name, and patient_phone are required.",
        });
    }
    const result = await bookSlotForPatient({
      slotId: slot_id,
      patientName: cleanName,
      patientAge: patient_age,
      patientPhone: patient_phone,
    });
    if (!result.ok) {
      return res.status(409).json(result);
    }

    const { rows: docRows } = await pool.query(
      "SELECT * FROM doctors WHERE doctor_id = $1",
      [result.slot.doctor_id],
    );
    const doc = docRows[0] || { name: "Doctor", department: "" };
    const message = t.bookingConfirmed(
      result.slot.appointment_id,
      result.slot.patient_name,
      result.slot.patient_age || "-",
      doc.name,
      localizeSpecialty(lang, doc.department),
      result.slot.date,
      result.slot.time,
      result.slot.slot_id,
    );

    res.json({ ...result, message });
  } catch (err) {
    console.error("POST /api/bot/book error:", err);
    res.status(500).json({ error: "Booking failed." });
  }
});

app.get("/api/bot/appointments/:phone", async (req, res) => {
  try {
    const lang = (req.query.lang || "en").toLowerCase();
    const t = getT(lang);
    const { rows } = await pool.query(
      `SELECT s.*, d.name AS doctor_name, d.department
       FROM slots s
       JOIN doctors d ON d.doctor_id = s.doctor_id
       WHERE s.patient_phone = $1 AND s.status = 'Booked'
       ORDER BY s.date ASC, s.time ASC`,
      [req.params.phone],
    );
    const appointments = rows.map((r) => ({
      ...r,
      localized_department: localizeSpecialty(lang, r.department),
    }));
    res.json({
      appointments,
      message: appointments.length ? t.myApptsHeader : t.noAppts,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch patient appointments." });
  }
});

app.post("/api/bot/appointments/:appointmentId/cancel", async (req, res) => {
  try {
    const { appointmentId } = req.params;
    const { lang = "en", reschedule = false } = req.body || {};
    const t = getT(lang);

    const { rows: existing } = await pool.query(
      `SELECT s.*, d.name AS doctor_name, d.department
       FROM slots s
       JOIN doctors d ON d.doctor_id = s.doctor_id
       WHERE s.appointment_id = $1 AND s.status = 'Booked'`,
      [appointmentId],
    );
    const appt = existing[0];
    if (!appt) {
      return res.status(404).json({ ok: false, message: t.apptNotFound });
    }

    await pool.query(
      `UPDATE slots
       SET status = 'Free',
           appointment_id = NULL,
           patient_name = NULL,
           patient_age = NULL,
           patient_phone = NULL,
           attendance_status = 'Pending'
       WHERE slot_id = $1`,
      [appt.slot_id],
    );

    const message = reschedule
      ? t.rescheduleStarted(appointmentId, appt.doctor_name)
      : t.apptCancelled(appointmentId, appt.doctor_name, appt.date, appt.time);

    res.json({ ok: true, doctor_id: appt.doctor_id, message });
  } catch (err) {
    console.error("POST /api/bot/appointments/cancel error:", err);
    res.status(500).json({ error: "Failed to cancel appointment." });
  }
});

app.post("/api/bot/handoff", async (req, res) => {
  try {
    const { phone, message, lang = "en" } = req.body || {};
    const t = getT(lang);
    if (!phone || !message) {
      return res.status(400).json({ error: "phone and message are required." });
    }

    const ist = getISTNow();
    const { rows } = await pool.query(
      `INSERT INTO handoffs (phone, message, status, time)
       VALUES ($1, $2, 'Open', $3)
       RETURNING *`,
      [phone, message, `${ist.timeStr} IST`],
    );

    res.json({
      ok: true,
      handoff: rows[0],
      reply: t.handoffConnected,
      resumeBotBtn: t.resumeBotBtn,
    });
  } catch (err) {
    console.error("POST /api/bot/handoff error:", err);
    res.status(500).json({ error: "Failed to create reception handoff." });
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
