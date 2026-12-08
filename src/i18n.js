const translations = {
  en: {
    langName: "English",
    hospitalName: "CityCare Hospital",
    welcome:
      "Welcome to *CityCare Hospital* 🏥\nPlease choose an option below:",
    openMenuBtn: "Open Menu",
    sectionServices: "Patient Services",
    menuBookTitle: "Book Appointment",
    menuBookDesc: "Schedule a 20-min doctor visit",
    menuApptTitle: "My Appointments",
    menuApptDesc: "View your confirmed bookings",
    menuFaqTitle: "Hospital FAQ",
    menuFaqDesc: "Timings, address, insurance & emergency",
    menuHandoffTitle: "Talk to Reception",
    menuHandoffDesc: "Connect with front-desk staff",
    menuLangTitle: "Change Language",
    menuLangDesc: "English • हिंदी • ગુજરાતી • मराठी",

    selectSpecHeader: "Select Specialty",
    selectSpecBody: "Which specialist would you like to consult?",
    chooseSpecBtn: "Choose Specialty",
    availDepts: "Available Departments",
    bookDeptDesc: (dept) => `Book a ${dept} consultation`,
    noDocs: "No doctors currently available in that specialty.",

    selectDocBody: "Select your preferred doctor:",
    selectDocBtn: "Select Doctor",
    consultants: "Consultants",
    feeLabel: "Fee",

    noSlotsDoc: (doc, dept) =>
      `Sorry, *${doc}* (${dept}) has no free slots right now.`,
    otherSpecBtn: "← Other Specialty",
    mainMenuBtn: "Main Menu",
    selectDateBody: (fee) =>
      `Consultation Fee: *₹${fee}*\nSelect an available date:`,
    selectDateBtn: "Select Date",
    availDates: "Available Dates",
    slotsAvailDesc: (n) => `${n} twenty-min slots available`,

    slotsOnHeader: (date) => `Slots on ${date}`,
    chooseSlotBody: (doc) => `Choose a 20-minute time slot with *${doc}*:`,
    selectTimeBtn: "Select Time",
    twentyMinSlots: "20-Minute Slots",

    askName: (dept, doc, date, time) =>
      `🗓️ *${dept}* (${doc})\n⏰ *${date}* at *${time}*\n\nPlease type the *Patient's Full Name*:`,
    invalidName: "Please enter a valid full name (2–60 characters):",
    askAge: (name) =>
      `Thank you, *${name}*.\nNow please type the *Patient's Age* (in years):`,
    invalidAge: "Please enter a valid numeric age between 1 and 120:",

    confirmSummary: (name, age, dept, doc, date, time, fee) =>
      `📋 *Confirm Appointment Details*\n\n` +
      `• *Patient:* ${name} (${age} yrs)\n` +
      `• *Specialty:* ${dept}\n` +
      `• *Doctor:* ${doc}\n` +
      `• *Date & Time:* ${date} at ${time}\n` +
      `• *Consultation Fee:* ₹${fee}`,
    confirmBtn: "Confirm Booking",
    changeTimeBtn: "Change Time",
    cancelBtn: "Cancel",

    bookingConfirmed: (id, name, age, doc, dept, date, time, slotId) =>
      `✅ *Appointment Confirmed!*\n\n` +
      `• *Booking ID:* ${id}\n` +
      `• *Patient:* ${name} (${age} yrs)\n` +
      `• *Doctor:* ${doc} (${dept})\n` +
      `• *Slot:* ${date} at ${time}\n` +
      `• *Slot ID:* ${slotId}\n\n` +
      `Please arrive 10 minutes prior with a photo ID.`,

    myApptsHeader: "📋 *Your Confirmed Appointments:*\n\n",
    noAppts:
      "You have no confirmed appointments booked from this WhatsApp number.",

    faqHeader: "Hospital Information",
    faqBody: "Select a topic below:",
    viewFaqsBtn: "View FAQs",
    faqSection: "Frequently Asked Questions",
    tapDetails: "Tap to view details",
    infoUnavail: "Info unavailable.",

    handoffConnected:
      `👩‍⚕️ *Connected to Reception Desk*\n\n` +
      `A staff member has been alerted and will reply here shortly. You may type your query now, or tap below to return to the automated bot:`,
    resumeBotBtn: "Resume Bot",
    botResumed: "Bot assistant resumed. How can we help?",
  },

  hi: {
    langName: "हिंदी",
    hospitalName: "सिटीकेयर हॉस्पिटल",
    welcome:
      "*सिटीकेयर हॉस्पिटल* में आपका स्वागत है 🏥\nकृपया नीचे दिए गए विकल्पों में से चुनें:",
    openMenuBtn: "मेनू खोलें",
    sectionServices: "रोगी सेवाएं",
    menuBookTitle: "अपॉइंटमेंट बुक करें",
    menuBookDesc: "20 मिनट की डॉक्टर विज़िट बुक करें",
    menuApptTitle: "मेरी अपॉइंटमेंट",
    menuApptDesc: "अपनी कन्फर्म बुकिंग देखें",
    menuFaqTitle: "अस्पताल जानकारी (FAQ)",
    menuFaqDesc: "समय, पता, बीमा और इमरजेंसी",
    menuHandoffTitle: "रिसेप्शन से बात करें",
    menuHandoffDesc: "फ्रंट-डेस्क स्टाफ से जुड़ें",
    menuLangTitle: "भाषा बदलें",
    menuLangDesc: "English • हिंदी • ગુજરાતી • मराठी",

    selectSpecHeader: "विभाग चुनें",
    selectSpecBody: "आप किस विशेषज्ञ डॉक्टर से परामर्श लेना चाहते हैं?",
    chooseSpecBtn: "विभाग चुनें",
    availDepts: "उपलब्ध विभाग",
    bookDeptDesc: (dept) => `${dept} परामर्श बुक करें`,
    noDocs: "इस विभाग में अभी कोई डॉक्टर उपलब्ध नहीं है।",

    selectDocBody: "अपने पसंदीदा डॉक्टर का चयन करें:",
    selectDocBtn: "डॉक्टर चुनें",
    consultants: "विशेषज्ञ डॉक्टर",
    feeLabel: "फीस",

    noSlotsDoc: (doc, dept) =>
      `क्षमा करें, *${doc}* (${dept}) के पास अभी कोई खाली स्लॉट नहीं है।`,
    otherSpecBtn: "← अन्य विभाग",
    mainMenuBtn: "मुख्य मेनू",
    selectDateBody: (fee) => `परामर्श शुल्क: *₹${fee}*\nउपलब्ध तारीख चुनें:`,
    selectDateBtn: "तारीख चुनें",
    availDates: "उपलब्ध तारीखें",
    slotsAvailDesc: (n) => `${n} स्लॉट उपलब्ध हैं`,

    slotsOnHeader: (date) => `${date} के स्लॉट`,
    chooseSlotBody: (doc) => `*${doc}* के लिए 20 मिनट का समय चुनें:`,
    selectTimeBtn: "समय चुनें",
    twentyMinSlots: "20-मिनट के स्लॉट",

    askName: (dept, doc, date, time) =>
      `🗓️ *${dept}* (${doc})\n⏰ *${date}* को *${time}* बजे\n\nकृपया *मरीज़ का पूरा नाम* लिखें:`,
    invalidName: "कृपया सही पूरा नाम लिखें (2–60 अक्षर):",
    askAge: (name) =>
      `धन्यवाद, *${name}*।\nअब कृपया *मरीज़ की उम्र* (वर्षों में) लिखें:`,
    invalidAge: "कृपया 1 से 120 के बीच सही उम्र लिखें:",

    confirmSummary: (name, age, dept, doc, date, time, fee) =>
      `📋 *अपॉइंटमेंट विवरण की पुष्टि करें*\n\n` +
      `• *मरीज़:* ${name} (${age} वर्ष)\n` +
      `• *विभाग:* ${dept}\n` +
      `• *डॉक्टर:* ${doc}\n` +
      `• *तारीख और समय:* ${date}, ${time}\n` +
      `• *परामर्श शुल्क:* ₹${fee}`,
    confirmBtn: "बुकिंग कन्फर्म करें",
    changeTimeBtn: "समय बदलें",
    cancelBtn: "रद्द करें",

    bookingConfirmed: (id, name, age, doc, dept, date, time, slotId) =>
      `✅ *अपॉइंटमेंट कन्फर्म हो गई!*\n\n` +
      `• *बुकिंग आईडी:* ${id}\n` +
      `• *मरीज़:* ${name} (${age} वर्ष)\n` +
      `• *डॉक्टर:* ${doc} (${dept})\n` +
      `• *स्लॉट:* ${date}, ${time}\n` +
      `• *स्लॉट आईडी:* ${slotId}\n\n` +
      `कृपया फोटो आईडी के साथ 10 मिनट पहले पहुंचें।`,

    myApptsHeader: "📋 *आपकी कन्फर्म अपॉइंटमेंट:*\n\n",
    noAppts: "इस व्हाट्सएप नंबर से कोई कन्फर्म अपॉइंटमेंट बुक नहीं है।",

    faqHeader: "अस्पताल जानकारी",
    faqBody: "नीचे एक विषय चुनें:",
    viewFaqsBtn: "जानकारी देखें",
    faqSection: "अक्सर पूछे जाने वाले प्रश्न",
    tapDetails: "विवरण देखने के लिए टैप करें",
    infoUnavail: "जानकारी उपलब्ध नहीं है।",

    handoffConnected:
      `👩‍⚕️ *रिसेप्शन डेस्क से जुड़ गए हैं*\n\n` +
      `हमारे स्टाफ को सूचित कर दिया गया है और वे शीघ्र ही उत्तर देंगे। आप अपना संदेश लिख सकते हैं या बॉट पर वापस जाने के लिए नीचे टैप करें:`,
    resumeBotBtn: "बॉट चालू करें",
    botResumed:
      "बॉट सहायक फिर से शुरू हो गया है। हम आपकी कैसे मदद कर सकते हैं?",
  },

  gu: {
    langName: "ગુજરાતી",
    hospitalName: "સિટીકેર હોસ્પિટલ",
    welcome:
      "*સિટીકેર હોસ્પિટલ* માં આપનું સ્વાગત છે 🏥\nકૃપા કરીને નીચેનો વિકલ્પ પસંદ કરો:",
    openMenuBtn: "મેનુ ખોલો",
    sectionServices: "દર્દી સેવાઓ",
    menuBookTitle: "એપોઇન્ટમેન્ટ બુક કરો",
    menuBookDesc: "20-મિનિટની ડૉક્ટર મુલાકાત બુક કરો",
    menuApptTitle: "મારી એપોઇન્ટમેન્ટ",
    menuApptDesc: "તમારી કન્ફર્મ બુકિંગ જુઓ",
    menuFaqTitle: "હોસ્પિટલ માહિતી (FAQ)",
    menuFaqDesc: "સમય, સરનામું, વીમો અને ઇમરજન્સી",
    menuHandoffTitle: "રિસેપ્શન સાથે વાત કરો",
    menuHandoffDesc: "ફ્રન્ટ-ડેસ્ક સ્ટાફ સાથે જોડાઓ",
    menuLangTitle: "ભાષા બદલો",
    menuLangDesc: "English • हिंदी • ગુજરાતી • मराठी",

    selectSpecHeader: "વિભાગ પસંદ કરો",
    selectSpecBody: "તમે કયા નિષ્ણાત ડૉક્ટરની સલાહ લેવા માંગો છો?",
    chooseSpecBtn: "વિભાગ પસંદ કરો",
    availDepts: "ઉપલબ્ધ વિભાગો",
    bookDeptDesc: (dept) => `${dept} કન્સલ્ટેશન બુક કરો`,
    noDocs: "આ વિભાગમાં હાલમાં કોઈ ડૉક્ટર ઉપલબ્ધ નથી.",

    selectDocBody: "તમારા પસંદગીના ડૉક્ટર પસંદ કરો:",
    selectDocBtn: "ડૉક્ટર પસંદ કરો",
    consultants: "નિષ્ણાત ડૉક્ટરો",
    feeLabel: "ફી",

    noSlotsDoc: (doc, dept) =>
      `માફ કરશો, *${doc}* (${dept}) પાસે હાલમાં કોઈ ખાલી સ્લોટ નથી.`,
    otherSpecBtn: "← અન્ય વિભાગ",
    mainMenuBtn: "મુખ્ય મેનુ",
    selectDateBody: (fee) => `કન્સલ્ટેશન ફી: *₹${fee}*\nઉપલબ્ધ તારીખ પસંદ કરો:`,
    selectDateBtn: "તારીખ પસંદ કરો",
    availDates: "ઉપલબ્ધ તારીખો",
    slotsAvailDesc: (n) => `${n} સ્લોટ ઉપલબ્ધ છે`,

    slotsOnHeader: (date) => `${date} ના સ્લોટ`,
    chooseSlotBody: (doc) => `*${doc}* સાથે 20-મિનિટનો સમય પસંદ કરો:`,
    selectTimeBtn: "સમય પસંદ કરો",
    twentyMinSlots: "20-મિનિટના સ્લોટ",

    askName: (dept, doc, date, time) =>
      `🗓️ *${dept}* (${doc})\n⏰ *${date}* ના રોજ *${time}*\n\nકૃપા કરીને *દર્દીનું પૂરું નામ* લખો:`,
    invalidName: "કૃપા કરીને માન્ય પૂરું નામ લખો (2–60 અક્ષરો):",
    askAge: (name) =>
      `આભાર, *${name}*.\nહવે કૃપા કરીને *દર્દીની ઉંમર* (વર્ષમાં) લખો:`,
    invalidAge: "કૃપા કરીને 1 થી 120 વચ્ચે માન્ય ઉંમર લખો:",

    confirmSummary: (name, age, dept, doc, date, time, fee) =>
      `📋 *એપોઇન્ટમેન્ટ વિગતોની પુષ્ટિ કરો*\n\n` +
      `• *દર્દી:* ${name} (${age} વર્ષ)\n` +
      `• *વિભાગ:* ${dept}\n` +
      `• *ડૉક્ટર:* ${doc}\n` +
      `• *તારીખ અને સમય:* ${date}, ${time}\n` +
      `• *કન્સલ્ટેશન ફી:* ₹${fee}`,
    confirmBtn: "બુકિંગ કન્ફર્મ કરો",
    changeTimeBtn: "સમય બદલો",
    cancelBtn: "રદ કરો",

    bookingConfirmed: (id, name, age, doc, dept, date, time, slotId) =>
      `✅ *એપોઇન્ટમેન્ટ કન્ફર્મ થઈ ગઈ!*\n\n` +
      `• *બુકિંગ ID:* ${id}\n` +
      `• *દર્દી:* ${name} (${age} વર્ષ)\n` +
      `• *ડૉક્ટર:* ${doc} (${dept})\n` +
      `• *સ્લોટ:* ${date}, ${time}\n` +
      `• *સ્લોટ ID:* ${slotId}\n\n` +
      `કૃપા કરીને ફોટો ID સાથે 10 મિનિટ વહેલા આવો.`,

    myApptsHeader: "📋 *તમારી કન્ફર્મ એપોઇન્ટમેન્ટ:*\n\n",
    noAppts: "આ WhatsApp નંબર પરથી કોઈ કન્ફર્મ એપોઇન્ટમેન્ટ બુક નથી.",

    faqHeader: "હોસ્પિટલ માહિતી",
    faqBody: "નીચેનો વિષય પસંદ કરો:",
    viewFaqsBtn: "માહિતી જુઓ",
    faqSection: "વારંવાર પૂછાતા પ્રશ્નો",
    tapDetails: "વિગતો જોવા માટે ટેપ કરો",
    infoUnavail: "માહિતી ઉપલબ્ધ નથી.",

    handoffConnected:
      `👩‍⚕️ *રિસેપ્શન ડેસ્ક સાથે જોડાઈ ગયા છો*\n\n` +
      `અમારા સ્ટાફને જાણ કરવામાં આવી છે અને તેઓ ટૂંક સમયમાં જવાબ આપશે. તમે તમારો પ્રશ્ન લખી શકો છો અથવા બોટ પર પાછા જવા નીચે ટેપ કરો:`,
    resumeBotBtn: "બોટ શરૂ કરો",
    botResumed: "બોટ સહાયક ફરી શરૂ થયો છે. અમે તમને કેવી રીતે મદદ કરી શકીએ?",
  },

  mr: {
    langName: "मराठी",
    hospitalName: "सिटीकेअर हॉस्पिटल",
    welcome:
      "*सिटीकेअर हॉस्पिटल* मध्ये आपले स्वागत आहे 🏥\nकृपया खालील पर्याय निवडा:",
    openMenuBtn: "मेनू उघडा",
    sectionServices: "रुग्ण सेवा",
    menuBookTitle: "अपॉइंटमेंट बुक करा",
    menuBookDesc: "20-मिनिटांची डॉक्टर भेट बुक करा",
    menuApptTitle: "माझ्या अपॉइंटमेंट्स",
    menuApptDesc: "तुमची कन्फर्म बुकिंग पहा",
    menuFaqTitle: "हॉस्पिटल माहिती (FAQ)",
    menuFaqDesc: "वेळ, पत्ता, विमा आणि इमर्जन्सी",
    menuHandoffTitle: "रिसेप्शनशी बोला",
    menuHandoffDesc: "फ्रंट-डेस्क स्टाफशी संपर्क साधा",
    menuLangTitle: "भाषा बदला",
    menuLangDesc: "English • हिंदी • ગુજરાતી • मराठी",

    selectSpecHeader: "विभाग निवडा",
    selectSpecBody: "तुम्हाला कोणत्या तज्ञ डॉक्टरांचा सल्ला घ्यायचा आहे?",
    chooseSpecBtn: "विभाग निवडा",
    availDepts: "उपलब्ध विभाग",
    bookDeptDesc: (dept) => `${dept} सल्लामसलत बुक करा`,
    noDocs: "या विभागात सध्या कोणतेही डॉक्टर उपलब्ध नाहीत.",

    selectDocBody: "तुमचे पसंतीचे डॉक्टर निवडा:",
    selectDocBtn: "डॉक्टर निवडा",
    consultants: "तज्ञ डॉक्टर",
    feeLabel: "फी",

    noSlotsDoc: (doc, dept) =>
      `क्षमस्व, *${doc}* (${dept}) यांच्याकडे सध्या कोणताही रिकामा स्लॉट नाही.`,
    otherSpecBtn: "← इतर विभाग",
    mainMenuBtn: "मुख्य मेनू",
    selectDateBody: (fee) => `तपासणी फी: *₹${fee}*\nउपलब्ध तारीख निवडा:`,
    selectDateBtn: "तारीख निवडा",
    availDates: "उपलब्ध तारखा",
    slotsAvailDesc: (n) => `${n} स्लॉट उपलब्ध आहेत`,

    slotsOnHeader: (date) => `${date} चे स्लॉट`,
    chooseSlotBody: (doc) => `*${doc}* यांच्यासोबत 20-मिनिटांची वेळ निवडा:`,
    selectTimeBtn: "वेळ निवडा",
    twentyMinSlots: "20-मिनिटांचे स्लॉट",

    askName: (dept, doc, date, time) =>
      `🗓️ *${dept}* (${doc})\n⏰ *${date}* रोजी *${time}* वाजता\n\nकृपया *रुग्णाचे पूर्ण नाव* टाइप करा:`,
    invalidName: "कृपया वैध पूर्ण नाव टाइप करा (2–60 अक्षरे):",
    askAge: (name) =>
      `धन्यवाद, *${name}*.\nआता कृपया *रुग्णाचे वय* (वर्षांमध्ये) टाइप करा:`,
    invalidAge: "कृपया 1 ते 120 दरम्यान वैध वय टाइप करा:",

    confirmSummary: (name, age, dept, doc, date, time, fee) =>
      `📋 *अपॉइंटमेंट तपशीलाची खात्री करा*\n\n` +
      `• *रुग्ण:* ${name} (${age} वर्षे)\n` +
      `• *विभाग:* ${dept}\n` +
      `• *डॉक्टर:* ${doc}\n` +
      `• *तारीख आणि वेळ:* ${date}, ${time}\n` +
      `• *तपासणी फी:* ₹${fee}`,
    confirmBtn: "बुकिंग कन्फर्म करा",
    changeTimeBtn: "वेळ बदला",
    cancelBtn: "रद्द करा",

    bookingConfirmed: (id, name, age, doc, dept, date, time, slotId) =>
      `✅ *अपॉइंटमेंट कन्फर्म झाली आहे!*\n\n` +
      `• *बुकिंग ID:* ${id}\n` +
      `• *रुग्ण:* ${name} (${age} वर्षे)\n` +
      `• *डॉक्टर:* ${doc} (${dept})\n` +
      `• *स्लॉट:* ${date}, ${time}\n` +
      `• *स्लॉट ID:* ${slotId}\n\n` +
      `कृपया फोटो ओळखपत्रासह 10 मिनिटे आधी या.`,

    myApptsHeader: "📋 *तुमच्या कन्फर्म अपॉइंटमेंट्स:*\n\n",
    noAppts: "या WhatsApp नंबरवरून कोणतीही कन्फर्म अपॉइंटमेंट बुक केलेली नाही.",

    faqHeader: "हॉस्पिटल माहिती",
    faqBody: "खालील विषय निवडा:",
    viewFaqsBtn: "माहिती पहा",
    faqSection: "नेहमी विचारले जाणारे प्रश्न",
    tapDetails: "तपशील पाहण्यासाठी टॅप करा",
    infoUnavail: "माहिती उपलब्ध नाही.",

    handoffConnected:
      `👩‍⚕️ *रिसेप्शन डेस्कशी जोडले गेले आहे*\n\n` +
      `आमच्या स्टाफला कळवण्यात आले आहे आणि ते लवकरच उत्तर देतील. तुम्ही तुमचा प्रश्न टाइप करू शकता किंवा बॉटवर परत जाण्यासाठी खाली टॅप करा:`,
    resumeBotBtn: "बॉट सुरू करा",
    botResumed:
      "बॉट सहाय्यक पुन्हा सुरू झाला आहे. आम्ही तुम्हाला कशी मदत करू शकतो?",
  },
};

function getT(lang) {
  return translations[lang] || translations.en;
}

module.exports = { translations, getT };
