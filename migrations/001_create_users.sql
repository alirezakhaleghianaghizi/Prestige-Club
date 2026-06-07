-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Education level enum
CREATE TYPE education_level AS ENUM (
  'high_school',
  'associate',
  'bachelor',
  'master',
  'doctorate',
  'other'
);

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name             VARCHAR(255) NOT NULL,
  age              INTEGER NOT NULL CHECK (age >= 18 AND age <= 120),
  city             VARCHAR(255) NOT NULL,
  education_level  education_level NOT NULL,
  goals            TEXT[] NOT NULL DEFAULT '{}',
  score_self_growth INTEGER NOT NULL CHECK (score_self_growth >= 0 AND score_self_growth <= 100),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index: city-based lookup (used heavily in matching to filter same-city candidates)
CREATE INDEX IF NOT EXISTS idx_users_city ON users (city);

-- Index: score_self_growth range queries (used in matching to find candidates within a score band)
CREATE INDEX IF NOT EXISTS idx_users_score_self_growth ON users (score_self_growth);

-- Index: age range queries (used in matching to pre-filter candidates by age proximity)
CREATE INDEX IF NOT EXISTS idx_users_age ON users (age);

-- Composite index: city + score for combined filter scans at scale
CREATE INDEX IF NOT EXISTS idx_users_city_score ON users (city, score_self_growth);
