-- Demokratie-Atlas: Startschema (Postgres 16)
-- Abweichungen von der Spezifikation (alle bewusst, siehe README):
--   region.code/emoji, competence.icon, classroom.unlock_all/level5_open,
--   proposal.responsible_level darf im Entwurf leer sein, proposal.competence_id.

-- Organisation ---------------------------------------------------------------
CREATE TABLE school (
  id serial PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE classroom (
  id serial PRIMARY KEY,
  school_id int NOT NULL REFERENCES school(id),
  name text NOT NULL,                 -- z. B. "4b", kein Personenbezug
  join_code char(6) NOT NULL UNIQUE,
  teacher_pin_hash text NOT NULL,
  unlock_all boolean NOT NULL DEFAULT false,   -- Lehrkraft: alle Level freischalten (Demo)
  level5_open boolean NOT NULL DEFAULT false,  -- Lehrkraft gibt Level 5 frei
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE team (
  id serial PRIMARY KEY,
  classroom_id int NOT NULL REFERENCES classroom(id) ON DELETE CASCADE,
  nickname text NOT NULL,             -- "Roter Fuchs", automatisch erzeugt
  avatar text NOT NULL,
  color text NOT NULL,
  xp int NOT NULL DEFAULT 0,
  UNIQUE (classroom_id, nickname)
);

CREATE TABLE device_session (
  token uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id int NOT NULL REFERENCES team(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Inhalte (vom Seed-Skript befüllt) -------------------------------------------
CREATE TABLE region (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,          -- stabiler Kurzschlüssel, z. B. "HE", "FR"
  kind text NOT NULL CHECK (kind IN ('land','bundesland','kreis','stadt')),
  name text NOT NULL,
  capital text,
  parent_id int REFERENCES region(id),
  tile_x smallint,
  tile_y smallint,                    -- Position auf der Kachelkarte
  emoji text,
  valid_from date NOT NULL DEFAULT current_date
);

CREATE TABLE region_neighbor (
  region_id int NOT NULL REFERENCES region(id),
  neighbor_id int NOT NULL REFERENCES region(id),
  PRIMARY KEY (region_id, neighbor_id)
);

CREATE TABLE competence (             -- "Wer entscheidet was?"
  id serial PRIMARY KEY,
  task text NOT NULL,
  gov_level text NOT NULL CHECK (gov_level IN ('eu','bund','land','kommune','schule')),
  explanation_kid text NOT NULL,      -- kindgerecht, max. 2 Sätze
  icon text,
  source_note text,
  reviewed_at date                    -- NULL = noch nicht von Lehrkraft/Fachperson geprüft
);

CREATE TABLE question (
  id serial PRIMARY KEY,
  level smallint NOT NULL CHECK (level BETWEEN 1 AND 5),
  type text NOT NULL CHECK (type IN ('pick_region','mcq','who_decides')),
  prompt text NOT NULL,
  options jsonb NOT NULL,
  correct jsonb NOT NULL,
  explanation text NOT NULL,
  difficulty smallint NOT NULL DEFAULT 1,
  region_id int REFERENCES region(id),
  competence_id int REFERENCES competence(id)
);

CREATE TABLE answer_log (
  id bigserial PRIMARY KEY,
  team_id int NOT NULL REFERENCES team(id) ON DELETE CASCADE,
  question_id int NOT NULL REFERENCES question(id),
  given jsonb NOT NULL,
  is_correct boolean NOT NULL,
  response_ms int,
  answered_at timestamptz NOT NULL DEFAULT now()
);

-- Level 5: Mitbestimmung --------------------------------------------------------
CREATE TABLE proposal (
  id serial PRIMARY KEY,
  classroom_id int NOT NULL REFERENCES classroom(id),
  title text NOT NULL,
  problem text NOT NULL,
  wish text NOT NULL,
  responsible_level text CHECK (responsible_level IN ('schule','kommune','land','bund')),
  responsible_body text,              -- z. B. "Schulleitung", "Ortsbeirat"
  competence_id int REFERENCES competence(id),
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft','voting','rejected_by_class','open_for_support','submitted','in_review','accepted','declined')),
  decision_reason text,               -- Begründung der Stelle
  quorum int NOT NULL DEFAULT 5,      -- Unterstützer-Klassen
  created_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  decided_at timestamptz
);

CREATE TABLE poll (
  id serial PRIMARY KEY,
  proposal_id int NOT NULL REFERENCES proposal(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);

-- Geheime Wahl: KEIN Bezug zu team_id. voter_hash verhindert nur doppelte Stimmen.
CREATE TABLE ballot (
  id bigserial PRIMARY KEY,
  poll_id int NOT NULL REFERENCES poll(id) ON DELETE CASCADE,
  voter_hash text NOT NULL,           -- HMAC(secret, poll_id || session_token)
  choice text NOT NULL CHECK (choice IN ('yes','no','abstain')),
  UNIQUE (poll_id, voter_hash)
);

CREATE TABLE proposal_support (       -- Antragswand: Unterstützung durch andere Klassen
  proposal_id int NOT NULL REFERENCES proposal(id) ON DELETE CASCADE,
  classroom_id int NOT NULL REFERENCES classroom(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (proposal_id, classroom_id)
);

CREATE TABLE proposal_event (         -- Zeitleiste für Transparenz
  id bigserial PRIMARY KEY,
  proposal_id int NOT NULL REFERENCES proposal(id) ON DELETE CASCADE,
  kind text NOT NULL,                 -- created, level_set, poll_opened, poll_closed, supported, submitted, answered, mayor_chat
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Spielgefühl ---------------------------------------------------------------------
CREATE TABLE badge (
  id serial PRIMARY KEY,
  code text UNIQUE NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  icon text
);

CREATE TABLE team_badge (
  team_id int REFERENCES team(id) ON DELETE CASCADE,
  badge_id int REFERENCES badge(id),
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (team_id, badge_id)
);

CREATE INDEX answer_log_team_idx ON answer_log (team_id, answered_at);
CREATE INDEX proposal_class_status_idx ON proposal (classroom_id, status);
