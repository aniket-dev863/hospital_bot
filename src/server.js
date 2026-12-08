require("dotenv").config();
const express = require("express");
const axios = require("axios");
const path = require("path");
const { pool, initDB } = require("./db");
const { getT, localizeSpecialty, localizeFaq } = require("./i18n");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

const {
  PORT = 3000,
  GRAPH_API_VERSION = "v22.0",
  WA_TOKEN,
  PHONE_NUMBER_ID,
  VERIFY_TOKEN = "hospital_poc_verify_123",
  ADMIN_KEY = "admin123",
} = process.env;

const WA_URL = `https://graph.facebook.com/${GRAPH_API_VERSION}/${PHONE_NUMBER_ID}/messages`;

const sessions = new Map();
const userLangs = new Map();
const processedMessages = new Set();

function getLang(phone) {
  return userLangs.get(phone) || "en";
}

async function sendWA(to, payload) {
  try {
    await axios.post(
      WA_URL,
      {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        ...payload,
      },
      {
        headers: {
          Authorization: `Bearer ${WA_TOKEN}`,
          "Content-Type": "application/json",
        },
      },
    );
  } catch (err) {
    console.error(
      "WhatsApp API Error:",
      JSON.stringify(err.response?.data || err.message, null, 2),
    );
  }
}

// --- ATOMIC APPOINTMENT RELEASE HELPER ---
async function releaseAppointment(apptId, phone) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      `UPDATE appointments
       SET status = 'Cancelled'
       WHERE appointment_id = $1 AND phone = $2 AND status = 'Confirmed'
       RETURNING *`,
      [apptId, phone],
    );
    if (rows.length === 0) {
      await client.query("ROLLBACK");
      return null;
    }
    const appt = rows[0];
    await client.query(
      "UPDATE slots SET status = 'Free', appointment_id = NULL WHERE slot_id = $1",
      [appt.slot_id],
    );
    const { rows: docRows } = await client.query(
      "SELECT * FROM doctors WHERE doctor_id = $1",
      [appt.doctor_id],
    );
    await client.query("COMMIT");
    return { appt, doctor: docRows[0] };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

// --- REUSABLE MENU SENDERS ---
async function sendLanguageMenu(to) {
  sessions.set(to, { step: "SELECT_LANG" });
  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: "CityCare Hospital 🏥" },
      body: {
        text:
          "Please select your preferred language:\n" +
          "कृपया अपनी भाषा चुनें • તમારી ભાષા પસંદ કરો • तुमची भाषा निवडा",
      },
      action: {
        button: "Select Language",
        sections: [
          {
            title: "Languages / भाषा",
            rows: [
              {
                id: "LANG_en",
                title: "English",
                description: "Continue in English",
              },
              {
                id: "LANG_hi",
                title: "हिंदी (Hindi)",
                description: "हिंदी में जारी रखें",
              },
              {
                id: "LANG_gu",
                title: "ગુજરાતી (Gujarati)",
                description: "ગુજરાતીમાં આગળ વધો",
              },
              {
                id: "LANG_mr",
                title: "मराठी (Marathi)",
                description: "मराठीत पुढे जा",
              },
            ],
          },
        ],
      },
    },
  });
}

async function sendMainMenu(to, customGreeting) {
  const t = getT(getLang(to));
  sessions.set(to, { step: "MAIN_MENU" });
  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: t.hospitalName.slice(0, 60) },
      body: { text: customGreeting || t.welcome },
      action: {
        button: t.openMenuBtn.slice(0, 20),
        sections: [
          {
            title: t.sectionServices.slice(0, 24),
            rows: [
              {
                id: "MENU_BOOK",
                title: t.menuBookTitle.slice(0, 24),
                description: t.menuBookDesc.slice(0, 72),
              },
              {
                id: "MENU_MY_APPT",
                title: t.menuApptTitle.slice(0, 24),
                description: t.menuApptDesc.slice(0, 72),
              },
              {
                id: "MENU_FAQ",
                title: t.menuFaqTitle.slice(0, 24),
                description: t.menuFaqDesc.slice(0, 72),
              },
              {
                id: "MENU_HANDOFF",
                title: t.menuHandoffTitle.slice(0, 24),
                description: t.menuHandoffDesc.slice(0, 72),
              },
              {
                id: "MENU_LANG",
                title: t.menuLangTitle.slice(0, 24),
                description: t.menuLangDesc.slice(0, 72),
              },
            ],
          },
        ],
      },
    },
  });
}

async function sendSpecialtyMenu(to) {
  const lang = getLang(to);
  const t = getT(lang);
  const { rows } = await pool.query(
    "SELECT DISTINCT department FROM doctors ORDER BY department ASC LIMIT 10",
  );
  sessions.set(to, { step: "SELECT_SPECIALTY" });

  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: t.selectSpecHeader.slice(0, 60) },
      body: { text: t.selectSpecBody },
      action: {
        button: t.chooseSpecBtn.slice(0, 20),
        sections: [
          {
            title: t.availDepts.slice(0, 24),
            rows: rows.map((r) => {
              const localDept = localizeSpecialty(lang, r.department);
              return {
                id: `SPEC_${r.department}`,
                title: localDept.slice(0, 24),
                description: t.bookDeptDesc(localDept).slice(0, 72),
              };
            }),
          },
        ],
      },
    },
  });
}

async function handleDoctorOrDateStep(to, department) {
  const lang = getLang(to);
  const t = getT(lang);
  const localDept = localizeSpecialty(lang, department);

  const { rows: docs } = await pool.query(
    "SELECT * FROM doctors WHERE department = $1 ORDER BY doctor_id ASC",
    [department],
  );

  if (docs.length === 0) {
    await sendMainMenu(to, t.noDocs);
    return;
  }

  if (docs.length === 1) {
    const doc = docs[0];
    await sendDateMenu(to, {
      department,
      doctorId: doc.doctor_id,
      doctorName: doc.name,
      fee: doc.fee,
    });
    return;
  }

  sessions.set(to, { step: "SELECT_DOCTOR", department });
  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: localDept.slice(0, 60) },
      body: { text: t.selectDocBody },
      action: {
        button: t.selectDocBtn.slice(0, 20),
        sections: [
          {
            title: t.consultants.slice(0, 24),
            rows: docs.map((d) => ({
              id: `DOC_${d.doctor_id}`,
              title: d.name.slice(0, 24),
              description:
                `${t.feeLabel}: ₹${d.fee} • ${d.languages} (${d.days_available})`.slice(
                  0,
                  72,
                ),
            })),
          },
        ],
      },
    },
  });
}

async function sendDateMenu(to, ctx) {
  const lang = getLang(to);
  const t = getT(lang);
  const localDept = localizeSpecialty(lang, ctx.department);

  const { rows: dates } = await pool.query(
    `SELECT date, COUNT(*)::int AS free_count
     FROM slots
     WHERE doctor_id = $1 AND status = 'Free'
     GROUP BY date
     ORDER BY date ASC
     LIMIT 10`,
    [ctx.doctorId],
  );

  if (dates.length === 0) {
    await sendWA(to, {
      type: "interactive",
      interactive: {
        type: "button",
        body: { text: t.noSlotsDoc(ctx.doctorName, localDept) },
        action: {
          buttons: [
            {
              type: "reply",
              reply: { id: "MENU_BOOK", title: t.otherSpecBtn.slice(0, 20) },
            },
            {
              type: "reply",
              reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
            },
          ],
        },
      },
    });
    return;
  }

  sessions.set(to, { ...ctx, step: "SELECT_DATE" });
  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: {
        type: "text",
        text: `${ctx.doctorName} (${localDept})`.slice(0, 60),
      },
      body: { text: t.selectDateBody(ctx.fee) },
      action: {
        button: t.selectDateBtn.slice(0, 20),
        sections: [
          {
            title: t.availDates.slice(0, 24),
            rows: dates.map((d) => ({
              id: `DATE_${d.date}`,
              title: d.date,
              description: t.slotsAvailDesc(d.free_count).slice(0, 72),
            })),
          },
        ],
      },
    },
  });
}

async function sendTimeSlotMenu(to, ctx, date) {
  const lang = getLang(to);
  const t = getT(lang);
  const localDept = localizeSpecialty(lang, ctx.department);

  const { rows: slots } = await pool.query(
    `SELECT slot_id, time
     FROM slots
     WHERE doctor_id = $1 AND date = $2 AND status = 'Free'
     ORDER BY time ASC
     LIMIT 10`,
    [ctx.doctorId, date],
  );

  if (slots.length === 0) {
    await sendDateMenu(to, ctx);
    return;
  }

  sessions.set(to, { ...ctx, date, step: "SELECT_SLOT" });
  await sendWA(to, {
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: t.slotsOnHeader(date).slice(0, 60) },
      body: { text: t.chooseSlotBody(ctx.doctorName) },
      action: {
        button: t.selectTimeBtn.slice(0, 20),
        sections: [
          {
            title: t.twentyMinSlots.slice(0, 24),
            rows: slots.map((s) => ({
              id: `SLOT_${s.slot_id}`,
              title: s.time,
              description: `${localDept} • ₹${ctx.fee}`.slice(0, 72),
            })),
          },
        ],
      },
    },
  });
}

// --- HEALTH & WEBHOOK VERIFICATION ---
app.get("/health", (_req, res) => {
  res.status(200).json({ ok: true, uptime: process.uptime() });
});

app.get("/webhook", (req, res) => {
  if (
    req.query["hub.mode"] === "subscribe" &&
    req.query["hub.verify_token"] === VERIFY_TOKEN
  ) {
    return res.status(200).send(req.query["hub.challenge"]);
  }
  return res.sendStatus(403);
});

// --- INCOMING WHATSAPP MESSAGES & TAPS ---
app.post("/webhook", async (req, res) => {
  res.sendStatus(200);

  const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!msg || processedMessages.has(msg.id)) return;
  processedMessages.add(msg.id);

  const from = msg.from;
  const tapId =
    msg.interactive?.button_reply?.id || msg.interactive?.list_reply?.id;
  const textBody = msg.text?.body?.trim();
  const state = sessions.get(from) || { step: "IDLE" };
  const lang = getLang(from);
  const t = getT(lang);

  try {
    if (tapId?.startsWith("LANG_")) {
      const selectedLang = tapId.replace("LANG_", "");
      userLangs.set(from, selectedLang);
      await sendMainMenu(from);
      return;
    }

    if (tapId === "MENU_LANG") {
      await sendLanguageMenu(from);
      return;
    }

    if (tapId === "HANDOFF_EXIT") {
      await pool.query(
        "UPDATE handoffs SET status = 'Resolved' WHERE phone = $1 AND status = 'Open'",
        [from],
      );
      await sendMainMenu(from, t.botResumed);
      return;
    }

    if (state.step === "HANDOFF_ACTIVE" && textBody) {
      await pool.query(
        "INSERT INTO handoffs (phone, message, status) VALUES ($1, $2, 'Open')",
        [from, textBody],
      );
      return;
    }

    if (tapId === "NAV_HOME") {
      await sendMainMenu(from);
      return;
    }

    if (tapId === "MENU_BOOK") {
      await sendSpecialtyMenu(from);
      return;
    }

    // --- MY APPOINTMENTS + 1-TAP CANCEL / RESCHEDULE ---
    if (tapId === "MENU_MY_APPT") {
      const { rows: myAppts } = await pool.query(
        `SELECT a.appointment_id, a.patient_name, a.age, a.date, a.time, d.name AS doctor_name, d.department
         FROM appointments a
         JOIN doctors d ON a.doctor_id = d.doctor_id
         WHERE a.phone = $1 AND a.status = 'Confirmed'
         ORDER BY a.date ASC, a.time ASC`,
        [from],
      );

      if (myAppts.length === 0) {
        await sendWA(from, {
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: t.noAppts },
            action: {
              buttons: [
                {
                  type: "reply",
                  reply: {
                    id: "MENU_BOOK",
                    title: t.menuBookTitle.slice(0, 20),
                  },
                },
                {
                  type: "reply",
                  reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
                },
              ],
            },
          },
        });
        return;
      }

      if (myAppts.length === 1) {
        const a = myAppts[0];
        const localDept = localizeSpecialty(lang, a.department);
        const bodyText =
          t.myApptsHeader +
          `1. *${a.appointment_id}* — ${a.patient_name} (${a.age})\n` +
          `   ${a.doctor_name} (${localDept})\n` +
          `   🗓️ ${a.date} • *${a.time}*`;

        await sendWA(from, {
          type: "interactive",
          interactive: {
            type: "button",
            body: { text: bodyText },
            action: {
              buttons: [
                {
                  type: "reply",
                  reply: {
                    id: `CANCEL_${a.appointment_id}`,
                    title: t.cancelBookingBtn.slice(0, 20),
                  },
                },
                {
                  type: "reply",
                  reply: {
                    id: `RESCHED_${a.appointment_id}`,
                    title: t.rescheduleBtn.slice(0, 20),
                  },
                },
                {
                  type: "reply",
                  reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
                },
              ],
            },
          },
        });
        return;
      }

      const summaryLines = myAppts
        .map(
          (a, idx) =>
            `${idx + 1}. *${a.appointment_id}* — ${a.patient_name}\n` +
            `   ${a.doctor_name} (${localizeSpecialty(lang, a.department)})\n` +
            `   🗓️ ${a.date} • *${a.time}*`,
        )
        .join("\n\n");

      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "list",
          body: { text: t.myApptsHeader + summaryLines },
          action: {
            button: t.manageApptsBtn.slice(0, 20),
            sections: [
              {
                title: t.selectApptSection.slice(0, 24),
                rows: myAppts.slice(0, 9).map((a) => ({
                  id: `MANAGE_${a.appointment_id}`,
                  title: `${a.appointment_id} • ${a.time}`.slice(0, 24),
                  description:
                    `${a.doctor_name} (${a.date}) — ${a.patient_name}`.slice(
                      0,
                      72,
                    ),
                })),
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId?.startsWith("MANAGE_")) {
      const apptId = tapId.replace("MANAGE_", "");
      const { rows } = await pool.query(
        `SELECT a.*, d.name AS doctor_name, d.department
         FROM appointments a
         JOIN doctors d ON a.doctor_id = d.doctor_id
         WHERE a.appointment_id = $1 AND a.phone = $2 AND a.status = 'Confirmed'`,
        [apptId, from],
      );
      if (!rows[0]) {
        await sendMainMenu(from, t.apptNotFound);
        return;
      }
      const a = rows[0];
      const localDept = localizeSpecialty(lang, a.department);
      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text:
              `*${a.appointment_id}* — ${a.patient_name}\n` +
              `${a.doctor_name} (${localDept})\n` +
              `🗓️ ${a.date} • *${a.time}*`,
          },
          action: {
            buttons: [
              {
                type: "reply",
                reply: {
                  id: `CANCEL_${a.appointment_id}`,
                  title: t.cancelBookingBtn.slice(0, 20),
                },
              },
              {
                type: "reply",
                reply: {
                  id: `RESCHED_${a.appointment_id}`,
                  title: t.rescheduleBtn.slice(0, 20),
                },
              },
              {
                type: "reply",
                reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId?.startsWith("CANCEL_")) {
      const apptId = tapId.replace("CANCEL_", "");
      const released = await releaseAppointment(apptId, from);
      if (!released) {
        await sendMainMenu(from, t.apptNotFound);
        return;
      }
      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text: t.apptCancelled(
              released.appt.appointment_id,
              released.doctor.name,
              released.appt.date,
              released.appt.time,
            ),
          },
          action: {
            buttons: [
              {
                type: "reply",
                reply: { id: "MENU_BOOK", title: t.menuBookTitle.slice(0, 20) },
              },
              {
                type: "reply",
                reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId?.startsWith("RESCHED_")) {
      const apptId = tapId.replace("RESCHED_", "");
      const released = await releaseAppointment(apptId, from);
      if (!released) {
        await sendMainMenu(from, t.apptNotFound);
        return;
      }
      await sendWA(from, {
        type: "text",
        text: { body: t.rescheduleStarted(apptId, released.doctor.name) },
      });
      await sendDateMenu(from, {
        department: released.doctor.department,
        doctorId: released.doctor.doctor_id,
        doctorName: released.doctor.name,
        fee: released.doctor.fee,
      });
      return;
    }

    if (tapId?.startsWith("SPEC_")) {
      const department = tapId.replace("SPEC_", "");
      await handleDoctorOrDateStep(from, department);
      return;
    }

    if (tapId?.startsWith("DOC_")) {
      const doctorId = tapId.replace("DOC_", "");
      const { rows } = await pool.query(
        "SELECT * FROM doctors WHERE doctor_id = $1",
        [doctorId],
      );
      if (rows[0]) {
        await sendDateMenu(from, {
          department: rows[0].department,
          doctorId: rows[0].doctor_id,
          doctorName: rows[0].name,
          fee: rows[0].fee,
        });
      }
      return;
    }

    if (tapId?.startsWith("DATE_") && state.doctorId) {
      const date = tapId.replace("DATE_", "");
      await sendTimeSlotMenu(from, state, date);
      return;
    }

    if (tapId?.startsWith("SLOT_") && state.doctorId) {
      const slotId = tapId.replace("SLOT_", "");
      const { rows } = await pool.query(
        "SELECT * FROM slots WHERE slot_id = $1 AND status = $2",
        [slotId, "Free"],
      );
      if (!rows[0]) {
        await sendTimeSlotMenu(from, state, state.date);
        return;
      }

      sessions.set(from, {
        ...state,
        slotId: rows[0].slot_id,
        time: rows[0].time,
        step: "INPUT_NAME",
      });

      const localDept = localizeSpecialty(lang, state.department);
      await sendWA(from, {
        type: "text",
        text: {
          body: t.askName(
            localDept,
            state.doctorName,
            state.date,
            rows[0].time,
          ),
        },
      });
      return;
    }

    if (state.step === "INPUT_NAME" && textBody && !tapId) {
      if (textBody.length < 2 || textBody.length > 60) {
        await sendWA(from, { type: "text", text: { body: t.invalidName } });
        return;
      }
      sessions.set(from, {
        ...state,
        patientName: textBody,
        step: "INPUT_AGE",
      });
      await sendWA(from, {
        type: "text",
        text: { body: t.askAge(textBody) },
      });
      return;
    }

    if (state.step === "INPUT_AGE" && textBody && !tapId) {
      const age = parseInt(textBody, 10);
      if (isNaN(age) || age < 1 || age > 120) {
        await sendWA(from, { type: "text", text: { body: t.invalidAge } });
        return;
      }

      const localDept = localizeSpecialty(lang, state.department);
      sessions.set(from, { ...state, age, step: "CONFIRM_BOOKING" });
      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text: t.confirmSummary(
              state.patientName,
              age,
              localDept,
              state.doctorName,
              state.date,
              state.time,
              state.fee,
            ),
          },
          action: {
            buttons: [
              {
                type: "reply",
                reply: { id: "BOOK_CONFIRM", title: t.confirmBtn.slice(0, 20) },
              },
              {
                type: "reply",
                reply: {
                  id: `DATE_${state.date}`,
                  title: t.changeTimeBtn.slice(0, 20),
                },
              },
              {
                type: "reply",
                reply: { id: "NAV_HOME", title: t.cancelBtn.slice(0, 20) },
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId === "BOOK_CONFIRM" && state.step === "CONFIRM_BOOKING") {
      const client = await pool.connect();
      const apptId = `APT-${Math.floor(1000 + Math.random() * 9000)}`;
      const localDept = localizeSpecialty(lang, state.department);

      try {
        await client.query("BEGIN");

        const slotLock = await client.query(
          `UPDATE slots
           SET status = 'Booked', appointment_id = $1
           WHERE slot_id = $2 AND status = 'Free'
           RETURNING *`,
          [apptId, state.slotId],
        );

        if (slotLock.rowCount === 0) {
          await client.query("ROLLBACK");
          await sendTimeSlotMenu(from, state, state.date);
          return;
        }

        await client.query(
          `INSERT INTO appointments
            (appointment_id, patient_name, age, phone, doctor_id, slot_id, date, time, reason, status, attendance_status)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Confirmed', 'Pending')`,
          [
            apptId,
            state.patientName,
            state.age,
            from,
            state.doctorId,
            state.slotId,
            state.date,
            state.time,
            `${state.department} Consultation`,
          ],
        );

        await client.query("COMMIT");
        sessions.delete(from);

        await sendWA(from, {
          type: "interactive",
          interactive: {
            type: "button",
            body: {
              text: t.bookingConfirmed(
                apptId,
                state.patientName,
                state.age,
                state.doctorName,
                localDept,
                state.date,
                state.time,
                state.slotId,
              ),
            },
            action: {
              buttons: [
                {
                  type: "reply",
                  reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
                },
              ],
            },
          },
        });
      } catch (dbErr) {
        await client.query("ROLLBACK");
        throw dbErr;
      } finally {
        client.release();
      }
      return;
    }

    if (tapId === "MENU_FAQ") {
      const { rows: faqs } = await pool.query(
        "SELECT id, question, answer FROM faq ORDER BY id ASC LIMIT 10",
      );
      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "list",
          header: { type: "text", text: t.faqHeader.slice(0, 60) },
          body: { text: t.faqBody },
          action: {
            button: t.viewFaqsBtn.slice(0, 20),
            sections: [
              {
                title: t.faqSection.slice(0, 24),
                rows: faqs.map((f) => {
                  const item = localizeFaq(lang, f);
                  return {
                    id: `FAQ_${item.id}`,
                    title: item.question.slice(0, 24),
                    description: t.tapDetails.slice(0, 72),
                  };
                }),
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId?.startsWith("FAQ_")) {
      const faqId = Number(tapId.replace("FAQ_", ""));
      const { rows } = await pool.query("SELECT * FROM faq WHERE id = $1", [
        faqId,
      ]);
      const item = localizeFaq(lang, rows[0]);
      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: {
            text: item ? `*${item.question}*\n\n${item.answer}` : t.infoUnavail,
          },
          action: {
            buttons: [
              {
                type: "reply",
                reply: { id: "MENU_BOOK", title: t.menuBookTitle.slice(0, 20) },
              },
              {
                type: "reply",
                reply: { id: "NAV_HOME", title: t.mainMenuBtn.slice(0, 20) },
              },
            ],
          },
        },
      });
      return;
    }

    if (tapId === "MENU_HANDOFF") {
      await pool.query(
        "INSERT INTO handoffs (phone, message, status) VALUES ($1, $2, 'Open')",
        [from, "Patient requested live reception desk support"],
      );
      sessions.set(from, { step: "HANDOFF_ACTIVE" });

      await sendWA(from, {
        type: "interactive",
        interactive: {
          type: "button",
          body: { text: t.handoffConnected },
          action: {
            buttons: [
              {
                type: "reply",
                reply: {
                  id: "HANDOFF_EXIT",
                  title: t.resumeBotBtn.slice(0, 20),
                },
              },
            ],
          },
        },
      });
      return;
    }

    if (!userLangs.has(from)) {
      await sendLanguageMenu(from);
    } else {
      await sendMainMenu(from);
    }
  } catch (err) {
    console.error("Webhook Error:", err);
  }
});

// --- ADMIN DASHBOARD ENDPOINTS ---
function authAdmin(req, res, next) {
  if (req.headers["x-admin-key"] !== ADMIN_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/admin", (_req, res) => {
  res.sendFile(path.join(__dirname, "..", "public", "admin.html"));
});

app.get("/api/overview", async (_req, res) => {
  const [doctors, slots, handoffs] = await Promise.all([
    pool.query("SELECT * FROM doctors ORDER BY doctor_id"),
    pool.query(`
      SELECT
        s.*,
        d.name AS doctor_name,
        d.department,
        a.patient_name,
        a.age AS patient_age,
        a.phone AS patient_phone,
        a.attendance_status,
        a.created_at AS booked_at
      FROM slots s
      JOIN doctors d ON s.doctor_id = d.doctor_id
      LEFT JOIN appointments a ON s.appointment_id = a.appointment_id
      ORDER BY
        CASE WHEN s.status = 'Booked' THEN 0 ELSE 1 END,
        s.date ASC,
        s.time ASC
    `),
    pool.query("SELECT * FROM handoffs ORDER BY timestamp DESC LIMIT 20"),
  ]);
  res.json({
    doctors: doctors.rows,
    slots: slots.rows,
    handoffs: handoffs.rows,
  });
});

app.post("/api/slots/bulk", authAdmin, async (req, res) => {
  const { doctor_id, date, start_time, count } = req.body;
  if (!doctor_id || !date || !start_time || !count) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const [startH, startM] = start_time.split(":").map(Number);
  const totalCount = Math.min(Math.max(Number(count), 1), 15);

  const { rows: maxRow } = await pool.query(
    "SELECT COALESCE(MAX(SUBSTRING(slot_id FROM 2)::int), 100) AS max_num FROM slots WHERE slot_id ~ '^S[0-9]+$'",
  );
  let nextNum = maxRow[0].max_num + 1;

  const created = [];
  for (let i = 0; i < totalCount; i++) {
    const mins = startH * 60 + startM + i * 20;
    const hh = String(Math.floor(mins / 60)).padStart(2, "0");
    const mm = String(mins % 60).padStart(2, "0");
    const timeStr = `${hh}:${mm}`;
    const slotId = `S${nextNum++}`;

    await pool.query(
      `INSERT INTO slots (slot_id, doctor_id, date, time, status, appointment_id)
       VALUES ($1, $2, $3, $4, 'Free', NULL)`,
      [slotId, doctor_id, date, timeStr],
    );
    created.push({ slot_id: slotId, time: timeStr });
  }

  res.json({ created });
});

app.post("/api/slots/:slotId/checkin", authAdmin, async (req, res) => {
  const { attendance_status = "Present" } = req.body;
  if (!["Present", "Pending", "No-Show"].includes(attendance_status)) {
    return res.status(400).json({ error: "Invalid attendance status" });
  }

  const { rows } = await pool.query(
    `UPDATE appointments a
     SET attendance_status = $1
     FROM slots s
     WHERE s.slot_id = $2
       AND s.appointment_id = a.appointment_id
       AND s.status = 'Booked'
     RETURNING a.appointment_id, a.attendance_status`,
    [attendance_status, req.params.slotId],
  );

  if (rows.length === 0) {
    return res
      .status(404)
      .json({ error: "Booked appointment not found for slot" });
  }
  res.json({ ok: true, appointment: rows[0] });
});

app.post("/api/slots/:slotId/cancel", authAdmin, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query(
      "UPDATE slots SET status = 'Free', appointment_id = NULL WHERE slot_id = $1 RETURNING appointment_id",
      [req.params.slotId],
    );
    if (rows[0]?.appointment_id) {
      await client.query(
        "UPDATE appointments SET status = 'Cancelled' WHERE appointment_id = $1",
        [rows[0].appointment_id],
      );
    }
    await client.query("COMMIT");
    res.json({ ok: true });
  } catch (err) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: err.message });
  } finally {
    client.release();
  }
});

app.delete("/api/slots/:slotId", authAdmin, async (req, res) => {
  await pool.query("DELETE FROM slots WHERE slot_id = $1 AND status = 'Free'", [
    req.params.slotId,
  ]);
  res.json({ ok: true });
});

initDB().then(() => {
  app.listen(PORT, () =>
    console.log(`Hospital POC Server running on http://localhost:${PORT}`),
  );
});
