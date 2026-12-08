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
    menuApptDesc: "View, cancel, or reschedule bookings",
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
    cancelBookingBtn: "Cancel Booking",
    rescheduleBtn: "Reschedule",
    manageApptsBtn: "Manage Booking",
    selectApptSection: "Select Appointment",
    apptCancelled: (id, doc, date, time) =>
      `🗑️ *Appointment Cancelled*\n\nBooking *${id}* with *${doc}* (${date} at ${time}) has been cancelled and the slot is now open for other patients.`,
    apptNotFound: "That appointment was already cancelled or no longer exists.",
    rescheduleStarted: (id, doc) =>
      `🔄 *Rescheduling ${id}*\nPrevious slot released. Select a new date with *${doc}*:`,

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

    specialties: {
      "General Physician": "General Physician",
      Cardiologist: "Cardiologist",
      Dentist: "Dentist",
      Dermatologist: "Dermatologist",
      Pediatrician: "Pediatrician",
      Orthopedic: "Orthopedic",
    },
    faqs: {
      1: {
        q: "OPD Timings",
        a: "OPD operates Monday to Saturday from 9:00 AM to 8:00 PM. Sunday emergency care is open 24/7.",
      },
      2: {
        q: "Hospital Address",
        a: "CityCare Hospital, 2nd Floor, Lotus Medical Plaza, MG Road. Free valet parking available at Gate 1.",
      },
      3: {
        q: "Insurance & Cashless",
        a: "We accept Star Health, HDFC ERGO, ICICI Lombard, Bajaj Allianz, and CGHS/ECHS panels. Bring your policy card 15 mins early.",
      },
      4: {
        q: "Emergency & Ambulance",
        a: "For 24/7 emergency or ambulance dispatch, call +91-98765-00108 immediately.",
      },
    },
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
    menuApptDesc: "बुकिंग देखें, रद्द करें या समय बदलें",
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
    cancelBookingBtn: "बुकिंग रद्द करें",
    rescheduleBtn: "समय बदलें",
    manageApptsBtn: "बुकिंग प्रबंधित करें",
    selectApptSection: "अपॉइंटमेंट चुनें",
    apptCancelled: (id, doc, date, time) =>
      `🗑️ *अपॉइंटमेंट रद्द कर दी गई*\n\n*${doc}* (${date}, ${time}) की बुकिंग *${id}* रद्द कर दी गई है और स्लॉट अन्य मरीजों के लिए खोल दिया गया है।`,
    apptNotFound: "यह अपॉइंटमेंट पहले ही रद्द की जा चुकी है या उपलब्ध नहीं है।",
    rescheduleStarted: (id, doc) =>
      `🔄 *${id} का समय बदल रहे हैं*\nपुराना स्लॉट मुक्त कर दिया गया है। *${doc}* के लिए नई तारीख चुनें:`,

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

    specialties: {
      "General Physician": "जनरल फिजिशियन",
      Cardiologist: "हृदय रोग विशेषज्ञ",
      Dentist: "दंत चिकित्सक",
      Dermatologist: "त्वचा रोग विशेषज्ञ",
      Pediatrician: "बाल रोग विशेषज्ञ",
      Orthopedic: "हड्डी रोग विशेषज्ञ",
    },
    faqs: {
      1: {
        q: "ओपीडी (OPD) का समय",
        a: "ओपीडी सोमवार से शनिवार सुबह 9:00 बजे से रात 8:00 बजे तक खुली रहती है। रविवार को 24/7 इमरजेंसी सेवा उपलब्ध है।",
      },
      2: {
        q: "अस्पताल का पता",
        a: "सिटीकेयर हॉस्पिटल, दूसरी मंजिल, लोटस मेडिकल प्लाजा, एम.जी. रोड। गेट 1 पर निःशुल्क वैले पार्किंग उपलब्ध है।",
      },
      3: {
        q: "बीमा और कैशलेस सुविधा",
        a: "हमारे यहाँ Star Health, HDFC ERGO, ICICI Lombard, Bajaj Allianz और CGHS/ECHS स्वीकार किए जाते हैं। कृपया 15 मिनट पहले पॉलिसी कार्ड लेकर आएं।",
      },
      4: {
        q: "इमरजेंसी और एम्बुलेंस",
        a: "24/7 इमरजेंसी या एम्बुलेंस सेवा के लिए तुरंत +91-98765-00108 पर कॉल करें।",
      },
    },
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
    menuApptDesc: "બુકિંગ જુઓ, રદ કરો અથવા સમય બદલો",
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
    cancelBookingBtn: "બુકિંગ રદ કરો",
    rescheduleBtn: "સમય બદલો",
    manageApptsBtn: "બુકિંગ મેનેજ કરો",
    selectApptSection: "એપોઇન્ટમેન્ટ પસંદ કરો",
    apptCancelled: (id, doc, date, time) =>
      `🗑️ *એપોઇન્ટમેન્ટ રદ કરવામાં આવી*\n\n*${doc}* (${date}, ${time}) નું બુકિંગ *${id}* રદ કરવામાં આવ્યું છે અને સ્લોટ અન્ય દર્દીઓ માટે ખુલ્લો મુકાયો છે.`,
    apptNotFound: "આ એપોઇન્ટમેન્ટ પહેલેથી રદ થઈ ગઈ છે અથવા ઉપલબ્ધ નથી.",
    rescheduleStarted: (id, doc) =>
      `🔄 *${id} નો સમય બદલી રહ્યા છીએ*\nઅગાઉનો સ્લોટ ખાલી કરવામાં આવ્યો છે. *${doc}* માટે નવી તારીખ પસંદ કરો:`,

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

    specialties: {
      "General Physician": "જનરલ ફિઝિશિયન",
      Cardiologist: "હૃદય રોગ નિષ્ણાત",
      Dentist: "દંત ચિકિત્સક",
      Dermatologist: "ચામડીના રોગના નિષ્ણાત",
      Pediatrician: "બાળ રોગ નિષ્ણાત",
      Orthopedic: "હાડકાના રોગના નિષ્ણાત",
    },
    faqs: {
      1: {
        q: "ઓપીડી (OPD) નો સમય",
        a: "OPD સોમવારથી શનિવાર સવારે 9:00 થી રાત્રે 8:00 વાગ્યા સુધી ચાલુ રહે છે. રવિવારે 24/7 ઇમરજન્સી સેવા ઉપલબ્ધ છે.",
      },
      2: {
        q: "હોસ્પિટલનું સરનામું",
        a: "સિટીકેર હોસ્પિટલ, બીજો માળ, લોટસ મેડિકલ પ્લાઝા, એમ.જી. રોડ. ગેટ 1 પર ફ્રી વેલે પાર્કિંગ ઉપલબ્ધ છે.",
      },
      3: {
        q: "વીમો અને કેશલેસ સુવિધા",
        a: "અમે Star Health, HDFC ERGO, ICICI Lombard, Bajaj Allianz અને CGHS/ECHS સ્વીકારીએ છીએ. કૃપા કરીને 15 મિનિટ વહેલા પોલિસી કાર્ડ સાથે આવો.",
      },
      4: {
        q: "ઇમરજન્સી અને એમ્બ્યુલન્સ",
        a: "24/7 ઇમરજન્સી અથવા એમ્બ્યુલન્સ માટે તરત જ +91-98765-00108 પર કોલ કરો.",
      },
    },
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
    menuApptDesc: "बुकिंग पहा, रद्द करा किंवा वेळ बदला",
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
    cancelBookingBtn: "बुकिंग रद्द करा",
    rescheduleBtn: "वेळ बदला",
    manageApptsBtn: "बुकिंग व्यवस्थापित करा",
    selectApptSection: "अपॉइंटमेंट निवडा",
    apptCancelled: (id, doc, date, time) =>
      `🗑️ *अपॉइंटमेंट रद्द केली आहे*\n\n*${doc}* (${date}, ${time}) यांची बुकिंग *${id}* रद्द केली आहे आणि हा स्लॉट इतर रुग्णांसाठी खुला करण्यात आला आहे.`,
    apptNotFound: "ही अपॉइंटमेंट आधीच रद्द केली गेली आहे किंवा उपलब्ध नाही.",
    rescheduleStarted: (id, doc) =>
      `🔄 *${id} ची वेळ बदलत आहोत*\nमागील स्लॉट रिकामा केला आहे. *${doc}* यांच्यासाठी नवीन तारीख निवडा:`,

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

    specialties: {
      "General Physician": "जनरल फिजिशियन",
      Cardiologist: "हृदयरोग तज्ञ",
      Dentist: "दंत चिकित्सक",
      Dermatologist: "त्वचारोग तज्ञ",
      Pediatrician: "बालरोग तज्ञ",
      Orthopedic: "अस्थिरोग तज्ञ",
    },
    faqs: {
      1: {
        q: "ओपीडी (OPD) वेळ",
        a: "OPD सोमवार ते शनिवार सकाळी 9:00 ते रात्री 8:00 वाजेपर्यंत सुरू असते. रविवारी 24/7 इमर्जन्सी सेवा उपलब्ध आहे.",
      },
      2: {
        q: "हॉस्पिटलचा पत्ता",
        a: "सिटीकेअर हॉस्पिटल, दुसरा मजला, लोटस मेडिकल प्लाझा, एम.जी. रोड. गेट 1 वर मोफत व्हॅले पार्किंग उपलब्ध आहे.",
      },
      3: {
        q: "विमा आणि कॅशलेस सुविधा",
        a: "आमच्याकडे Star Health, HDFC ERGO, ICICI Lombard, Bajaj Allianz आणि CGHS/ECHS स्वीकारले जातात. कृपया 15 मिनिटे आधी पॉलिसी कार्ड घेऊन या.",
      },
      4: {
        q: "इमर्जन्सी आणि रुग्णवाहिका",
        a: "24/7 इमर्जन्सी किंवा रुग्णवाहिकेसाठी त्वरित +91-98765-00108 वर कॉल करा.",
      },
    },
  },
};

function getT(lang) {
  return translations[lang] || translations.en;
}

function localizeSpecialty(lang, rawDept) {
  const t = getT(lang);
  return t.specialties?.[rawDept] || rawDept;
}

function localizeFaq(lang, row) {
  if (!row) return null;
  const t = getT(lang);
  const localized = t.faqs?.[row.id];
  return {
    id: row.id,
    question: localized?.q || row.question,
    answer: localized?.a || row.answer,
  };
}

module.exports = { translations, getT, localizeSpecialty, localizeFaq };
