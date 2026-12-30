[🇬🇧 English](#english) | [🇪🇸 Español](#español) | [🇫🇷 Français](#français)

---

### 📚 Online Documentation (GitHub Pages)
- [🇬🇧 Read the English documentation (Default)](https://mparamos.github.io/AprendeBasesDeDatos/en/index.html)
- [🇪🇸 Leer la documentación en Español](https://mparamos.github.io/AprendeBasesDeDatos/es/index.html)
- [🇫🇷 Lire la documentation en Français](https://mparamos.github.io/AprendeBasesDeDatos/fr/index.html)

---

<a name="english"></a>
# Learn Databases — Aprende Bases de Datos (English)

A 100% static, browser-executed educational platform for learning **relational databases and SQL from absolute zero**, powered by real **SQLite 3 in WebAssembly (`sql.js@1.17.0`)**, featuring a gamified **5-world / 28-level / 84-star** progression map, interactive step-by-step infographics, 5 live SQL visualizers, SHA-256-signed portable `.zip` save files, a trilingual interface (**EN · ES · FR**), and a zero-upload local teacher batch grader (`/corrector`).

Production routes (behind SWAG/Nginx):
- **Learning Lab:** `/aprende-bases-de-datos/`
- **Local Teacher Batch Grader:** `/aprende-bases-de-datos/corrector` (and `/corrector/`)

## 🔒 Zero-Backend Privacy Model
- **Zero Server PII & Zero Tracking Cookies:** The container (`nginx:1.27-alpine`) serves only static files. No accounts, backend databases, or tracking cookies exist; `/corrector` runs strictly in browser RAM.
- **Encrypted Temporary Recovery (`IndexedDB`):** During play, progress (levels, World 1 answers, SQL replay commands, and editor drafts) is stored temporarily in `IndexedDB` encrypted via Web Crypto (`PBKDF2`/`AES-GCM`) using the student's normalized identity plus a unique one-time 6-digit PIN (never auto-resumed, auto-purged after 90 min or date change, locked after 5 min of inactivity).
- **Portable Signed Saves (`.zip`):** Downloading and safeguarding the SHA-256-signed `.zip` (off the classroom PC, e.g. cloud or email) is the only guaranteed way to keep progress across shutdowns or different computers. New `.zip` saves store a salted PIN hash verified on load (while remaining readable by `/corrector`).

## 🗺️ Curriculum: 5 Worlds · 28 Levels · 84 Stars · 38 Challenge Milestones
| World | Theme | Levels | Stars | Focus |
| :--- | :--- | :---: | :---: | :--- |
| **M1** | Data Academy | `N01`–`N07` | 21 ★ | Core concepts, DBMS, data models, real engines, relational choice, **Codd's Rules (0–12)**, anatomy, B-Tree indexes & CRUD |
| **M2** | PixelVault | `N08`–`N15` | 24 ★ | DDL & CRUD (`CREATE TABLE`, `INSERT`, `SELECT`, `UPDATE`, `DELETE`, constraints, `LIKE`/`BETWEEN`/`ORDER BY`/`LIMIT`) + Challenge #1 (10 milestones) |
| **M3** | Codd Bank | `N16`–`N19` | 12 ★ | Transactions & ACID (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`) + Challenge #2 (8 milestones) |
| **M4** | Stats Arena | `N20`–`N23` | 12 ★ | Aggregations (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY`, `HAVING`) + visualizers + Challenge #3 (8 milestones) |
| **M5** | Alexandria | `N24`–`N28` | 15 ★ | Relational design & joins (`FOREIGN KEY`, `INNER JOIN`, `LEFT JOIN`, `IS NULL`, multi-clause combos) + visualizers + Final Challenge #4 (12 milestones) |

## 🏗️ Key Features & Engineering
- **Vendored `sql.js@1.17.0` WASM:** Zero CDN dependency, `PRAGMA foreign_keys = ON` always enabled, Damerau-Levenshtein trilingual error translator, and `write_without_where` safety alerts with instant Undo.
- **Policy A+B Persistence & History:** World-scoped incremental SQLite chains, isolated Improvement Mode replays (`Attempt 1..N` append-only), and explicit Branch Reset.
- **Local Batch Grader (`/corrector`):** 5 local forensic checks (`integrity_mismatch`, `zero_history_with_progress`, `fast_completion`, `high_paste_ratio`, `signature_name_mismatch`), 3 cross-student copy alerts (`duplicate_zip`, `duplicate_sql_history`, `duplicate_custom_data`), 22-column OWASP CSV/TSV export, and 2 MiB `teacher-labels.json` codec.
- **Pure Domain Boundary:** Enforced automatically by `tests/unit/domainBoundary.test.ts` (zero DOM/UI/engine imports inside `web/src/domain/`).
- **Trilingual Reactivity & Docs:** Full ES/EN/FR parity across app, `/corrector`, `.txt` reports, and GitHub Pages `docs/` (zero TTS in v1; `InfographicStep` prepared for v2).

## ⚡ Quick Start & Verification (Bun + Docker, Zero `npm`)

Prerequisites: **Bun ≥ 1.1** (never use `npm` or `npx`) and **Docker**.

```bash
bun install --frozen-lockfile
bun run typecheck
bun test tests/unit
bun test tests/integration
bun run build:web
bun run test:e2e
docker compose up -d --build
```

## 🤖 AI-Assisted Development
Built through human–AI pair programming under continuous human architectural review, gated by automated unit tests, real-WASM integration tests, static build verification, Docker Alpine test runs, and 6 headless Chromium Playwright E2E specs.

## 📜 License & Credits
Authored by [Miguel Páramos](https://www.miguelparamos.com) (© 2026) under **GNU General Public License v3.0 (GPLv3)**. See [`LICENSE`](LICENSE) and [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md) (**SQLite** Public Domain, **sql.js** MIT, **fflate** MIT, **Nginx** BSD 2-Clause, **Playwright** Apache 2.0).

---

<a name="español"></a>
# Aprende Bases de Datos (Español)

Plataforma educativa web 100 % estática ejecutada en el navegador para aprender **bases de datos relacionales y SQL desde cero absoluto**, impulsada por **SQLite 3 real en WebAssembly (`sql.js@1.17.0`)**, con un mapa gamificado de **5 mundos / 28 pantallas / 84 estrellas**, infografías paso a paso, 5 visualizadores SQL interactivos, guardado portable `.zip` firmado con SHA-256, interfaz trilingüe (**ES · EN · FR**) y corrector docente local sin subidas (`/corrector`).

Rutas de producción (detrás de SWAG/Nginx):
- **Laboratorio:** `/aprende-bases-de-datos/`
- **Corrector docente local:** `/aprende-bases-de-datos/corrector` (y `/corrector/`)

## 🔒 Modelo de Privacidad Sin Backend
- **Cero Datos en Servidor y Cero Cookies:** El contenedor (`nginx:1.27-alpine`) sirve únicamente archivos estáticos. `/corrector` funciona solo en RAM.
- **Recuperación Temporal Cifrada (`IndexedDB`):** Durante la partida se guarda una copia temporal cifrada con Web Crypto (`PBKDF2`/`AES-GCM`) usando nombre, apellidos, curso (si se indicó) y un PIN único de 6 dígitos mostrado una sola vez (sin auto-reanudación, caducidad de 90 min / cambio de día y bloqueo por 5 min de inactividad).
- **Guardado Portable Firmado (`.zip`):** Descargar y custodiar el `.zip` firmado (fuera del PC de aula: nube o correo) es la única garantía real ante apagados o reinicios. El `.zip` guarda el hash del PIN para exigir verificación al cargarlo (sin impedir la corrección por lotes en `/corrector`).

## 🗺️ Currículo: 5 Mundos · 28 Pantallas · 84 Estrellas · 38 Hitos de Retos
| Mundo | Temática | Pantallas | Estrellas | Enfoque |
| :--- | :--- | :---: | :---: | :--- |
| **M1** | Academia de los Datos | `N01`–`N07` | 21 ★ | Conceptos base, SGBD, modelos, motores reales, por qué relacionales, **Reglas de Codd (0–12)**, anatomía, índices B-Tree y CRUD |
| **M2** | PixelVault | `N08`–`N15` | 24 ★ | DDL y CRUD (`CREATE TABLE`, `INSERT`, `SELECT`, `UPDATE`, `DELETE`, restricciones, `LIKE`/`BETWEEN`/`ORDER BY`/`LIMIT`) + Reto #1 (10 hitos) |
| **M3** | Banco Codd | `N16`–`N19` | 12 ★ | Transacciones y ACID (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`) + Reto #2 (8 hitos) |
| **M4** | Arena Estadística | `N20`–`N23` | 12 ★ | Agregaciones (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY`, `HAVING`) + visualizadores + Reto #3 (8 hitos) |
| **M5** | Alejandría | `N24`–`N28` | 15 ★ | Relaciones y cruces (`FOREIGN KEY`, `INNER JOIN`, `LEFT JOIN`, `IS NULL`, combos) + visualizadores + Reto Final #4 (12 hitos) |

## 🏗️ Características Clave
- **`sql.js@1.17.0` local (cero CDN):** `PRAGMA foreign_keys = ON`, traductor trilingüe con Damerau-Levenshtein y alertas `write_without_where` con Deshacer instantáneo.
- **Política A+B:** cadenas SQLite incrementales por Mundo, Modo Mejora aislado (`Intento 1..N`) y reinicio explícito de rama.
- **Corrector docente (`/corrector`):** 5 alertas locales, 3 cruzadas, exportación CSV/TSV segura OWASP (22 columnas) y etiquetas JSON por SHA-256 (máx. 2 MiB).
- **Documentación y tests completos:** `docs/` trilingüe para GitHub Pages, frontera pura de dominio (`domainBoundary.test.ts`), tests unitarios, integración WASM real y 6 specs E2E Playwright.

## ⚡ Inicio Rápido y Verificación (Bun + Docker, Cero `npm`)
```bash
bun install --frozen-lockfile
bun run typecheck
bun test tests/unit
bun test tests/integration
bun run build:web
bun run test:e2e
docker compose up -d --build
```

## 📜 Licencia y Créditos
Autoría de [Miguel Páramos](https://www.miguelparamos.com) (© 2026) bajo licencia **GNU General Public License v3.0 (GPLv3)**. Consulta [`LICENSE`](LICENSE) y [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).

---

<a name="français"></a>
# Apprendre les Bases de Données — Aprende Bases de Datos (Français)

Plateforme éducative web 100 % statique exécutée dans le navigateur pour apprendre **les bases de données relationnelles et SQL à partir de zéro**, propulsée par **SQLite 3 réel en WebAssembly (`sql.js@1.17.0`)**, avec une carte de **5 mondes / 28 niveaux / 84 étoiles**, des infographies interactives, 5 visualiseurs SQL, des sauvegardes `.zip` signées SHA-256, une interface trilingue (**FR · ES · EN**) et un correcteur enseignant local sans serveur (`/corrector`).

Routes de production (derrière SWAG/Nginx) :
- **Laboratoire :** `/aprende-bases-de-datos/`
- **Correcteur local :** `/aprende-bases-de-datos/corrector` (et `/corrector/`)

## 🔒 Confidentialité Zéro Backend
- **Zéro donnée serveur et zéro cookie :** `nginx:1.27-alpine` sert uniquement des fichiers statiques. `/corrector` fonctionne exclusivement en mémoire vive.
- **Récupération temporaire chiffrée (`IndexedDB`) :** La progression en cours est stockée temporairement et chiffrée via Web Crypto (`PBKDF2`/`AES-GCM`) avec prénom, nom, classe éventuelle et un code PIN unique à 6 chiffres affiché une seule fois (pas de reprise automatique, expiration 90 min / changement de jour, verrouillage après 5 min d'inactivité).
- **Sauvegarde portable signée (`.zip`) :** Télécharger et conserver le `.zip` (cloud ou e-mail) est la seule garantie face à l'extinction ou au redémarrage du poste.
- **Sauvegardes `.zip` Signées :** Reprise multi-jours via archive SHA-256 (rapport `.txt`, `estado.json`, `historial_sql.log` et instantanés SQLite réels).

## 🗺️ Programme : 5 Mondes · 28 Niveaux · 84 Étoiles · 38 Jalons
| Monde | Thème | Niveaux | Étoiles | Contenu |
| :--- | :--- | :---: | :---: | :--- |
| **M1** | Académie des Données | `N01`–`N07` | 21 ★ | Concepts clés, SGBD, modèles, moteurs réels, **règles de Codd (0–12)**, anatomie, index B-Tree et CRUD |
| **M2** | PixelVault | `N08`–`N15` | 24 ★ | DDL & CRUD (`CREATE TABLE`, `INSERT`, `SELECT`, `UPDATE`, `DELETE`, contraintes, `LIKE`/`BETWEEN`/`ORDER BY`/`LIMIT`) + Défi #1 (10 jalons) |
| **M3** | Banque Codd | `N16`–`N19` | 12 ★ | Transactions & ACID (`BEGIN`, `COMMIT`, `ROLLBACK`, `SAVEPOINT`) + Défi #2 (8 jalons) |
| **M4** | Arène Statistique | `N20`–`N23` | 12 ★ | Agrégations (`COUNT`, `SUM`, `AVG`, `MIN`, `MAX`, `GROUP BY`, `HAVING`) + visualiseurs + Défi #3 (8 jalons) |
| **M5** | Alexandrie | `N24`–`N28` | 15 ★ | Relations & jointures (`FOREIGN KEY`, `INNER JOIN`, `LEFT JOIN`, `IS NULL`, combos) + visualiseurs + Défi final #4 (12 jalons) |

## ⚡ Démarrage Rapide (Bun + Docker, Zéro `npm`)
```bash
bun install --frozen-lockfile
bun run typecheck
bun test tests/unit
bun test tests/integration
bun run build:web
bun run test:e2e
docker compose up -d --build
```

## 📜 Licence et Crédits
Projet créé par [Miguel Páramos](https://www.miguelparamos.com) (© 2026) sous licence **GNU General Public License v3.0 (GPLv3)**. Voir [`LICENSE`](LICENSE) et [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md).
