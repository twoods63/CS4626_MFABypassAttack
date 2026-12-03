/*
 * OwlTech Auth — MFA Fatigue Security Lab
 * ----------------------------------------
 * All of the demo's behavior lives in this file. Nothing here communicates with a
 * server or handles legitimate credentials: every "sign-in", "push prompt" and
 * "approval" is simulated in the browser so the attack and its defenses
 * can be shown safely in a classroom.
 *
 * The file is organized in sections:
 *   1. Helpers, state and scenario text
 *   2. Event log
 *   3. Screen updates
 *   4. Simulation actions (send, approve, deny, reset, switch scenario)
 *   5. Wiring buttons, menus and keyboard shortcuts
 */

// ── 1. Helpers, state and scenario text ─────────────────────────────────────

// Short helper: look up an element by its ID.
const $ = id => document.getElementById(id);

// The three scenarios, in the order the ◀ / ▶ buttons step through them.
const MODES = ['vulnerable', 'matching', 'limited'];

// Everything the simulation needs to remember. Changing a value here and then
// calling update() is how the screen is kept in sync.
const state = {
  mode: 'vulnerable', // which scenario is showing
  sent: 0,            // prompts that reached the phone
  denied: 0,          // prompts the user denied
  blocked: 0,         // prompts stopped by rate limiting (scenario 03)
  pending: false,     // is a prompt waiting on the phone currently?
  approved: false,    // has the simulated attacker been let in?
  attempts: [],       // timestamps of recent prompts, used for rate limiting
  code: null,         // the two-digit number for number matching (scenario 02)
  logs: []            // event log entries, newest first
};

// Text for each scenario: titles, the path shown in the path bar, the
// toolbar button label, the status bar hint and the teaching note shown in
// the ℹ About dialog.
const config = {
  vulnerable: {
    kicker: 'SCENARIO 01',
    path: '/owltech/auth/scenario-01-vulnerable-mfa',
    title: 'Push fatigue: no safeguards',
    desc: 'The simulated attacker repeatedly triggers login prompts. A user may eventually approve one just to stop the interruptions.',
    status: 'UNPROTECTED',
    action: '+ Send MFA prompt',
    help: 'Send an individual push notification. Approve it to demonstrate how an unexpected request can grant a simulated session.',
    learningTitle: 'What to point out',
    learning: 'In push-based MFA, repeated prompts can create alert fatigue. If a user approves an unexpected request, an attacker may gain access. This demo models that risk; it does not perform real authentication.'
  },
  matching: {
    kicker: 'SCENARIO 02',
    path: '/owltech/auth/scenario-02-number-matching',
    title: 'Number matching: verify the sign-in',
    desc: 'The login screen displays a number. The user must enter that exact number on the phone before approval can succeed.',
    status: 'NUMBER MATCHING',
    action: '+ Send prompt burst ×5',
    help: 'Send five simulated prompts, then enter the number shown on the login portal to approve the sign-in.',
    learningTitle: 'Why number matching helps',
    learning: 'Number matching binds the approval to the specific sign-in attempt. A user cannot simply tap “Approve” without seeing and entering the number displayed by the sign-in flow. It reduces accidental approvals, but does not replace user awareness or other controls.'
  },
  limited: {
    kicker: 'SCENARIO 03',
    path: '/owltech/auth/scenario-03-rate-limiting',
    title: 'Rate limiting: stop prompt floods',
    desc: 'The demo allows up to three prompts in a rolling 30-second window. Further requests are blocked until the window clears.',
    status: 'RATE LIMITING',
    action: '+ Send prompt burst ×5',
    help: 'Send five requests at once. The first three are allowed and the remaining requests are blocked by the 30-second limit.',
    learningTitle: 'Why rate limiting helps',
    learning: 'Rate limiting restricts how frequently authentication prompts can be generated. It reduces the volume of nuisance notifications and can slow abuse. Production systems should also use risk-based detection, alerting, and sensible recovery controls.'
  }
};

// Rate limiting rule for scenario 03: at most 3 prompts per 30 seconds.
const RATE_LIMIT = 3;
const RATE_WINDOW_MS = 30000;

// ── 2. Event log ────────────────────────────────────────────────────────────

// Each log entry has a type that picks its icon and "Type" column text,
// the same way the file manager picks an icon per file type.
const KIND = {
  warn: ['⚠', 'MFA prompt'],
  bad:  ['✖', 'Security event'],
  ok:   ['✔', 'Approval'],
  '':   ['ℹ', 'System']
};

// Escape text before putting it into HTML, so a message can never be read
// as markup.
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// Add an entry to the top of the log and redraw it.
//   message: what happened
//   type:    'warn', 'bad', 'ok' or '' (see KIND above)
//   result:  short outcome for the Result column (Pending, Denied, ...)
function log(message, type = '', result = '—') {
  const now = new Date().toLocaleTimeString([], {hour: '2-digit', minute: '2-digit', second: '2-digit'});
  state.logs.unshift({now, message, type, result});
  renderLog();
}

// Draw the log as table rows (Time | Event | Type | Result) and update the
// event count in the status bar.
function renderLog() {
  const el = $('event-log');
  if (state.logs.length === 0) {
    el.innerHTML = '<div class="empty">(no events)</div>';
  } else {
    el.innerHTML = state.logs.map(x => {
      const [icon, kind] = KIND[x.type];
      return `<div class="row">` +
        `<span class="time">${x.now}</span>` +
        `<span class="name ${x.type ? '' : 'info'}"><span class="${x.type}">${icon}</span>${esc(x.message)}</span>` +
        `<span>${kind}</span>` +
        `<span class="${x.type}">${esc(x.result)}</span>` +
        `</div>`;
    }).join('');
  }
  const n = state.logs.length;
  $('event-count').textContent = `${n} event${n === 1 ? '' : 's'}`;
}

// ── 3. Screen updates ───────────────────────────────────────────────────────

// Copy the current state onto the screen: sidebar counters, session status,
// which buttons are enabled, and the caption under the phone.
function update() {
  $('sent-count').textContent = state.sent;
  $('denied-count').textContent = state.denied;
  $('blocked-count').textContent = state.blocked;

  $('session-status').textContent = state.approved ? 'GRANTED' : 'PENDING';
  $('session-status').style.color = state.approved ? 'var(--green)' : 'var(--amber)';

  // Approve / Deny only make sense while a prompt is waiting.
  const noPrompt = !state.pending || state.approved;
  ['approve-btn', 'deny-btn', 'tb-approve', 'tb-deny'].forEach(id => $(id).disabled = noPrompt);

  // Once a session is granted, the scenario is over until it is reset.
  $('scenario-action-btn').disabled = state.approved;

  $('phone-caption').textContent = state.pending ? '1 request waiting for user action'
    : state.approved ? 'Simulated session approved'
    : 'No pending request';

  // Grey out ◀ on the first scenario and ▶ on the last.
  const i = MODES.indexOf(state.mode);
  $('back-btn').disabled = i === 0;
  $('fwd-btn').disabled = i === MODES.length - 1;
}

// Put the portal and the phone back into their "nothing waiting" state.
function clearPending() {
  state.pending = false;
  $('phone-title').textContent = 'No pending request';
  $('phone-copy').textContent = 'There are no sign-in requests waiting.';
  $('portal-message').textContent = 'No verification request is currently waiting.';
  $('match-code-wrap').hidden = true;
  $('phone-code-wrap').hidden = true;
  $('number-entry').value = '';
}

// ── 4. Simulation actions ───────────────────────────────────────────────────

// The "attacker" sends one MFA push prompt to the user's phone.
function sendPrompt() {
  if (state.approved) return;

  // Scenario 03: forget prompts older than the window, then block this one
  // if the limit has already been reached.
  if (state.mode === 'limited') {
    const now = Date.now();
    state.attempts = state.attempts.filter(t => now - t < RATE_WINDOW_MS);
    if (state.attempts.length >= RATE_LIMIT) {
      state.blocked++;
      log('Request blocked: 3 prompts already sent in the last 30 seconds.', 'bad', 'Blocked');
      update();
      return;
    }
    state.attempts.push(now);
  }

  // The prompt gets through: count it and pick a new two-digit number (10–99).
  state.sent++;
  state.pending = true;
  state.code = String(Math.floor(10 + Math.random() * 90));

  $('phone-title').textContent = 'Sign-in request';
  $('phone-copy').textContent = 'Are you trying to sign in to OwlTech Secure Workspace?';
  $('portal-message').textContent = 'A sign-in request is waiting for approval on your registered device.';

  if (state.mode === 'matching') {
    // Scenario 02: show the number on the login screen and ask for it on the phone.
    $('match-code-wrap').hidden = false;
    $('match-code').textContent = state.code;
    $('phone-code-wrap').hidden = false;
    $('number-feedback').textContent = '';
    $('phone-hint').textContent = 'Enter the number from the login screen to approve.';
  } else {
    $('match-code-wrap').hidden = true;
    $('phone-code-wrap').hidden = true;
    $('phone-hint').textContent = 'Only approve sign-ins you initiated.';
  }

  log(`MFA push prompt #${state.sent} sent to the simulated device.`, 'warn', 'Pending');
  update();
}

// The toolbar's main button: one prompt in scenario 01, a burst of five in
// the other two (to show the flood being matched or rate limited).
function runScenarioAction() {
  if (state.mode === 'vulnerable') {
    sendPrompt();
    return;
  }
  for (let i = 0; i < 5; i++) sendPrompt();
}

// The user taps Approve on the phone.
function approve() {
  if (!state.pending || state.approved) return;

  // Scenario 02: approval only works if the typed number matches.
  if (state.mode === 'matching') {
    const entered = $('number-entry').value.trim();
    if (entered !== state.code) {
      $('number-feedback').textContent = 'Number does not match. Approval denied.';
      log('Approval rejected: number did not match.', 'bad', 'Rejected');
      return;
    }
  }

  // The (simulated) attacker is now signed in.
  state.approved = true;
  state.pending = false;
  $('phone-title').textContent = 'Sign-in approved';
  $('phone-copy').textContent = 'The simulated sign-in was approved.';
  $('portal-message').textContent = 'Verification successful. Simulated session granted.';
  $('phone-hint').textContent = 'This is a simulated success state.';
  log('User approved the prompt. Simulated session granted.', 'ok', 'Granted');
  update();
}

// The user taps Deny on the phone.
function deny() {
  if (!state.pending) return;
  state.denied++;
  state.pending = false;
  $('phone-title').textContent = 'Request denied';
  $('phone-copy').textContent = 'You denied this sign-in request.';
  $('portal-message').textContent = 'Verification denied by the user.';
  $('phone-hint').textContent = 'If this was unexpected, report it to your IT/security team.';
  log('User denied the MFA request.', 'bad', 'Denied');
  update();
}

// Start the current scenario over: zero the counters, empty the log and
// reset the portal and phone.
function reset() {
  state.sent = 0;
  state.denied = 0;
  state.blocked = 0;
  state.pending = false;
  state.approved = false;
  state.attempts = [];
  state.code = null;
  state.logs = [];
  clearPending();
  $('phone-title').textContent = 'Sign-in request';
  $('phone-copy').textContent = 'Are you trying to sign in?';
  $('portal-message').textContent = 'A sign-in request is waiting for approval on your registered device.';
  log('Scenario reset. Ready for a new demonstration.');
  update();
}

// Switch to another scenario: highlight it in the Quick Access tree, fill in
// its text everywhere on the page, then reset.
function setMode(mode) {
  state.mode = mode;
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.mode === mode));

  const c = config[mode];
  $('scenario-kicker').textContent = c.kicker;
  $('scenario-title').textContent = c.title;
  $('scenario-desc').textContent = c.desc;
  $('scenario-path').value = c.path;
  $('protection-status').textContent = c.status;
  $('protection-status').style.color = mode === 'vulnerable' ? 'var(--red)' : 'var(--green)';
  $('control-help').textContent = '  ' + c.help;
  $('learning-title').textContent = c.learningTitle;
  $('learning-copy').textContent = c.learning;
  $('scenario-action-btn').textContent = c.action;

  reset();
}

// Move to the previous (-1) or next (+1) scenario, if there is one.
const step = d => {
  const i = MODES.indexOf(state.mode) + d;
  if (MODES[i]) setMode(MODES[i]);
};

// Empty the event log without resetting the scenario.
const clearLog = () => {
  state.logs = [];
  renderLog();
};

// Show or hide the ℹ About dialog with the teaching note.
const about = show => $('about-dialog').hidden = !show;

// ── 5. Wiring ───────────────────────────────────────────────────────────────

// Quick Access tree: clicking a scenario switches to it.
document.querySelectorAll('.tab').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

// Toolbar, path bar and phone buttons. Approve and Deny exist both on the
// phone and on the toolbar, so each has two buttons wired to it.
$('scenario-action-btn').addEventListener('click', runScenarioAction);
$('go-btn').addEventListener('click', runScenarioAction);
$('approve-btn').addEventListener('click', approve);
$('tb-approve').addEventListener('click', approve);
$('deny-btn').addEventListener('click', deny);
$('tb-deny').addEventListener('click', deny);
$('reset-btn').addEventListener('click', reset);
$('clear-log').addEventListener('click', clearLog);
$('back-btn').addEventListener('click', () => step(-1));
$('fwd-btn').addEventListener('click', () => step(1));

// About dialog: open from the toolbar, close with OK or by clicking outside it.
$('about-btn').addEventListener('click', () => about(true));
$('about-ok').addEventListener('click', () => about(false));
$('about-dialog').addEventListener('click', e => { if (e.target.id === 'about-dialog') about(false); });

// Menu bar: click a title to open its menu; while one is open, hovering
// another title switches to it (similar to a desktop app). Clicking anywhere else
// closes it.
const menus = [...document.querySelectorAll('.menu')];
const closeMenus = () => menus.forEach(m => m.classList.remove('open'));
menus.forEach(m => {
  m.querySelector('.menu-title').addEventListener('click', e => {
    e.stopPropagation();
    const wasOpen = m.classList.contains('open');
    closeMenus();
    if (!wasOpen) m.classList.add('open');
  });
  m.addEventListener('mouseenter', () => {
    if (menus.some(x => x.classList.contains('open'))) {
      closeMenus();
      m.classList.add('open');
    }
  });
});
document.addEventListener('click', closeMenus);

// Each menu item has a data-cmd attribute naming what it does. "mode-..."
// items switch scenario; the rest are looked up here.
const CMDS = {
  send: runScenarioAction,
  reset,
  clear: clearLog,
  approve,
  deny,
  back: () => step(-1),
  forward: () => step(1)
};
document.querySelectorAll('.menu-items button').forEach(b => b.addEventListener('click', () => {
  const cmd = b.dataset.cmd;
  if (cmd.startsWith('mode-')) setMode(cmd.slice(5));
  else CMDS[cmd]();
  closeMenus();
}));

// Keyboard shortcuts, like the file manager's global key handler:
//   ⌘/Ctrl+N  send prompt        ⌘/Ctrl+Enter  approve
//   F5        reset              Backspace/Delete  deny
//   Alt+←/→   previous/next scenario
//   Escape    close menus and the About dialog
//   Enter in the number box approves.
document.addEventListener('keydown', e => {
  const typing = e.target.tagName === 'INPUT' && !e.target.readOnly;
  const mod = e.metaKey || e.ctrlKey;
  if (e.key === 'Escape') { closeMenus(); about(false); }
  else if (mod && e.key === 'Enter') { e.preventDefault(); approve(); }
  else if (mod && e.key.toLowerCase() === 'n') { e.preventDefault(); runScenarioAction(); }
  else if (e.key === 'F5') { e.preventDefault(); reset(); }
  else if (e.altKey && e.key === 'ArrowLeft') step(-1);
  else if (e.altKey && e.key === 'ArrowRight') step(1);
  else if (!typing && (e.key === 'Backspace' || e.key === 'Delete')) deny();
  else if (typing && e.key === 'Enter') approve();
});

// Start on scenario 01 when the page loads.
setMode('vulnerable');
