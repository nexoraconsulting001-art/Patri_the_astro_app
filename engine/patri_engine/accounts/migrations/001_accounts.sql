-- Accounts, family profiles, question credits and saved items.
--
-- Everything lives in its own schema, "patri", so a hosted service such as
-- Supabase does not expose it through its automatic public API.
--
-- Access control: requests run as the role patri_app with patri.user_id set
-- for the transaction. Row-level security then limits every table to that
-- user's rows, so a missing WHERE in the code cannot leak another user's data.
-- With no user set, patri_app sees nothing.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'patri_app') THEN
    CREATE ROLE patri_app NOLOGIN;
  END IF;
END $$;
GRANT patri_app TO CURRENT_USER;
GRANT USAGE ON SCHEMA patri TO patri_app;

CREATE FUNCTION patri.current_user_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('patri.user_id', true), '')::uuid $$;

CREATE TABLE patri.users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name              text NOT NULL DEFAULT '',
  email             text,
  mobile            text,
  provider          text NOT NULL CHECK (provider IN ('google', 'phone', 'apple')),
  language          text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  active_profile_id uuid,
  created_at        timestamptz NOT NULL DEFAULT now()
);

-- The provider's own permanent id for the person. Never match people by email.
CREATE TABLE patri.identities (
  provider text NOT NULL,
  subject  text NOT NULL,
  user_id  uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  PRIMARY KEY (provider, subject)
);
CREATE INDEX ON patri.identities (user_id);

-- Only a SHA-256 of the session token is kept, so a leaked copy cannot be used to sign in.
CREATE TABLE patri.sessions (
  token_hash bytea PRIMARY KEY,
  user_id    uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);
CREATE INDEX ON patri.sessions (user_id);

CREATE TABLE patri.phone_codes (
  mobile       text PRIMARY KEY,
  code_hash    bytea NOT NULL,
  expires_at   timestamptz NOT NULL,
  attempts     int NOT NULL DEFAULT 0,
  sent_count   int NOT NULL DEFAULT 1,
  window_start timestamptz NOT NULL
);

CREATE TABLE patri.profiles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  name             text NOT NULL,
  relation         text NOT NULL,
  gender           text NOT NULL,
  birth_date       date NOT NULL,
  birth_time       time,
  place            text NOT NULL,
  place_id         bigint,
  lat              double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lon              double precision NOT NULL CHECK (lon BETWEEN -180 AND 180),
  time_zone        text NOT NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  -- Answers given before this moment were read from different birth details and are not shown.
  birth_changed_at timestamptz NOT NULL,
  UNIQUE (id, user_id)
);
CREATE INDEX ON patri.profiles (user_id, created_at);
CREATE UNIQUE INDEX one_self_profile ON patri.profiles (user_id) WHERE relation = 'self';

-- The pair of columns means a user can only point at a profile of their own.
ALTER TABLE patri.users ADD FOREIGN KEY (active_profile_id, id)
  REFERENCES patri.profiles (id, user_id) ON DELETE SET NULL (active_profile_id);

CREATE TABLE patri.question_bank (
  user_id         uuid PRIMARY KEY REFERENCES patri.users ON DELETE CASCADE,
  balance         int NOT NULL CHECK (balance >= 0),
  signup_day      date NOT NULL,
  last_credit_day date,
  trimmed_week    date NOT NULL
);

-- Every change to a balance. One row per reason and reference, so nothing counts twice.
CREATE TABLE patri.credit_ledger (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id       uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  reason        text NOT NULL CHECK (reason IN ('welcome', 'daily', 'trim', 'question', 'refund')),
  reference     text NOT NULL,
  delta         int NOT NULL,
  balance_after int NOT NULL,
  -- For 'question': true once its answer is saved. Unsettled questions are refunded.
  settled       boolean NOT NULL DEFAULT false,
  at            timestamptz NOT NULL,
  UNIQUE (user_id, reason, reference)
);

CREATE TABLE patri.samvad_entries (
  user_id    uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  id         text NOT NULL,
  profile_id uuid NOT NULL,
  question   text NOT NULL,
  answer     jsonb NOT NULL,
  asked_at   timestamptz NOT NULL,
  PRIMARY KEY (user_id, id),
  FOREIGN KEY (profile_id, user_id) REFERENCES patri.profiles (id, user_id) ON DELETE CASCADE
);
CREATE INDEX ON patri.samvad_entries (user_id, asked_at DESC);

CREATE TABLE patri.saved_verses (
  user_id  uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  verse_id text NOT NULL,
  saved_at timestamptz NOT NULL,
  PRIMARY KEY (user_id, verse_id)
);

CREATE TABLE patri.sankalps (
  user_id          uuid PRIMARY KEY REFERENCES patri.users ON DELETE CASCADE,
  day              date NOT NULL,
  text             text NOT NULL,
  done             boolean NOT NULL,
  followed_through boolean
);

CREATE TABLE patri.guidance_log (
  user_id    uuid NOT NULL REFERENCES patri.users ON DELETE CASCADE,
  profile_id uuid NOT NULL,
  day        date NOT NULL,
  verse_ids  text[] NOT NULL,
  PRIMARY KEY (user_id, profile_id, day),
  FOREIGN KEY (profile_id, user_id) REFERENCES patri.profiles (id, user_id) ON DELETE CASCADE
);

ALTER TABLE patri.users ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON patri.users TO patri_app USING (id = patri.current_user_id());
GRANT SELECT ON patri.users TO patri_app;
GRANT UPDATE (name, mobile, language, active_profile_id) ON patri.users TO patri_app;

-- Sign-in tables: patri_app has no access at all.
ALTER TABLE patri.identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE patri.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE patri.phone_codes ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['profiles', 'question_bank', 'credit_ledger', 'samvad_entries',
                           'saved_verses', 'sankalps', 'guidance_log'] LOOP
    EXECUTE format('ALTER TABLE patri.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON patri.%I TO patri_app
      USING (user_id = patri.current_user_id()) WITH CHECK (user_id = patri.current_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON patri.%I TO patri_app', t);
  END LOOP;
END $$;
REVOKE DELETE ON patri.credit_ledger, patri.question_bank FROM patri_app;
