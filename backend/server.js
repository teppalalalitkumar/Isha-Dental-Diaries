require('dotenv').config();
const express = require('express');
const cors    = require('cors');
const path    = require('path');
const sqlite3 = require('sqlite3').verbose();
const OpenAI  = require('openai');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..')));

// ── SQLite setup ──
const db = new sqlite3.Database(path.join(__dirname, 'clinic.db'));
db.run(`CREATE TABLE IF NOT EXISTS appointments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT, age TEXT, phone TEXT, email TEXT,
  patient_type TEXT, service TEXT, date TEXT, time TEXT,
  concern TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`);

// ── OpenAI setup ──
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_PROMPT = `You are a friendly dental assistant for Isha Dental Clinic, run by Dr. Sindhu in Hyderabad. 
You help patients with questions about dental services, pricing, appointments, and general dental health.
Services offered: Root Canal Treatment, Teeth Whitening, Dental Implants, Orthodontics (Braces & Aligners), Laser Gum Therapy, Pediatric Dentistry, Tooth Extraction, Dental Crowns & Bridges, Scaling & Polishing, Smile Makeover.
Clinic hours: Mon–Sat 10am–8pm, closed Sundays.
Contact: WhatsApp 8985060800.
Keep responses concise, warm, and helpful. If asked to book an appointment, guide them to the appointment page or WhatsApp.`;

// ── Chat endpoint ──
app.post('/api/chat', async (req, res) => {
  const { messages } = req.body;
  if (!messages || !Array.isArray(messages)) return res.status(400).json({ error: 'Invalid messages' });

  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
      max_tokens: 300,
      temperature: 0.7,
    });
    res.json({ reply: completion.choices[0].message.content.trim() });
  } catch (err) {
    console.error('OpenAI error:', err.message);
    res.status(500).json({ error: 'AI unavailable', reply: "Sorry, I'm having trouble right now. Please WhatsApp us at 8985060800 for help! 😊" });
  }
});

// ── Save appointment ──
app.post('/api/appointments', (req, res) => {
  const { name, age, phone, email, patient_type, service, date, time, concern } = req.body;
  db.run(
    `INSERT INTO appointments (name,age,phone,email,patient_type,service,date,time,concern) VALUES (?,?,?,?,?,?,?,?,?)`,
    [name, age, phone, email, patient_type, service, date, time, concern],
    function (err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id: this.lastID });
    }
  );
});

// ── Admin: get all appointments ──
app.get('/api/appointments', (req, res) => {
  db.all('SELECT * FROM appointments ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.listen(PORT, () => console.log(`Isha Dental Clinic backend running on http://localhost:${PORT}`));
