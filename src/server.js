require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const path = require("path");
const {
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
} = require("./db");
const {
  TRANSLATIONS,
  getT,
  localizeSpecialty,
  localizeFaq,
  formatDateLabel,
} = require("./i18n");

const app = express();
// Keep the raw body so the Meta webhook signature can be verified (optional, see META_APP_SECRET)
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  }),
);
app.use(express.static(path.join(__dirname, "..", "public")));

app.get(["/", "/admin"], (req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});

const ADMIN_KEY = process.env.ADMIN_KEY || "admin123";
const RECEPTION_KEY = process.env.RECEPTION_KEY || "reception123";
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "citycare_verify_token";
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN || "";
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID || "";
const GRAPH_VERSION = process.env.GRAPH_VERSION || "v20.0";
const META_APP_SECRET = process.env.META_APP_SECRET || ""; // optional for demo

/* ---------- In-memory chat state (demo) ---------- */
const userLangs = new Map();
const sessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000;

function getSession(from) {
  const s = sessions.get(from);
  if (!s) return {};
  if (Date.now() - s._ts > SESSION_TTL_MS) {
    sessions.delete(from);
    return {};
  }
  return s;
}
function setSession(from, data) {
  sessions.set(from, { ...data, _ts: Date.now() });
}

/* ---------- Meta WhatsApp Cloud API Sender ---------- */
async function sendWhatsApp(to, payload) {
  if (!WHATSAPP_TOKEN || !PHONE_NUMBER_ID) {
    console.warn(
      "[WhatsApp NOT SENT - Missing WHATSAPP_TOKEN or PHONE_NUMBER_ID in .env]",
      JSON.stringify(payload),
    );
    return;
  }
  const cleanTo = String(to).replace(/\D/g, "");
  const res = await fetch(
    `https://graph.facebook.com/${GRAPH_VERSION}/${PHONE_NUMBER_ID}/messages`,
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
      signal: AbortSignal.timeout(10000),
    },
  );
  const responseText = await res.text();
  if (!res.ok) {
    console.error("❌ WhatsApp Graph API error:", res.status, responseText);
  }
}

const sendText = (to, body) =>
  sendWhatsApp(to, { type: "text", text: { body } });

const sendButtons = (to, body, buttons) =>
  sendWhatsApp(to, {
    type: "interactive",
    interactive: {
      type: "button",
      body: { text: body },
      action: {
        buttons: buttons.map(([id, title]) => ({
          type: "reply",
          reply: { id, title: String(title).slice(0, 20) },
        })),
      },
    },
  });

const sendList = (to, { body, button, title, rows }) =>
  sendWhatsApp(to, {
    type: "interactive",
    interactive: {
      type: "list",
      body: { text: body },
      action: {
        button: String(button).slice(0, 20),
        sections: [
          {
            title: String(title).slice(0, 24),
            rows: rows.slice(0, 10).map((r) => ({
              id: r.id,
              title: String(r.title).slice(0, 24),
              ...(r.description
                ? { description: String(r.description).slice(0, 72) }
                : {}),
            })),
          },
        ],
      },
    },
  });

/* ---------- Conversation screens ---------- */
async function sendLanguageMenu(to) {
  return sendList(to, {
    body: "Welcome to *CityCare Hospital* 🏥\nPlease choose your preferred language:\n\nभाषा चुनें · भाषा निवडा · ભાષા પસંદ કરો",
    button: "Select Language",
    title: "Languages",
    rows: [
      { id: "LANG_en", title: "English", description: "Continue in English" },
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
  });
}

async function sendMainMenu(to, lang) {
  const t = getT(lang);
  return sendButtons(to, t.welcome, [
    ["ACT_BOOK", t.bookBtn],
    ["ACT_MY_APPTS", t.myApptsBtn],
    ["ACT_DESK", t.deskBtn],
  ]);
}

// Step 2 of the flow: choose speciality
async function sendSpecialtyList(from, lang) {
  const t = getT(lang);
  const { rows } = await pool.query(
    "SELECT doctor_id, name, department FROM doctors ORDER BY department ASC, doctor_id ASC",
  );
  if (!rows.length) {
    await sendText(from, t.noDocs);
    return;
  }
  const byDept = new Map();
  for (const d of rows) {
    if (!byDept.has(d.department)) byDept.set(d.department, []);
    byDept.get(d.department).push(d.name);
  }
  const specialtyRows = [...byDept.entries()]
    .slice(0, 9)
    .map(([dept, names]) => ({
      id: `SPEC_${dept}`,
      title: localizeSpecialty(lang, dept),
      description: names.join(", "),
    }));
  specialtyRows.push({
    id: "ACT_MENU",
    title: t.menuRowTitle,
    description: t.menuRowDesc,
  });
  setSession(from, { step: "SELECT_SPECIALTY" });
  await sendList(from, {
    body: t.chooseSpecialty,
    button: t.selectSpecialtyBtn,
    title: t.specialtiesTitle,
    rows: specialtyRows,
  });
}

async function sendDoctorList(from, lang, dept) {
  const t = getT(lang);
  const { rows } = await pool.query(
    "SELECT * FROM doctors WHERE department = $1 ORDER BY doctor_id ASC",
    [dept],
  );
  await sendList(from, {
    body: t.chooseDoctorIn(localizeSpecialty(lang, dept)),
    button: t.selectDoctorBtn,
    title: t.consultantsTitle,
    rows: rows.map((d) => ({
      id: `DOC_${d.doctor_id}`,
      title: d.name,
      description: `₹${d.fee}`,
    })),
  });
}

// Step 3 of the flow: choose date
async function sendDateList(from, lang, session) {
  const t = getT(lang);
  const dates = await getBookableDatesForDoctor(session.doctorId);
  if (!dates.length) {
    await sendText(from, t.noDates);
    await sendSpecialtyList(from, lang);
    return;
  }
  setSession(from, { ...session, step: "SELECT_DATE" });
  const { rows: docRows } = await pool.query(
    "SELECT fee FROM doctors WHERE doctor_id = $1",
    [session.doctorId],
  );
  await sendList(from, {
    body: docRows[0] ? t.selectDateBody(docRows[0].fee) : t.chooseDate,
    button: t.selectDateBtn,
    title: t.availableDatesTitle,
    rows: dates.map((dt) => ({
      id: `DATE_${dt}`,
      title: formatDateLabel(lang, dt),
      description: t.dateRowDesc,
    })),
  });
}

// Step 4: choose a time. Only slots that are still in the future (IST) are returned,
// so a patient asking at 2:00 PM never sees slots before 2:00 PM.
async function sendSlotList(from, lang, session, dateStr, offset = 0) {
  const t = getT(lang);
  const slots = await getBookableSlotsForDoctorAndDate(
    session.doctorId,
    dateStr,
  );
  if (!slots.length) {
    await sendText(from, t.noSlots);
    await sendDateList(from, lang, session);
    return;
  }
  const PAGE = 9;
  const paged = slots.length > 10;
  const view = paged ? slots.slice(offset, offset + PAGE) : slots;
  const rows = view.map((s) => ({
    id: `SLOT_${s.slot_id}`,
    title: `${s.time} IST`,
    description: t.slotRowDesc,
  }));
  if (paged && offset + PAGE < slots.length) {
    rows.push({
      id: `MORE_${offset + PAGE}`,
      title: t.moreTimes,
      description: t.moreTimesDesc,
    });
  }
  setSession(from, { ...session, step: "SELECT_SLOT", dateStr });
  await sendList(from, {
    body: t.chooseTime,
    button: t.selectTimeBtn,
    title: t.slotsSectionTitle(formatDateLabel(lang, dateStr)),
    rows,
  });
}

async function getSlotWithDoctor(slotId) {
  const { rows } = await pool.query(
    `SELECT s.*, d.name AS doctor_name, d.department
     FROM slots s JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE s.slot_id = $1`,
    [slotId],
  );
  return rows[0];
}

// Final step: Confirm / Cancel / Reschedule
async function sendSummary(from, lang, session) {
  const t = getT(lang);
  const slot = await getSlotWithDoctor(session.slotId);
  if (!slot) {
    await sendText(from, t.errorGeneric);
    await sendMainMenu(from, lang);
    return;
  }
  setSession(from, { ...session, step: "CONFIRM" });
  await sendButtons(
    from,
    t.summary({
      dept: localizeSpecialty(lang, slot.department),
      doctor: slot.doctor_name,
      date: slot.date,
      time: slot.time,
      name: session.patientName,
      age: session.patientAge,
    }),
    [
      ["CONFIRM_BOOK", t.confirmBtn],
      ["DECLINE_BOOK", t.cancelBtn],
      ["RESCHEDULE_BOOK", t.rescheduleBtn],
    ],
  );
}

async function getOwnBooking(appointmentId, phone) {
  const { rows } = await pool.query(
    `SELECT s.*, d.name AS doctor_name, d.department
     FROM slots s JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE s.appointment_id = $1 AND s.patient_phone = $2 AND s.status = 'Booked'`,
    [appointmentId, phone],
  );
  return rows[0];
}

async function releaseSlot(slotId) {
  await pool.query(
    `UPDATE slots
     SET status = 'Free', appointment_id = NULL, patient_name = NULL,
         patient_age = NULL, patient_phone = NULL, attendance_status = 'Pending'
     WHERE slot_id = $1`,
    [slotId],
  );
  await pool.query("DELETE FROM followups WHERE source_slot_id = $1", [slotId]);
}

const toAsciiDigits = (s) =>
  String(s)
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966)
    .replace(/[૦-૯]/g, (d) => d.charCodeAt(0) - 0x0ae6);

/* ---------- Incoming message handler ---------- */
const GREETINGS = ["HI", "HELLO", "START", "MENU", "LANGUAGE", "भाषा", "ભાષા"];
const LANGUAGE_WORDS = ["LANGUAGE", "भाषा", "ભાષા"];
const TEXT_STEPS = ["ASK_NAME", "ASK_AGE", "DESK_MESSAGE"];

async function handleMessage(msg) {
  const from = msg.from;
  const interactiveId =
    msg.interactive?.button_reply?.id || msg.interactive?.list_reply?.id || "";
  const textBody = (msg.text?.body || "").trim();
  const upperText = textBody.toUpperCase();
  console.log(
    `📩 WhatsApp message from …${String(from).slice(-4)} type=${msg.type}`,
  );

  // 1) Language
  if (interactiveId.startsWith("LANG_")) {
    const chosen = interactiveId.replace("LANG_", "");
    const validLang = Object.hasOwn(TRANSLATIONS, chosen) ? chosen : "en";
    userLangs.set(from, validLang);
    sessions.delete(from);
    await sendText(from, getT(validLang).langChanged);
    await sendSpecialtyList(from, validLang); // straight to speciality
    return;
  }

  const session = getSession(from);
  const inTextStep = TEXT_STEPS.includes(session.step);
  if (
    !interactiveId &&
    GREETINGS.includes(upperText) &&
    (!inTextStep || upperText === "MENU")
  ) {
    sessions.delete(from);
    if (!userLangs.has(from) || LANGUAGE_WORDS.includes(upperText)) {
      await sendLanguageMenu(from);
    } else {
      await sendMainMenu(from, userLangs.get(from));
    }
    return;
  }

  if (!userLangs.has(from)) {
    await sendLanguageMenu(from);
    return;
  }
  const lang = userLangs.get(from);
  const t = getT(lang);

  /* ----- Buttons & list selections ----- */
  if (interactiveId) {
    if (interactiveId === "ACT_MENU") {
      sessions.delete(from);
      return sendMainMenu(from, lang);
    }
    if (interactiveId === "ACT_BOOK") {
      return sendSpecialtyList(from, lang);
    }
    if (interactiveId === "ACT_DESK") {
      setSession(from, { step: "DESK_MESSAGE" });
      return sendText(from, t.askDesk);
    }

    if (interactiveId === "ACT_MY_APPTS") {
      const ist = getISTNow();
      const { rows } = await pool.query(
        `SELECT s.appointment_id, s.date, s.time, d.name AS doctor_name
         FROM slots s JOIN doctors d ON d.doctor_id = s.doctor_id
         WHERE s.patient_phone = $1 AND s.status = 'Booked' AND s.date >= $2
         ORDER BY s.date ASC, s.time ASC LIMIT 10`,
        [from, ist.dateStr],
      );
      if (!rows.length) return sendText(from, t.noBookings);
      return sendList(from, {
        body: t.myApptsPick,
        button: t.myApptsBtn,
        title: t.myApptsBtn,
        rows: rows.map((b) => ({
          id: `APPT_${b.appointment_id}`,
          title: `${formatDateLabel(lang, b.date)} ${b.time}`,
          description: `${b.doctor_name} · ${b.appointment_id}`,
        })),
      });
    }

    // Speciality chosen
    if (interactiveId.startsWith("SPEC_")) {
      const dept = interactiveId.slice(5);
      const { rows: docs } = await pool.query(
        "SELECT * FROM doctors WHERE department = $1 ORDER BY doctor_id ASC",
        [dept],
      );
      if (!docs.length) return sendSpecialtyList(from, lang);
      if (docs.length === 1) {
        const s = { step: "SELECT_DATE", dept, doctorId: docs[0].doctor_id };
        return sendDateList(from, lang, s);
      }
      setSession(from, { step: "SELECT_DOCTOR", dept });
      return sendDoctorList(from, lang, dept);
    }

    // Doctor chosen (only when a speciality has several doctors)
    if (interactiveId.startsWith("DOC_")) {
      const doctorId = interactiveId.slice(4);
      const { rows } = await pool.query(
        "SELECT * FROM doctors WHERE doctor_id = $1",
        [doctorId],
      );
      if (!rows[0]) return sendSpecialtyList(from, lang);
      return sendDateList(from, lang, {
        ...session,
        dept: rows[0].department,
        doctorId,
      });
    }

    // Date chosen
    if (interactiveId.startsWith("DATE_")) {
      if (!session.doctorId) {
        await sendText(from, t.errorGeneric);
        return sendSpecialtyList(from, lang);
      }
      return sendSlotList(from, lang, session, interactiveId.slice(5), 0);
    }

    if (
      interactiveId.startsWith("MORE_") &&
      session.doctorId &&
      session.dateStr
    ) {
      const offset = parseInt(interactiveId.slice(5), 10) || 0;
      return sendSlotList(from, lang, session, session.dateStr, offset);
    }

    // Time chosen
    if (interactiveId.startsWith("SLOT_")) {
      const slotId = interactiveId.slice(5);
      const slot = await getSlotWithDoctor(slotId);
      if (!slot || slot.status !== "Free") {
        await sendText(from, t.slotTaken);
        return session.doctorId && session.dateStr
          ? sendSlotList(from, lang, session, session.dateStr, 0)
          : sendSpecialtyList(from, lang);
      }
      if (!isSlotBookableNow(slot.date, slot.time)) {
        await sendText(from, t.leadTimeExpired); // "that time has just passed"
        return session.doctorId && session.dateStr
          ? sendSlotList(from, lang, session, session.dateStr, 0)
          : sendSpecialtyList(from, lang);
      }
      const next = { ...session, slotId };
      if (next.patientName && next.patientAge) {
        return sendSummary(from, lang, next); // came from Reschedule: skip name & age
      }
      setSession(from, { ...next, step: "ASK_NAME" });
      return sendText(from, t.askName);
    }

    // Final step: Confirm
    if (interactiveId === "CONFIRM_BOOK") {
      if (!session.slotId || !session.patientName || !session.patientAge) {
        await sendText(from, t.errorGeneric);
        return sendMainMenu(from, lang);
      }
      const booking = await bookSlotForPatient({
        slotId: session.slotId,
        patientName: session.patientName,
        patientAge: session.patientAge,
        patientPhone: from,
      });
      if (!booking.ok) {
        if (booking.reason === "DUPLICATE_TIME_BOOKING") {
          sessions.delete(from);
          await sendText(from, t.duplicateTimeBooking);
          return sendMainMenu(from, lang);
        }
        // slot taken or time passed -> pick another time, keep the patient's details
        await sendText(
          from,
          booking.reason === "LEAD_TIME_EXPIRED"
            ? t.leadTimeExpired
            : t.slotTaken,
        );
        return sendDateList(from, lang, {
          ...session,
          slotId: undefined,
          dateStr: undefined,
        });
      }
      sessions.delete(from);
      const { rows: docRows } = await pool.query(
        "SELECT name FROM doctors WHERE doctor_id = $1",
        [booking.slot.doctor_id],
      );
      return sendButtons(
        from,
        t.booked({
          ...booking.slot,
          doctor_name: docRows[0]?.name || "Consultant",
        }),
        [
          [`ACT_RESCH_${booking.slot.appointment_id}`, t.rescheduleBtn],
          [`ACT_CANCEL_${booking.slot.appointment_id}`, t.cancelBookingBtn],
          ["ACT_MENU", t.menuBtn],
        ],
      );
    }

    // Final step: Cancel (nothing is booked)
    if (interactiveId === "DECLINE_BOOK") {
      sessions.delete(from);
      await sendText(from, t.bookingDeclined);
      return sendMainMenu(from, lang);
    }

    // Final step: Reschedule (pick another date/time, keep doctor + patient details)
    if (interactiveId === "RESCHEDULE_BOOK") {
      if (!session.doctorId) {
        await sendText(from, t.errorGeneric);
        return sendSpecialtyList(from, lang);
      }
      await sendText(from, t.rescheduleAgain);
      return sendDateList(from, lang, {
        ...session,
        slotId: undefined,
        dateStr: undefined,
      });
    }

    // Manage an existing booking
    if (interactiveId.startsWith("APPT_")) {
      const appt = await getOwnBooking(interactiveId.slice(5), from);
      if (!appt) return sendText(from, t.apptNotFound);
      return sendButtons(
        from,
        t.apptDetails({ ...appt, doctor_name: appt.doctor_name }),
        [
          [`ACT_RESCH_${appt.appointment_id}`, t.rescheduleBtn],
          [`ACT_CANCEL_${appt.appointment_id}`, t.cancelBookingBtn],
          ["ACT_MENU", t.menuBtn],
        ],
      );
    }

    if (interactiveId.startsWith("ACT_CANCEL_")) {
      const appt = await getOwnBooking(interactiveId.slice(11), from);
      if (!appt) return sendText(from, t.apptNotFound);
      await releaseSlot(appt.slot_id);
      await sendText(
        from,
        t.apptCancelled(
          appt.appointment_id,
          appt.doctor_name,
          appt.date,
          appt.time,
        ),
      );
      return sendMainMenu(from, lang);
    }

    if (interactiveId.startsWith("ACT_RESCH_")) {
      const appt = await getOwnBooking(interactiveId.slice(10), from);
      if (!appt) return sendText(from, t.apptNotFound);
      await releaseSlot(appt.slot_id);
      await sendText(
        from,
        t.rescheduleStarted(appt.appointment_id, appt.doctor_name),
      );
      return sendDateList(from, lang, {
        dept: appt.department,
        doctorId: appt.doctor_id,
        patientName: appt.patient_name,
        patientAge: appt.patient_age,
      });
    }
  }

  /* ----- Typed text steps ----- */
  if (textBody) {
    if (session.step === "ASK_NAME") {
      const cleanName = textBody.replace(/\s+/g, " ").trim().slice(0, 100);
      if (cleanName.length < 2) return sendText(from, t.askName);
      setSession(from, { ...session, step: "ASK_AGE", patientName: cleanName });
      return sendText(from, t.askAge);
    }

    if (session.step === "ASK_AGE") {
      const age = parseInt(toAsciiDigits(textBody), 10);
      if (isNaN(age) || age < 1 || age > 110)
        return sendText(from, t.invalidAge);
      return sendSummary(from, lang, { ...session, patientAge: age });
    }

    if (session.step === "DESK_MESSAGE") {
      const ist = getISTNow();
      await pool.query(
        `INSERT INTO handoffs (phone, message, status, time) VALUES ($1, $2, 'Open', $3)`,
        [from, textBody.slice(0, 1000), `${ist.timeStr} IST`],
      );
      sessions.delete(from);
      await sendText(from, t.deskLogged);
      return sendMainMenu(from, lang);
    }
  }

  return sendMainMenu(from, lang);
}

/* ---------- Webhook plumbing ---------- */
function validSignature(req) {
  const got = Buffer.from(req.get("x-hub-signature-256") || "");
  const want = Buffer.from(
    "sha256=" +
      crypto
        .createHmac("sha256", META_APP_SECRET)
        .update(req.rawBody || "")
        .digest("hex"),
  );
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

const seenMessageIds = new Map();
function isDuplicate(id) {
  const now = Date.now();
  for (const [k, ts] of seenMessageIds)
    if (now - ts > 10 * 60 * 1000) seenMessageIds.delete(k);
  if (!id) return false;
  if (seenMessageIds.has(id)) return true;
  seenMessageIds.set(id, now);
  return false;
}

// One message at a time per patient, so quick double-taps cannot run in parallel
const chatQueues = new Map();
function enqueue(phone, fn) {
  const prev = chatQueues.get(phone) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  chatQueues.set(phone, next);
  next.finally(() => {
    if (chatQueues.get(phone) === next) chatQueues.delete(phone);
  });
  return next;
}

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

app.post("/webhook", (req, res) => {
  if (META_APP_SECRET && !validSignature(req)) return res.sendStatus(401);
  res.sendStatus(200); // answer Meta immediately; process afterwards

  for (const entry of req.body?.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      for (const st of value.statuses || []) {
        if (st.status === "failed") {
          console.error(
            "❌ WhatsApp delivery failed:",
            JSON.stringify(st.errors),
          );
        }
      }
      for (const msg of value.messages || []) {
        if (isDuplicate(msg.id)) continue;
        enqueue(msg.from, () => handleMessage(msg)).catch(async (err) => {
          console.error("handleMessage error:", err);
          try {
            sessions.delete(msg.from);
            await sendText(
              msg.from,
              getT(userLangs.get(msg.from)).errorGeneric,
            );
          } catch (_) {}
        });
      }
    }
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
    return res.status(403).json({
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

/* ---------- Localized Patient Bot REST APIs ---------- */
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
      return res.status(400).json({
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
