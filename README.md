# Masters Fantasy Golf Bot 🏌️

An SMS bot that runs your Masters fantasy game, tracks picks, keeps score, and talks trash. Powered by Claude AI + Twilio.

---

## Setup (~20 minutes total)

### Step 1 — Get a Twilio phone number (free trial)

1. Go to [twilio.com](https://twilio.com) and create a free account
2. Verify your phone number when prompted
3. Go to **Console → Phone Numbers → Manage → Buy a number**
4. Search for a US number, buy one (free with trial credit)
5. Copy your **Account SID**, **Auth Token** (from Console homepage), and the **phone number**

> Twilio gives you ~$15 trial credit — more than enough for a weekend of texts.

---

### Step 2 — Get an Anthropic API key

1. Go to [console.anthropic.com](https://console.anthropic.com)
2. Create an account and add a small amount of credit ($5 is plenty)
3. Go to **API Keys** and create a new key
4. Copy it

---

### Step 3 — Deploy to Railway (free)

1. Go to [railway.app](https://railway.app) and sign up with GitHub
2. Click **New Project → Deploy from GitHub repo**
3. Upload or push this folder to a GitHub repo, then connect it
4. Once deployed, Railway will give you a public URL like `https://masters-bot-xxx.up.railway.app`

**Add environment variables in Railway:**
Go to your project → Variables tab → add each one from `.env.example`:
```
TWILIO_ACCOUNT_SID    = ACxxx...
TWILIO_AUTH_TOKEN     = your_token
TWILIO_PHONE          = +1XXXXXXXXXX
ANTHROPIC_API_KEY     = sk-ant-...
COMMISSIONER_PHONE    = +1YOURNUMBER
```

---

### Step 4 — Point Twilio at your bot

1. In Twilio Console, go to **Phone Numbers → Manage → Active Numbers**
2. Click your number
3. Under **Messaging Configuration**, set **"A message comes in"** → **Webhook** → paste your Railway URL + `/sms`
   - Example: `https://masters-bot-xxx.up.railway.app/sms`
4. Set method to **HTTP POST**
5. Save

---

### Step 5 — Test it

Text `HELP` to your Twilio number. You should get the command list back.

---

## Sending everyone the number

Share the Twilio phone number with your group. Have everyone text:

```
JOIN
```

Then submit picks:

```
PICKS: NAME.John 1.Scheffler 2.McIlroy 3.Aberg DH.Knapp LAMB.Rahm MELT.Scheffler TIE.-12
```

---

## Commands

| Text this | Does this |
|-----------|-----------|
| `JOIN` | Register in the group |
| `PICKS: NAME.X 1.X 2.X 3.X DH.X LAMB.X MELT.X TIE.-12` | Submit your picks |
| `LB` or `LEADERBOARD` | See current fantasy standings |
| `MY PICKS` | See your own picks |
| `ROAST` | Get personally roasted by AI |
| `HELP` | See all commands |
| `STATUS` | See game status |

---

## Commissioner commands (your number only)

| Text this | Does this |
|-----------|-----------|
| `UPDATE R1: Scheffler -5, McIlroy -3, Rahm +1 MISSED: Koepka, Fleetwood LED: Scheffler` | Update scores after each round — blasts leaderboard + AI trash talk to everyone |
| `TRASH` | Trigger AI trash talk blast mid-round |
| `ROAST John` | Roast a specific player by name, blasted to group |
| `TOUR Any message here` | Blast a custom message to everyone |
| `RESET` | Wipe all state (only before game starts!) |

---

## Score update format

After each round, text this to the bot number from your phone:

```
UPDATE R1: Scheffler -5, McIlroy -3, Aberg -4, Young -2, Rahm +1, Fitzpatrick -1 MISSED: Koepka, Fleetwood LED: Scheffler
```

- `R1` through `R4` sets the round
- Scores are relative to par (negative = under par)
- `MISSED: Name, Name` marks players who missed the cut
- `LED: Name` marks who led after Round 1 (used for Meltdown Monday scoring)

The bot automatically:
- Updates the leaderboard
- Recalculates everyone's fantasy points
- Generates an AI trash talk commentary
- Blasts the full update to every registered player

---

## Scoring recap

| Pick | Points |
|------|--------|
| Podium pick — exact position | 10 pts |
| Podium pick — in top 3, wrong spot | 5 pts |
| Dark horse — top 10 | 25 pts |
| Dark horse — top 15 | 15 pts |
| Dark horse — made cut | 5 pts |
| Lamb — missed cut | 25 pts |
| Lamb — outside top 10 | 15 pts |
| Lamb — didn't win | 5 pts |
| Meltdown Monday — correct | 20 pts |

---

## Troubleshooting

**Bot not responding?**
- Check Railway logs for errors
- Make sure the webhook URL in Twilio matches your Railway URL exactly (with `/sms` at the end)
- Verify all environment variables are set in Railway

**"Something broke" error?**
- Usually a missing env variable or API key issue
- Check Railway logs for the specific error

**Twilio trial limitations**
- On a free trial, you can only text numbers you've verified in Twilio
- To text unverified numbers, upgrade to a paid account (~$20 covers the whole weekend easily)
- Go to Console → Verified Caller IDs to add numbers during trial

---

Built with Node.js, Express, Twilio, and Claude (Anthropic).
