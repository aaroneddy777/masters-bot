// 2026 Masters full field — salaries derived from DraftKings odds (+410 to +500000)
// Scale: $11,500 (Scheffler +410) down to $2,000 (ceremonial past champs/amateurs)

const SALARIES = {
  // ── ELITE ($10,000+) ──────────────────────────────────────────────────────
  'Scottie Scheffler':       11500,  // +410
  'Jon Rahm':                10800,  // +850
  'Rory McIlroy':            10500,  // +1025
  'Bryson DeChambeau':       10200,  // +1100

  // ── CONTENDER ($8,000–$9,999) ─────────────────────────────────────────────
  'Ludvig Aberg':             9500,  // +1750
  'Xander Schauffele':        9200,  // +1850
  'Cameron Young':            8800,  // +2400
  'Tommy Fleetwood':          8600,  // +2500
  'Matt Fitzpatrick':         8400,  // +2600
  'Collin Morikawa':          8000,  // +3100

  // ── VALUE ($6,500–$7,999) ─────────────────────────────────────────────────
  'Justin Rose':              7700,  // +3600
  'Jordan Spieth':            7500,  // +3800
  'Brooks Koepka':            7500,  // +3800
  'Hideki Matsuyama':         7400,  // +3900
  'Robert MacIntyre':         7300,  // +4000
  'Russell Henley':           7200,  // +4200
  'Chris Gotterup':           7100,  // +4300
  'Patrick Reed':             7000,  // +4500
  'Viktor Hovland':           6900,  // +4600
  'Si Woo Kim':               6800,  // +4700
  'Min Woo Lee':              6700,  // +5400
  'Justin Thomas':            6600,  // +5500
  'Patrick Cantlay':          6500,  // +5700

  // ── LONGSHOT ($5,000–$6,499) ──────────────────────────────────────────────
  'Adam Scott':               6400,  // +6200
  'Akshay Bhatia':            6300,  // +6600
  'Sepp Straka':              6200,  // +6700
  'Jason Day':                6100,  // +6900
  'Jake Knapp':               6100,  // +6900
  'Tyrrell Hatton':           6100,  // +6900
  'Shane Lowry':              6000,  // +7000
  'Sam Burns':                5900,  // +7200
  'Corey Conners':            5800,  // +8200
  'Nicolai Hojgaard':         5700,  // +8400
  'Kurt Kitayama':            5600,  // +8800
  'JJ Spaun':                 5600,  // +8800
  'Jacob Bridgeman':          5500,  // +9400
  'Maverick McNealy':         5400,  // +9800
  'Cameron Smith':            5300,  // +10000
  'Harris English':           5200,  // +10500
  'Gary Woodland':            5100,  // +11000
  'Ben Griffin':              5100,  // +11000
  'Daniel Berger':            5100,  // +11000
  'Max Homa':                 5000,  // +11500

  // ── DEEP FIELD ($3,500–$4,999) ────────────────────────────────────────────
  'Sung-Jae Im':              4900,  // +12000
  'Rasmus Hojgaard':          4800,  // +13000
  'Keegan Bradley':           4700,  // +14000
  'Harry Hall':               4500,  // +16000
  'Marco Penge':              4500,  // +16000
  'Alex Noren':               4400,  // +16500
  'Ryan Gerard':              4300,  // +17000
  'Nick Taylor':              4100,  // +19500
  'Aaron Rai':                4100,  // +19500
  'Brian Harman':             4000,  // +20000
  'Sam Stevens':              3900,  // +21000
  'Sergio Garcia':            3800,  // +22500
  'Ryan Fox':                 3800,  // +22500
  'Wyndham Clark':            3800,  // +22500
  'Max Greyserman':           3700,  // +23000
  'Dustin Johnson':           3600,  // +24000
  'Casey Jarvis':             3500,  // +25000

  // ── FLIERS ($2,500–$3,499) ────────────────────────────────────────────────
  'Carlos Ortiz':             3400,  // +26000
  'Haotong Li':               3300,  // +28000
  'Tom McKibbin':             3300,  // +28000
  'Nico Echavarria':          3200,  // +31000
  'Kristoffer Reitan':        3200,  // +31000
  'Rasmus Neergaard-Petersen':3100,  // +32500
  'John Keefer':              3000,  // +34000
  'Michael Kim':              2900,  // +35000
  'Andrew Novak':             2800,  // +40000
  'Aldrich Potgieter':        2700,  // +41000
  'Michael Brennan':          2600,  // +43000
  'Sami Valimaki':            2500,  // +52500

  // ── CEREMONIAL / LONG ODDS ($2,000) ──────────────────────────────────────
  'Davis Riley':              2000,  // +60000
  'Charl Schwartzel':         2000,  // +60000
  'Bubba Watson':             2000,  // +60000
  'Zach Johnson':             2000,  // +60000
  'Brian Campbell':           2000,  // +250000
  'Ethan Fang':               2000,  // +250000
  'Danny Willett':            2000,  // +250000
  'Pongsapak Laopakdee':      2000,  // +400000
  'Vijay Singh':              2000,  // +450000
  'Mason Howell':             2000,  // +450000
  'Mateo Pulcini':            2000,  // +450000
  'Jackson Herrington':       2000,  // +450000
  'Angel Cabrera':            2000,  // +450000
  'Naoyuki Kataoka':          2000,  // +450000
  'Brandon Holtz':            2000,  // +500000
  'Mike Weir':                2000,  // +500000
  'Fred Couples':             2000,  // +500000
  'Jose Maria Olazabal':      2000,  // +500000
};

const CAP = 50000;
const DARK_HORSE_MAX_SALARY = 6500;  // $6,500 or under = legitimate dark horse
const LAMB_MIN_SALARY = 9000;        // $9,000+ = you're burning a star

module.exports = { SALARIES, CAP, DARK_HORSE_MAX_SALARY, LAMB_MIN_SALARY };
