// ── Config ──
const API_BASE = 'http://localhost:3000/api';
const QUICK_OPTS = [
  { icon: 'fa-calendar-plus',  label: 'Book Appointment',    value: 'book' },
  { icon: 'fa-list-alt',       label: 'Our Services',        value: 'services' },
  { icon: 'fa-clock',          label: 'Clinic Hours',        value: 'hours' },
  { icon: 'fa-map-marker-alt', label: 'Location',            value: 'location' },
  { icon: 'fa-rupee-sign',     label: 'Pricing',             value: 'pricing' },
  { icon: 'fa-comment-dots',   label: 'Ask a Question',      value: 'ask' },
];

let chatHistory = [];
let chatOpen    = false;
let recognition = null;
let isListening = false;
let isListeningPhone = false;
let currentSpeech = null;

// ── Toggle ──
function toggleChat() {
  chatOpen = !chatOpen;
  const win    = document.getElementById('chatbot-window');
  const bubble = document.getElementById('chatbot-bubble');
  const notif  = bubble.querySelector('.chat-notif');
  win.classList.toggle('open', chatOpen);
  bubble.classList.toggle('open', chatOpen);
  if (chatOpen) {
    notif.classList.add('hidden');
    if (!document.querySelector('.msg-bot')) initChat();
    setTimeout(() => document.getElementById('chat-text-input')?.focus(), 350);
  }
}

// ── Init greeting ──
function initChat() {
  addBotMsg("👋 Hi! I'm the dental assistant at <strong>Isha Dental Diaries</strong>.<br/>How can I help you today?");
  showOptions(QUICK_OPTS);
}

// ── Add messages ──
function addBotMsg(html, withSpeak = true) {
  const msgs = document.getElementById('chat-messages');
  const wrap = document.createElement('div');
  wrap.className = 'msg-bot';

  const avatar = document.createElement('div');
  avatar.className = 'msg-bot-avatar';
  avatar.innerHTML = '<i class="fas fa-tooth"></i>';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bot-bubble';
  bubble.innerHTML = html;

  wrap.appendChild(avatar);
  wrap.appendChild(bubble);

  if (withSpeak) {
    const speakBtn = document.createElement('button');
    speakBtn.className = 'msg-speak-btn';
    speakBtn.title = 'Read aloud';
    speakBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
    speakBtn.onclick = () => speakText(bubble.innerText, speakBtn);
    wrap.appendChild(speakBtn);
  }

  msgs.appendChild(wrap);
  scrollBottom();
}

function addUserMsg(text) {
  const msgs = document.getElementById('chat-messages');
  const wrap = document.createElement('div');
  wrap.className = 'msg-user';
  const bubble = document.createElement('div');
  bubble.className = 'msg-user-bubble';
  bubble.textContent = text;
  wrap.appendChild(bubble);
  msgs.appendChild(wrap);
  scrollBottom();
}

function showOptions(opts) {
  const msgs = document.getElementById('chat-messages');
  const wrap = document.createElement('div');
  wrap.className = 'msg-bot';

  const avatar = document.createElement('div');
  avatar.className = 'msg-bot-avatar';
  avatar.innerHTML = '<i class="fas fa-tooth"></i>';

  const optWrap = document.createElement('div');
  optWrap.className = 'chat-options';

  opts.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'chat-opt-btn';
    btn.innerHTML = `<i class="fas ${opt.icon}"></i> ${opt.label}`;
    btn.onclick = () => handleOption(opt.value, opt.label, optWrap);
    optWrap.appendChild(btn);
  });

  wrap.appendChild(avatar);
  wrap.appendChild(optWrap);
  msgs.appendChild(wrap);
  scrollBottom();
}

function showTyping() {
  const msgs = document.getElementById('chat-messages');
  const wrap = document.createElement('div');
  wrap.className = 'typing-indicator';
  wrap.id = 'typing-indicator';
  wrap.innerHTML = `<div class="msg-bot-avatar"><i class="fas fa-tooth"></i></div>
    <div class="typing-bubble"><span></span><span></span><span></span></div>`;
  msgs.appendChild(wrap);
  scrollBottom();
  return wrap;
}

function removeTyping() {
  document.getElementById('typing-indicator')?.remove();
}

function scrollBottom() {
  const msgs = document.getElementById('chat-messages');
  msgs.scrollTop = msgs.scrollHeight;
}

// ── Option handler ──
function handleOption(value, label, optWrap) {
  // Disable all buttons in this option group
  optWrap.querySelectorAll('.chat-opt-btn').forEach(b => b.disabled = true);
  addUserMsg(label);

  switch (value) {
    case 'book':
      setTimeout(() => {
        addBotMsg("Great! You can book your appointment right here on our website 📅<br/><br/><a href='appointment.html' style='color:var(--primary);font-weight:600;'>👉 Click here to Book Appointment</a><br/><br/>Or WhatsApp us directly:");
        showOptions([{ icon: 'fa-whatsapp', label: 'WhatsApp Us', value: 'whatsapp' }, { icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
      }, 600);
      break;

    case 'services':
      setTimeout(() => {
        addBotMsg(`🦷 <strong>Our Services:</strong><br/>
• Root Canal Treatment<br/>
• Teeth Whitening<br/>
• Dental Implants<br/>
• Orthodontics (Braces & Aligners)<br/>
• Laser Gum Therapy<br/>
• Pediatric Dentistry<br/>
• Tooth Extraction<br/>
• Dental Crowns & Bridges<br/>
• Scaling & Polishing<br/>
• Smile Makeover<br/><br/>
<a href='services.html' style='color:var(--primary);font-weight:600;'>View full details & pricing →</a>`);
        showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
      }, 600);
      break;

    case 'hours':
      setTimeout(() => {
        addBotMsg(`🕐 <strong>Clinic Hours:</strong><br/>
Monday – Saturday: <strong>10:00 AM – 8:00 PM</strong><br/>
Sunday: <strong>Closed</strong><br/><br/>
📞 For urgent queries, WhatsApp us anytime!`);
        showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
      }, 600);
      break;

    case 'location':
      setTimeout(() => {
        addBotMsg(`📍 <strong>Isha Dental Diaries</strong><br/>
Hyderabad<br/><br/>
<a href='contact.html' style='color:var(--primary);font-weight:600;'>View on Map →</a>`);
        showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
      }, 600);
      break;

    case 'pricing':
      setTimeout(() => {
        addBotMsg(`💰 <strong>Pricing at Isha Dental Diaries:</strong><br/>
We offer <strong>transparent, fair pricing</strong> with no hidden charges.<br/>
EMI options available for major treatments.<br/><br/>
<a href='services.html' style='color:var(--primary);font-weight:600;'>View Services & Prices →</a>`);
        showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
      }, 600);
      break;

    case 'ask':
      setTimeout(() => {
        addBotMsg("Sure! Type your question below and I'll do my best to help 😊");
        enableTextInput();
      }, 600);
      break;

    case 'whatsapp':
      window.open('https://wa.me/918985060800', '_blank');
      setTimeout(() => showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]), 400);
      break;

    case 'menu':
      setTimeout(() => {
        addBotMsg("What else can I help you with?");
        showOptions(QUICK_OPTS);
      }, 400);
      break;
  }
}

// ── Text input (AI chat) ──
function enableTextInput() {
  const row = document.getElementById('chat-text-row');
  row.style.display = 'flex';
  document.getElementById('chat-text-input').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('chat-text-input');
  if (input) {
    input.addEventListener('keydown', e => { if (e.key === 'Enter') submitTextInput(); });
  }
  // Show notification bubble after 3s
  setTimeout(() => {
    const notif = document.querySelector('.chat-notif');
    if (notif && !chatOpen) notif.classList.remove('hidden');
  }, 3000);
});

async function submitTextInput() {
  const input = document.getElementById('chat-text-input');
  const text  = input.value.trim();
  if (!text) return;
  input.value = '';
  addUserMsg(text);

  chatHistory.push({ role: 'user', content: text });
  const typing = showTyping();

  try {
    const res  = await fetch(`${API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: chatHistory }),
    });
    const data = await res.json();
    removeTyping();
    const reply = data.reply || "I'm not sure about that. Please WhatsApp us at 8985060800 😊";
    chatHistory.push({ role: 'assistant', content: reply });
    addBotMsg(reply);
    showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
  } catch {
    removeTyping();
    addBotMsg("Sorry, I couldn't connect right now. Please <a href='https://wa.me/918985060800' target='_blank' style='color:var(--primary)'>WhatsApp Isha Dental</a> for help!");
    showOptions([{ icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
  }
}

// ── Voice input (main) ──
function toggleVoice() {
  if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) {
    addBotMsg("Voice input isn't supported in your browser. Please type your message.");
    return;
  }
  if (isListening) { recognition?.stop(); return; }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListening = true;
    document.getElementById('voice-btn').classList.add('listening');
    document.getElementById('voice-wave').classList.add('active');
  };
  recognition.onresult = e => {
    const transcript = e.results[0][0].transcript;
    document.getElementById('chat-text-input').value = transcript;
    submitTextInput();
  };
  recognition.onend = () => {
    isListening = false;
    document.getElementById('voice-btn').classList.remove('listening');
    document.getElementById('voice-wave').classList.remove('active');
  };
  recognition.onerror = () => recognition.onend();
  recognition.start();
}

// ── Voice input (phone) ──
function toggleVoicePhone() {
  if (!('webkitSpeechRecognition' in window || 'SpeechRecognition' in window)) return;
  if (isListeningPhone) { recognition?.stop(); return; }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  recognition = new SpeechRecognition();
  recognition.lang = 'en-IN';
  recognition.interimResults = false;

  recognition.onstart = () => {
    isListeningPhone = true;
    document.getElementById('voice-phone-btn').classList.add('listening');
  };
  recognition.onresult = e => {
    const digits = e.results[0][0].transcript.replace(/\D/g, '');
    document.getElementById('chat-phone-input').value = digits;
  };
  recognition.onend = () => {
    isListeningPhone = false;
    document.getElementById('voice-phone-btn').classList.remove('listening');
  };
  recognition.onerror = () => recognition.onend();
  recognition.start();
}

// ── Phone submit ──
function submitPhone() {
  const input = document.getElementById('chat-phone-input');
  const phone = input.value.trim();
  if (!/^[6-9]\d{9}$/.test(phone)) {
    input.style.borderColor = '#e63946';
    setTimeout(() => input.style.borderColor = '', 1500);
    return;
  }
  input.value = '';
  document.getElementById('chat-input-row').classList.remove('visible');
  addUserMsg(phone);
  addBotMsg(`Thanks! We'll reach out to <strong>${phone}</strong> shortly. 😊`);
  showOptions([{ icon: 'fa-whatsapp', label: 'WhatsApp Us Now', value: 'whatsapp' }, { icon: 'fa-arrow-left', label: 'Back to Menu', value: 'menu' }]);
}

// ── Text-to-speech ──
function speakText(text, btn) {
  if (currentSpeech) { window.speechSynthesis.cancel(); currentSpeech = null; btn?.classList.remove('speaking'); return; }
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = 'en-IN';
  utt.rate = 0.95;
  currentSpeech = utt;
  btn?.classList.add('speaking');
  utt.onend = () => { currentSpeech = null; btn?.classList.remove('speaking'); };
  window.speechSynthesis.speak(utt);
}
