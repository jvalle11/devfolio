// Interface drawings used on the panels: the example project, the connected tools,
// the scanned card and the boot screen.
import { paint } from './kit.js';

const FONT = '"Host Grotesk", system-ui, sans-serif', MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
const INK = '#161716', DIM = '#7b7d79', RULE = '#dcdbd5', PAPER = '#fbfaf7', ACC = '#ff4a1c', OK = '#1f8a5b';

const text = (g, s, x, y, size, { w = 500, c = INK, a = 'left', f = FONT } = {}) => { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = a; g.textBaseline = 'middle'; g.fillText(s, x, y); };
// Canvas roundRect only arrived in Safari 16.
const round = (g, x, y, w, h, r) => { r = Math.min(r, w / 2, h / 2); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
const card = (g, x, y, w, h, r = 14, fill = '#fff', stroke = RULE) => { g.beginPath(); round(g, x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); } };
const tick = (g, x, y, c = OK, r = 20) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = c; g.fill(); g.beginPath(); g.moveTo(x - r * .42, y); g.lineTo(x - r * .08, y + r * .34); g.lineTo(x + r * .46, y - r * .34); g.strokeStyle = '#fff'; g.lineWidth = r * .22; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const arrow = (g, x1, y1, x2, y2, c = INK, dash = []) => { g.strokeStyle = c; g.lineWidth = 4; g.setLineDash(dash); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); const a = Math.atan2(y2 - y1, x2 - x1); g.fillStyle = c; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 - 18 * Math.cos(a - .45), y2 - 18 * Math.sin(a - .45)); g.lineTo(x2 - 18 * Math.cos(a + .45), y2 - 18 * Math.sin(a + .45)); g.fill(); };

const windowed = (title, draw) => paint(1280, 800, (g, W, H) => {
  g.fillStyle = PAPER; g.fillRect(0, 0, W, H);
  g.fillStyle = '#efeee9'; g.fillRect(0, 0, W, 84); g.fillStyle = RULE; g.fillRect(0, 84, W, 3);
  text(g, title, 48, 44, 36, { w: 640 }); text(g, 'Sample project', W - 48, 44, 28, { c: DIM, a: 'right' });
  draw(g, W, H);
});

// One example project, followed through all six stages.
export const stages = [
  () => windowed('Discovery', (g) => {
    text(g, 'How it works today', 48, 150, 30, { c: DIM });
    const box = (x, y, w, s, hot) => { card(g, x, y, w, 110, 16, hot ? '#ffe9e2' : '#fff', hot ? ACC : RULE); text(g, s, x + w / 2, y + 56, 34, { a: 'center', w: 560 }); };
    box(48, 200, 250, 'Shared inbox'); arrow(g, 304, 255, 366, 255); box(372, 200, 250, 'Read each one'); arrow(g, 628, 255, 690, 255);
    box(696, 200, 250, 'Copy to CRM', true); arrow(g, 952, 255, 1014, 255); box(1020, 200, 212, 'Reply');
    arrow(g, 821, 400, 821, 322, ACC); text(g, 'Slowest step, and where details get lost', 821, 432, 32, { a: 'center', c: ACC, w: 600 });
    [['Who', 'Support lead, two agents'], ['Tools', 'Email, CRM, help desk'], ['Limits', 'A person must approve every reply']].forEach(([a, b], i) => { const y = 540 + i * 76; text(g, a, 48, y, 32, { w: 640 }); text(g, b, 220, y, 32, { c: '#444' }); g.fillStyle = RULE; g.fillRect(48, y + 36, 1184, 2); });
  }),
  () => windowed('Requirements', (g) => {
    ['Sort each email by type and urgency', 'Draft a reply for a person to approve', 'Save the contact and history to the CRM', 'Hand over to a person when unsure', 'Keep a record of every decision'].forEach((s, i) => {
      const y = 170 + i * 122; card(g, 48, y - 48, 1184, 100, 16);
      card(g, 78, y - 20, 44, 44, 10, INK, null); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(88, y + 3); g.lineTo(97, y + 12); g.lineTo(113, y - 8); g.stroke();
      text(g, s, 152, y + 3, 36, { w: 540 }); text(g, i < 4 ? 'Must have' : 'Should have', 1200, y + 3, 28, { a: 'right', c: i < 4 ? ACC : DIM });
    });
  }),
  () => paint(1280, 800, (g, W, H) => {
    g.fillStyle = '#141615'; g.fillRect(0, 0, W, H); g.fillStyle = '#1f2221'; g.fillRect(0, 0, W, 84);
    text(g, 'Development', 48, 44, 36, { w: 640, c: '#f3f1ec' }); text(g, 'triage.py', W - 48, 44, 28, { c: '#9a9d98', a: 'right', f: MONO });
    const K = '#ff8f6b', S = '#9fd6b4', F = '#a9c7ff', N = '#eceae4', C = '#777b76';
    [[['def ', K], ['handle', F], ['(email):', N]],
      [['    ticket = ', N], ['classify', F], ['(email)', N]],
      [['    ', N], ['crm.save', F], ['(ticket.contact, ticket.history)', N]],
      [],
      [['    if ', K], ['ticket.confidence < ', N], ['0.8', S], [':', N]],
      [['        return ', K], ['assign_to_person', F], ['(ticket)', N]],
      [],
      [['    reply = ', N], ['draft_reply', F], ['(ticket)', N]],
      [['    return ', K], ['request_approval', F], ['(reply)', N]],
    ].forEach((line, i) => { const y = 142 + i * 70; text(g, String(i + 1), 76, y, 28, { c: C, a: 'right', f: MONO }); let x = 112; for (const [s, c] of line) { text(g, s, x, y, 36, { c, f: MONO, w: 500 }); x += g.measureText(s).width; } });
  }),
  () => windowed('Testing', (g) => {
    ['Sorts refund, billing and bug emails', 'Low confidence goes to a person', 'CRM is down: email is kept and retried', 'Empty or forwarded email', 'New agent can sign in and approve'].forEach((s, i) => {
      const y = 170 + i * 122; tick(g, 80, y, OK, 24); text(g, s, 132, y, 38, { w: 540 }); text(g, 'Pass', 1232, y, 32, { a: 'right', c: OK, w: 600 }); g.fillStyle = RULE; g.fillRect(48, y + 60, 1184, 2);
    });
  }),
  () => windowed('Rollout', (g) => {
    [['Pilot group', 'Guide and walkthrough sent', 1], ['Support team', 'Access, roles and training', 1], ['Everyone', 'Starts after pilot feedback', 0]].forEach(([a, b, on], i) => {
      const y = 130 + i * 158; card(g, 48, y, 1184, 134, 20); text(g, a, 84, y + 48, 40, { w: 620 }); text(g, b, 84, y + 94, 30, { c: DIM });
      card(g, 1080, y + 38, 112, 60, 30, on ? ACC : '#cfcec8', null); g.fillStyle = '#fff'; g.beginPath(); g.arc(on ? 1162 : 1110, y + 68, 23, 0, 7); g.fill();
    });
    text(g, 'Questions go to a named owner', 48, 668, 36, { w: 600 }); text(g, 'Support route and rollback steps are written down.', 48, 718, 30, { c: DIM });
  }),
  () => windowed('Maintenance', (g) => {
    [['Watch', 'Replies people had to rewrite', 'Weekly check'], ['Found', 'A new kind of request: address changes', 'From feedback'], ['Fix', 'Add the new type and its test', 'Shipped'], ['Next', 'Review what is still done by hand', 'Planned']].forEach(([a, b, c], i) => {
      const y = 190 + i * 146; g.fillStyle = i < 3 ? ACC : '#cfcec8'; g.beginPath(); g.arc(78, y, 16, 0, 7); g.fill(); if (i < 3) { g.fillStyle = RULE; g.fillRect(76, y + 26, 4, 94); }
      text(g, a, 126, y - 20, 30, { c: DIM }); text(g, b, 126, y + 22, 38, { w: 580 }); text(g, c, 1232, y, 30, { a: 'right', c: DIM });
    });
  }),
];

// Faces for the connected tools, 512 square.
const tile = (draw, bg = PAPER) => paint(512, 512, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 512); draw(g); });
const bar = (g, x, y, w, c = '#d3d2cc', h = 26) => { g.fillStyle = c; g.beginPath(); round(g, x, y, w, h, h / 2); g.fill(); };
export const tools = {
  form: () => tile((g) => { for (let i = 0; i < 3; i++) { bar(g, 56, 60 + i * 104, 130 + i * 30, '#8f908b', 18); card(g, 56, 90 + i * 104, 400, 54, 10, '#fff', '#c6c5bf'); } card(g, 56, 390, 190, 72, 36, ACC, null); }),
  hub: () => tile((g) => { g.strokeStyle = '#fff'; g.lineWidth = 16; const p = [[256, 256], [256, 96], [400, 340], [112, 340]]; p.slice(1).forEach(([x, y]) => { g.beginPath(); g.moveTo(256, 256); g.lineTo(x, y); g.stroke(); }); p.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, i ? 40 : 66, 0, 7); g.fillStyle = i ? '#fff' : ACC; g.fill(); }); }, '#161716'),
  crm: () => tile((g) => { g.fillStyle = INK; g.beginPath(); g.arc(150, 160, 74, 0, 7); g.fill(); bar(g, 256, 112, 190, INK, 34); bar(g, 256, 172, 130); [280, 340, 400].forEach((y, i) => bar(g, 76, y, 360 - i * 60)); }),
  calendar: () => tile((g) => { g.fillStyle = INK; g.fillRect(0, 0, 512, 104); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) card(g, 44 + c * 88, 140 + r * 88, 72, 72, 10, r === 1 && c === 3 ? ACC : '#e6e5df', null); }),
  email: () => tile((g) => { card(g, 60, 120, 392, 272, 22, '#fff', INK); g.lineWidth = 14; g.strokeStyle = INK; g.beginPath(); g.moveTo(70, 140); g.lineTo(256, 280); g.lineTo(442, 140); g.stroke(); }),
  invoice: () => tile((g) => { bar(g, 60, 64, 200, INK, 38); [160, 220, 280].forEach((y) => { bar(g, 60, y, 230); bar(g, 380, y, 72); }); g.fillStyle = INK; g.fillRect(60, 350, 392, 6); bar(g, 60, 390, 120, INK, 34); bar(g, 332, 390, 120, ACC, 34); }),
  chat: () => tile((g) => { card(g, 52, 76, 300, 124, 40, '#dddcd6', null); card(g, 160, 236, 300, 124, 40, INK, null); card(g, 52, 396, 180, 70, 34, '#dddcd6', null); }),
};

// The scanned card, and the fields read from it. Every field is printed on the card.
const TITLE = 'AI and Automation Developer', GITHUB = 'github.com/jvalle11', SITE = 'jvalle11.github.io/devfolio';
export const scanCard = (name, email) => paint(1536, 930, (g, W, H) => {
  // The scanner's glass, with the card laid on it slightly crooked.
  const bed = g.createLinearGradient(0, 0, W, H); bed.addColorStop(0, '#8d9093'); bed.addColorStop(1, '#6f7275'); g.fillStyle = bed; g.fillRect(0, 0, W, H);
  const w = 1330, h = 760; g.translate(W / 2, H / 2); g.rotate(-.022); g.translate(-w / 2, -h / 2);
  g.save(); g.shadowColor = 'rgb(0 0 0 / .5)'; g.shadowBlur = 34; g.shadowOffsetX = 8; g.shadowOffsetY = 14; card(g, 0, 0, w, h, 10, '#fdfcf9', null); g.restore();
  g.save(); g.beginPath(); round(g, 0, 0, w, h, 10); g.clip();
  // Dark side panel with the initials, and the details beside it.
  const x = 392; g.fillStyle = INK; g.fillRect(0, 0, x - 72, h); g.fillStyle = ACC; g.fillRect(x - 72, 0, 10, h);
  g.font = `680 168px ${FONT}`; g.fillStyle = '#fdfcf9'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('JV', (x - 72) / 2, h / 2 + 8);
  text(g, name, x, 158, 112, { w: 660 }); text(g, TITLE, x + 4, 262, 50, { c: '#55575a', w: 480 });
  g.fillStyle = RULE; g.fillRect(x + 4, 352, w - x - 84, 3);
  [email, GITHUB, SITE].forEach((s, i) => { const y = 446 + i * 100; g.fillStyle = ACC; g.beginPath(); g.arc(x + 16, y, 9, 0, 7); g.fill(); text(g, s, x + 54, y, 54); });
  g.restore();
});
export const scanFields = (name, email) => {
  const rows = [['Name', name], ['Title', TITLE], ['Email', email], ['GitHub', GITHUB], ['Website', SITE]];
  let shown = -1;
  const draw = (g) => {
    g.fillStyle = '#141615'; g.fillRect(0, 0, 1024, 620); text(g, 'Text found', 60, 66, 38, { c: '#9a9d98' });
    rows.forEach(([k, v], i) => { const y = 162 + i * 96; g.fillStyle = '#2b2e2c'; g.fillRect(60, y + 46, 904, 3); if (i >= shown) return; text(g, k, 60, y, 38, { c: '#9a9d98' }); text(g, v, 250, y, 46, { c: '#f3f1ec', w: 600 }); });
  };
  const tex = paint(1024, 620, draw);
  return { tex, show(n) { if (n === shown) return; shown = n; draw(tex.image.getContext('2d')); tex.needsUpdate = true; } };
};

// Laptop start-up: each memory module reports in, then the name.
export const bootScreen = (roles) => {
  let shown = -2;
  const draw = (g, W, H) => {
    if (shown > roles.length) {
      g.fillStyle = ACC; g.fillRect(0, 0, W, H);
      g.fillStyle = '#140500'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `650 210px ${FONT}`; g.fillText('Joshua', 84, H - 290); g.fillText('Valle', 84, H - 100); return;
    }
    g.fillStyle = '#101211'; g.fillRect(0, 0, W, H); text(g, 'Loading experience', 130, 170, 54, { c: '#9a9d98' });
    roles.forEach((r, i) => { if (i >= shown) return; const y = 320 + i * 124; tick(g, 160, y, ACC, 30); text(g, r.added, 230, y, 64, { c: '#f3f1ec', w: 600 }); text(g, r.company, W - 130, y, 48, { c: '#9a9d98', a: 'right' }); });
  };
  const tex = paint(1600, 1100, draw);
  return { tex, show(n) { if (n === shown) return; shown = n; draw(tex.image.getContext('2d'), 1600, 1100); tex.needsUpdate = true; } };
};
