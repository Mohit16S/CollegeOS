const API = window.location.protocol.startsWith('http')
  ? `${window.location.origin}/api`
  : 'http://localhost:5001/api';
const ASSET_ROOT = API.replace('/api', '');
const state = {
  token: sessionStorage.getItem('smartcampus_token'),
  user: JSON.parse(sessionStorage.getItem('smartcampus_user') || 'null'),
  clubs: [],
  events: [],
  myEvents: [],
  dashboard: null
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function showLoader(show) {
  $('#loader').classList.toggle('hidden', !show);
}

function toast(message, type = 'info') {
  const el = $('#toast');
  el.textContent = message;
  el.style.borderColor = type === 'error' ? 'rgba(251,113,133,.55)' : 'rgba(57,167,255,.45)';
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

async function api(path, options = {}) {
  const headers = options.headers || {};
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.message || 'Request failed');
  return data;
}

function formDataToJson(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function authSave(payload) {
  state.token = payload.token;
  state.user = payload.user;
  sessionStorage.setItem('smartcampus_token', payload.token);
  sessionStorage.setItem('smartcampus_user', JSON.stringify(payload.user));
  updateAuthUI();
}

function logout() {
  sessionStorage.removeItem('smartcampus_token');
  sessionStorage.removeItem('smartcampus_user');
  state.token = null;
  state.user = null;
  updateAuthUI();
  showPage('landing');
  toast('Logged out successfully');
}

function isPrivileged() {
  return state.user && ['club_head', 'faculty', 'admin'].includes(state.user.role);
}

function updateAuthUI() {
  const signedIn = Boolean(state.token && state.user);
  $$('.auth-only').forEach((el) => el.classList.toggle('hidden', !signedIn));
  $$('.guest-only').forEach((el) => el.classList.toggle('hidden', signedIn));
  $('#sidebar').classList.toggle('hidden', !signedIn);
  if (signedIn) {
    $('#sideName').textContent = state.user.name;
    $('#sideRole').textContent = state.user.role.replace('_', ' ');
    $('#sideAvatar').textContent = state.user.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
  }
  $$('.privileged').forEach((el) => el.classList.toggle('hidden', !isPrivileged()));
  $$('.admin-faculty').forEach((el) => el.classList.toggle('hidden', !(state.user && ['admin', 'faculty'].includes(state.user.role))));
  $$('.admin-link').forEach((el) => el.classList.toggle('hidden', !(state.user && state.user.role === 'admin')));
}

function showPage(id) {
  if (!state.token && !['landing', 'login', 'signup'].includes(id)) {
    toast('Please login first', 'error');
    id = 'login';
  }
  $$('.page').forEach((page) => page.classList.toggle('active', page.id === id));
  $('#sidebar').classList.add('hidden');
  if (state.token) loadPageData(id);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function imageUrl(path) {
  return path ? `${ASSET_ROOT}${path}` : '';
}

async function bootstrap() {
  updateAuthUI();
  bindEvents();
  try {
    const health = await api('/health');
    $('#healthStatus').textContent = health.database === 'connected' ? 'API + MySQL Online' : 'API Online';
  } catch {
    $('#healthStatus').textContent = 'Backend offline';
  }
  if (state.token) {
    try {
      const { user } = await api('/auth/me');
      state.user = user;
      sessionStorage.setItem('smartcampus_user', JSON.stringify(user));
      updateAuthUI();
      await loadCoreData();
      await loadDashboard();
    } catch {
      logout();
    }
  }
}

function bindEvents() {
  document.body.addEventListener('click', async (event) => {
    const pageTarget = event.target.closest('[data-page]');
    if (pageTarget) {
      event.preventDefault();
      showPage(pageTarget.dataset.page);
    }
    const modalTarget = event.target.closest('[data-modal]');
    if (modalTarget) $(modalTarget.dataset.modal.startsWith('#') ? modalTarget.dataset.modal : `#${modalTarget.dataset.modal}`).classList.add('open');
    if (event.target.matches('[data-close]')) event.target.closest('.modal').classList.remove('open');
  });

  $('#menuBtn').addEventListener('click', () => $('#sidebar').classList.toggle('hidden'));
  $('#logoutBtn').addEventListener('click', logout);
  $('#themeToggle').addEventListener('click', () => {
    document.body.classList.toggle('light');
    $('#themeToggle').textContent = document.body.classList.contains('light') ? 'Dark' : 'Light';
  });
  $('#refreshEvents').addEventListener('click', loadEvents);
  $('#refreshMyEvents').addEventListener('click', loadMyEvents);
  $('#eventSearch').addEventListener('input', debounce(loadEvents, 350));
  $('#eventStatus').addEventListener('change', loadEvents);
  $('#memberClubSelect').addEventListener('change', loadMembers);

  $('#loginForm').addEventListener('submit', submitLogin);
  $('#signupForm').addEventListener('submit', submitSignup);
  $('#eventForm').addEventListener('submit', submitEvent);
  $('#clubForm').addEventListener('submit', submitClub);
  $('#attendanceForm').addEventListener('submit', submitAttendance);
  $('#certificateForm').addEventListener('submit', submitCertificate);
  $('#notificationForm').addEventListener('submit', submitNotification);
  $('#profileForm').addEventListener('submit', submitProfile);
  $('#userForm').addEventListener('submit', submitUser);
}

function debounce(fn, wait) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

async function submitLogin(event) {
  event.preventDefault();
  showLoader(true);
  try {
    const payload = await api('/auth/login', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    authSave(payload);
    await loadCoreData();
    await loadDashboard();
    showPage('dashboard');
    toast('Welcome back');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    showLoader(false);
  }
}

async function submitSignup(event) {
  event.preventDefault();
  showLoader(true);
  try {
    const payload = await api('/auth/signup', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    authSave(payload);
    await loadCoreData();
    showPage('dashboard');
    toast('Account created');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    showLoader(false);
  }
}

async function loadCoreData() {
  await Promise.all([loadClubs(), loadEvents()]);
  fillSelects();
}

async function loadPageData(id) {
  const loaders = {
    dashboard: loadDashboard,
    events: loadEvents,
    'my-events': loadMyEvents,
    clubs: async () => { await loadClubs(); await loadMembers(); },
    attendance: loadAttendance,
    certificates: loadCertificates,
    notifications: loadNotifications,
    users: loadUsers,
    profile: fillProfile
  };
  if (loaders[id]) loaders[id]();
}

async function loadDashboard() {
  try {
    const data = await api('/dashboard/stats');
    state.dashboard = data;
    $('#dashboardTitle').textContent = `${roleTitle()} Dashboard`;
    $('#dashboardSubtitle').textContent = dashboardSubtitle();
    renderStats(data.totals);
    renderCategoryChart(data.categories);
    renderTimeline(data.recentEvents);
    renderNotifications(data.notifications, '#dashNotifications');
    $('#landingEvents').textContent = data.totals.events;
    $('#landingClubs').textContent = data.totals.clubs;
    $('#landingCertificates').textContent = data.totals.certificates;
  } catch (error) {
    toast(error.message, 'error');
  }
}

function roleTitle() {
  if (!state.user) return 'Campus';
  return state.user.role.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

function dashboardSubtitle() {
  const map = {
    student: 'Track your clubs, registrations, attendance and certificates.',
    club_head: 'Manage events, members, registrations, attendance and certificates.',
    faculty: 'Coordinate approvals, club activity and student participation.',
    admin: 'Control users, clubs, events, notifications and platform analytics.'
  };
  return map[state.user?.role] || 'Your campus control room.';
}

function renderStats(totals) {
  const labels = [
    ['users', 'Users'],
    ['clubs', 'Clubs'],
    ['events', 'Events'],
    ['registrations', 'Registrations'],
    ['attendance', 'Attendance'],
    ['certificates', 'Certificates']
  ];
  $('#statsGrid').innerHTML = labels.map(([key, label]) => `<div class="stat-card"><strong>${totals[key] || 0}</strong><span>${label}</span></div>`).join('');
}

function renderCategoryChart(rows) {
  const max = Math.max(...rows.map((r) => Number(r.total)), 1);
  $('#categoryChart').innerHTML = rows.length ? rows.map((row) => `
    <div class="bar-row"><span>${row.category}</span><div class="bar-track"><div class="bar-fill" style="width:${(row.total / max) * 100}%"></div></div><strong>${row.total}</strong></div>
  `).join('') : '<p>No category data yet.</p>';
}

function renderTimeline(events) {
  $('#recentEvents').innerHTML = events.length ? events.map((event) => `
    <div class="timeline-item">
      <strong>${event.title}</strong>
      <p>${event.club_name} • ${formatDate(event.event_date)} • ${event.start_time}</p>
      <span class="badge">${event.status}</span>
    </div>
  `).join('') : '<p>No upcoming events yet.</p>';
}

async function loadEvents() {
  if (!state.token) return;
  try {
    const params = new URLSearchParams();
    if ($('#eventSearch')?.value) params.set('q', $('#eventSearch').value);
    if ($('#eventStatus')?.value) params.set('status', $('#eventStatus').value);
    state.events = await api(`/events?${params.toString()}`);
    renderEvents();
    fillSelects();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function renderEvents() {
  $('#eventsGrid').innerHTML = state.events.length ? state.events.map((event) => `
    <article class="event-card">
      <div class="event-image" style="${event.banner_url ? `background-image:url('${imageUrl(event.banner_url)}')` : ''}"></div>
      <div class="event-body">
        <span class="badge">${event.status}</span>
        <h3>${event.title}</h3>
        <p>${event.description}</p>
        <p><strong>${event.club_name}</strong> • ${event.venue}<br>${formatDate(event.event_date)} • ${event.start_time} - ${event.end_time}</p>
        <p>${event.approved_count || 0}/${event.max_participants} seats filled</p>
        <div class="actions">
          <button class="primary" onclick="registerEvent(${event.id})">Register</button>
          ${isPrivileged() ? `<button onclick="deleteEvent(${event.id})">Delete</button>` : ''}
          ${state.user?.role === 'admin' || state.user?.role === 'faculty' ? `<button onclick="approveEvent(${event.id}, 'approved')">Approve</button><button onclick="approveEvent(${event.id}, 'rejected')">Reject</button>` : ''}
        </div>
      </div>
    </article>
  `).join('') : '<p>No events found. Create a club first, then submit an event.</p>';
}

async function submitEvent(event) {
  event.preventDefault();
  showLoader(true);
  try {
    await api('/events', { method: 'POST', body: new FormData(event.target), headers: {} });
    event.target.reset();
    $('#eventModal').classList.remove('open');
    await loadEvents();
    toast('Event sent for approval');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    showLoader(false);
  }
}

async function registerEvent(id) {
  try {
    await api(`/events/${id}/register`, { method: 'POST', body: JSON.stringify({}) });
    await loadEvents();
    await loadMyEvents();
    showPage('my-events');
    toast('Registration saved in MySQL');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadMyEvents() {
  if (!state.token) return;
  try {
    state.myEvents = await api('/events/my/registrations');
    renderMyEvents();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function renderMyEvents() {
  const target = $('#myEventsGrid');
  if (!target) return;
  target.innerHTML = state.myEvents.length ? state.myEvents.map((event) => {
    const attended = Boolean(event.attendance_id);
    const certified = Boolean(event.certificate_id);
    return `
      <article class="my-event-card">
        <span class="badge">${event.registration_status}</span>
        <h3>${event.title}</h3>
        <p>${event.description}</p>
        <p><strong>${event.club_name}</strong> • ${event.venue}<br>${formatDate(event.event_date)} • ${event.start_time} - ${event.end_time}</p>
        <div class="status-strip">
          <div class="status-pill"><small>Registration</small><strong>${event.registration_status}</strong></div>
          <div class="status-pill"><small>Attendance</small><strong>${attended ? event.attendance_status : 'Not marked'}</strong></div>
          <div class="status-pill"><small>Certificate</small><strong>${certified ? 'Ready' : 'Pending'}</strong></div>
        </div>
        <div class="actions">
          <button class="primary" onclick="markMyEventAttendance(${event.event_id})" ${event.registration_status !== 'approved' ? 'disabled' : ''}>${attended ? 'Update Attendance' : 'Mark Attendance'}</button>
          <button onclick="generateMyCertificate(${event.event_id})" ${!attended ? 'disabled' : ''}>${certified ? 'Regenerate Link' : 'Generate Certificate'}</button>
          ${certified ? `<a class="glass-btn" href="${ASSET_ROOT}${event.pdf_url}" target="_blank">Preview PDF</a><a class="primary" href="${ASSET_ROOT}${event.pdf_url}" download>Download</a>` : ''}
        </div>
      </article>
    `;
  }).join('') : `
    <div class="glass-card">
      <h3>No registered events yet</h3>
      <p>Open the Events page and register for any approved event. It will appear here with attendance and certificate actions.</p>
      <button class="primary" data-page="events">Browse Events</button>
    </div>
  `;
}

async function markMyEventAttendance(eventId) {
  try {
    await api('/attendance', { method: 'POST', body: JSON.stringify({ event_id: eventId, method: 'qr', status: 'present' }) });
    await Promise.all([loadMyEvents(), loadAttendance()]);
    toast('Attendance marked and stored in MySQL');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function generateMyCertificate(eventId) {
  try {
    const cert = await api('/certificates/generate', { method: 'POST', body: JSON.stringify({ event_id: eventId }) });
    await Promise.all([loadMyEvents(), loadCertificates()]);
    toast(cert.pdf_url ? 'Certificate generated. Download is ready.' : 'Certificate ready');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function approveEvent(id, status) {
  try {
    await api(`/events/${id}/approve`, { method: 'POST', body: JSON.stringify({ status, remarks: `Marked ${status} from dashboard` }) });
    await loadEvents();
    toast(`Event ${status}`);
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function deleteEvent(id) {
  if (!confirm('Delete this event from MySQL?')) return;
  try {
    await api(`/events/${id}`, { method: 'DELETE' });
    await loadEvents();
    toast('Event deleted');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadClubs() {
  if (!state.token) return;
  try {
    state.clubs = await api('/clubs');
    renderClubs();
    fillSelects();
  } catch (error) {
    toast(error.message, 'error');
  }
}

function renderClubs() {
  $('#clubsGrid').innerHTML = state.clubs.length ? state.clubs.map((club) => `
    <article class="club-card">
      <div class="club-logo" style="${club.logo_url ? `background-image:url('${imageUrl(club.logo_url)}')` : ''}"></div>
      <div class="club-body">
        <span class="badge">${club.status}</span>
        <h3>${club.name}</h3>
        <p>${club.description}</p>
        <p>${club.member_count || 0} members • ${club.event_count || 0} events<br>Faculty: ${club.faculty_name || 'Not assigned'}</p>
        <div class="actions">
          <button class="primary" onclick="joinClub(${club.id})">Join</button>
          ${state.user?.role === 'admin' ? `<button onclick="deleteClub(${club.id})">Delete</button>` : ''}
        </div>
      </div>
    </article>
  `).join('') : '<p>No clubs yet. Admins and faculty can create the first one.</p>';
}

async function submitClub(event) {
  event.preventDefault();
  showLoader(true);
  try {
    await api('/clubs', { method: 'POST', body: new FormData(event.target), headers: {} });
    event.target.reset();
    $('#clubModal').classList.remove('open');
    await loadClubs();
    toast('Club created');
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    showLoader(false);
  }
}

async function joinClub(id) {
  try {
    await api(`/clubs/${id}/join`, { method: 'POST', body: JSON.stringify({}) });
    toast('Club request saved');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function deleteClub(id) {
  if (!confirm('Delete this club and related rows?')) return;
  try {
    await api(`/clubs/${id}`, { method: 'DELETE' });
    await loadClubs();
    toast('Club deleted');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadMembers() {
  const clubId = $('#memberClubSelect')?.value || state.clubs[0]?.id;
  if (!clubId || !isPrivileged()) return;
  try {
    const rows = await api(`/clubs/${clubId}/members`);
    $('#membersTable').innerHTML = rows.map((member) => `
      <tr>
        <td>${member.name}</td><td>${member.email}</td><td>${member.status}</td><td>${member.member_role}</td>
        <td><button class="small" onclick="updateMember(${clubId}, ${member.id}, 'approved')">Approve</button><button class="small" onclick="updateMember(${clubId}, ${member.id}, 'rejected')">Reject</button></td>
      </tr>
    `).join('');
  } catch (error) {
    $('#membersTable').innerHTML = `<tr><td colspan="5">${error.message}</td></tr>`;
  }
}

async function updateMember(clubId, memberId, status) {
  try {
    await api(`/clubs/${clubId}/members/${memberId}`, { method: 'PUT', body: JSON.stringify({ status }) });
    await loadMembers();
    toast('Member updated');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadAttendance() {
  try {
    const rows = await api('/attendance');
    $('#attendanceCount').textContent = `${rows.length} records`;
    $('#attendanceTable').innerHTML = rows.map((row) => `
      <tr><td>${row.student_name}</td><td>${row.event_title}</td><td>${row.club_name}</td><td>${row.method}</td><td>${row.status}</td><td>${formatDate(row.marked_at)}</td></tr>
    `).join('');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitAttendance(event) {
  event.preventDefault();
  try {
    await api('/attendance', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    await loadAttendance();
    toast('Attendance stored');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadCertificates() {
  try {
    const rows = await api('/certificates');
    $('#certificatesGrid').innerHTML = rows.length ? rows.map((cert) => `
      <article class="certificate-card">
        <span class="badge">${cert.certificate_code}</span>
        <h3>${cert.student_name}</h3>
        <p>${cert.event_name}<br>${cert.club_name}<br>Issued ${formatDate(cert.issued_at)}</p>
        <div class="actions">
          <a class="glass-btn" href="${ASSET_ROOT}${cert.pdf_url}" target="_blank">Preview</a>
          <a class="primary" href="${ASSET_ROOT}${cert.pdf_url}" download>Download</a>
          <a class="glass-btn" href="${cert.verification_url}" target="_blank">Verify</a>
        </div>
      </article>
    `).join('') : '<p>No certificates generated yet.</p>';
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitCertificate(event) {
  event.preventDefault();
  try {
    await api('/certificates/generate', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    await loadCertificates();
    toast('Certificate PDF generated');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadNotifications() {
  try {
    const rows = await api('/notifications');
    renderNotifications(rows, '#notificationsList');
  } catch (error) {
    toast(error.message, 'error');
  }
}

function renderNotifications(rows, target) {
  $(target).innerHTML = rows.length ? rows.map((row) => `
    <div class="notification">
      <span class="badge">${row.type || 'info'}</span>
      <h3>${row.title}</h3>
      <p>${row.message}</p>
      <small>${formatDate(row.created_at)}</small>
    </div>
  `).join('') : '<p>No notifications yet.</p>';
}

async function submitNotification(event) {
  event.preventDefault();
  try {
    await api('/notifications', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    event.target.reset();
    await loadNotifications();
    toast('Notification sent');
  } catch (error) {
    toast(error.message, 'error');
  }
}

function fillProfile() {
  if (!state.user) return;
  const form = $('#profileForm');
  ['name', 'department', 'year', 'phone', 'bio'].forEach((key) => {
    form.elements[key].value = state.user[key] || '';
  });
}

async function submitProfile(event) {
  event.preventDefault();
  try {
    const user = await api('/users/me', { method: 'PUT', body: new FormData(event.target), headers: {} });
    state.user = user;
    sessionStorage.setItem('smartcampus_user', JSON.stringify(user));
    updateAuthUI();
    toast('Profile updated');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function loadUsers() {
  if (state.user?.role !== 'admin') return;
  try {
    const rows = await api('/users');
    $('#usersTable').innerHTML = rows.map((user) => `
      <tr><td>${user.id}</td><td>${user.name}</td><td>${user.email}</td><td>${user.role}</td><td>${user.department || ''}</td><td><button class="small" onclick="deleteUser(${user.id})">Delete</button></td></tr>
    `).join('');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function submitUser(event) {
  event.preventDefault();
  try {
    await api('/users', { method: 'POST', body: JSON.stringify(formDataToJson(event.target)) });
    event.target.reset();
    await loadUsers();
    toast('User created with default password password123');
  } catch (error) {
    toast(error.message, 'error');
  }
}

async function deleteUser(id) {
  if (!confirm('Delete this user from MySQL?')) return;
  try {
    await api(`/users/${id}`, { method: 'DELETE' });
    await loadUsers();
    toast('User deleted');
  } catch (error) {
    toast(error.message, 'error');
  }
}

function fillSelects() {
  const clubOptions = state.clubs.map((club) => `<option value="${club.id}">${club.name}</option>`).join('');
  ['eventClubSelect', 'memberClubSelect'].forEach((id) => {
    const el = $(`#${id}`);
    if (el) el.innerHTML = clubOptions;
  });
  const eventOptions = state.events.map((event) => `<option value="${event.id}">${event.title}</option>`).join('');
  ['attendanceEvent', 'certificateEvent'].forEach((id) => {
    const el = $(`#${id}`);
    if (el) el.innerHTML = eventOptions;
  });
}

function formatDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

window.registerEvent = registerEvent;
window.markMyEventAttendance = markMyEventAttendance;
window.generateMyCertificate = generateMyCertificate;
window.approveEvent = approveEvent;
window.deleteEvent = deleteEvent;
window.joinClub = joinClub;
window.deleteClub = deleteClub;
window.updateMember = updateMember;
window.deleteUser = deleteUser;

bootstrap();
