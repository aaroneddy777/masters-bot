const express = require('express');
const twilio = require('twilio');
const fs = require('fs');
const { SALARIES, CAP, DARK_HORSE_MAX_SALARY, LAMB_MIN_SALARY } = require('./salaries');

const app = express();
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_PHONE, ANTHROPIC_API_KEY, COMMISSIONER_PHONE, PORT = 3000 } = process.env;
const twilioClient = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);

const STATE_FILE = 'state.json';
function loadState() {
  try { if (fs.existsSync(STATE_FILE)) return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (_) {}
  return { players: {}, golfers: {}, round: 0 };
}
function saveState() { fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2)); }
let state = loadState();

function normalizePhone(raw = '') {
  const d = raw.replace(/\D/g, '');
  return d.startsWith('1') && d.length === 11 ? d.slice(1) : d;
}
function isCommissioner(phone) { return normalizePhone(phone) === normalizePhone(COMMISSIONER_PHONE || ''); }
function fmt(n) { return '$' + n.toLocaleString(); }

function findGolfer(input) {
  if (!input) return null;
  const lower = input.toLowerCase().trim();
  const exact = Object.keys(SALARIES).find(n => n.toLowerCase() === lower);
  if (exact) return exact;
  return Object.keys(SALARIES).find(n => n.toLowerCase().includes(lower) || lower.includes(n.toLowerCase().split(' ').pop())) || null;
}

async function callClaude(prompt) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: 'claude-sonnet-4-20250514', max_tokens: 350, messages: [{ role: 'user', content: prompt }] }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error.message);
  return data.content[0].text.trim();
}

async function sendSMS(to, body) {
  let remaining = body;
  const chunks = [];
  while (remaining.length > 1550) { chunks.push(remaining.slice(0, 1550)); remaining = remaining.slice(1550); }
  chunks.push(remaining);
  for (const chunk of chunks) await twilioClient.messages.create({ body: chunk, from: TWILIO_PHONE, to: '+1' + normalizePhone(to) });
}

async function broadcast(message, excludePhone = null) {
  for (const phone of Object.keys(state.players)) {
    if (phone !== excludePhone) await sendSMS(phone, message);
  }
}

function positionPoints(position, missedCut) {
  if (missedCut || !position) return 0;
  if (position === 1) return 30;
  if (position <= 5) return 20;
  if (position <= 10) return 15;
  if (position <= 20) return 10;
  if (position <= 40) return 5;
  return 2;
}

function calculatePoints(player) {
  const p = player.picks || {};
  let pts = 0;
  const breakdown = [];
  [p.p1, p.p2, p.p3, p.p4, p.p5, p.p6].filter(Boolean).forEach(name => {
    const g = state.golfers[name];
    if (!g) return;
    const base = positionPoints(g.position, g.missedCut);
    if (base) breakdown.push(name + ' pos ' + g.position + ': +' + base);
    if (name === p.dh) {
      if (!g.missedCut && g.position <= 10) { pts += 25; breakdown.push('DH bonus top 10: +25'); }
      else if (!g.missedCut && g.position <= 20) { pts += 10; breakdown.push('DH bonus top 20: +10'); }
    }
    if (name === p.lamb) {
      if (g.missedCut) { pts += 25; breakdown.push('Lamb missed cut: +25'); }
      else if (g.position > 10) { pts += 15; breakdown.push('Lamb outside top 10: +15'); }
    }
    pts += base;
  });
  return { pts, breakdown };
}

function buildLeaderboard() {
  const entries = Object.entries(state.players);
  if (!entries.length) return 'No players yet. Text JOIN.';
  const scored = entries.map(([phone, player]) => ({ name: player.name || 'Player' + phone.slice(-4), pts: calculatePoints(player).pts }))
    .sort((a, b) => b.pts - a.pts);
  const places = ['1st', '2nd', '3rd'];
  return ['LEADERBOARD — Round ' + state.round, '─────────────────────',
    ...scored.map((p, i) => (places[i] || (i+1)+'th') + '  ' + p.name + ' — ' + p.pts + ' pts')
  ].join('\n');
}

const SHOOTER = `You are Shooter McGavin from Happy Gilmore. Arrogant, pompous, condescending golf villain. You run a Masters fantasy game and despise everyone in it. Channel his voice — dramatic, self-aggrandizing, dismissive. Use his famous lines when natural ("I eat pieces of shit like you for breakfast", "Just stay out of my way or you'll pay", "I will make more money in a week than you will in your lifetime"). Be savage and hilarious. Sign every message: — Shooter`;

function buildRoundPrompt(round, lb) {
  const allPicks = Object.values(state.players).map(p => p.name + ': ' + [p.picks?.p1,p.picks?.p2,p.picks?.p3,p.picks?.p4,p.picks?.p5,p.picks?.p6].filter(Boolean).join(',') + ' lamb=' + (p.picks?.lamb||'?')).join(' | ');
  const top = Object.entries(state.golfers).filter(([_,g]) => !g.missedCut && g.total !== undefined).sort((a,b)=>a[1].total-b[1].total).slice(0,6).map(([n,g])=>n+' '+(g.total>0?'+':'')+g.total).join(', ');
  return SHOOTER + '\n\nRound ' + round + ' just ended at Augusta. Blast the group — 3 punchy sentences. Savage callout of whoever is last place. Smug comment about the leader. One unhinged golf observation. Under 400 chars. No hashtags.\n\nPicks: ' + allPicks + '\nMasters: ' + top + '\nFantasy: ' + lb;
}

function buildRoastPrompt(player) {
  const p = player.picks || {};
  const lineup = [p.p1,p.p2,p.p3,p.p4,p.p5,p.p6].filter(Boolean).map(n => n + '($' + (SALARIES[n]||0).toLocaleString() + ')').join(', ');
  const spent = [p.p1,p.p2,p.p3,p.p4,p.p5,p.p6].filter(Boolean).reduce((s,n) => s+(SALARIES[n]||0), 0);
  return SHOOTER + '\n\nDestroy this player\'s Masters lineup in 2 sentences. Be specific and brutal.\nLineup: ' + lineup + '. Spent ' + fmt(spent) + ' of $50k. DH: ' + (p.dh||'?') + ', Lamb: ' + (p.lamb||'?') + '. Round ' + state.round + '. Max 300 chars.';
}

function parsePicks(text) {
  const get = (pat) => { const m = text.match(pat); return m ? m[1].trim().replace(/[,;]$/,'') : null; };
  return {
    name: get(/NAME[.:]\s*(.+?)(?=\s+P\d[.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p1: get(/P1[.:]\s*(.+?)(?=\s+P[23456][.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p2: get(/P2[.:]\s*(.+?)(?=\s+P[3456][.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p3: get(/P3[.:]\s*(.+?)(?=\s+P[456][.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p4: get(/P4[.:]\s*(.+?)(?=\s+P[56][.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p5: get(/P5[.:]\s*(.+?)(?=\s+P6[.:]|\s+DH[.:]|\s+LAMB[.:]|$)/i),
    p6: get(/P6[.:]\s*(.+?)(?=\s+DH[.:]|\s+LAMB[.:]|$)/i),
    dh: get(/DH[.:]\s*(.+?)(?=\s+LAMB[.:]|$)/i),
    lamb: get(/LAMB[.:]\s*(.+?)(?=\s|$)/i),
  };
}

function validatePicks(parsed) {
  const errors = [];
  const pickList = [parsed.p1,parsed.p2,parsed.p3,parsed.p4,parsed.p5,parsed.p6];
  if (pickList.filter(Boolean).length < 6) errors.push('Need all 6 picks (P1 through P6).');
  if (!parsed.dh) errors.push('Missing DH. Must be ' + fmt(DARK_HORSE_MAX_SALARY) + ' or under.');
  if (!parsed.lamb) errors.push('Missing LAMB. Must be ' + fmt(LAMB_MIN_SALARY) + ' or more.');
  let totalSpent = 0;
  pickList.filter(Boolean).forEach(raw => {
    const found = findGolfer(raw);
    if (!found) { errors.push('"' + raw + '" not on salary sheet. Text PLAYERS to see the list.'); return; }
    totalSpent += SALARIES[found] || 0;
  });
  if (parsed.dh) {
    const dhFound = findGolfer(parsed.dh);
    if (dhFound && (SALARIES[dhFound]||0) > DARK_HORSE_MAX_SALARY) errors.push('Dark horse ' + dhFound + ' costs ' + fmt(SALARIES[dhFound]) + '. Must be ' + fmt(DARK_HORSE_MAX_SALARY) + ' or under.');
  }
  if (parsed.lamb) {
    const lFound = findGolfer(parsed.lamb);
    if (lFound && (SALARIES[lFound]||0) < LAMB_MIN_SALARY) errors.push('Lamb ' + lFound + ' costs ' + fmt(SALARIES[lFound]) + '. Must be ' + fmt(LAMB_MIN_SALARY) + ' or more.');
  }
  if (totalSpent > CAP) errors.push('Over the cap! Spent ' + fmt(totalSpent) + '. Cut ' + fmt(totalSpent - CAP) + '.');
  return { errors, totalSpent };
}

app.post('/sms', async (req, res) => {
  const phone = normalizePhone(req.body.From || '');
  const body = (req.body.Body || '').trim();
  const upper = body.toUpperCase().trim();
  const twiml = new twilio.twiml.MessagingResponse();
  const reply = (msg) => twiml.message(msg);

  try {
    if (upper.startsWith('JOIN')) {
      if (!state.players[phone]) state.players[phone] = {};
      saveState();
      reply('Well well well. Another victim enters the arena.\n\nWelcome to Shooter McGavin\'s Masters Fantasy 2026.\n$50k cap. Pick 6 golfers. One dark horse ($6,500 or under). One lamb ($9,000 or more).\n\nText PLAYERS for the salary sheet.\nText HELP for all commands.\n\n— Shooter');
      await broadcast('Another fool just registered. The competition of losers grows. — Shooter', phone);
    }

    else if (upper.match(/^(PLAYERS|SALARIES|SHEET)$/)) {
      const lines = ['SALARY SHEET — $50k cap, 6 picks', 'DH must be $6,500 or under', 'LAMB must be $9,000 or more', '─────────────────────'];
      const tiers = [['ELITE', 10000, 99999], ['CONTENDER', 8000, 9999], ['VALUE', 6500, 7999], ['LONGSHOT', 0, 6499]];
      tiers.forEach(([tier, min, max]) => {
        lines.push('\n' + tier + ':');
        Object.entries(SALARIES).filter(([_,s]) => s >= min && s <= max).forEach(([n,s]) => lines.push(n + ' — $' + s.toLocaleString()));
      });
      reply(lines.join('\n'));
    }

    else if (upper.startsWith('PICKS')) {
      const parsed = parsePicks(body);
      const { errors, totalSpent } = validatePicks(parsed);
      if (errors.length) {
        reply('Not so fast. Problems with your picks:\n\n' + errors.join('\n') + '\n\nFix it. — Shooter');
      } else {
        if (!state.players[phone]) state.players[phone] = {};
        const name = parsed.name || state.players[phone].name || 'Player' + phone.slice(-4);
        state.players[phone].name = name;
        state.players[phone].picks = {
          p1: findGolfer(parsed.p1), p2: findGolfer(parsed.p2),
          p3: findGolfer(parsed.p3), p4: findGolfer(parsed.p4),
          p5: findGolfer(parsed.p5), p6: findGolfer(parsed.p6),
          dh: findGolfer(parsed.dh), lamb: findGolfer(parsed.lamb), name: parsed.name,
        };
        state.players[phone].submitted = new Date().toISOString();
        saveState();
        const p = state.players[phone].picks;
        reply(['Picks logged for ' + name + '. Don\'t get excited.',
          'P1: ' + p.p1 + ' (' + fmt(SALARIES[p.p1]||0) + ')',
          'P2: ' + p.p2 + ' (' + fmt(SALARIES[p.p2]||0) + ')',
          'P3: ' + p.p3 + ' (' + fmt(SALARIES[p.p3]||0) + ')',
          'P4: ' + p.p4 + ' (' + fmt(SALARIES[p.p4]||0) + ')',
          'P5: ' + p.p5 + ' (' + fmt(SALARIES[p.p5]||0) + ')',
          'P6: ' + p.p6 + ' (' + fmt(SALARIES[p.p6]||0) + ')',
          'Dark horse: ' + p.dh,
          'Lamb: ' + p.lamb,
          'Total: ' + fmt(totalSpent) + ' / $50,000',
          '\n— Shooter'].join('\n'));
        const count = Object.values(state.players).filter(x => x.picks).length;
        await broadcast(name + ' locked their lineup. ' + count + ' contestant(s) in. They\'ll all lose. — Shooter', phone);
      }
    }

    else if (upper.match(/^(LB|LEADERBOARD|SCORES|STANDINGS)$/)) {
      reply(buildLeaderboard());
    }

    else if (upper.match(/^MY\s*PICKS?$/)) {
      const player = state.players[phone];
      if (!player?.picks) { reply("You haven't submitted picks. Text HELP. — Shooter"); }
      else {
        const p = player.picks;
        const spent = [p.p1,p.p2,p.p3,p.p4,p.p5,p.p6].filter(Boolean).reduce((s,n)=>s+(SALARIES[n]||0),0);
        reply(['Your lineup (' + player.name + '):', 'P1: '+p.p1+' ('+fmt(SALARIES[p.p1]||0)+')', 'P2: '+p.p2+' ('+fmt(SALARIES[p.p2]||0)+')', 'P3: '+p.p3+' ('+fmt(SALARIES[p.p3]||0)+')', 'P4: '+p.p4+' ('+fmt(SALARIES[p.p4]||0)+')', 'P5: '+p.p5+' ('+fmt(SALARIES[p.p5]||0)+')', 'P6: '+p.p6+' ('+fmt(SALARIES[p.p6]||0)+')', 'DH: '+p.dh, 'Lamb: '+p.lamb, 'Spent: '+fmt(spent)].join('\n'));
      }
    }

    else if (upper === 'ROAST') {
      const player = state.players[phone];
      if (!player?.picks) { reply("Submit picks first. Then I'll destroy you. — Shooter"); }
      else { reply(await callClaude(buildRoastPrompt(player))); }
    }

    else if (upper === 'STATUS') {
      reply('Shooter McGavin Masters Fantasy\nRound: ' + state.round + '\nPlayers: ' + Object.keys(state.players).length + '\nPicks in: ' + Object.values(state.players).filter(p=>p.picks).length);
    }

    else if (upper.startsWith('UPDATE') && isCommissioner(phone)) {
      const roundMatch = body.match(/R(\d)/i);
      const round = roundMatch ? parseInt(roundMatch[1]) : state.round;
      state.round = round;
      const missedMatch = body.match(/MISSED:\s*([^\n]+)/i);
      const missed = missedMatch ? missedMatch[1].split(',').map(s=>s.trim()) : [];
      const scoreSection = body.replace(/UPDATE/i,'').replace(/R\d/i,'').replace(/MISSED:.*/i,'');
      const re = /([A-Za-z][A-Za-z\s'.-]+?)\s+([-+]?\d+)/g;
      let m;
      while ((m = re.exec(scoreSection)) !== null) {
        const found = findGolfer(m[1].trim()) || m[1].trim();
        if (!state.golfers[found]) state.golfers[found] = {};
        state.golfers[found]['r'+round] = parseInt(m[2]);
        let total = 0;
        for (let r=1;r<=4;r++) total += state.golfers[found]['r'+r]||0;
        state.golfers[found].total = total;
        state.golfers[found].missedCut = false;
      }
      missed.forEach(name => {
        const found = findGolfer(name) || name;
        if (!state.golfers[found]) state.golfers[found] = {};
        state.golfers[found].missedCut = true;
        state.golfers[found].position = 999;
      });
      Object.entries(state.golfers).filter(([_,g])=>!g.missedCut&&g.total!==undefined).sort((a,b)=>a[1].total-b[1].total).forEach(([name],i)=>{ state.golfers[name].position = i+1; });
      saveState();
      const lb = buildLeaderboard();
      const commentary = await callClaude(buildRoundPrompt(round, lb));
      await broadcast(lb + '\n\n' + commentary);
      reply('Round ' + round + ' saved. Blast sent to ' + Object.keys(state.players).length + ' players.');
    }

    else if (upper.startsWith('ROAST ') && isCommissioner(phone)) {
      const target = Object.values(state.players).find(p => p.name?.toLowerCase() === body.slice(6).trim().toLowerCase());
      if (!target) { reply('Can\'t find that player.'); }
      else {
        await broadcast('PUBLIC HUMILIATION — ' + target.name + ': ' + await callClaude(buildRoastPrompt(target)));
        reply('Public humiliation delivered. — Shooter');
      }
    }

    else if (upper === 'TRASH' && isCommissioner(phone)) {
      await broadcast(await callClaude(buildRoundPrompt(state.round, buildLeaderboard())));
      reply('Fired. — Shooter');
    }

    else if (upper.startsWith('TOUR ') && isCommissioner(phone)) {
      await broadcast(body.slice(5).trim());
      reply('Sent to ' + Object.keys(state.players).length + ' players.');
    }

    else if (upper === 'RESET' && isCommissioner(phone)) {
      state = { players: {}, golfers: {}, round: 0 };
      saveState();
      reply('Reset. — Shooter');
    }

    else {
      reply('SHOOTER McGAVIN\'S MASTERS FANTASY\n──────────────────────────────────\nJOIN — enter if you dare\nPLAYERS — salary sheet\n\nPICKS: NAME.You P1.Golfer P2.Golfer P3.Golfer P4.Golfer P5.Golfer P6.Golfer DH.CheapGuy LAMB.BigName\n\nLB — leaderboard\nMY PICKS — your lineup\nROAST — get destroyed\n\n$50k cap · 6 picks · DH under $6,500 · LAMB over $9,000\nDeadline: Thurs tee time\n\nThis is MY tournament. — Shooter');
    }
  } catch (err) {
    console.error(err);
    reply('Something broke. Try again. — Shooter');
  }

  res.type('text/xml');
  res.send(twiml.toString());
});

app.get('/', (req, res) => res.json({ bot: 'Shooter McGavin Masters Fantasy', round: state.round, players: Object.keys(state.players).length }));
app.listen(PORT, () => console.log('Running on port ' + PORT));
