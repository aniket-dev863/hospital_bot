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
const RECEPTION_PHONE = process.env.RECEPTION_PHONE || "+91 22 4000 1234";
const RECEPTION_HOURS =
  process.env.RECEPTION_HOURS || "09:00 AM – 08:30 PM IST (Mon–Sat)";

/* ---------- Conversation States & In-Memory Session Store ---------- */
const STATES = {
  LANGUAGE_SELECTION: "LANGUAGE_SELECTION",
  MAIN_MENU: "MAIN_MENU",
  FAQ_LIST: "FAQ_LIST",
  FAQ_ANSWER: "FAQ_ANSWER",
  APPOINTMENT_SPECIALITY: "APPOINTMENT_SPECIALITY",
  APPOINTMENT_DATE: "APPOINTMENT_DATE",
  APPOINTMENT_SLOT: "APPOINTMENT_SLOT",
  PATIENT_NAME: "PATIENT_NAME",
  PATIENT_AGE: "PATIENT_AGE",
  BOOKING_SUMMARY: "BOOKING_SUMMARY",
  BOOKING_CONFIRMED: "BOOKING_CONFIRMED",
  MY_APPOINTMENT: "MY_APPOINTMENT",
  RESCHEDULE_FLOW: "RESCHEDULE_FLOW",
  CANCEL_CONFIRMATION: "CANCEL_CONFIRMATION",
  RECEPTION_REQUEST: "RECEPTION_REQUEST",
};

const BOOKING_PROGRESS_STATES = new Set([
  STATES.APPOINTMENT_SPECIALITY,
  STATES.APPOINTMENT_DATE,
  STATES.APPOINTMENT_SLOT,
  STATES.PATIENT_NAME,
  STATES.PATIENT_AGE,
  STATES.BOOKING_SUMMARY,
  STATES.RESCHEDULE_FLOW,
]);

const userLangs = new Map();
const sessions = new Map();
const SESSION_TTL_MS = 30 * 60 * 1000;

function getSession(from) {
  const s = sessions.get(from);
  if (!s) return { state: null, data: {} };
  if (Date.now() - s._ts > SESSION_TTL_MS) {
    sessions.delete(from);
    return { state: null, data: {} };
  }
  return { state: s.state || null, data: s.data || {} };
}

function setSession(from, state, data = {}) {
  sessions.set(from, { state, data, _ts: Date.now() });
}

/* ---------- Database Operations for WhatsApp Bot (Existing Schema) ---------- */
async function dbGetSpecialties() {
  const { rows } = await pool.query(
    "SELECT doctor_id, name, department, fee FROM doctors ORDER BY department ASC, doctor_id ASC",
  );
  const byDept = new Map();
  for (const row of rows) {
    if (!byDept.has(row.department)) {
      byDept.set(row.department, { dept: row.department, doctorNames: [] });
    }
    byDept.get(row.department).doctorNames.push(row.name);
  }
  return [...byDept.values()];
}

async function dbGetBookableDatesForSpecialty(dept) {
  await ensureRollingSlots();
  const istNow = getISTNow();
  const { rows } = await pool.query(
    `SELECT DISTINCT s.date, s.time
     FROM slots s
     JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE d.department = $1 AND s.status = 'Free' AND s.date >= $2
     ORDER BY s.date ASC, s.time ASC`,
    [dept, istNow.dateStr],
  );

  const validDates = new Set();
  for (const row of rows) {
    if (isSlotBookableNow(row.date, row.time, istNow, 120)) {
      validDates.add(row.date);
    }
  }
  return Array.from(validDates).slice(0, 7);
}

async function dbGetBookableSlotsForSpecialtyAndDate(dept, dateStr) {
  await ensureRollingSlots();
  const istNow = getISTNow();
  const { rows } = await pool.query(
    `SELECT s.slot_id, s.doctor_id, s.date, s.time, s.status,
            d.name AS doctor_name, d.department, d.fee
     FROM slots s
     JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE d.department = $1 AND s.date = $2 AND s.status = 'Free'
     ORDER BY s.time ASC, d.doctor_id ASC`,
    [dept, dateStr],
  );
  return rows.filter((row) =>
    isSlotBookableNow(row.date, row.time, istNow, 120),
  );
}

async function dbGetSlotWithDoctor(slotId) {
  const { rows } = await pool.query(
    `SELECT s.*, d.name AS doctor_name, d.department, d.fee
     FROM slots s
     JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE s.slot_id = $1`,
    [slotId],
  );
  return rows[0] || null;
}

async function dbGetUpcomingBookingsByPhone(phone) {
  const istNow = getISTNow();
  const { rows } = await pool.query(
    `SELECT s.*, d.name AS doctor_name, d.department, d.fee
     FROM slots s
     JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE s.patient_phone = $1 AND s.status = 'Booked' AND s.date >= $2
     ORDER BY s.date ASC, s.time ASC
     LIMIT 10`,
    [phone, istNow.dateStr],
  );
  return rows;
}

async function dbGetOwnBooking(appointmentId, phone) {
  const { rows } = await pool.query(
    `SELECT s.*, d.name AS doctor_name, d.department, d.fee
     FROM slots s
     JOIN doctors d ON d.doctor_id = s.doctor_id
     WHERE s.appointment_id = $1 AND s.patient_phone = $2 AND s.status = 'Booked'`,
    [appointmentId, phone],
  );
  return rows[0] || null;
}

async function dbCancelOwnBooking(appointmentId, phone) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `SELECT s.*, d.name AS doctor_name, d.department
       FROM slots s
       JOIN doctors d ON d.doctor_id = s.doctor_id
       WHERE s.appointment_id = $1 AND s.patient_phone = $2 AND s.status = 'Booked'
       FOR UPDATE OF s`,
      [appointmentId, phone],
    );
    const appt = rows[0];
    if (!appt) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "APPT_NOT_FOUND" };
    }

    await client.query(
      `UPDATE slots
       SET status = 'Free', appointment_id = NULL, patient_name = NULL,
           patient_age = NULL, patient_phone = NULL, attendance_status = 'Pending'
       WHERE slot_id = $1`,
      [appt.slot_id],
    );
    await client.query("DELETE FROM followups WHERE source_slot_id = $1", [
      appt.slot_id,
    ]);
    await client.query("COMMIT");
    return { ok: true, appointment: appt };
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch (_) {}
    throw err;
  } finally {
    client.release();
  }
}

async function dbRescheduleConfirmedBooking({
  oldAppointmentId,
  patientPhone,
  newSlotId,
}) {
  const istNow = getISTNow();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows: existingRows } = await client.query(
      `SELECT * FROM slots
       WHERE appointment_id = $1 AND patient_phone = $2 AND status = 'Booked'`,
      [oldAppointmentId, patientPhone],
    );
    const existing = existingRows[0];
    if (!existing) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "APPT_NOT_FOUND" };
    }

    const idsToLock =
      existing.slot_id === newSlotId
        ? [existing.slot_id]
        : [existing.slot_id, newSlotId].sort();
    const { rows: lockedRows } = await client.query(
      `SELECT * FROM slots WHERE slot_id = ANY($1::varchar[]) ORDER BY slot_id ASC FOR UPDATE`,
      [idsToLock],
    );

    const oldSlot = lockedRows.find((r) => r.slot_id === existing.slot_id);
    const newSlot = lockedRows.find((r) => r.slot_id === newSlotId);

    if (
      !oldSlot ||
      oldSlot.status !== "Booked" ||
      oldSlot.appointment_id !== oldAppointmentId ||
      oldSlot.patient_phone !== patientPhone
    ) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "APPT_NOT_FOUND" };
    }

    if (oldSlot.slot_id === newSlotId) {
      if (!isSlotBookableNow(oldSlot.date, oldSlot.time, istNow, 120)) {
        await client.query("ROLLBACK");
        return { ok: false, reason: "LEAD_TIME_EXPIRED" };
      }
      await client.query("COMMIT");
      return { ok: true, slot: oldSlot };
    }

    if (!newSlot || newSlot.status !== "Free") {
      await client.query("ROLLBACK");
      return { ok: false, reason: "SLOT_UNAVAILABLE" };
    }
    if (!isSlotBookableNow(newSlot.date, newSlot.time, istNow, 120)) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "LEAD_TIME_EXPIRED" };
    }

    const { rows: clashRows } = await client.query(
      `SELECT 1 FROM slots
       WHERE patient_phone = $1 AND status = 'Booked' AND date = $2 AND time = $3 AND slot_id <> $4`,
      [patientPhone, newSlot.date, newSlot.time, oldSlot.slot_id],
    );
    if (clashRows.length > 0) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "DUPLICATE_TIME_BOOKING" };
    }

    // Release old slot first so slots_appointment_id_uidx stays unique while transferring appointment_id
    await client.query(
      `UPDATE slots
       SET status = 'Free', appointment_id = NULL, patient_name = NULL,
           patient_age = NULL, patient_phone = NULL, attendance_status = 'Pending'
       WHERE slot_id = $1`,
      [oldSlot.slot_id],
    );
    await client.query("DELETE FROM followups WHERE source_slot_id = $1", [
      oldSlot.slot_id,
    ]);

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
      [
        newSlotId,
        oldAppointmentId,
        oldSlot.patient_name,
        oldSlot.patient_age || null,
        patientPhone,
      ],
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

async function dbCreateHandoff(phone, message, timeStr) {
  const { rows } = await pool.query(
    `INSERT INTO handoffs (phone, message, status, time)
     VALUES ($1, $2, 'Open', $3)
     RETURNING *`,
    [phone, message, timeStr],
  );
  return rows[0];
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
        buttons: buttons.slice(0, 3).map(([id, title]) => ({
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

/* ---------- Conversation Screens ---------- */
async function sendLanguageMenu(from, preservedData = {}) {
  setSession(from, STATES.LANGUAGE_SELECTION, preservedData);
  return sendList(from, {
    body: "Welcome to CityCare Hospital! Please select your preferred language.\n\nभाषा चुनें · भाषा निवडा · ભાષા પસંદ કરો",
    button: "Select Language",
    title: "Languages",
    rows: [
      { id: "LANG_en", title: "English", description: "Continue in English" },
      { id: "LANG_hi", title: "हिंदी", description: "हिंदी में आगे बढ़ें" },
      { id: "LANG_mr", title: "मराठी", description: "मराठीत पुढे जा" },
      { id: "LANG_gu", title: "ગુજરાતી", description: "ગુજરાતીમાં આગળ વધો" },
    ],
  });
}

// Main menu with exact 5 options: Book Appointment, FAQ, My Appointment, Talk to Reception, Change Language
async function sendMainMenu(from, lang, preservedData = {}) {
  const t = getT(lang);
  setSession(from, STATES.MAIN_MENU, preservedData);
  return sendList(from, {
    body: t.welcome,
    button: t.openMenuBtn,
    title: t.sectionServices,
    rows: [
      { id: "ACT_BOOK", title: t.menuBookTitle, description: t.menuBookDesc },
      { id: "ACT_FAQ", title: t.menuFaqTitle, description: t.menuFaqDesc },
      {
        id: "ACT_MY_APPTS",
        title: t.menuApptTitle,
        description: t.menuApptDesc,
      },
      {
        id: "ACT_DESK",
        title: t.menuHandoffTitle,
        description: t.menuHandoffDesc,
      },
      { id: "ACT_LANG", title: t.menuLangTitle, description: t.menuLangDesc },
    ],
  });
}

async function sendFaqList(from, lang) {
  const t = getT(lang);
  const rows = [1, 2, 3, 4].map((id) => {
    const faq = localizeFaq(lang, id);
    return {
      id: `FAQ_${faq.id}`,
      title: faq.title || faq.question,
      description: faq.question,
    };
  });
  rows.push({
    id: "ACT_MENU",
    title: t.menuRowTitle,
    description: t.menuRowDesc,
  });
  setSession(from, STATES.FAQ_LIST, {});
  return sendList(from, {
    body: `*${t.faqHeader}*\n${t.faqBody}`,
    button: t.viewFaqsBtn,
    title: t.faqSection,
    rows,
  });
}

// Step 1 of Booking: Select Speciality (dynamically from PostgreSQL)
async function sendSpecialtyList(from, lang) {
  const t = getT(lang);
  const specialties = await dbGetSpecialties();
  if (!specialties.length) {
    setSession(from, STATES.MAIN_MENU, {});
    await sendButtons(from, t.noDocs, [["ACT_MENU", t.mainMenuBtn]]);
    return;
  }
  const rows = specialties.slice(0, 9).map(({ dept, doctorNames }) => ({
    id: `SPEC_${dept}`,
    title: localizeSpecialty(lang, dept),
    description: t.specialtyRowDesc(doctorNames),
  }));
  rows.push({
    id: "ACT_MENU",
    title: t.menuRowTitle,
    description: t.menuRowDesc,
  });
  setSession(from, STATES.APPOINTMENT_SPECIALITY, {});
  return sendList(from, {
    body: t.chooseSpecialty,
    button: t.selectSpecialtyBtn,
    title: t.specialtiesTitle,
    rows,
  });
}

// Step 2 of Booking: Select Date for Selected Speciality
// async function sendDateList(from, lang, data) {
//   const t = getT(lang);
//   const dates = await dbGetBookableDatesForSpecialty(data.dept);
//   if (!dates.length) {
//     if (data.reschedulingAppointmentId) {
//       setSession(from, STATES.MAIN_MENU, {});
//       await sendText(from, t.noDates);
//       return sendButtons(from, t.rescheduleKeepExisting, [
//         ["ACT_MENU", t.mainMenuBtn],
//       ]);
//     }
//     await sendText(from, t.noDates);
//     return sendSpecialtyList(from, lang);
//   }

//   const nextState = data.reschedulingAppointmentId
//     ? STATES.RESCHEDULE_FLOW
//     : STATES.APPOINTMENT_DATE;
//   setSession(from, nextState, data);

//   const rows = dates.map((dt) => ({
//     id: `DATE_${dt}`,
//     title: formatDateLabel(lang, dt),
//     description: t.dateRowDesc,
//   }));
//   if (!data.reschedulingAppointmentId && rows.length < 9) {
//     rows.push({
//       id: "ACT_BOOK",
//       title: t.changeSpecRowTitle,
//       description: t.changeSpecRowDesc,
//     });
//   }
//   if (rows.length < 10) {
//     rows.push({
//       id: "ACT_MENU",
//       title: t.menuRowTitle,
//       description: t.menuRowDesc,
//     });
//   }

//   return sendList(from, {
//     body: t.selectDateBody(localizeSpecialty(lang, data.dept)),
//     button: t.selectDateBtn,
//     title: t.availableDatesTitle,
//     rows,
//   });
// }

// Step 2 of Booking: Select Date for Selected Speciality
async function sendDateList(from, lang, data) {
  const t = getT(lang);
  const dates = await dbGetBookableDatesForSpecialty(data.dept);
  if (!dates.length) {
    if (data.reschedulingAppointmentId) {
      setSession(from, STATES.MAIN_MENU, {});
      await sendText(from, t.noDates);
      return sendButtons(from, t.rescheduleKeepExisting, [
        ["ACT_MENU", t.mainMenuBtn],
      ]);
    }
    await sendText(from, t.noDates);
    return sendSpecialtyList(from, lang);
  }

  const nextState = data.reschedulingAppointmentId
    ? STATES.RESCHEDULE_FLOW
    : STATES.APPOINTMENT_DATE;
  setSession(from, nextState, data);

  const rows = dates.map((dt) => ({
    id: `DATE_${dt}`,
    title: formatDateLabel(lang, dt),
    description: t.dateRowDesc,
  }));
  if (!data.reschedulingAppointmentId && rows.length < 9) {
    rows.push({
      id: "ACT_BOOK",
      title: t.changeSpecRowTitle,
      description: t.changeSpecRowDesc,
    });
  }
  if (rows.length < 10) {
    rows.push({
      id: "ACT_MENU",
      title: t.menuRowTitle,
      description: t.menuRowDesc,
    });
  }

  // Use the fee from the selected doctor, fallback to empty string if not found
  const displayFee = data.fee !== undefined ? data.fee : "";

  return sendList(from, {
    body: t.selectDateBody(displayFee),
    button: t.selectDateBtn,
    title: t.availableDatesTitle,
    rows,
  });
}

// Step 3 of Booking: Select Available Slot (aggregated across all doctors in the speciality, showing doctor name)
async function sendSlotList(from, lang, data, dateStr, offset = 0) {
  const t = getT(lang);
  const slots = await dbGetBookableSlotsForSpecialtyAndDate(data.dept, dateStr);
  if (!slots.length) {
    await sendText(from, t.noSlots);
    return sendDateList(from, lang, { ...data, dateStr: undefined });
  }

  const PAGE = 8;
  const paged = slots.length > 9;
  const safeOffset = offset >= slots.length ? 0 : offset;
  const view = paged ? slots.slice(safeOffset, safeOffset + PAGE) : slots;
  const rows = view.map((s) => ({
    id: `SLOT_${s.slot_id}`,
    title: `${s.time} IST`,
    description: `${s.doctor_name} · ₹${s.fee}`,
  }));
  if (paged && safeOffset + PAGE < slots.length) {
    rows.push({
      id: `MORE_${safeOffset + PAGE}`,
      title: t.moreTimes,
      description: t.moreTimesDesc,
    });
  }
  if (rows.length < 10) {
    rows.push({
      id: "BACK_DATES",
      title: t.changeDateRowTitle,
      description: t.changeDateRowDesc,
    });
  }
  if (rows.length < 10) {
    rows.push({
      id: "ACT_MENU",
      title: t.menuRowTitle,
      description: t.menuRowDesc,
    });
  }

  setSession(from, STATES.APPOINTMENT_SLOT, {
    ...data,
    dateStr,
    slotOffset: safeOffset,
  });
  return sendList(from, {
    body: t.chooseSlotBody(
      localizeSpecialty(lang, data.dept),
      formatDateLabel(lang, dateStr),
    ),
    button: t.selectTimeBtn,
    title: t.slotsSectionTitle(formatDateLabel(lang, dateStr)),
    rows,
  });
}

// Step 6 of Booking: Booking Summary (Confirm / Reschedule / Cancel)
async function sendSummary(from, lang, data) {
  const t = getT(lang);
  const slot = await dbGetSlotWithDoctor(data.slotId);
  if (
    !slot ||
    slot.status !== "Free" ||
    !isSlotBookableNow(slot.date, slot.time)
  ) {
    await sendText(from, t.slotTaken);
    return sendDateList(from, lang, {
      ...data,
      slotId: undefined,
      dateStr: undefined,
    });
  }
  setSession(from, STATES.BOOKING_SUMMARY, data);
  return sendButtons(
    from,
    t.summary({
      dept: localizeSpecialty(lang, slot.department),
      doctor: slot.doctor_name,
      date: slot.date,
      time: slot.time,
      name: data.patientName,
      age: data.patientAge,
    }),
    [
      ["CONFIRM_BOOK", t.confirmBtn],
      ["RESCHEDULE_BOOK", t.rescheduleBtn],
      ["DECLINE_BOOK", t.cancelBtn],
    ],
  );
}

async function sendAppointmentDetails(from, lang, appt) {
  const t = getT(lang);
  setSession(from, STATES.MY_APPOINTMENT, {
    selectedAppointmentId: appt.appointment_id,
  });
  return sendButtons(
    from,
    t.apptDetails({
      ...appt,
      department: localizeSpecialty(lang, appt.department),
      status: t.statusConfirmed,
    }),
    [
      [`ACT_RESCH_${appt.appointment_id}`, t.rescheduleBtn],
      [`ACT_CANCEL_${appt.appointment_id}`, t.cancelBookingBtn],
      ["ACT_MENU", t.mainMenuBtn],
    ],
  );
}

async function sendConfirmedReceipt(from, lang, appt, introText = null) {
  const t = getT(lang);
  const body = introText
    ? `${introText}\n\n${t.booked({
        ...appt,
        department: localizeSpecialty(lang, appt.department),
        status: t.statusConfirmed,
      })}`
    : t.booked({
        ...appt,
        department: localizeSpecialty(lang, appt.department),
        status: t.statusConfirmed,
      });
  return sendButtons(from, body, [
    ["ACT_MENU", t.mainMenuBtn],
    [`ACT_RESCH_${appt.appointment_id}`, t.rescheduleBtn],
    [`ACT_CANCEL_${appt.appointment_id}`, t.cancelBookingBtn],
  ]);
}

async function resumePendingBooking(from, lang, session) {
  const t = getT(lang);
  const data = { ...(session.data || {}) };
  const resumeState = data._resumeState;
  delete data._resumeState;

  if (
    resumeState === STATES.BOOKING_SUMMARY &&
    data.slotId &&
    data.patientName &&
    data.patientAge
  ) {
    return sendSummary(from, lang, data);
  }
  if (resumeState === STATES.PATIENT_AGE && data.slotId && data.patientName) {
    setSession(from, STATES.PATIENT_AGE, data);
    return sendText(from, t.askAge);
  }
  if (resumeState === STATES.PATIENT_NAME && data.slotId) {
    setSession(from, STATES.PATIENT_NAME, data);
    return sendText(from, t.askName);
  }
  if (resumeState === STATES.APPOINTMENT_SLOT && data.dept && data.dateStr) {
    return sendSlotList(from, lang, data, data.dateStr, data.slotOffset || 0);
  }
  if (
    (resumeState === STATES.APPOINTMENT_DATE ||
      resumeState === STATES.RESCHEDULE_FLOW) &&
    data.dept
  ) {
    return sendDateList(from, lang, data);
  }
  if (resumeState === STATES.APPOINTMENT_SPECIALITY) {
    return sendSpecialtyList(from, lang);
  }
  return sendMainMenu(from, lang);
}

const toAsciiDigits = (s) =>
  String(s)
    .replace(/[०-९]/g, (d) => d.charCodeAt(0) - 0x0966)
    .replace(/[૦-૯]/g, (d) => d.charCodeAt(0) - 0x0ae6);

function parseTypedLanguage(upperText) {
  if (upperText === "1" || upperText === "ENGLISH" || upperText === "EN") {
    return "en";
  }
  if (
    upperText === "2" ||
    upperText === "HINDI" ||
    upperText === "HI" ||
    upperText === "हिंदी" ||
    upperText === "हिन्दी"
  ) {
    return "hi";
  }
  if (
    upperText === "3" ||
    upperText === "MARATHI" ||
    upperText === "MR" ||
    upperText === "मराठी"
  ) {
    return "mr";
  }
  if (
    upperText === "4" ||
    upperText === "GUJARATI" ||
    upperText === "GU" ||
    upperText === "ગુજરાતી"
  ) {
    return "gu";
  }
  return null;
}

/* ---------- Incoming Message Handler ---------- */
const START_WORDS = ["HI", "HII", "HELLO", "HEY", "START", "NAMASTE"];
const MENU_WORDS = ["MENU", "MAIN MENU", "मेनू", "मेनु"];
const LANGUAGE_WORDS = ["LANGUAGE", "CHANGE LANGUAGE", "भाषा", "ભાષા"];

async function handleMainMenuChoice(from, lang, actionId) {
  const t = getT(lang);
  if (actionId === "ACT_BOOK") {
    return sendSpecialtyList(from, lang);
  }
  if (actionId === "ACT_FAQ") {
    return sendFaqList(from, lang);
  }
  if (actionId === "ACT_MY_APPTS") {
    const bookings = await dbGetUpcomingBookingsByPhone(from);
    if (!bookings.length) {
      setSession(from, STATES.MY_APPOINTMENT, {});
      return sendButtons(from, t.noBookings, [
        ["ACT_BOOK", t.bookBtn],
        ["ACT_MENU", t.mainMenuBtn],
      ]);
    }
    if (bookings.length === 1) {
      return sendAppointmentDetails(from, lang, bookings[0]);
    }
    setSession(from, STATES.MY_APPOINTMENT, {});
    const rows = bookings.slice(0, 9).map((b) => ({
      id: `APPT_${b.appointment_id}`,
      title: `${formatDateLabel(lang, b.date)} ${b.time}`,
      description: `${b.doctor_name} · ${b.appointment_id}`,
    }));
    rows.push({
      id: "ACT_MENU",
      title: t.menuRowTitle,
      description: t.menuRowDesc,
    });
    return sendList(from, {
      body: t.myApptsPick,
      button: t.myApptsBtn,
      title: t.myApptsBtn,
      rows,
    });
  }
  if (actionId === "ACT_DESK") {
    setSession(from, STATES.RECEPTION_REQUEST, {});
    return sendButtons(from, t.askDesk(RECEPTION_PHONE, RECEPTION_HOURS), [
      ["ACT_MENU", t.mainMenuBtn],
    ]);
  }
  if (actionId === "ACT_LANG") {
    return sendLanguageMenu(from, {});
  }
  return sendMainMenu(from, lang);
}

async function handleMessage(msg) {
  const from = msg.from;
  const interactiveId =
    msg.interactive?.button_reply?.id || msg.interactive?.list_reply?.id || "";
  const textBody = (msg.text?.body || "").trim();
  const upperText = textBody.toUpperCase();
  const session = getSession(from);
  console.log(
    `📩 WhatsApp message from …${String(from).slice(-4)} type=${msg.type} state=${session.state || "NONE"}`,
  );

  // 1) Language selected from interactive list
  if (interactiveId.startsWith("LANG_")) {
    const chosen = interactiveId.slice(5);
    const validLang = Object.hasOwn(TRANSLATIONS, chosen) ? chosen : "en";
    userLangs.set(from, validLang);
    const t = getT(validLang);

    const resumeState = session.data?._resumeState;
    const savedBookingData = resumeState ? { ...session.data } : {};
    await sendText(from, t.langChanged);
    await sendMainMenu(from, validLang, savedBookingData);

    if (resumeState) {
      await sendButtons(from, t.resumeBookingPrompt, [
        ["ACT_RESUME_BOOKING", t.resumeBookingBtn],
      ]);
    }
    return;
  }

  // 2) Global language-change trigger works at ANY point (even mid-booking or text input)
  if (!interactiveId && LANGUAGE_WORDS.includes(upperText)) {
    const preserved = BOOKING_PROGRESS_STATES.has(session.state)
      ? { ...session.data, _resumeState: session.state }
      : {};
    return sendLanguageMenu(from, preserved);
  }
  if (interactiveId === "ACT_LANG") {
    const preserved = BOOKING_PROGRESS_STATES.has(session.state)
      ? { ...session.data, _resumeState: session.state }
      : {};
    return sendLanguageMenu(from, preserved);
  }

  // 3) Global MENU trigger resets pending draft & opens Main Menu (or Language if new user)
  if (!interactiveId && MENU_WORDS.includes(upperText)) {
    if (!userLangs.has(from)) {
      return sendLanguageMenu(from, {});
    }
    return sendMainMenu(from, userLangs.get(from));
  }

  // 4) Start / greeting words begin a fresh conversation with Language Selection
  if (!interactiveId && START_WORDS.includes(upperText)) {
    return sendLanguageMenu(from, {});
  }

  // 5) First-time user (no language chosen yet)
  if (!userLangs.has(from)) {
    if (session.state === STATES.LANGUAGE_SELECTION && textBody) {
      const typedLang = parseTypedLanguage(upperText);
      if (typedLang) {
        userLangs.set(from, typedLang);
        await sendText(from, getT(typedLang).langChanged);
        return sendMainMenu(from, typedLang);
      }
      await sendText(from, getT("en").invalidLangChoice);
    }
    return sendLanguageMenu(from, {});
  }

  const lang = userLangs.get(from);
  const t = getT(lang);

  // If currently in LANGUAGE_SELECTION (via Change Language) and user typed language number/name
  if (!interactiveId && session.state === STATES.LANGUAGE_SELECTION) {
    const typedLang = parseTypedLanguage(upperText);
    if (typedLang) {
      userLangs.set(from, typedLang);
      const nextT = getT(typedLang);
      const resumeState = session.data?._resumeState;
      const savedBookingData = resumeState ? { ...session.data } : {};
      await sendText(from, nextT.langChanged);
      await sendMainMenu(from, typedLang, savedBookingData);
      if (resumeState) {
        await sendButtons(from, nextT.resumeBookingPrompt, [
          ["ACT_RESUME_BOOKING", nextT.resumeBookingBtn],
        ]);
      }
      return;
    }
    await sendText(from, t.invalidLangChoice);
    return sendLanguageMenu(from, session.data);
  }

  /* ----- Interactive Button & List Replies ----- */
  if (interactiveId) {
    if (interactiveId === "ACT_MENU") {
      return sendMainMenu(from, lang);
    }
    if (interactiveId === "ACT_RESUME_BOOKING") {
      return resumePendingBooking(from, lang, session);
    }
    if (
      ["ACT_BOOK", "ACT_FAQ", "ACT_MY_APPTS", "ACT_DESK"].includes(
        interactiveId,
      )
    ) {
      return handleMainMenuChoice(from, lang, interactiveId);
    }

    // FAQ item selected
    if (interactiveId.startsWith("FAQ_")) {
      const faqId = Number(interactiveId.slice(4));
      const faq = localizeFaq(lang, faqId);
      if (!faq) {
        return sendFaqList(from, lang);
      }
      setSession(from, STATES.FAQ_ANSWER, { faqId: faq.id });
      return sendButtons(from, `*${faq.question}*\n\n${faq.answer}`, [
        ["ACT_FAQ", t.backToFaqBtn],
        ["ACT_MENU", t.mainMenuBtn],
      ]);
    }

    // Step 1 -> Step 2: Speciality chosen -> immediately ask for Date
    // if (interactiveId.startsWith("SPEC_")) {
    //   const dept = interactiveId.slice(5);
    //   const specialties = await dbGetSpecialties();
    //   if (!specialties.some((s) => s.dept === dept)) {
    //     return sendSpecialtyList(from, lang);
    //   }
    //   return sendDateList(from, lang, { dept });
    // }

    // Step 1 -> Step 2: Speciality chosen -> immediately ask for Date
    if (interactiveId.startsWith("SPEC_")) {
      const dept = interactiveId.slice(5);
      // Fetch the specific doctor_id and fee for this department
      const { rows } = await pool.query(
        "SELECT doctor_id, fee FROM doctors WHERE department = $1 ORDER BY doctor_id ASC LIMIT 1",
        [dept],
      );
      if (!rows.length) {
        return sendSpecialtyList(from, lang);
      }
      const { doctor_id, fee } = rows[0];

      return sendDateList(from, lang, { dept, doctorId: doctor_id, fee });
    }

    // Step 2 -> Step 3: Date chosen -> show aggregated Slots for that Speciality & Date
    if (interactiveId.startsWith("DATE_")) {
      if (!session.data.dept) {
        await sendText(from, t.invalidInputChoice);
        return sendSpecialtyList(from, lang);
      }
      const dateStr = interactiveId.slice(5);
      return sendSlotList(from, lang, session.data, dateStr, 0);
    }

    if (interactiveId === "BACK_DATES") {
      if (!session.data.dept) {
        return sendSpecialtyList(from, lang);
      }
      return sendDateList(from, lang, {
        ...session.data,
        slotId: undefined,
        dateStr: undefined,
      });
    }

    if (interactiveId.startsWith("MORE_")) {
      if (!session.data.dept || !session.data.dateStr) {
        return sendSpecialtyList(from, lang);
      }
      const offset = parseInt(interactiveId.slice(5), 10) || 0;
      return sendSlotList(
        from,
        lang,
        session.data,
        session.data.dateStr,
        offset,
      );
    }

    // Step 3 -> Step 4/5/6: Slot chosen (retains exact doctor + schedule)
    if (interactiveId.startsWith("SLOT_")) {
      if (!session.data.dept || !session.data.dateStr) {
        await sendText(from, t.invalidInputChoice);
        return sendSpecialtyList(from, lang);
      }
      const slotId = interactiveId.slice(5);
      const slot = await dbGetSlotWithDoctor(slotId);
      if (
        !slot ||
        slot.status !== "Free" ||
        slot.department !== session.data.dept ||
        slot.date !== session.data.dateStr
      ) {
        await sendText(from, t.slotTaken);
        return sendSlotList(from, lang, session.data, session.data.dateStr, 0);
      }
      if (!isSlotBookableNow(slot.date, slot.time)) {
        await sendText(from, t.leadTimeExpired);
        return sendSlotList(from, lang, session.data, session.data.dateStr, 0);
      }

      const nextData = {
        ...session.data,
        slotId: slot.slot_id,
        doctorId: slot.doctor_id,
        doctorName: slot.doctor_name,
      };
      if (nextData.patientName && nextData.patientAge) {
        return sendSummary(from, lang, nextData);
      }
      if (nextData.patientName) {
        setSession(from, STATES.PATIENT_AGE, nextData);
        return sendText(from, t.askAge);
      }
      setSession(from, STATES.PATIENT_NAME, nextData);
      return sendText(from, t.askName);
    }

    // Step 7A: Confirm Booking (new or confirmed reschedule)
    if (interactiveId === "CONFIRM_BOOK") {
      // Safe idempotency on repeated Confirm clicks
      if (
        session.state === STATES.BOOKING_CONFIRMED &&
        session.data.lastAppointmentId
      ) {
        const existingAppt = await dbGetOwnBooking(
          session.data.lastAppointmentId,
          from,
        );
        if (existingAppt) {
          return sendConfirmedReceipt(
            from,
            lang,
            existingAppt,
            t.alreadyConfirmed,
          );
        }
      }

      if (
        session.state !== STATES.BOOKING_SUMMARY ||
        !session.data.slotId ||
        !session.data.patientName ||
        !session.data.patientAge
      ) {
        await sendText(from, t.errorGeneric);
        return sendMainMenu(from, lang);
      }

      const booking = session.data.reschedulingAppointmentId
        ? await dbRescheduleConfirmedBooking({
            oldAppointmentId: session.data.reschedulingAppointmentId,
            patientPhone: from,
            newSlotId: session.data.slotId,
          })
        : await bookSlotForPatient({
            slotId: session.data.slotId,
            patientName: session.data.patientName,
            patientAge: session.data.patientAge,
            patientPhone: from,
          });

      if (!booking.ok) {
        if (booking.reason === "APPT_NOT_FOUND") {
          setSession(from, STATES.MAIN_MENU, {});
          return sendButtons(from, t.apptNotFound, [
            ["ACT_MENU", t.mainMenuBtn],
          ]);
        }
        if (booking.reason === "DUPLICATE_TIME_BOOKING") {
          setSession(from, STATES.MAIN_MENU, {});
          return sendButtons(from, t.duplicateTimeBooking, [
            ["ACT_MENU", t.mainMenuBtn],
          ]);
        }
        await sendText(
          from,
          booking.reason === "LEAD_TIME_EXPIRED"
            ? t.leadTimeExpired
            : t.slotTaken,
        );
        return sendDateList(from, lang, {
          ...session.data,
          slotId: undefined,
          dateStr: undefined,
        });
      }

      const bookedWithDoc = await dbGetSlotWithDoctor(booking.slot.slot_id);
      setSession(from, STATES.BOOKING_CONFIRMED, {
        lastAppointmentId: booking.slot.appointment_id,
      });
      return sendConfirmedReceipt(from, lang, {
        ...booking.slot,
        department: bookedWithDoc?.department || session.data.dept,
        doctor_name: bookedWithDoc?.doctor_name || session.data.doctorName,
      });
    }

    // Step 7B: Reschedule from Booking Summary
    if (interactiveId === "RESCHEDULE_BOOK") {
      if (session.state !== STATES.BOOKING_SUMMARY || !session.data.dept) {
        await sendText(from, t.errorGeneric);
        return sendSpecialtyList(from, lang);
      }
      await sendText(from, t.rescheduleAgain);
      return sendDateList(from, lang, {
        ...session.data,
        slotId: undefined,
        dateStr: undefined,
      });
    }

    // Step 7C: Cancel from Booking Summary (no appointment created, existing confirmed appt untouched)
    if (interactiveId === "DECLINE_BOOK") {
      if (session.state === STATES.BOOKING_CONFIRMED) {
        return sendButtons(from, t.alreadyConfirmed, [
          ["ACT_MENU", t.mainMenuBtn],
        ]);
      }
      const wasRescheduling = Boolean(session.data.reschedulingAppointmentId);
      setSession(from, STATES.MAIN_MENU, {});
      return sendButtons(
        from,
        wasRescheduling ? t.rescheduleKeepExisting : t.bookingDeclined,
        [["ACT_MENU", t.mainMenuBtn]],
      );
    }

    // My Appointment: View details
    if (interactiveId.startsWith("APPT_")) {
      const appt = await dbGetOwnBooking(interactiveId.slice(5), from);
      if (!appt) {
        return sendButtons(from, t.apptNotFound, [["ACT_MENU", t.mainMenuBtn]]);
      }
      return sendAppointmentDetails(from, lang, appt);
    }

    // Confirmed Appointment: Initiate Cancellation Confirmation
    if (interactiveId.startsWith("ACT_CANCEL_")) {
      const apptId = interactiveId.slice(11);
      const appt = await dbGetOwnBooking(apptId, from);
      if (!appt) {
        return sendButtons(from, t.apptNotFound, [["ACT_MENU", t.mainMenuBtn]]);
      }
      setSession(from, STATES.CANCEL_CONFIRMATION, {
        cancellingAppointmentId: appt.appointment_id,
      });
      return sendButtons(
        from,
        t.confirmCancelPrompt({
          ...appt,
          department: localizeSpecialty(lang, appt.department),
        }),
        [
          ["CONFIRM_CANCEL_APPT", t.confirmCancelBtn],
          ["KEEP_APPT", t.keepApptBtn],
          ["ACT_MENU", t.mainMenuBtn],
        ],
      );
    }

    if (interactiveId === "CONFIRM_CANCEL_APPT") {
      if (
        session.state !== STATES.CANCEL_CONFIRMATION ||
        !session.data.cancellingAppointmentId
      ) {
        return sendMainMenu(from, lang);
      }
      const res = await dbCancelOwnBooking(
        session.data.cancellingAppointmentId,
        from,
      );
      setSession(from, STATES.MAIN_MENU, {});
      if (!res.ok) {
        return sendButtons(from, t.apptNotFound, [["ACT_MENU", t.mainMenuBtn]]);
      }
      const appt = res.appointment;
      return sendButtons(
        from,
        t.apptCancelled(
          appt.appointment_id,
          appt.doctor_name,
          appt.date,
          appt.time,
        ),
        [["ACT_MENU", t.mainMenuBtn]],
      );
    }

    if (interactiveId === "KEEP_APPT") {
      setSession(from, STATES.MAIN_MENU, {});
      return sendButtons(from, t.cancelAborted, [["ACT_MENU", t.mainMenuBtn]]);
    }

    // Confirmed Appointment: Start Reschedule Flow (existing appointment remains active until new slot is confirmed)
    if (interactiveId.startsWith("ACT_RESCH_")) {
      const appt = await dbGetOwnBooking(interactiveId.slice(10), from);
      if (!appt) {
        return sendButtons(from, t.apptNotFound, [["ACT_MENU", t.mainMenuBtn]]);
      }
      await sendText(
        from,
        t.rescheduleFlowStarted(
          appt.appointment_id,
          localizeSpecialty(lang, appt.department),
        ),
      );
      return sendDateList(from, lang, {
        dept: appt.department,
        patientName: appt.patient_name,
        patientAge: appt.patient_age || undefined,
        reschedulingAppointmentId: appt.appointment_id,
        oldSlotId: appt.slot_id,
      });
    }
  }

  /* ----- Typed Text Handling by State ----- */
  if (session.state === STATES.PATIENT_NAME) {
    const cleanName = textBody.replace(/\s+/g, " ").trim().slice(0, 100);
    if (cleanName.length < 2 || !/\p{L}/u.test(cleanName)) {
      return sendButtons(from, t.invalidName, [["ACT_MENU", t.mainMenuBtn]]);
    }
    setSession(from, STATES.PATIENT_AGE, {
      ...session.data,
      patientName: cleanName,
    });
    return sendText(from, t.askAge);
  }

  if (session.state === STATES.PATIENT_AGE) {
    const asciiAge = toAsciiDigits(textBody).trim();
    const age = /^\d{1,3}$/.test(asciiAge) ? parseInt(asciiAge, 10) : NaN;
    if (isNaN(age) || age < 1 || age > 110) {
      return sendButtons(from, t.invalidAge, [["ACT_MENU", t.mainMenuBtn]]);
    }
    return sendSummary(from, lang, { ...session.data, patientAge: age });
  }

  if (session.state === STATES.RECEPTION_REQUEST) {
    if (textBody.length < 2) {
      return sendButtons(from, t.askDesk(RECEPTION_PHONE, RECEPTION_HOURS), [
        ["ACT_MENU", t.mainMenuBtn],
      ]);
    }
    const ist = getISTNow();
    await dbCreateHandoff(from, textBody.slice(0, 1000), `${ist.timeStr} IST`);
    setSession(from, STATES.MAIN_MENU, {});
    return sendButtons(from, t.deskLogged(RECEPTION_PHONE, RECEPTION_HOURS), [
      ["ACT_MENU", t.mainMenuBtn],
      ["ACT_BOOK", t.bookBtn],
    ]);
  }

  if (session.state === STATES.MAIN_MENU && textBody) {
    const numMap = {
      1: "ACT_BOOK",
      2: "ACT_FAQ",
      3: "ACT_MY_APPTS",
      4: "ACT_DESK",
      5: "ACT_LANG",
    };
    const mapped = numMap[toAsciiDigits(textBody).trim()];
    if (mapped) {
      return handleMainMenuChoice(from, lang, mapped);
    }
    await sendText(from, t.invalidInputMenu);
    return sendMainMenu(from, lang);
  }

  // Graceful re-prompt for interactive selection states
  if (session.state === STATES.APPOINTMENT_SPECIALITY) {
    await sendText(from, t.invalidInputChoice);
    return sendSpecialtyList(from, lang);
  }
  if (
    (session.state === STATES.APPOINTMENT_DATE ||
      session.state === STATES.RESCHEDULE_FLOW) &&
    session.data.dept
  ) {
    await sendText(from, t.invalidInputChoice);
    return sendDateList(from, lang, session.data);
  }
  if (
    session.state === STATES.APPOINTMENT_SLOT &&
    session.data.dept &&
    session.data.dateStr
  ) {
    await sendText(from, t.invalidInputChoice);
    return sendSlotList(
      from,
      lang,
      session.data,
      session.data.dateStr,
      session.data.slotOffset || 0,
    );
  }
  if (session.state === STATES.BOOKING_SUMMARY && session.data.slotId) {
    await sendText(from, t.invalidInputChoice);
    return sendSummary(from, lang, session.data);
  }
  if (session.state === STATES.FAQ_LIST) {
    await sendText(from, t.invalidInputChoice);
    return sendFaqList(from, lang);
  }
  if (
    session.state === STATES.CANCEL_CONFIRMATION &&
    session.data.cancellingAppointmentId
  ) {
    const appt = await dbGetOwnBooking(
      session.data.cancellingAppointmentId,
      from,
    );
    if (appt) {
      return sendButtons(
        from,
        t.confirmCancelPrompt({
          ...appt,
          department: localizeSpecialty(lang, appt.department),
        }),
        [
          ["CONFIRM_CANCEL_APPT", t.confirmCancelBtn],
          ["KEEP_APPT", t.keepApptBtn],
          ["ACT_MENU", t.mainMenuBtn],
        ],
      );
    }
  }
  if (
    [
      STATES.FAQ_ANSWER,
      STATES.BOOKING_CONFIRMED,
      STATES.MY_APPOINTMENT,
    ].includes(session.state)
  ) {
    return sendButtons(from, t.invalidInputChoice, [
      ["ACT_MENU", t.mainMenuBtn],
    ]);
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
if (require.main === module) {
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
}

module.exports = { app, handleMessage, STATES };
