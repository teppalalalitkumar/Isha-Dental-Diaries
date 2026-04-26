let selectedService = '';

// ── Set min date to today & disable past time slots for today ──
const dateInput = document.getElementById('appt-date');
if (dateInput) {
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;
  dateInput.addEventListener('change', updateTimeSlots);
  updateTimeSlots();
}

function updateTimeSlots() {
  const dateVal  = document.getElementById('appt-date').value;
  const timeSelect = document.getElementById('appt-time');
  if (!timeSelect) return;

  const today = new Date().toISOString().split('T')[0];
  const isToday = dateVal === today;
  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();

  Array.from(timeSelect.options).forEach(opt => {
    if (!opt.value) return; // skip placeholder
    const [timePart, meridiem] = opt.value.split(' ');
    let [hours, minutes] = timePart.split(':').map(Number);
    if (meridiem === 'PM' && hours !== 12) hours += 12;
    if (meridiem === 'AM' && hours === 12) hours = 0;
    const slotMinutes = hours * 60 + minutes;
    opt.disabled = isToday && slotMinutes <= nowMinutes;
    opt.style.color = opt.disabled ? '#888' : '';
  });

  // Reset selection if currently selected slot is now disabled
  if (timeSelect.selectedOptions[0]?.disabled) timeSelect.value = '';
}

// ── Step Navigation ──
function goStep(n) {
  if (n === 2 && !validateStep1()) return;
  if (n === 3 && !validateStep2()) return;

  // Update form steps
  document.querySelectorAll('.form-step').forEach(s => s.classList.add('hidden'));
  document.getElementById('form-step-' + n).classList.remove('hidden');

  // Update step indicators
  document.querySelectorAll('.step').forEach((s, i) => {
    s.classList.remove('active', 'done');
    if (i + 1 < n) s.classList.add('done');
    if (i + 1 === n) s.classList.add('active');
  });
  document.querySelectorAll('.step-line').forEach((l, i) => {
    l.classList.toggle('done', i + 1 < n);
  });

  if (n === 3) updateSummary();
  window.scrollTo({ top: document.querySelector('.appt-form-wrap').offsetTop - 100, behavior: 'smooth' });
}

// ── Validation ──
function validateStep1() {
  let valid = true;
  const name = document.getElementById('name').value.trim();
  const age = document.getElementById('age').value.trim();
  const phone = document.getElementById('phone').value.trim();

  document.getElementById('err-name').textContent = '';
  document.getElementById('err-age').textContent = '';
  document.getElementById('err-phone').textContent = '';

  if (!name) { document.getElementById('err-name').textContent = 'Name is required.'; valid = false; }
  if (!age || age < 1 || age > 120) { document.getElementById('err-age').textContent = 'Enter a valid age.'; valid = false; }
  if (!phone || !/^[6-9]\d{9}$/.test(phone)) { document.getElementById('err-phone').textContent = 'Enter a valid 10-digit mobile number.'; valid = false; }
  return valid;
}

function validateStep2() {
  document.getElementById('err-service').textContent = '';
  if (!selectedService) {
    document.getElementById('err-service').textContent = 'Please select a service.';
    return false;
  }
  return true;
}

function validateStep3() {
  let valid = true;
  const dateVal = document.getElementById('appt-date').value;
  const time    = document.getElementById('appt-time').value;
  const errDate = document.getElementById('err-date');
  const errTime = document.getElementById('err-time');

  errDate.textContent = '';
  errTime.textContent = '';

  if (!dateVal) {
    errDate.textContent = 'Please select a date.';
    valid = false;
  } else {
    const selected = new Date(dateVal + 'T00:00:00');
    const today    = new Date(); today.setHours(0, 0, 0, 0);
    const maxDate  = new Date(today); maxDate.setDate(today.getDate() + 90);

    if (selected < today) {
      errDate.textContent = 'Please select a future date.';
      valid = false;
    } else if (selected.getDay() === 0) {
      errDate.textContent = 'We are closed on Sundays. Please choose another day.';
      valid = false;
    } else if (selected > maxDate) {
      errDate.textContent = 'Appointments can only be booked up to 90 days in advance.';
      valid = false;
    }
  }

  if (!time) {
    errTime.textContent = 'Please select a time slot.';
    valid = false;
  } else if (dateVal) {
    const selected = new Date(dateVal + 'T00:00:00');
    const today    = new Date(); today.setHours(0, 0, 0, 0);
    if (selected.getTime() === today.getTime()) {
      // Parse slot time and compare with current time
      const [timePart, meridiem] = time.split(' ');
      let [hours, minutes] = timePart.split(':').map(Number);
      if (meridiem === 'PM' && hours !== 12) hours += 12;
      if (meridiem === 'AM' && hours === 12) hours = 0;
      const slotMinutes = hours * 60 + minutes;
      const nowMinutes  = new Date().getHours() * 60 + new Date().getMinutes();
      if (slotMinutes <= nowMinutes) {
        errTime.textContent = 'This time slot has already passed. Please choose a later slot.';
        valid = false;
      }
    }
  }
  return valid;
}

// ── Service Selection ──
function selectService(el) {
  document.querySelectorAll('.svc-opt').forEach(o => o.classList.remove('selected'));
  el.classList.add('selected');
  selectedService = el.dataset.value;
  document.getElementById('err-service').textContent = '';
}

// ── Summary Update ──
function updateSummary() {
  const fmt = (id) => document.getElementById(id).value.trim() || '—';
  const date = document.getElementById('appt-date').value;
  const formattedDate = date ? new Date(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : '—';

  document.getElementById('sum-name').textContent = fmt('name');
  document.getElementById('sum-phone').textContent = fmt('phone');
  document.getElementById('sum-service').textContent = selectedService || '—';
  document.getElementById('sum-date').textContent = formattedDate;
  document.getElementById('sum-time').textContent = document.getElementById('appt-time').value || '—';

  // Live update on change
  document.getElementById('appt-date').addEventListener('change', () => {
    const d = document.getElementById('appt-date').value;
    document.getElementById('sum-date').textContent = d ? new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  });
  document.getElementById('appt-time').addEventListener('change', () => {
    document.getElementById('sum-time').textContent = document.getElementById('appt-time').value || '—';
  });
}

// ── Form Submit ──
document.getElementById('appt-form').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!validateStep3()) return;

  const name        = document.getElementById('name').value.trim();
  const age         = document.getElementById('age').value.trim();
  const phone       = document.getElementById('phone').value.trim();
  const email       = document.getElementById('email').value.trim();
  const date        = document.getElementById('appt-date').value;
  const time        = document.getElementById('appt-time').value;
  const concern     = document.getElementById('concern').value.trim();
  const patientType = document.querySelector('input[name="patient-type"]:checked').value;
  const formattedDate = new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const submitBtn = document.querySelector('.btn-confirm');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Submitting...';

  const waMsg = `Hello Isha Dental Clinic! 👋\n\nI'd like to book an appointment.\n\n👤 Name: ${name}\n👤 Age: ${age}\n📱 Phone: ${phone}${email ? '\n📧 Email: ' + email : ''}\n🏥 Patient Type: ${patientType}\n🦷 Service: ${selectedService}\n📅 Date: ${formattedDate}\n🕐 Time: ${time}${concern ? '\n📝 Concern: ' + concern : ''}\n\nPlease confirm my appointment. Thank you!`;

  // Save to backend (non-blocking)
  fetch('http://localhost:3000/api/appointments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, age, phone, email, patient_type: patientType, service: selectedService, date, time, concern })
  }).catch(() => {});

  submitBtn.disabled = false;
  submitBtn.innerHTML = '<i class="fas fa-check-circle"></i> Confirm Appointment';

  // Show success screen
  document.querySelectorAll('.form-step').forEach(s => s.classList.add('hidden'));
  document.getElementById('form-step-success').classList.remove('hidden');
  document.querySelectorAll('.step').forEach(s => { s.classList.remove('active'); s.classList.add('done'); });
  document.querySelectorAll('.step-line').forEach(l => l.classList.add('done'));

  document.getElementById('confirm-phone').textContent = phone;
  document.getElementById('success-detail').innerHTML =
    `<strong style="color:#fff;">${name}</strong> &middot; ${patientType}<br/>
     <span style="color:var(--primary);">${selectedService}</span><br/>
     ${formattedDate} at ${time}
     ${concern ? '<br/><em style="font-size:0.82rem;">"' + concern + '"</em>' : ''}`;

  setTimeout(() => window.open('https://wa.me/918985060800?text=' + encodeURIComponent(waMsg), '_blank'), 1500);
  window.scrollTo({ top: document.querySelector('.appt-form-wrap').offsetTop - 100, behavior: 'smooth' });
});

// ── Reset ──
function resetForm() {
  selectedService = '';
  document.getElementById('appt-form').reset();
  document.querySelectorAll('.svc-opt').forEach(o => o.classList.remove('selected'));
  goStep(1);
}
