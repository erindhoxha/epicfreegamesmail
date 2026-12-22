-- Totals only: nothing here says who clicked. sponsor is the ad's utm_campaign tag, or '' for other links.
CREATE TABLE IF NOT EXISTS clicks (
  campaign INTEGER NOT NULL,
  sponsor TEXT NOT NULL,
  country TEXT NOT NULL,
  clicks INTEGER NOT NULL,
  PRIMARY KEY (campaign, sponsor, country)
);
