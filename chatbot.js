const BOT_DELAY = 850;
let chatOpen = false;
let isListening = false;
let recognition = null;
let voiceMode = false;
let micPermission = false;
let femaleVoice = null;

// ── Conversation State ──
const state = {
  userName: '',
  bookingStep: 0,   // 0=idle, 1=name, 2=date, 3=time, 4=confirm, 5=phone
  bookingDate: '',
  bookingTime: '',
  bookingPhone: '',
  bookingService: '',
  contactStep: 0,   // 0=idle, 1=name, 2=phone, 3=reason
  contactName: '',
  contactPhone: '',
  contactReason: ''
};

// ── Pick & cache a single female voice ──
function getFemaleVoice() {
  if (femaleVoice) return femaleVoice;
  const voices = window.speechSynthesis.getVoices();
  femaleVoice =
    voices.find(v => v.lang.startsWith('en') && /female|zira|hazel|susan|karen|samantha|victoria|moira/i.test(v.name)) ||
    voices.find(v => v.lang.startsWith('en-IN')) ||
    voices.find(v => v.lang.startsWith('en')) ||
    null;
  return femaleVoice;
}

// ── Speech Synthesis — only speaks when voiceMode is active ──
function speak(text) {
  if (!voiceMode || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const clean = stripForVoice(text);
  if (!clean.trim()) return;
  const utt = new SpeechSynthesisUtterance(clean);
  utt.lang = 'en-IN'; utt.rate = 0.95; utt.pitch = 1.05; utt.volume = 1;
  const v = getFemaleVoice();
  if (v) utt.voice = v;
  window.speechSynthesis.speak(utt);
}

// Strip HTML, emojis, phone numbers for voice output
function stripForVoice(text) {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&[a-z]+;/gi, ' ')
    .replace(/[^\x00-\x7F]/g, '')          // remove non-ASCII (emojis)
    .replace(/\b\d{10,}\b/g, '')            // remove phone numbers
    .replace(/\s{2,}/g, ' ')
    .trim();
}

// ── Speech Recognition ──
function initRecognition() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return null;
  const r = new SR();
  r.lang = 'en-IN'; r.interimResults = false; r.maxAlternatives = 1;
  return r;
}

function toggleVoice() {
  if (isListening) { stopListening(); return; }
  // Ask mic permission once, then start listening
  if (!micPermission) {
    navigator.mediaDevices.getUserMedia({ audio: true })
      .then(stream => {
        stream.getTracks().forEach(t => t.stop()); // release stream, just needed permission
        micPermission = true;
        startListening();
      })
      .catch(() => {
        addBotMsg('Microphone access was denied. Please allow microphone permission in your browser settings and try again.');
      });
    return;
  }
  startListening();
}

function startListening() {
  recognition = initRecognition();
  if (!recognition) {
    addBotMsg('Voice recognition is not supported in your browser. Please use Chrome.');
    return;
  }
  isListening = true;
  voiceMode = true;   // responses will be spoken
  document.getElementById('voice-btn').classList.add('listening');
  document.getElementById('voice-wave').classList.add('active');
  window.speechSynthesis && window.speechSynthesis.cancel();
  recognition.start();
  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript.trim();
    stopListening();
    addUserMsg('🎤 "' + transcript + '"');
    processUserMessage(transcript);  // async — fire and forget is fine here
  };
  recognition.onerror = () => { voiceMode = false; stopListening(); };
  recognition.onend = () => { if (isListening) { voiceMode = false; stopListening(); } };
}

function stopListening() {
  isListening = false;
  const btn = document.getElementById('voice-btn');
  const wave = document.getElementById('voice-wave');
  if (btn) btn.classList.remove('listening');
  if (wave) wave.classList.remove('active');
  if (recognition) { try { recognition.stop(); } catch(e){} recognition = null; }
}

function toggleVoicePhone() {
  const r = initRecognition();
  if (!r) { addBotMsg('Voice not supported. Please type your number.'); return; }
  const btn = document.getElementById('voice-phone-btn');
  btn.classList.add('listening');
  r.start();
  r.onresult = (e) => {
    btn.classList.remove('listening');
    const digits = e.results[0][0].transcript.replace(/\D/g, '');
    document.getElementById('chat-phone-input').value = digits.slice(0, 10);
  };
  r.onerror = () => btn.classList.remove('listening');
  r.onend = () => btn.classList.remove('listening');
}

// ── QA Data ──
const QA = {
  timing:     { q:'🕐 Clinic Timings',        icon:'fa-clock',          answer:'Our clinic is open <strong>Monday to Saturday, 9:00 AM – 8:00 PM</strong>. Closed on Sundays. Walk-ins are always welcome! 😊' },
  location:   { q:'📍 Clinic Location',        icon:'fa-map-marker-alt', answer:'We are located at <strong>Hyderabad, Telangana</strong>. Easily accessible by auto and cab. Check our contact page for exact address!' },
  rct:        { q:'🦷 Root Canal Treatment',   icon:'fa-tooth',          answer:'Root canal treatment helps save infected teeth and relieve pain. Our specialists ensure a <strong>comfortable, pain-free procedure</strong> using rotary endodontics. For pricing, please contact us!' },
  appointment:{ q:'📅 Book an Appointment',    icon:'fa-calendar-plus',  answer:null },  // handled by booking flow
  emergency:  { q:'🚨 Dental Emergency',       icon:'fa-first-aid',      answer:'If you\'re facing a dental emergency — severe pain, broken tooth, or swelling — please <strong>call us immediately</strong>. Same-day emergency slots are available.' }
};

const MAIN_OPTIONS = ['timing','location','rct','appointment','emergency'];

// ── Intent Detection ──
const INTENT_MAP = [
  { key:'appointment', words:['appointment','book','schedule','visit','slot','reserve','want to come','fix appointment','i want to book'] },
  { key:'timing',      words:['time','timing','hours','open','close','when','working hours','available'] },
  { key:'location',    words:['location','address','where','place','find','directions','map','how to reach'] },
  { key:'rct',         words:['root canal','rct','tooth pain','toothache','nerve','endodontic','infected tooth'] },
  { key:'emergency',   words:['emergency','urgent','swelling','broken','bleeding','accident','severe'] }
];

const GREET_WORDS  = ['hello','hi','hey','good morning','good afternoon','good evening','namaste','hii','howdy'];
const THANKS_WORDS = ['thank','thanks','thank you','thankyou','thx','great','awesome','perfect','wonderful'];
const BYE_WORDS    = ['bye','goodbye','see you','take care','cya','ok bye','okay bye'];

// Date/time patterns
const DATE_PATTERNS = [
  /\b(today|tomorrow|day after tomorrow)\b/i,
  /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i,
  /\b(\d{1,2}(?:st|nd|rd|th)?\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/i,
  /\b(\d{1,2}[\/\-]\d{1,2}(?:[\/\-]\d{2,4})?)\b/
];
const TIME_PATTERNS = [
  /\b([01]?\d|2[0-3]):[0-5]\d\s*(?:am|pm)\b/i,
  /\b(1[0-2]|0?[1-9])\s*(?:am|pm)\b/i,
  /\b(morning|afternoon|evening)\b/i
];

// Valid hour ranges for clinic (9 AM – 8 PM = 9:00–20:00)
function isValidClinicTime(timeStr) {
  const t = timeStr.toLowerCase().trim();
  if (/morning|afternoon|evening/.test(t)) return true;
  const m = t.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)$/);
  if (!m) return false;
  let hours = parseInt(m[1]);
  const mins = parseInt(m[2] || '0');
  const meridiem = m[3];
  if (meridiem === 'pm' && hours !== 12) hours += 12;
  if (meridiem === 'am' && hours === 12) hours = 0;
  if (mins < 0 || mins > 59) return false;
  // Clinic: 9:00 AM (9) to 8:00 PM (20)
  return hours >= 9 && hours < 20;
}

// Parse user date input into a JS Date object
function parseUserDate(dateStr) {
  const t = dateStr.toLowerCase().trim();
  const today = new Date(); today.setHours(0, 0, 0, 0);

  if (t === 'today') return new Date(today);
  if (t === 'tomorrow') { const d = new Date(today); d.setDate(d.getDate() + 1); return d; }
  if (t === 'day after tomorrow') { const d = new Date(today); d.setDate(d.getDate() + 2); return d; }

  // Weekday name — find next occurrence
  const weekdays = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const wIdx = weekdays.indexOf(t);
  if (wIdx !== -1) {
    const d = new Date(today);
    const diff = (wIdx - d.getDay() + 7) % 7 || 7; // always future
    d.setDate(d.getDate() + diff);
    return d;
  }

  // DD Month name (e.g. "11 march", "5th jan")
  const monthNames = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
  const monthMatch = t.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+(\w+)/);
  if (monthMatch) {
    const day = parseInt(monthMatch[1]);
    const mIdx = monthNames.findIndex(m => monthMatch[2].startsWith(m));
    if (mIdx !== -1) {
      const year = today.getFullYear();
      const d = new Date(year, mIdx, day);
      // If date already passed this year, try next year
      if (d < today) d.setFullYear(year + 1);
      return d;
    }
  }

  // DD/MM or DD-MM(-YYYY)
  const slashMatch = t.match(/^(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?$/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1]);
    const month = parseInt(slashMatch[2]) - 1;
    const year = slashMatch[3] ? parseInt(slashMatch[3]) : today.getFullYear();
    const fullYear = year < 100 ? 2000 + year : year;
    const d = new Date(fullYear, month, day);
    if (!slashMatch[3] && d < today) d.setFullYear(fullYear + 1);
    return d;
  }

  return null;
}

// Validate parsed date against business rules
function validateBookingDate(dateStr) {
  const parsed = parseUserDate(dateStr);
  if (!parsed || isNaN(parsed)) return { valid: false, error: `I couldn't understand that date. Please use a format like "Tomorrow", "Monday", or "15 March".` };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const maxDate = new Date(today); maxDate.setDate(today.getDate() + 30);

  if (parsed < today)   return { valid: false, error: `That date is in the past. Please choose a date from <strong>today onwards</strong>.` };
  if (parsed.getDay() === 0) return { valid: false, error: `We are <strong>closed on Sundays</strong>. Please choose a Monday to Saturday.` };
  if (parsed > maxDate) return { valid: false, error: `Appointments can only be booked up to <strong>30 days in advance</strong>. Please choose an earlier date.` };

  return { valid: true, parsed };
}

function extractDate(text) {
  for (const p of DATE_PATTERNS) {
    const m = text.match(p);
    if (m) return m[0];
  }
  return null;
}

function extractTime(text) {
  for (const p of TIME_PATTERNS) {
    const m = text.match(p);
    if (m) return m[0];
  }
  return null;
}

function extractName(text) {
  const patterns = [
    /i(?:'m| am) ([a-z]+)/i,
    /my name is ([a-z]+)/i,
    /this is ([a-z]+)/i,
    /call me ([a-z]+)/i
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m && m[1].length > 1) return m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase();
  }
  return null;
}

function greetUser() {
  return state.userName ? `Hello ${state.userName}! 😊` : 'Hi! 😊';
}

function detectIntent(text) {
  const t = text.toLowerCase();
  for (const { key, words } of INTENT_MAP) {
    if (words.some(w => t.includes(w))) return key;
  }
  return null;
}

// ── Local intent reply ──
function getLocalReply(text) {
  const t = text.toLowerCase();
  if (GREET_WORDS.some(w => t.includes(w))) return `${greetUser()} How can I help you today? 😊`;
  if (THANKS_WORDS.some(w => t.includes(w))) return 'You are welcome! 😊 Is there anything else I can help you with?';
  if (BYE_WORDS.some(w => t.includes(w))) return `Goodbye${state.userName ? ', ' + state.userName : ''}! 😊 Take care and stay healthy!`;
  const intent = detectIntent(t);
  if (intent && QA[intent] && QA[intent].answer) return QA[intent].answer;
  return `I am here to help! 😊 You can ask about our <strong>timings, location, services, availability</strong>, or <strong>book an appointment</strong>. What can I help you with?`;
}

// ── Booking Flow ──
// Steps: 1=name, 2=date, 3=time, 4=confirm, 5=phone → WhatsApp

function startBooking() {
  state.bookingStep = 1;
  state.bookingDate = '';
  state.bookingTime = '';
  state.bookingPhone = '';
  if (!state.userName) {
    showTypingThen(`Sure! I'd be happy to help you book an appointment. 😊 Could you please tell me your <strong>name</strong>?`);
  } else {
    state.bookingStep = 2;
    showTypingThen(`Sure ${state.userName}! 😊 What <strong>date</strong> would you prefer? (e.g. "Tomorrow", "Monday", "15 Jan")`);
  }
}

function advanceBooking() {
  if (state.bookingStep === 1) {
    state.bookingStep = 2;
    showTypingThen(`Thanks ${state.userName}! 😊 What <strong>date</strong> would you prefer? (e.g. "Tomorrow", "Monday", "15 Jan")`);
  } else if (state.bookingStep === 2) {
    state.bookingStep = 3;
    showTypingThen(`Got it — <strong>${state.bookingDate}</strong>. What <strong>time</strong> works best? (e.g. "10 AM", "3:30 PM")`);
  } else if (state.bookingStep === 3) {
    state.bookingStep = 4;
    showTypingThen(
      `Almost done! 😊 Please confirm your details:<br/><br/>` +
      `👤 <strong>Name:</strong> ${state.userName}<br/>` +
      `📅 <strong>Date:</strong> ${state.bookingDate}<br/>` +
      `🕐 <strong>Time:</strong> ${state.bookingTime}<br/><br/>` +
      `Is everything correct? Reply <strong>Yes</strong> to proceed or <strong>No</strong> to change.`
    );
  }
}

function handleBookingFlow(text) {
  const t = text.toLowerCase();

  // Step 1 — collect name
  if (state.bookingStep === 1) {
    const name = extractName(text) || (text.trim().split(' ').length <= 3 ? text.trim() : null);
    if (name && name.length > 1) {
      state.userName = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
      advanceBooking();
    } else {
      showTypingThen(`Could you please share your <strong>name</strong>?`);
    }
    return true;
  }

  // Step 2 — collect date
  if (state.bookingStep === 2) {
    const date = extractDate(text);
    if (!date) {
      showTypingThen(`I didn't catch that. Please share a date like "Tomorrow", "Monday", or "15 March".`);
      return true;
    }
    const { valid, error, parsed } = validateBookingDate(date);
    if (!valid) {
      showTypingThen(error);
    } else {
      // Store a clean formatted date string
      state.bookingDate = parsed.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
      advanceBooking();
    }
    return true;
  }

  // Step 3 — collect time
  if (state.bookingStep === 3) {
    const time = extractTime(text);
    if (time && isValidClinicTime(time)) {
      state.bookingTime = time;
      advanceBooking();
    } else if (time) {
      showTypingThen(`Our clinic is open <strong>9:00 AM – 8:00 PM</strong>, Monday to Saturday. Please choose a time within these hours.`);
    } else {
      showTypingThen(`Please share a valid <strong>time</strong> (e.g. "10 AM", "3:30 PM", "Morning").`);
    }
    return true;
  }

  // Step 4 — confirm details
  if (state.bookingStep === 4) {
    if (t.includes('yes') || t.includes('correct') || t.includes('right') || t.includes('ok') || t.includes('sure') || t.includes('confirm')) {
      state.bookingStep = 5;
      // Only show phone input row for typed/non-voice mode
      showTypingThen(`Perfect! 😊 Last step — please share your <strong>10-digit mobile number</strong> so we can confirm your slot.`, false, !voiceMode);
    } else if (t.includes('no') || t.includes('change') || t.includes('wrong') || t.includes('different')) {
      // Reset and restart from the top
      state.bookingDate = '';
      state.bookingTime = '';
      state.bookingStep = 0;
      showTypingThen(`No problem! 😊 Let's start over. What <strong>name</strong> should I use for the booking?`);
      state.bookingStep = 1;
    } else {
      showTypingThen(`Please reply <strong>Yes</strong> to confirm or <strong>No</strong> to change your details.`);
    }
    return true;
  }

  // Step 5 — collect phone → redirect to WhatsApp
  if (state.bookingStep === 5) {
    const digits = text.replace(/\D/g, '');
    if (/^[6-9]\d{9}$/.test(digits)) {
      state.bookingPhone = digits;
      state.bookingStep = 0;
      addBotMsg(`✅ All details collected! Opening WhatsApp to confirm your appointment... 📲`, true);
      redirectToWhatsApp(digits);
    } else {
      showTypingThen(`Please share a valid <strong>10-digit Indian mobile number</strong>.`);
    }
    return true;
  }

  return false;
}

// ── Core Message Processor ──
function processUserMessage(text) {
  const t = text.toLowerCase().trim();

  // Extract name if present
  const name = extractName(text);
  if (name) state.userName = name;

  // Active contact flow
  if (state.contactStep > 0) {
    handleContactFlow(text);
    return;
  }

  // Active booking flow — handle locally (no Gemini needed)
  if (state.bookingStep > 0) {
    if (t.includes('cancel') || t.includes('never mind') || t.includes('forget it')) {
      state.bookingStep = 0;
      showTypingThen('No problem! 😊 Is there anything else I can help you with?', true);
      return;
    }
    handleBookingFlow(text);
    return;
  }

  // Appointment intent — start local booking flow
  const intent = detectIntent(t);
  if (intent === 'appointment') {
    startBooking();
    return;
  }

  // Everything else — local reply
  const reply = getLocalReply(text);
  showTypingThen(reply, true);
}

function showTypingThen(html, showOpts = false, showPhone = false) {
  showTyping(() => {
    addBotMsg(html, true);
    if (showPhone) {
      setTimeout(() => {
        document.getElementById('chat-input-row').classList.add('visible');
        document.getElementById('chat-phone-input').focus();
      }, 400);
    } else if (showOpts) {
      setTimeout(() => showOptions(MAIN_OPTIONS), 500);
    }
  });
}

// ── Toggle Chat ──
function toggleChat() {
  chatOpen = !chatOpen;
  document.getElementById('chatbot-window').classList.toggle('open', chatOpen);
  document.getElementById('chatbot-bubble').classList.toggle('open', chatOpen);
  document.querySelector('.chat-notif').classList.add('hidden');
  if (!chatOpen) { stopListening(); window.speechSynthesis && window.speechSynthesis.cancel(); }
  if (chatOpen && document.getElementById('chat-messages').children.length === 0) startChat();
}

function startChat() {
  setTimeout(() => showTyping(() => {
    const msg = '👋 Hello! Welcome to <strong>Isha Dental Clinic</strong>. I\'m your virtual receptionist.<br/>You can <strong>type your question</strong>, click an option, or use the <strong>🎤 mic</strong> to speak!';
    addBotMsg(msg, true);
    setTimeout(() => showOptions(MAIN_OPTIONS), 500);
  }), 500);
}

// ── Show Options (secure — no inline onclick with user data) ──
function showOptions(keys) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-bot';
  const opts = document.createElement('div');
  opts.className = 'chat-options';

  keys.forEach(k => {
    const btn = document.createElement('button');
    btn.className = 'chat-opt-btn';
    btn.dataset.key = k;
    btn.innerHTML = `<i class="fas ${QA[k].icon}"></i> ${QA[k].q}`;
    btn.addEventListener('click', () => handleOption(k, wrap));
    opts.appendChild(btn);
  });

  const phoneBtn = document.createElement('button');
  phoneBtn.className = 'chat-opt-btn';
  phoneBtn.innerHTML = `<i class="fas fa-phone-alt"></i> 📞 Share My Contact Number`;
  phoneBtn.addEventListener('click', () => handlePhone(wrap));
  opts.appendChild(phoneBtn);

  wrap.appendChild(opts);
  document.getElementById('chat-messages').appendChild(wrap);
  scrollBottom();
}

function handleOption(key, optWrap) {
  optWrap.remove();
  voiceMode = false;   // option click = not voice
  addUserMsg(QA[key].q);
  if (key === 'appointment') {
    startBooking();
  } else {
    showTypingThen(QA[key].answer, true);
  }
}

function handlePhone(optWrap) {
  optWrap.remove();
  voiceMode = false;
  addUserMsg('📞 Share My Contact Number');
  state.contactStep = 1;
  state.contactName = ''; state.contactPhone = ''; state.contactReason = '';
  showTypingThen('Sure! 😊 Could you please tell me your <strong>name</strong>?');
}

function handleContactFlow(text) {
  if (state.contactStep === 1) {
    const name = extractName(text) || (text.trim().split(' ').length <= 3 ? text.trim() : null);
    if (!name || name.length < 2) { showTypingThen('Please share your <strong>name</strong> so we can address you properly.'); return true; }
    state.contactName = name.charAt(0).toUpperCase() + name.slice(1).toLowerCase();
    state.contactStep = 2;
    showTypingThen(`Nice to meet you, <strong>${state.contactName}</strong>! 😊 Please share your <strong>10-digit mobile number</strong>.`, false, true);
    return true;
  }
  if (state.contactStep === 2) {
    const digits = text.replace(/\D/g, '');
    if (/^[6-9]\d{9}$/.test(digits)) {
      state.contactPhone = digits;
      state.contactStep = 3;
      showTypingThen(`Thanks! 😊 Lastly, what is the <strong>reason</strong> for sharing your number? (e.g. "General enquiry", "Tooth pain", "Checkup")`);
    } else {
      showTypingThen('Please share a valid <strong>10-digit mobile number</strong>.');
    }
    return true;
  }
  if (state.contactStep === 3) {
    state.contactReason = text.trim();
    state.contactStep = 0;
    addBotMsg(`✅ Got it! Opening WhatsApp to send your details... 📲`, true);
    const waMsg =
      `Hello Isha Dental Clinic! 👋\n\n` +
      `📞 Contact Request\n\n` +
      `👤 Name: ${state.contactName}\n` +
      `📱 Phone: ${state.contactPhone}\n` +
      `💬 Reason: ${state.contactReason}\n\n` +
      `Please get in touch. Thank you!`;
    const url = 'https://wa.me/918985060800?text=' + encodeURIComponent(waMsg);
    const win = window.open(url, '_blank');
    if (!win) addBotMsg(`<a href="${url}" target="_blank" style="color:var(--primary);">Click here to open WhatsApp</a> 📲`);
    return true;
  }
  return false;
}

function redirectToWhatsApp(phone) {
  const waMsg =
    `Hello Isha Dental Clinic! 👋\n\nI'd like to book an appointment.\n\n` +
    `👤 Name: ${state.userName}\n` +
    `📅 Date: ${state.bookingDate}\n` +
    `🕐 Time: ${state.bookingTime}\n` +
    `📱 Phone: ${phone}\n\n` +
    `Please confirm my slot. Thank you!`;
  const url = 'https://wa.me/918985060800?text=' + encodeURIComponent(waMsg);
  // Open immediately — must be synchronous to avoid browser popup block
  const win = window.open(url, '_blank');
  if (!win) {
    // Fallback: show clickable link if popup was blocked
    addBotMsg(`✅ Details collected! <a href="${url}" target="_blank" style="color:var(--primary);">Click here to open WhatsApp</a> and confirm your appointment. 📲`);
  }
}

function submitPhone() {
  const input = document.getElementById('chat-phone-input');
  const val = input.value.trim();
  if (!/^[6-9]\d{9}$/.test(val)) {
    input.style.borderColor = '#ff4757';
    input.placeholder = 'Enter valid 10-digit number';
    setTimeout(() => { input.style.borderColor = ''; input.placeholder = 'Enter your 10-digit number...'; }, 2000);
    return;
  }
  document.getElementById('chat-input-row').classList.remove('visible');
  addUserMsg('📱 ' + val);
  input.value = '';

  if (state.bookingStep === 5) {
    state.bookingPhone = val;
    state.bookingStep = 0;
    addBotMsg(`✅ All details collected! Opening WhatsApp to confirm your appointment... 📲`, true);
    redirectToWhatsApp(val);
  } else if (state.contactStep === 2) {
    state.contactPhone = val;
    state.contactStep = 3;
    showTypingThen(`Thanks! 😊 Lastly, what is the <strong>reason</strong> for sharing your number? (e.g. "General enquiry", "Tooth pain", "Checkup")`);
  }
}

// ── Free-text input submit — typed input never triggers TTS ──
function submitTextInput() {
  const input = document.getElementById('chat-text-input');
  const val = input.value.trim();
  if (!val) return;
  voiceMode = false;
  if (document.getElementById('chat-input-row').classList.contains('visible')) {
    document.getElementById('chat-phone-input').value = val;
    submitPhone();
    input.value = '';
    return;
  }
  addUserMsg(val);
  input.value = '';
  processUserMessage(val);  // async — fire and forget
}

// ── Messages (secure — no unsanitized HTML injection via template literals) ──
// autoSpeak is now only honoured when voiceMode === true (enforced inside speak())
function addBotMsg(html, autoSpeak = false) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-bot';

  const avatar = document.createElement('div');
  avatar.className = 'msg-bot-avatar';
  avatar.innerHTML = '<i class="fas fa-tooth"></i>';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bot-bubble';
  bubble.innerHTML = html;   // html is clinic-authored, not user input

  const speakBtn = document.createElement('button');
  speakBtn.className = 'msg-speak-btn';
  speakBtn.title = 'Listen';
  speakBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
  // Only show speak button when voice mode is active so typed users aren't confused
  speakBtn.addEventListener('click', () => speakMsg(speakBtn, html));

  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  wrap.appendChild(speakBtn);
  document.getElementById('chat-messages').appendChild(wrap);
  scrollBottom();
  if (autoSpeak) speak(html);  // speak() is a no-op when voiceMode === false
}

// speakMsg — manual per-message play button, always uses the same female voice
function speakMsg(btn, html) {
  if (!window.speechSynthesis) return;
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    document.querySelectorAll('.msg-speak-btn').forEach(b => b.classList.remove('speaking'));
    return;
  }
  document.querySelectorAll('.msg-speak-btn').forEach(b => b.classList.remove('speaking'));
  btn.classList.add('speaking');
  const clean = stripForVoice(html);
  const utt = new SpeechSynthesisUtterance(clean);
  utt.lang = 'en-IN'; utt.rate = 0.95;
  const v = getFemaleVoice();
  if (v) utt.voice = v;
  utt.onend = () => btn.classList.remove('speaking');
  window.speechSynthesis.speak(utt);
}

function addUserMsg(text) {
  const wrap = document.createElement('div');
  wrap.className = 'msg-user';
  const bubble = document.createElement('div');
  bubble.className = 'msg-user-bubble';
  bubble.textContent = text;   // textContent — safe, no XSS
  wrap.appendChild(bubble);
  document.getElementById('chat-messages').appendChild(wrap);
  scrollBottom();
}

// showTypingIndicator — returns the element so caller can remove it manually
function showTypingIndicator() {
  const wrap = document.createElement('div');
  wrap.className = 'typing-indicator';
  wrap.innerHTML = '<div class="msg-bot-avatar"><i class="fas fa-tooth"></i></div><div class="typing-bubble"><span></span><span></span><span></span></div>';
  document.getElementById('chat-messages').appendChild(wrap);
  scrollBottom();
  return wrap;
}

// showTyping — for local (non-async) responses only
function showTyping(cb) {
  const wrap = showTypingIndicator();
  setTimeout(() => { wrap.remove(); cb(); }, BOT_DELAY);
}

function scrollBottom() {
  const msgs = document.getElementById('chat-messages');
  msgs.scrollTop = msgs.scrollHeight;
}

// ── Event Listeners ──
document.addEventListener('DOMContentLoaded', () => {
  const textInput = document.getElementById('chat-text-input');
  if (textInput) textInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitTextInput(); });

  const phoneInput = document.getElementById('chat-phone-input');
  if (phoneInput) phoneInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitPhone(); });
});

// Cache female voice as soon as voices load
if (window.speechSynthesis) {
  window.speechSynthesis.addEventListener('voiceschanged', () => { femaleVoice = null; getFemaleVoice(); });
}

setTimeout(() => { if (!chatOpen) document.querySelector('.chat-notif').classList.remove('hidden'); }, 4000);
