# CityCare Hospital — WhatsApp Appointment Booking Bot (POC)

A zero-typing, interactive menu-driven WhatsApp chatbot built on the **Meta WhatsApp Cloud API**, **Node.js (Express)**, and **PostgreSQL**, paired with a live **Operations Admin Dashboard** for managing 20-minute doctor appointment slots.

---

## Features

- **Tap-Driven WhatsApp Navigation:** Uses Meta Interactive Reply Buttons and List Messages (`Main Menu -> Specialty -> Doctor -> Date -> 20-Min Slot -> Confirm`), limiting keyboard input strictly to **Patient Name** and **Age**.
- **Smart Doctor Routing:** Automatically skips the doctor selection screen when only one consultant exists under a specialty.
- **Concurrency-Safe Slot Locking:** Uses PostgreSQL row-level conditional updates (`UPDATE slots SET status = 'Booked' WHERE slot_id = $1 AND status = 'Free'`) and a partial unique index to eliminate double-bookings.
- **Multi-Patient Isolation:** Maps conversation states and **My Appointments** queries directly to the sender's verified WhatsApp phone number (`msg.from`).
- **Live Reception Handoff:** Pauses automated replies and logs patient queries to the `handoffs` table when front-desk assistance is requested.
- **Admin Operations Console (`/admin`):** Auto-refreshing web dashboard to bulk-generate 20-minute appointment slots, filter Free vs. Booked slots, inspect patient details, and release cancelled slots.

---

## Project Structure

```text
hospital-poc-bot/
├── .env                 # Environment variables (ignored by Git)
├── .gitignore           # Git ignore rules
├── package.json         # Dependencies and npm scripts
├── README.md            # Project documentation
├── src/
│   ├── db.js            # PostgreSQL schema creation & seed script
│   └── server.js        # Express webhook router, state machine & Admin API
└── public/
    └── admin.html       # Hospital slot & booking management dashboard
```
