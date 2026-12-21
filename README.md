# Demokratie-Atlas

Ein Browser-Spiel für Kinder (7–14): Sie reisen in fünf Levels von **Europa** bis zur **eigenen Schule**, lernen, wer wo entscheidet, und schreiben im letzten Level einen **echten Antrag** – mit geheimer Abstimmung, Antragswand, Quorum und Antwort der zuständigen Stelle.

**Alles läuft lokal bei der Schule:** Postgres, API, Web-Oberfläche und KI (Ollama). Keine Konten, keine Klarnamen, keine Cloud, keine externen Requests (Schriften und Grafiken sind selbst gehostet bzw. selbst gezeichnet).

| Level | Inhalt |
|------:|--------|
| 1 | Europa: Nachbarländer Deutschlands (Flaggen-Kachelkarte) |
| 2 | Deutschland: 16 Bundesländer auf einer Kachelkarte (Cartogram, keine Geodaten) |
| 3 | Hessen: Kreise und kreisfreie Städte, „Was entscheidet das Land?“ |
| 4 | Meine Stadt: „Wer entscheidet?“ – EU, Bund, Land, Kommune, Schule |
| 5 | Meine Schule: Antrag → Zuständigkeit → Bürgermeister:in (KI) → geheime Abstimmung → Antragswand → Antwort |

## Schnellstart

Voraussetzung: Docker (mit Compose v2).

```powershell
docker compose up --build
```

Das startet vier Dienste und braucht keine manuellen Schritte (Migrationen und Seed laufen automatisch):

| Dienst | Aufgabe | Adresse |
|--------|---------|---------|
| `db` | Postgres 16, Volume `pgdata` | `127.0.0.1:5432` (nur lokal) |
| `api` | FastAPI (Python 3.12) | `http://localhost:8000/docs` |
| `web` | React-App + nginx (leitet `/api` weiter) | **`http://localhost:8080`** |
| `ollama` | lokale KI für die Bürgermeister:in | intern `ollama:11434` |

Beim ersten Start lädt der Hilfsdienst `ollama-pull` einmalig das Sprachmodell (`OLLAMA_MODEL`, Standard `qwen2.5:3b`, ca. 2 GB) in das Volume `ollama`. Danach läuft alles offline. **Die App funktioniert auch ohne Modell:** Die Bürgermeister:in antwortet dann mit vorgefertigten Antworten (der Chat zeigt, ob „lokale KI“ oder „Vorlage“ geantwortet hat).

Die API lädt das Modell beim Start im Hintergrund in den Speicher und hält es dauerhaft geladen (`keep_alive: -1`); bis das Modell geladen ist (oder falls es fehlt), antwortet die Bürgermeister:in mit Vorlagen. Bei einem Timeout (20 s) wird das Aufwärmen automatisch neu angestoßen. Danach antwortet die KI in ca. 3–7 s (gemessen auf 8 CPU-Kernen, ohne GPU).

Tablets im selben WLAN öffnen `http://<IP-des-Rechners>:8080` (unter Windows ggf. Port 8080 in der Firewall freigeben).

Alles zurücksetzen (Demo-Daten neu einspielen):

```powershell
docker compose down -v
docker compose up --build
```

Anderes Modell: `OLLAMA_MODEL=llama3.2:3b docker compose up` (siehe `.env.example`).

## Live-Vorführung: Einführung und feste Demo-Zugänge

Unter **`http://localhost:8080/demo`** (Knopf „🎬 Demo & Einführung“ auf der Startseite) gibt es eine Einführung, den Ablauf in 7 Schritten und Ein-Klick-Zugänge:

| Zugang | Daten |
|---|---|
| Lehrkraft („Admin“) | Klassencode `DEMO4B`, PIN `1234` |
| Schüler-Team 1 | „Roter Fuchs“ (fester Geräte-Token) |
| Schüler-Team 2 | „Blaue Eule“ (fester Geräte-Token), zum Abstimmen in einem zweiten Fenster/Tablet |
| Datenbank-Ansicht | `/admin/db` |

Echte Konten gibt es bewusst nicht (Datenschutz). Der Knopf **„Demo zurücksetzen“** stellt den Anfangsstand wieder her (Klassen, Teams, Anträge, Punkte). Die Demo-API (`/api/demo`) ist nur mit `SEED_DEMO=1` aktiv und nur aus dem lokalen Netz erreichbar. **Für den echten Einsatz `SEED_DEMO=0` setzen**, dann gibt es weder Demo-Daten noch feste Token.

### Start-Konfiguration (`.env`, alles optional)

| Variable | Standard | Wirkung |
|---|---|---|
| `SEED_DEMO` | `1` | Demo-Modus: Demo-Klassen, Demo-Anträge, feste Demo-Zugänge, `/demo` |
| `DEMO_RESET_ON_START` | `1` | Bei **jedem Start der API** (auch `docker compose restart`) werden Klassen, Teams, Anträge und Punkte auf den Demo-Stand zurückgesetzt. Wirkt nur mit `SEED_DEMO=1` |
| `OLLAMA_MODEL` | `qwen2.5:3b` | Sprachmodell der Bürgermeister:in |
| `BALLOT_SECRET` | Platzhalter | Schlüssel der geheimen Wahl, im echten Einsatz ändern |
| `POSTGRES_USER/PASSWORD/DB` | `atlas` | Datenbank-Zugang |

Die Spielinhalte (Länder, Fragen, Zuständigkeiten, Abzeichen) bleiben immer erhalten. Das Postgres-Volume `pgdata` überlebt `docker compose down`; mit `DEMO_RESET_ON_START=0` bleiben Spielstände über Neustarts erhalten, mit `docker compose down -v` wird alles inklusive Inhalten neu aufgebaut. **Echter Einsatz:** `SEED_DEMO=0` setzen, dann gibt es keine Demo-Daten und nichts wird zurückgesetzt.

### Datenbank mit DBeaver (oder psql) ansehen

Postgres ist nur auf dem eigenen Rechner erreichbar (`127.0.0.1:5432`). In DBeaver: *Neue Verbindung → PostgreSQL*:

| Feld | Wert |
|---|---|
| Host | `localhost` |
| Port | `5432` |
| Datenbank | `atlas` |
| Benutzer | `atlas` |
| Passwort | `atlas` (aus `.env`, Standard) |

Die Tabellen liegen unter *atlas → Schemas → public → Tabellen*. Nützliche Abfragen für die Vorführung:

```sql
SELECT nickname, avatar, xp FROM team ORDER BY xp DESC;          -- Teams (nur Tiernamen)
SELECT * FROM ballot;                                           -- geheime Stimmen: keine team_id
SELECT title, status FROM proposal;                             -- Anträge und Status
SELECT kind, note FROM proposal_event ORDER BY id DESC LIMIT 20; -- Zeitleiste, KI nur als Länge
```

Alternativ ohne Zusatzprogramm: `docker compose exec db psql -U atlas -d atlas` oder die Seite `/admin/db`. Port 5432 belegt schon ein anderes Postgres? Dann in `docker-compose.yml` `127.0.0.1:5433:5432` eintragen und in DBeaver Port 5433 nehmen. **Im echten Einsatz** `POSTGRES_PASSWORD` in `.env` ändern.

## Demo in 5 Minuten

Demo-Daten (nur mit `SEED_DEMO=1`, Standard): Schule „Beispielschule (Demo)“ mit den Klassen **4b** (`DEMO4B`, PIN `1234`), **5a** (`DEMO5A`, PIN `1234`) und Nachbarklassen 3c/6a/7b/8d mit drei Anträgen in verschiedenen Zuständen (Antragswand 2/3, angenommen, abgelehnt mit Begründung).

1. **Lehrkraft** (`/teacher`): neue Klasse anlegen → 6-stelliger Klassencode + PIN. (Zum Ausprobieren: `DEMO4B` / `1234`.) Schalter „Alle Level freischalten“ und „Level 5 freigeben“.
2. **Beamer** (`/screen/DEMO4B`) auf dem Projektor öffnen: Live-Punkte per SSE.
3. **Zwei Tablets** (`/join`): Klassencode eingeben, Tier + Farbe wählen („Roter Fuchs“). Level 2 spielen: Kachelkarte, Punkte (+10, Zeitbonus bis +5, Serienbonus), gelöste Länder leuchten.
4. **Level 4:** „Wer entscheidet?“ mit kindgerechter Erklärung nach jeder Antwort (mit Vorlesen).
5. **Level 5:** Idee wählen (z. B. „Längere Sommerferien“ → falsche Ebene gibt einen Hinweis), Gespräch mit der Bürgermeisterin, Lehrkraft öffnet die geheime Abstimmung, beide Tablets stimmen ab, Lehrkraft schließt → animiertes Ergebnis, Wahlgrundsätze, Antrag hängt an der **Antragswand** (`/wall`).
6. **Quorum:** Auf der Antragswand den Antrag „Zebrastreifen vor der Schule“ (2/3) mit der eigenen Klasse unterstützen → Status springt auf **eingereicht**. Die Lehrkraft trägt die Antwort samt Begründung ein (Pflicht, auch bei „abgelehnt“); die Zeitleiste zeigt alle Schritte.
7. **Beweis für die Jury:** `/admin/db` zeigt alle Tabellen aus Postgres (nur aus dem lokalen Netz erreichbar). Netzwerk-Tab im Browser: nur Anfragen an die eigene Herkunft.

Zusätzlich: **Demokratie-Pass** mit Stempeln und druckbarer Urkunde (`/pass`).

## Architektur

```
Browser (Tablet / Beamer)
   │  https? nein: HTTP im Schulnetz
   ▼
web (nginx) ──/api──► api (FastAPI) ──► db (Postgres 16)
                          │
                          └──► ollama (nur Bürgermeister:in-Rolle)
```

```
docker-compose.yml         db, api, web, ollama (+ ollama-pull)
api/app/                   main, models, schemas, routes/, services/, seed, migrate
api/migrations/0001_init.sql   Schema (reine SQL-Migrationen, Runner: app/migrate.py)
api/tests/                 pytest: Punkte, Abstimmung, Quorum
db/seed/                   regions.csv, competence.csv, mcq.json
web/src/{pages,components,lib}   React + Vite + TypeScript + Tailwind + Framer Motion
```

- **Live-Ansicht:** `GET /api/classrooms/{code}/stream` (Server-Sent Events) liefert dem Beamer Punkte, letzte Antworten und den Stand der Anträge.
- **Tablets:** Geräte-Session = ein Token im Browser (`localStorage`), kein Konto, keine Namen.
- **KI:** nur Erklärungs-/Rollenfunktion. Fakten (Zuständigkeiten, Hinweise) kommen immer aus der Tabelle `competence`; der Prompt enthält sie als „geprüfte Tatsache“. Timeout 20 s (Verbindung 3 s), danach vorgefertigte Antwort je `responsible_level`.

## Datenmodell

Kern des Schemas (`api/migrations/0001_init.sql`):

```
school ─< classroom ─< team ─< device_session (token)
                   │       └─< answer_log >─ question >─ region / competence
                   │       └─< team_badge >─ badge
                   └─< proposal ─< poll ─< ballot            (KEIN team_id)
                              ├─< proposal_support (1 je Klasse)
                              └─< proposal_event (Zeitleiste)
region ─< region_neighbor      competence („Wer entscheidet was?“)
```

Antragsstatus: `draft → voting → (rejected_by_class | open_for_support) → submitted → in_review → accepted | declined`.

Abweichungen von der Spezifikation (alle bewusst):
- `region.code`/`region.emoji`, `competence.icon`, `badge.icon` ergänzt (stabile Schlüssel, Bilder).
- `classroom.unlock_all` / `classroom.level5_open`: Lehrkraft-Freigaben (Level 5 nur durch die Lehrkraft; „alle Level“ für Demos).
- `proposal.responsible_level` darf im Entwurf leer sein (wird in Schritt 2 gesetzt); `proposal.competence_id` ergänzt, damit falsche Zuständigkeiten einen Hinweis aus `competence` auslösen.
- Statt Alembic: einfache SQL-Migrationen mit eigenem Runner (Tabelle `schema_migrations`).
- Admin-Ansicht: API unter `/api/admin/db`, die Seite unter `/admin/db`.
- Standard-Quorum im Formular: 3 Klassen (Datenbank-Default: 5), damit die Demo mit wenigen Klassen funktioniert.

## Datenschutz

- Keine Namen, keine Konten: Teams heißen „Roter Fuchs“ (Tier + Farbe, automatisch erzeugt). Kindertexte werden auf 300 Zeichen gekürzt, ein einfacher Beleidigungsfilter lehnt Schimpfwörter ab, die Oberfläche warnt „Schreibt keine Namen“. E-Mail-Adressen und Telefonnummern werden vor dem Senden an die KI entfernt.
- KI-Nutzung wird nur als Art und Länge protokolliert (`proposal_event`), nie als Text.
- **Geheime Wahl:** `ballot` hat **keine** `team_id`. `voter_hash = HMAC(BALLOT_SECRET, poll_id | session_token)` verhindert nur doppelte Stimmen. Das Ergebnis wird erst nach dem Schließen der Abstimmung ausgeliefert (die API gibt davor nur die Zahl der abgegebenen Stimmen heraus).
  **Ehrlich gesagt:** Die Wahl ist geheim vor Mitschüler:innen und Lehrkraft, aber **nicht** vor Administrator:innen, die zugleich den Server-Schlüssel (`BALLOT_SECRET`) und die Geräte-Token (`device_session`) kennen – sie könnten Stimmen rechnerisch zuordnen. Für den echten Einsatz `BALLOT_SECRET` ändern und geheim halten.
- Die Lehrkraft-PIN wird nur als PBKDF2-Hash gespeichert. Die Admin-Ansicht ist auf private/lokale Adressen beschränkt.

## Inhalte prüfen: ⚠️ Mensch muss gegenlesen

Die Tabelle `competence` („Wer entscheidet was?“, 32 Aufgaben mit kindgerechter Erklärung) wurde **nicht** von einer Fachperson geprüft. Alle Zeilen haben `reviewed_at = NULL` und sind **„needs human review“**. Vor einem echten Einsatz durch eine Lehrkraft oder Fachperson gegenlesen (Hessen-spezifisch: Schulträger, Ferienordnung, Polizei); im Zweifel streichen. Das Feld `source_note` nennt die jeweilige Rechtsgrundlage nur als Stichwort. Ebenso zu prüfen: Hauptstädte, Nachbarschaften und Kachelpositionen in `db/seed/regions.csv` (Kacheln sind eine stilisierte Anordnung, keine genaue Geografie) sowie die Kreise in Hessen (nur eine Auswahl).

Aktualisierung später: `region.valid_from` und `competence.reviewed_at` sind für einen Import aus offenen Daten (z. B. Gemeindeverzeichnis) vorgesehen.

## Tests und Qualität

```powershell
docker compose up -d db
docker compose run --rm --no-deps api pytest -q       # Punkte, geheime Abstimmung, Quorum (echte Postgres-DB "atlas_test")
docker compose run --rm --no-deps api ruff check .    # Lint (Python)
cd web; npm ci; npm run lint; npm run typecheck       # ESLint + TypeScript
```

Lokale Entwicklung der Oberfläche: `docker compose up -d db api`, dann `cd web; npm ci; npm run dev` (Vite-Proxy leitet `/api` an `localhost:8000`).

## Annahmen und offene Punkte

- Level 1 und 3 sind enthalten (Level 3 nur Hessen mit 5 kreisfreien Städten und 8 Landkreisen als Auswahl).
- Freischaltung: nächstes Level bei ≥ 70 % richtigen Antworten (mindestens 5 beantwortete Fragen im Level).
- Mehrheit bei der Klassenabstimmung: Ja > Nein (Enthaltungen zählen nicht; Gleichstand = keine Mehrheit, die Lehrkraft kann neu abstimmen lassen).
- Die „Beispielstadt“ der Bürgermeister:in und die Demo-Antworten der Stelle sind fiktiv.
- Offen für HJ: Dürfen Vorlagen/Boilerplate genutzt werden (bei den Organisatoren fragen)? Name „Demokratie-Atlas“ oder kürzerer Spielname? Pilotschule und Teamname für die Folien.

## Team 

Dieses Projekt ist im Rahmen eines Hackathons des Zentrums für Angewandte Künstliche Intelligenz (ZAKI) an der Frankfurt University of Applied Sciences in Kooperation mit AI Frankfurt Rhein-Main e. V. gemeinsam von **Biruk Tasew** (`@Meine-Wenigkeit-biruk`) und **Haitham Jwaid** (`@HaithamJwaid`) entstanden - und wurde von der Jury mit dem 1. Platz ausgezeichnet.
Wir haben das Konzept, die Spiellogik und die Umsetzung von Anfang bis Ende zusammen erarbeitet, unterstützt durch KI-Werkzeuge beim Programmieren und Testen.


