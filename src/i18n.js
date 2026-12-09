/**
 * src/i18n.js
 * Modular localization dictionaries and helpers for CityCare Hospital OPD
 * Supports English (en), Hindi (hi), Marathi (mr), and Gujarati (gu).
 *
 * Keys used by server.js: every t.* below. WhatsApp limits to remember:
 *  - button titles <= 20 chars, list section/row titles <= 24 chars, row descriptions <= 72 chars.
 */

const TRANSLATIONS = {
  en: {
    langName: "English",
    hospitalName: "CityCare Hospital OPD",
    welcome: "Welcome to *CityCare Hospital OPD*.\nHow can we help you today?",
    openMenuBtn: "Open OPD Menu",
    sectionServices: "Hospital Services",
    bookBtn: "Book OPD",
    myApptsBtn: "My Bookings",
    deskBtn: "Reception Desk",
    menuBookTitle: "Book OPD Visit",
    menuBookDesc: "Schedule a 20-min specialist consultation",
    menuApptTitle: "My Appointments",
    menuApptDesc: "View, reschedule, or cancel bookings",
    menuFaqTitle: "Hospital FAQs",
    menuFaqDesc: "OPD timings, insurance & emergency info",
    menuHandoffTitle: "Reception Desk",
    menuHandoffDesc: "Chat directly with a hospital coordinator",
    menuLangTitle: "Change Language",
    menuLangDesc: "Switch between English, हिन्दी, मराठी, ગુજરાતી",

    // WhatsApp list labels (previously hard-coded in server.js)
    consultantsTitle: "OPD Consultants",
    selectDateBtn: "Select Date",
    availableDatesTitle: "Available Dates",
    dateRowDesc: "OPD slots open",
    selectTimeBtn: "Select Time",
    slotsSectionTitle: (dateLabel) => `Slots · ${dateLabel}`,
    slotRowDesc: "20-min consultation",
    errorGeneric:
      "⚠️ Sorry, something went wrong. Please type *MENU* to start again.",

    chooseSpecialty: "Which *speciality* do you need?",
    selectSpecialtyBtn: "Select Speciality",
    specialtiesTitle: "Specialities",
    menuRowTitle: "☰ More options",
    menuRowDesc: "My bookings, reception desk",
    chooseDoctorIn: (dept) => `Select a doctor in *${dept}*:`,
    selectDoctorBtn: "Select Doctor",
    moreTimes: "More times ▶",
    moreTimesDesc: "Show later slots",
    confirmBtn: "✅ Confirm",
    cancelBtn: "❌ Cancel",
    rescheduleBtn: "🔄 Reschedule",
    cancelBookingBtn: "❌ Cancel booking",
    menuBtn: "☰ Menu",
    summary: (s) =>
      `📝 *Please confirm your appointment*\n\n• *Speciality:* ${s.dept}\n• *Doctor:* ${s.doctor}\n• *Date:* ${s.date}\n• *Time:* ${s.time} IST\n• *Patient:* ${s.name} (${s.age}y)`,
    bookingDeclined:
      "Okay, no appointment was booked. Tap *Menu* or type *MENU* to start again.",
    rescheduleAgain: "No problem — let's pick another date:",
    myApptsPick: "Select a booking to view or change:",
    apptDetails: (a) =>
      `📋 *Appointment ${a.appointment_id}*\n\n• *Patient:* ${a.patient_name}\n• *Doctor:* ${a.doctor_name}\n• *Date:* ${a.date}\n• *Time:* ${a.time} IST`,

    chooseDoc: "Select a consultant for your visit:",
    noDocs: "No consultants are currently listed.",
    noDates:
      "No upcoming slots are available for this doctor right now. Please try another doctor.",
    noSlotsDoc: (name, dept) =>
      `No free slots are available for *${name}* (${dept}) right now. Please select another consultant.`,
    chooseDate: "Select an available OPD date:",
    selectDateBody: (fee) =>
      `Consultation Fee: *₹${fee}*\nPlease choose an available OPD date:`,
    noSlots: "No free slots remain on that date. Please choose another date.",
    slotsOnHeader: (date) => `OPD Slots · ${date}`,
    chooseSlotBody: (docName) =>
      `Select an available 20-minute time slot with *${docName}*:`,
    chooseTime: "Select a 20-minute consultation time:",
    askName: "Please enter the *Patient Full Name*:",
    askAge: "Please enter the *Patient Age* (in years, e.g. 34):",
    invalidAge: "Please enter a valid age between 1 and 110:",
    booked: (a) =>
      `✅ *OPD Appointment Confirmed*\n\n• *ID:* ${a.appointment_id}\n• *Patient:* ${a.patient_name} (${a.patient_age}y)\n• *Doctor:* ${a.doctor_name}\n• *Date:* ${a.date}\n• *Time:* ${a.time} IST\n\nPlease arrive 15 mins early at the reception desk.`,
    bookingConfirmed: (apptId, name, age, docName, dept, date, time, slotId) =>
      `✅ *OPD Appointment Confirmed*\n\n• *ID:* ${apptId}\n• *Patient:* ${name} (${age}y)\n• *Doctor:* ${docName} (${dept})\n• *Date:* ${date}\n• *Time:* ${time} IST (Slot ${slotId})\n\nPlease arrive 15 mins early at the reception desk.`,
    slotTaken: "⚠️ That slot was just taken. Please select another time.",
    leadTimeExpired:
      "⚠️ That time has just passed. Please select a later time slot.",
    duplicateTimeBooking:
      "⚠️ You already have an active OPD appointment at this exact date and time.",
    noBookings: "You have no active OPD bookings under this number.",
    myApptsHeader: "📋 *Your Upcoming OPD Bookings:*",
    noAppts: "You currently have no active OPD appointments.",
    apptNotFound: "⚠️ Appointment ID not found or already cancelled.",
    apptCancelled: (id, doc, date, time) =>
      `❌ Appointment *${id}* with *${doc}* (${date} at ${time} IST) has been cancelled.`,
    rescheduleStarted: (id, doc) =>
      `🔄 Previous booking *${id}* released. Please pick a new date with *${doc}*:`,
    activeList: (list) =>
      `📋 *Your Upcoming Bookings:*\n\n${list.map((b, i) => `${i + 1}. *${b.appointment_id}* — ${b.patient_name}\n   ${b.doctor_name} · ${b.date} at ${b.time}`).join("\n\n")}`,
    askDesk:
      "Please type your question for our *Reception Desk* and a coordinator will reply shortly:",
    deskLogged:
      "✅ Your message has been sent to our Reception Desk. We will assist you shortly.",
    handoffConnected:
      "✅ Your message has been forwarded to our *Reception Desk*. A coordinator will respond shortly.",
    resumeBotBtn: "Back to OPD Menu",
    langChanged: "Language set to *English*.",
    faqHeader: "CityCare Hospital — Patient Guide",
    faqBody: "Select a topic below for instant hospital information:",
    viewFaqsBtn: "View Topics",
    faqSection: "Common Questions",
    specialties: {
      "General Physician": "General Physician",
      Cardiologist: "Cardiologist",
      Dentist: "Dentist",
    },
    faqs: {
      1: {
        id: 1,
        question: "OPD Timings & Emergency Hours",
        answer:
          "Morning OPD runs 09:30 AM – 01:30 PM and Evening OPD runs 05:00 PM – 08:30 PM (Mon–Sat). Emergency & Trauma care operates 24×7.",
      },
      2: {
        id: 2,
        question: "Cashless Insurance & TPA Desk",
        answer:
          "We accept Star Health, HDFC ERGO, ICICI Lombard, Niva Bupa, and CGHS. Please carry your policy card and government photo ID.",
      },
      3: {
        id: 3,
        question: "Lab Reports & Diagnostics",
        answer:
          "Pathology and ECG/X-Ray counters open at 07:30 AM on the Ground Floor. Digital reports are shared directly on WhatsApp.",
      },
      4: {
        id: 4,
        question: "Hospital Location & Parking",
        answer:
          "CityCare Hospital, Main Station Road. Free basement parking is available for OPD patients and senior citizens.",
      },
    },
  },

  hi: {
    langName: "हिन्दी (Hindi)",
    hospitalName: "सिटीकेयर हॉस्पिटल OPD",
    welcome:
      "*सिटीकेयर हॉस्पिटल OPD* में आपका स्वागत है।\nआज हम आपकी क्या सहायता कर सकते हैं?",
    openMenuBtn: "OPD मेनू खोलें",
    sectionServices: "अस्पताल सेवाएँ",
    bookBtn: "OPD बुक करें",
    myApptsBtn: "मेरी बुकिंग",
    deskBtn: "रिसेप्शन डेस्क",
    menuBookTitle: "OPD अपॉइंटमेंट बुक करें",
    menuBookDesc: "विशेषज्ञ डॉक्टर से 20 मिनट का परामर्श लें",
    menuApptTitle: "मेरी बुकिंग",
    menuApptDesc: "अपॉइंटमेंट देखें, बदलें या रद्द करें",
    menuFaqTitle: "सामान्य प्रश्न (FAQ)",
    menuFaqDesc: "OPD समय, बीमा और जांच की जानकारी",
    menuHandoffTitle: "रिसेप्शन डेस्क",
    menuHandoffDesc: "अस्पताल प्रतिनिधि से सीधे बात करें",
    menuLangTitle: "भाषा बदलें",
    menuLangDesc: "English, हिन्दी, मराठी, ગુજરાતી चुनें",

    consultantsTitle: "OPD डॉक्टर",
    selectDateBtn: "तारीख चुनें",
    availableDatesTitle: "उपलब्ध तारीखें",
    dateRowDesc: "OPD स्लॉट उपलब्ध",
    selectTimeBtn: "समय चुनें",
    slotsSectionTitle: (dateLabel) => `स्लॉट · ${dateLabel}`,
    slotRowDesc: "20 मिनट परामर्श",
    errorGeneric:
      "⚠️ क्षमा करें, कुछ गड़बड़ हो गई। फिर से शुरू करने के लिए *MENU* लिखें।",

    chooseSpecialty: "आपको किस *विशेषज्ञता* के डॉक्टर चाहिए?",
    selectSpecialtyBtn: "विशेषज्ञता चुनें",
    specialtiesTitle: "विशेषज्ञता",
    menuRowTitle: "☰ और विकल्प",
    menuRowDesc: "मेरी बुकिंग, रिसेप्शन डेस्क",
    chooseDoctorIn: (dept) => `*${dept}* में डॉक्टर चुनें:`,
    selectDoctorBtn: "डॉक्टर चुनें",
    moreTimes: "और समय ▶",
    moreTimesDesc: "बाद के स्लॉट देखें",
    confirmBtn: "✅ पुष्टि करें",
    cancelBtn: "❌ रद्द करें",
    rescheduleBtn: "🔄 समय बदलें",
    cancelBookingBtn: "❌ बुकिंग रद्द करें",
    menuBtn: "☰ मेनू",
    summary: (s) =>
      `📝 *कृपया अपॉइंटमेंट की पुष्टि करें*\n\n• *विशेषज्ञता:* ${s.dept}\n• *डॉक्टर:* ${s.doctor}\n• *तारीख:* ${s.date}\n• *समय:* ${s.time} IST\n• *मरीज़:* ${s.name} (${s.age} वर्ष)`,
    bookingDeclined:
      "ठीक है, कोई अपॉइंटमेंट बुक नहीं हुआ। फिर से शुरू करने के लिए *मेनू* दबाएँ या *MENU* लिखें।",
    rescheduleAgain: "कोई बात नहीं — दूसरी तारीख चुनें:",
    myApptsPick: "देखने या बदलने के लिए बुकिंग चुनें:",
    apptDetails: (a) =>
      `📋 *अपॉइंटमेंट ${a.appointment_id}*\n\n• *मरीज़:* ${a.patient_name}\n• *डॉक्टर:* ${a.doctor_name}\n• *तारीख:* ${a.date}\n• *समय:* ${a.time} IST`,

    chooseDoc: "परामर्श के लिए डॉक्टर चुनें:",
    noDocs: "अभी कोई डॉक्टर उपलब्ध नहीं हैं।",
    noDates:
      "इस डॉक्टर के लिए अभी कोई स्लॉट उपलब्ध नहीं है। कृपया दूसरे डॉक्टर चुनें।",
    noSlotsDoc: (name, dept) =>
      `*${name}* (${dept}) के लिए अभी कोई स्लॉट उपलब्ध नहीं है। कृपया दूसरे डॉक्टर चुनें।`,
    chooseDate: "उपलब्ध OPD तारीख चुनें:",
    selectDateBody: (fee) =>
      `परामर्श शुल्क: *₹${fee}*\nकृपया उपलब्ध OPD तारीख चुनें:`,
    noSlots: "इस तारीख पर कोई स्लॉट शेष नहीं है। कृपया दूसरी तारीख चुनें।",
    slotsOnHeader: (date) => `OPD स्लॉट · ${date}`,
    chooseSlotBody: (docName) =>
      `*${docName}* के साथ उपलब्ध 20 मिनट का समय चुनें:`,
    chooseTime: "परामर्श का समय चुनें:",
    askName: "कृपया *मरीज़ का पूरा नाम* लिखें:",
    askAge: "कृपया *मरीज़ की उम्र* लिखें (जैसे 34):",
    invalidAge: "कृपया 1 से 110 के बीच सही उम्र लिखें:",
    booked: (a) =>
      `✅ *OPD अपॉइंटमेंट कन्फर्म हो गया*\n\n• *ID:* ${a.appointment_id}\n• *मरीज़:* ${a.patient_name} (${a.patient_age} वर्ष)\n• *डॉक्टर:* ${a.doctor_name}\n• *तारीख:* ${a.date}\n• *समय:* ${a.time} IST\n\nकृपया 15 मिनट पहले रिसेप्शन पर पहुंचें।`,
    bookingConfirmed: (apptId, name, age, docName, dept, date, time, slotId) =>
      `✅ *OPD अपॉइंटमेंट कन्फर्म हो गया*\n\n• *ID:* ${apptId}\n• *मरीज़:* ${name} (${age} वर्ष)\n• *डॉक्टर:* ${docName} (${dept})\n• *तारीख:* ${date}\n• *समय:* ${time} IST (स्लॉट ${slotId})\n\nकृपया 15 मिनट पहले रिसेप्शन पर पहुंचें।`,
    slotTaken: "⚠️ यह स्लॉट अभी बुक हो गया है। कृपया दूसरा समय चुनें।",
    leadTimeExpired: "⚠️ यह समय अभी निकल चुका है। कृपया बाद का समय चुनें।",
    duplicateTimeBooking:
      "⚠️ इस तारीख और समय पर आपकी पहले से एक सक्रिय OPD बुकिंग मौजूद है।",
    noBookings: "इस नंबर पर आपकी कोई सक्रिय OPD बुकिंग नहीं है।",
    myApptsHeader: "📋 *आपकी आगामी OPD बुकिंग:*",
    noAppts: "इस नंबर पर कोई सक्रिय OPD अपॉइंटमेंट नहीं है।",
    apptNotFound: "⚠️ अपॉइंटमेंट ID नहीं मिली या पहले ही रद्द हो चुकी है।",
    apptCancelled: (id, doc, date, time) =>
      `❌ *${doc}* के साथ अपॉइंटमेंट *${id}* (${date}, ${time} IST) रद्द कर दिया गया है।`,
    rescheduleStarted: (id, doc) =>
      `🔄 पिछली बुकिंग *${id}* रद्द कर दी गई है। कृपया *${doc}* के लिए नई तारीख चुनें:`,
    activeList: (list) =>
      `📋 *आपकी आगामी बुकिंग:*\n\n${list.map((b, i) => `${i + 1}. *${b.appointment_id}* — ${b.patient_name}\n   ${b.doctor_name} · ${b.date} (${b.time})`).join("\n\n")}`,
    askDesk:
      "कृपया *रिसेप्शन डेस्क* के लिए अपना प्रश्न लिखें, हमारे प्रतिनिधि शीघ्र संपर्क करेंगे:",
    deskLogged: "✅ आपका संदेश रिसेप्शन डेस्क को भेज दिया गया है।",
    handoffConnected:
      "✅ आपका संदेश *रिसेप्शन डेस्क* को भेज दिया गया है। हमारे प्रतिनिधि शीघ्र उत्तर देंगे।",
    resumeBotBtn: "OPD मेनू पर वापस जाएं",
    langChanged: "भाषा *हिन्दी* चुनी गई है।",
    faqHeader: "सिटीकेयर हॉस्पिटल — मरीज़ मार्गदर्शिका",
    faqBody: "तत्काल जानकारी के लिए नीचे दिया गया विषय चुनें:",
    viewFaqsBtn: "विषय देखें",
    faqSection: "सामान्य प्रश्न",
    specialties: {
      "General Physician": "जनरल फिजिशियन",
      Cardiologist: "हृदय रोग विशेषज्ञ",
      Dentist: "दंत चिकित्सक",
    },
    faqs: {
      1: {
        id: 1,
        question: "OPD समय और इमरजेंसी सेवाएं",
        answer:
          "सुबह OPD 09:30 AM – 01:30 PM और शाम OPD 05:00 PM – 08:30 PM (सोम–शनि) चलती है। इमरजेंसी सेवा 24×7 उपलब्ध है।",
      },
      2: {
        id: 2,
        question: "कैशलेस बीमा और TPA डेस्क",
        answer:
          "हमारे यहाँ Star Health, HDFC ERGO, ICICI Lombard, Niva Bupa और CGHS स्वीकार किए जाते हैं। कृपया पॉलिसी कार्ड और फोटो ID साथ लाएं।",
      },
      3: {
        id: 3,
        question: "लैब रिपोर्ट और जांच",
        answer:
          "पैथोलॉजी और ECG/X-Ray काउंटर ग्राउंड फ्लोर पर सुबह 07:30 AM से खुलते हैं। डिजिटल रिपोर्ट सीधे WhatsApp पर भेजी जाती हैं।",
      },
      4: {
        id: 4,
        question: "अस्पताल का पता और पार्किंग",
        answer:
          "सिटीकेयर हॉस्पिटल, मेन स्टेशन रोड। OPD मरीज़ों और वरिष्ठ नागरिकों के लिए निःशुल्क बेसमेंट पार्किंग उपलब्ध है।",
      },
    },
  },

  mr: {
    langName: "मराठी (Marathi)",
    hospitalName: "सिटीकेअर हॉस्पिटल OPD",
    welcome:
      "*सिटीकेअर हॉस्पिटल OPD* मध्ये आपले स्वागत आहे.\nआज आम्ही आपली काय मदत करू शकतो?",
    openMenuBtn: "OPD मेनू उघडा",
    sectionServices: "रुग्णालय सेवा",
    bookBtn: "OPD बुक करा",
    myApptsBtn: "माझे बुकिंग",
    deskBtn: "रिसेप्शन डेस्क",
    menuBookTitle: "OPD अपॉइंटमेंट बुक करा",
    menuBookDesc: "तज्ञ डॉक्टरांचा २० मिनिटांचा सल्ला घ्या",
    menuApptTitle: "माझे बुकिंग",
    menuApptDesc: "अपॉइंटमेंट पहा, बदला किंवा रद्द करा",
    menuFaqTitle: "नेहमीचे प्रश्न (FAQ)",
    menuFaqDesc: "OPD वेळा, विमा आणि तपासणी माहिती",
    menuHandoffTitle: "रिसेप्शन डेस्क",
    menuHandoffDesc: "रुग्णालय प्रतिनिधीशी थेट संपर्क साधा",
    menuLangTitle: "भाषा बदला",
    menuLangDesc: "English, हिन्दी, मराठी, ગુજરાતી निवडा",

    consultantsTitle: "OPD डॉक्टर",
    selectDateBtn: "तारीख निवडा",
    availableDatesTitle: "उपलब्ध तारखा",
    dateRowDesc: "OPD स्लॉट उपलब्ध",
    selectTimeBtn: "वेळ निवडा",
    slotsSectionTitle: (dateLabel) => `स्लॉट · ${dateLabel}`,
    slotRowDesc: "२० मिनिटे सल्ला",
    errorGeneric:
      "⚠️ क्षमस्व, काहीतरी चूक झाली. पुन्हा सुरू करण्यासाठी *MENU* टाइप करा.",

    chooseSpecialty: "तुम्हाला कोणत्या *विशेषज्ञतेचे* डॉक्टर हवे आहेत?",
    selectSpecialtyBtn: "विशेषज्ञता निवडा",
    specialtiesTitle: "विशेषज्ञता",
    menuRowTitle: "☰ आणखी पर्याय",
    menuRowDesc: "माझे बुकिंग, रिसेप्शन डेस्क",
    chooseDoctorIn: (dept) => `*${dept}* मधील डॉक्टर निवडा:`,
    selectDoctorBtn: "डॉक्टर निवडा",
    moreTimes: "आणखी वेळा ▶",
    moreTimesDesc: "नंतरचे स्लॉट पहा",
    confirmBtn: "✅ निश्चित करा",
    cancelBtn: "❌ रद्द करा",
    rescheduleBtn: "🔄 वेळ बदला",
    cancelBookingBtn: "❌ बुकिंग रद्द करा",
    menuBtn: "☰ मेनू",
    summary: (s) =>
      `📝 *कृपया अपॉइंटमेंट निश्चित करा*\n\n• *विशेषज्ञता:* ${s.dept}\n• *डॉक्टर:* ${s.doctor}\n• *तारीख:* ${s.date}\n• *वेळ:* ${s.time} IST\n• *रुग्ण:* ${s.name} (${s.age} वर्षे)`,
    bookingDeclined:
      "ठीक आहे, कोणतीही अपॉइंटमेंट बुक झाली नाही. पुन्हा सुरू करण्यासाठी *मेनू* दाबा किंवा *MENU* टाइप करा.",
    rescheduleAgain: "काही हरकत नाही — दुसरी तारीख निवडा:",
    myApptsPick: "पाहण्यासाठी किंवा बदलण्यासाठी बुकिंग निवडा:",
    apptDetails: (a) =>
      `📋 *अपॉइंटमेंट ${a.appointment_id}*\n\n• *रुग्ण:* ${a.patient_name}\n• *डॉक्टर:* ${a.doctor_name}\n• *तारीख:* ${a.date}\n• *वेळ:* ${a.time} IST`,

    chooseDoc: "तपासणीसाठी डॉक्टर निवडा:",
    noDocs: "सध्या कोणतेही डॉक्टर उपलब्ध नाहीत.",
    noDates:
      "या डॉक्टरांसाठी सध्या स्लॉट उपलब्ध नाहीत. कृपया दुसरे डॉक्टर निवडा.",
    noSlotsDoc: (name, dept) =>
      `*${name}* (${dept}) यांच्यासाठी सध्या स्लॉट उपलब्ध नाहीत. कृपया दुसरे डॉक्टर निवडा.`,
    chooseDate: "उपलब्ध OPD तारीख निवडा:",
    selectDateBody: (fee) =>
      `तपासणी शुल्क: *₹${fee}*\nकृपया उपलब्ध OPD तारीख निवडा:`,
    noSlots: "या तारखेला कोणतेही स्लॉट शिल्लक नाहीत. कृपया दुसरी तारीख निवडा.",
    slotsOnHeader: (date) => `OPD स्लॉट · ${date}`,
    chooseSlotBody: (docName) =>
      `*${docName}* यांच्यासोबत उपलब्ध २० मिनिटांची वेळ निवडा:`,
    chooseTime: "तपासणीची वेळ निवडा:",
    askName: "कृपया *रुग्णाचे पूर्ण नाव* टाइप करा:",
    askAge: "कृपया *रुग्णाचे वय* टाइप करा (उदा. 34):",
    invalidAge: "कृपया १ ते ११० दरम्यान योग्य वय टाका:",
    booked: (a) =>
      `✅ *OPD अपॉइंटमेंट निश्चित झाली*\n\n• *ID:* ${a.appointment_id}\n• *रुग्ण:* ${a.patient_name} (${a.patient_age} वर्षे)\n• *डॉक्टर:* ${a.doctor_name}\n• *तारीख:* ${a.date}\n• *वेळ:* ${a.time} IST\n\nकृपया १५ मिनिटे आधी रिसेप्शनवर यावे.`,
    bookingConfirmed: (apptId, name, age, docName, dept, date, time, slotId) =>
      `✅ *OPD अपॉइंटमेंट निश्चित झाली*\n\n• *ID:* ${apptId}\n• *रुग्ण:* ${name} (${age} वर्षे)\n• *डॉक्टर:* ${docName} (${dept})\n• *तारीख:* ${date}\n• *वेळ:* ${time} IST (स्लॉट ${slotId})\n\nकृपया १५ मिनिटे आधी रिसेप्शनवर यावे.`,
    slotTaken: "⚠️ हा स्लॉट आत्ताच बुक झाला आहे. कृपया दुसरी वेळ निवडा.",
    leadTimeExpired: "⚠️ ही वेळ आत्ताच निघून गेली आहे. कृपया नंतरची वेळ निवडा.",
    duplicateTimeBooking:
      "⚠️ या तारखेला आणि वेळी तुमचे आधीच एक सक्रिय OPD बुकिंग आहे.",
    noBookings: "या नंबरवर तुमचे कोणतेही सक्रिय OPD बुकिंग नाही.",
    myApptsHeader: "📋 *तुमचे आगामी OPD बुकिंग:*",
    noAppts: "या नंबरवर कोणतीही सक्रिय OPD अपॉइंटमेंट नाही.",
    apptNotFound: "⚠️ अपॉइंटमेंट ID सापडली नाही किंवा आधीच रद्द झाली आहे.",
    apptCancelled: (id, doc, date, time) =>
      `❌ *${doc}* यांच्यासोबतची अपॉइंटमेंट *${id}* (${date}, ${time} IST) रद्द करण्यात आली आहे.`,
    rescheduleStarted: (id, doc) =>
      `🔄 मागील बुकिंग *${id}* रद्द केले आहे. कृपया *${doc}* यांच्यासाठी नवीन तारीख निवडा:`,
    activeList: (list) =>
      `📋 *तुमचे आगामी बुकिंग:*\n\n${list.map((b, i) => `${i + 1}. *${b.appointment_id}* — ${b.patient_name}\n   ${b.doctor_name} · ${b.date} (${b.time})`).join("\n\n")}`,
    askDesk: "कृपया *रिसेप्शन डेस्क* साठी तुमचा प्रश्न टाइप करा:",
    deskLogged: "✅ तुमचा संदेश रिसेप्शन डेस्ककडे पाठवला आहे.",
    handoffConnected:
      "✅ तुमचा संदेश *रिसेप्शन डेस्क* कडे पाठवला आहे. आमचे प्रतिनिधी लवकरच उत्तर देतील.",
    resumeBotBtn: "OPD मेनूकडे परत जा",
    langChanged: "भाषा *मराठी* निवडली आहे.",
    faqHeader: "सिटीकेअर हॉस्पिटल — रुग्ण मार्गदर्शिका",
    faqBody: "त्वरित माहितीसाठी खालील विषय निवडा:",
    viewFaqsBtn: "विषय पहा",
    faqSection: "नेहमीचे प्रश्न",
    specialties: {
      "General Physician": "जनरल फिजिशियन",
      Cardiologist: "हृदयरोग तज्ञ",
      Dentist: "दंतवैद्य",
    },
    faqs: {
      1: {
        id: 1,
        question: "OPD वेळा आणि आपत्कालीन सेवा",
        answer:
          "सकाळी OPD 09:30 AM – 01:30 PM आणि संध्याकाळी OPD 05:00 PM – 08:30 PM (सोम–शनि) सुरू असते. आपत्कालीन विभाग २४×७ सुरू आहे.",
      },
      2: {
        id: 2,
        question: "कॅशलेस विमा आणि TPA डेस्क",
        answer:
          "Star Health, HDFC ERGO, ICICI Lombard, Niva Bupa आणि CGHS विमा स्वीकारले जातात. कृपया पॉलिसी कार्ड आणि ओळखपत्र सोबत आणा.",
      },
      3: {
        id: 3,
        question: "लॅब रिपोर्ट्स आणि तपासण्या",
        answer:
          "तळमजल्यावरील पॅथॉलॉजी आणि ECG/X-Ray काउंटर सकाळी 07:30 AM वाजता उघडतात. डिजिटल रिपोर्ट थेट WhatsApp वर पाठवले जातात.",
      },
      4: {
        id: 4,
        question: "रुग्णालयाचा पत्ता आणि पार्किंग",
        answer:
          "सिटीकेअर हॉस्पिटल, मेन स्टेशन रोड. OPD रुग्ण आणि ज्येष्ठ नागरिकांसाठी मोफत बेसमेंट पार्किंग उपलब्ध आहे.",
      },
    },
  },

  gu: {
    langName: "ગુજરાતી (Gujarati)",
    hospitalName: "સિટીકેર હોસ્પિટલ OPD",
    welcome:
      "*સિટીકેર હોસ્પિટલ OPD* માં આપનું સ્વાગત છે.\nઆજે અમે આપની શું મદદ કરી શકીએ?",
    openMenuBtn: "OPD મેનુ ખોલો",
    sectionServices: "હોસ્પિટલ સેવાઓ",
    bookBtn: "OPD બુક કરો",
    myApptsBtn: "મારું બુકિંગ",
    deskBtn: "રિસેપ્શન ડેસ્ક",
    menuBookTitle: "OPD એપોઇન્ટમેન્ટ બુક કરો",
    menuBookDesc: "નિષ્ણાત ડૉક્ટર સાથે ૨૦ મિનિટની તપાસ બુક કરો",
    menuApptTitle: "મારું બુકિંગ",
    menuApptDesc: "એપોઇન્ટમેન્ટ જુઓ, બદલો અથવા રદ કરો",
    menuFaqTitle: "સામાન્ય પ્રશ્નો (FAQ)",
    menuFaqDesc: "OPD સમય, વીમો અને લેબ રિપોર્ટની માહિતી",
    menuHandoffTitle: "રિસેપ્શન ડેસ્ક",
    menuHandoffDesc: "હોસ્પિટલ પ્રતિનિધિ સાથે સીધી વાત કરો",
    menuLangTitle: "ભાષા બદલો",
    menuLangDesc: "English, हिन्दी, मराठी, ગુજરાતી પસંદ કરો",

    consultantsTitle: "OPD ડૉક્ટર",
    selectDateBtn: "તારીખ પસંદ કરો",
    availableDatesTitle: "ઉપલબ્ધ તારીખો",
    dateRowDesc: "OPD સ્લોટ ઉપલબ્ધ",
    selectTimeBtn: "સમય પસંદ કરો",
    slotsSectionTitle: (dateLabel) => `સ્લોટ · ${dateLabel}`,
    slotRowDesc: "૨૦ મિનિટ તપાસ",
    errorGeneric: "⚠️ માફ કરશો, કંઈક ભૂલ થઈ. ફરી શરૂ કરવા માટે *MENU* લખો.",

    chooseSpecialty: "તમને કયા *વિશેષતાના* ડૉક્ટર જોઈએ છે?",
    selectSpecialtyBtn: "વિશેષતા પસંદ કરો",
    specialtiesTitle: "વિશેષતા",
    menuRowTitle: "☰ વધુ વિકલ્પો",
    menuRowDesc: "મારું બુકિંગ, રિસેપ્શન ડેસ્ક",
    chooseDoctorIn: (dept) => `*${dept}* માં ડૉક્ટર પસંદ કરો:`,
    selectDoctorBtn: "ડૉક્ટર પસંદ કરો",
    moreTimes: "વધુ સમય ▶",
    moreTimesDesc: "પછીના સ્લોટ જુઓ",
    confirmBtn: "✅ કન્ફર્મ કરો",
    cancelBtn: "❌ રદ કરો",
    rescheduleBtn: "🔄 સમય બદલો",
    cancelBookingBtn: "❌ બુકિંગ રદ કરો",
    menuBtn: "☰ મેનુ",
    summary: (s) =>
      `📝 *કૃપા કરીને એપોઇન્ટમેન્ટ કન્ફર્મ કરો*\n\n• *વિશેષતા:* ${s.dept}\n• *ડૉક્ટર:* ${s.doctor}\n• *તારીખ:* ${s.date}\n• *સમય:* ${s.time} IST\n• *દર્દી:* ${s.name} (${s.age} વર્ષ)`,
    bookingDeclined:
      "ઠીક છે, કોઈ એપોઇન્ટમેન્ટ બુક થઈ નથી. ફરી શરૂ કરવા *મેનુ* દબાવો અથવા *MENU* લખો.",
    rescheduleAgain: "કોઈ વાંધો નથી — બીજી તારીખ પસંદ કરો:",
    myApptsPick: "જોવા અથવા બદલવા માટે બુકિંગ પસંદ કરો:",
    apptDetails: (a) =>
      `📋 *એપોઇન્ટમેન્ટ ${a.appointment_id}*\n\n• *દર્દી:* ${a.patient_name}\n• *ડૉક્ટર:* ${a.doctor_name}\n• *તારીખ:* ${a.date}\n• *સમય:* ${a.time} IST`,

    chooseDoc: "તપાસ માટે ડૉક્ટર પસંદ કરો:",
    noDocs: "હાલમાં કોઈ ડૉક્ટર ઉપલબ્ધ નથી.",
    noDates:
      "આ ડૉક્ટર માટે હાલમાં કોઈ સ્લોટ ઉપલબ્ધ નથી. કૃપા કરીને બીજા ડૉક્ટર પસંદ કરો.",
    noSlotsDoc: (name, dept) =>
      `*${name}* (${dept}) માટે હાલમાં કોઈ સ્લોટ ઉપલબ્ધ નથી. કૃપા કરીને બીજા ડૉક્ટર પસંદ કરો.`,
    chooseDate: "ઉપલબ્ધ OPD તારીખ પસંદ કરો:",
    selectDateBody: (fee) =>
      `તપાસ ફી: *₹${fee}*\nકૃપા કરીને ઉપલબ્ધ OPD તારીખ પસંદ કરો:`,
    noSlots: "આ તારીખે કોઈ સ્લોટ બાકી નથી. કૃપા કરીને બીજી તારીખ પસંદ કરો.",
    slotsOnHeader: (date) => `OPD સ્લોટ · ${date}`,
    chooseSlotBody: (docName) =>
      `*${docName}* સાથે ઉપલબ્ધ ૨૦ મિનિટનો સમય પસંદ કરો:`,
    chooseTime: "તપાસનો સમય પસંદ કરો:",
    askName: "કૃપા કરીને *દર્દીનું પૂરું નામ* લખો:",
    askAge: "કૃપા કરીને *દર્દીની ઉંમર* લખો (દા.ત. 34):",
    invalidAge: "કૃપા કરીને ૧ થી ૧૧૦ વચ્ચે યોગ્ય ઉંમર લખો:",
    booked: (a) =>
      `✅ *OPD એપોઇન્ટમેન્ટ કન્ફર્મ થઈ ગઈ છે*\n\n• *ID:* ${a.appointment_id}\n• *દર્દી:* ${a.patient_name} (${a.patient_age} વર્ષ)\n• *ડૉક્ટર:* ${a.doctor_name}\n• *તારીખ:* ${a.date}\n• *સમય:* ${a.time} IST\n\nકૃપા કરીને ૧૫ મિનિટ વહેલા રિસેપ્શન પર પહોંચશો.`,
    bookingConfirmed: (apptId, name, age, docName, dept, date, time, slotId) =>
      `✅ *OPD એપોઇન્ટમેન્ટ કન્ફર્મ થઈ ગઈ છે*\n\n• *ID:* ${apptId}\n• *દર્દી:* ${name} (${age} વર્ષ)\n• *ડૉક્ટર:* ${docName} (${dept})\n• *તારીખ:* ${date}\n• *સમય:* ${time} IST (સ્લોટ ${slotId})\n\nકૃપા કરીને ૧૫ મિનિટ વહેલા રિસેપ્શન પર પહોંચશો.`,
    slotTaken:
      "⚠️ આ સ્લોટ હમણાં જ બુક થઈ ગયો છે. કૃપા કરીને બીજો સમય પસંદ કરો.",
    leadTimeExpired:
      "⚠️ આ સમય હમણાં જ વીતી ગયો છે. કૃપા કરીને પછીનો સમય પસંદ કરો.",
    duplicateTimeBooking:
      "⚠️ આ તારીખ અને સમયે તમારું પહેલેથી જ એક સક્રિય OPD બુકિંગ છે.",
    noBookings: "આ નંબર પર તમારું કોઈ સક્રિય OPD બુકિંગ નથી.",
    myApptsHeader: "📋 *તમારા આગામી OPD બુકિંગ:*",
    noAppts: "આ નંબર પર કોઈ સક્રિય OPD એપોઇન્ટમેન્ટ નથી.",
    apptNotFound: "⚠️ એપોઇન્ટમેન્ટ ID મળી નથી અથવા પહેલેથી રદ થઈ ગઈ છે.",
    apptCancelled: (id, doc, date, time) =>
      `❌ *${doc}* સાથેની એપોઇન્ટમેન્ટ *${id}* (${date}, ${time} IST) રદ કરવામાં આવી છે.`,
    rescheduleStarted: (id, doc) =>
      `🔄 અગાઉનું બુકિંગ *${id}* રદ કરવામાં આવ્યું છે. કૃપા કરીને *${doc}* માટે નવી તારીખ પસંદ કરો:`,
    activeList: (list) =>
      `📋 *તમારા આગામી બુકિંગ:*\n\n${list.map((b, i) => `${i + 1}. *${b.appointment_id}* — ${b.patient_name}\n   ${b.doctor_name} · ${b.date} (${b.time})`).join("\n\n")}`,
    askDesk:
      "કૃપા કરીને *રિસેપ્શન ડેસ્ક* માટે તમારો પ્રશ્ન લખો, અમારા પ્રતિનિધિ ટૂંક સમયમાં જવાબ આપશે:",
    deskLogged: "✅ તમારો સંદેશ રિસેપ્શન ડેસ્કને મોકલી દેવામાં આવ્યો છે.",
    handoffConnected:
      "✅ તમારો સંદેશ *રિસેપ્શન ડેસ્ક* ને મોકલી દેવામાં આવ્યો છે. અમારા પ્રતિનિધિ ટૂંક સમયમાં જવાબ આપશે.",
    resumeBotBtn: "OPD મેનુ પર પાછા જાઓ",
    langChanged: "ભાષા *ગુજરાતી* પસંદ કરવામાં આવી છે.",
    faqHeader: "સિટીકેર હોસ્પિટલ — દર્દી માર્ગદર્શિકા",
    faqBody: "ત્વરિત માહિતી માટે નીચેનો વિષય પસંદ કરો:",
    viewFaqsBtn: "વિષયો જુઓ",
    faqSection: "સામાન્ય પ્રશ્નો",
    specialties: {
      "General Physician": "જનરલ ફિઝિશિયન",
      Cardiologist: "હૃદય રોગ નિષ્ણાત",
      Dentist: "દાંતના ડૉક્ટર",
    },
    faqs: {
      1: {
        id: 1,
        question: "OPD સમય અને ઇમરજન્સી સેવાઓ",
        answer:
          "સવારે OPD 09:30 AM – 01:30 PM અને સાંજે OPD 05:00 PM – 08:30 PM (સોમ–શનિ) ચાલે છે. ઇમરજન્સી વિભાગ ૨૪×૭ કાર્યરત છે.",
      },
      2: {
        id: 2,
        question: "કેશલેસ વીમો અને TPA ડેસ્ક",
        answer:
          "Star Health, HDFC ERGO, ICICI Lombard, Niva Bupa અને CGHS સ્વીકારવામાં આવે છે. કૃપા કરીને પોલિસી કાર્ડ અને ફોટો ID સાથે લાવશો.",
      },
      3: {
        id: 3,
        question: "લેબ રિપોર્ટ્સ અને તપાસ",
        answer:
          "ગ્રાઉન્ડ ફ્લોર પર પેથોલોજી અને ECG/X-Ray કાઉન્ટર સવારે 07:30 AM થી ખુલે છે. ડિજિટલ રિપોર્ટ સીધા WhatsApp પર મોકલવામાં આવે છે.",
      },
      4: {
        id: 4,
        question: "હોસ્પિટલનું સરનામું અને પાર્કિંગ",
        answer:
          "સિટીકેર હોસ્પિટલ, મેઈન સ્ટેશન રોડ. OPD દર્દીઓ અને વરિષ્ઠ નાગરિકો માટે મફત બેઝમેન્ટ પાર્કિંગ ઉપલબ્ધ છે.",
      },
    },
  },
};

/* ---------- Helpers ---------- */
function getT(lang = "en") {
  const code = String(lang || "en")
    .toLowerCase()
    .trim();
  return Object.hasOwn(TRANSLATIONS, code)
    ? TRANSLATIONS[code]
    : TRANSLATIONS.en;
}

function localizeSpecialty(lang, department) {
  const t = getT(lang);
  return (t.specialties && t.specialties[department]) || department;
}

function localizeFaq(lang, faqObj) {
  const t = getT(lang);
  const id = typeof faqObj === "object" ? faqObj.id : faqObj;
  return (t.faqs && t.faqs[id]) || TRANSLATIONS.en.faqs[id];
}

const DATE_LOCALES = { en: "en-IN", hi: "hi-IN", mr: "mr-IN", gu: "gu-IN" };

/** "2026-12-09" -> "Wed, 9 Dec" (localized). Safe for WhatsApp row titles (<= 24 chars). */
function formatDateLabel(lang, dateStr) {
  try {
    const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
    const code = Object.hasOwn(DATE_LOCALES, lang) ? lang : "en";
    return new Intl.DateTimeFormat(DATE_LOCALES[code], {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
      .format(new Date(Date.UTC(y, m - 1, d)))
      .slice(0, 24);
  } catch (_) {
    return String(dateStr);
  }
}

module.exports = {
  TRANSLATIONS,
  getT,
  localizeSpecialty,
  localizeFaq,
  formatDateLabel,
};
