-- Totals only: nothing here says who clicked. sponsor is the ad's utm_campaign tag, or '' for other links.
CREATE TABLE IF NOT EXISTS clicks (
  campaign INTEGER NOT NULL,
  sponsor TEXT NOT NULL,
  country TEXT NOT NULL,
  clicks INTEGER NOT NULL,
  PRIMARY KEY (campaign, sponsor, country)
);

-- Each newsletter send's numbers from Mailjet, as JSON (see mailjet.mjs), for the dashboard.
CREATE TABLE IF NOT EXISTS sends (
  campaign INTEGER PRIMARY KEY,
  data TEXT NOT NULL
);

-- When the numbers were last read from Mailjet.
CREATE TABLE IF NOT EXISTS updated (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  at TEXT NOT NULL
);
