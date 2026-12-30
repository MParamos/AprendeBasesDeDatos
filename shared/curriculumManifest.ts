/**
 * Single source of truth for the Aprende Bases de Datos curriculum manifest.
 *
 * Declares all 5 themed worlds, 28 progressive levels (84 maximum stars),
 * 4 autonomous milestone challenges (38 total milestones), persistence modes,
 * prerequisite links, and localized titles/descriptions in ES, EN, and FR.
 */

export type SupportedLang = "es" | "en" | "fr";

export type LocalizedText = Readonly<Record<SupportedLang, string>>;

export type WorldId = "M1" | "M2" | "M3" | "M4" | "M5";

export type LevelId =
  | "N01"
  | "N02"
  | "N03"
  | "N04"
  | "N05"
  | "N06"
  | "N07"
  | "N08"
  | "N09"
  | "N10"
  | "N11"
  | "N12"
  | "N13"
  | "N14"
  | "N15"
  | "N16"
  | "N17"
  | "N18"
  | "N19"
  | "N20"
  | "N21"
  | "N22"
  | "N23"
  | "N24"
  | "N25"
  | "N26"
  | "N27"
  | "N28";

export type LevelKind = "concept" | "sql_guided" | "challenge";

export type PersistenceMode = "none" | "world_chain" | "clean_db";

export interface WorldManifestEntry {
  readonly id: WorldId;
  readonly order: number;
  readonly icon: string;
  readonly themeSlug: string;
  readonly maxStars: number;
  readonly title: LocalizedText;
  readonly subtitle: LocalizedText;
  readonly levelIds: readonly LevelId[];
}

export interface LevelManifestEntry {
  readonly id: LevelId;
  readonly order: number;
  readonly code: string;
  readonly worldId: WorldId;
  readonly kind: LevelKind;
  readonly persistenceMode: PersistenceMode;
  readonly maxStars: 3;
  readonly milestoneCount: number;
  readonly prerequisiteLevelId: LevelId | null;
  readonly title: LocalizedText;
  readonly shortDesc: LocalizedText;
  readonly topicTags: readonly string[];
}

/**
 * Default grading weights used by the local teacher batch grader (`/corrector`).
 * Half the score comes from total best stars (out of 84) and half from
 * milestones earned across the four autonomous challenges (out of 38).
 */
export const GRADING_WEIGHTS = {
  starsWeight: 0.5,
  challengeMilestonesWeight: 0.5,
  maxGrade: 10,
} as const;

export const WORLDS: readonly WorldManifestEntry[] = [
  {
    id: "M1",
    order: 1,
    icon: "🏛️",
    themeSlug: "data-academy",
    maxStars: 21,
    title: {
      es: "Academia de los Datos",
      en: "Data Academy",
      fr: "Académie des Données",
    },
    subtitle: {
      es: "Fundamentos, modelo relacional y Reglas de Codd",
      en: "Foundations, relational model & Codd's Rules",
      fr: "Fondamentaux, modèle relationnel et règles de Codd",
    },
    levelIds: ["N01", "N02", "N03", "N04", "N05", "N06", "N07"],
  },
  {
    id: "M2",
    order: 2,
    icon: "🕹️",
    themeSlug: "pixelvault",
    maxStars: 24,
    title: {
      es: "PixelVault",
      en: "PixelVault",
      fr: "PixelVault",
    },
    subtitle: {
      es: "Tienda retro · DDL y operaciones CRUD",
      en: "Retro game shop · DDL & CRUD operations",
      fr: "Boutique rétro · DDL et opérations CRUD",
    },
    levelIds: ["N08", "N09", "N10", "N11", "N12", "N13", "N14", "N15"],
  },
  {
    id: "M3",
    order: 3,
    icon: "🏦",
    themeSlug: "codd-bank",
    maxStars: 12,
    title: {
      es: "Banco Codd",
      en: "Codd Bank",
      fr: "Banque Codd",
    },
    subtitle: {
      es: "Cámara acorazada · Transacciones y ACID",
      en: "The vault · Transactions & ACID safety",
      fr: "Le coffre-fort · Transactions et ACID",
    },
    levelIds: ["N16", "N17", "N18", "N19"],
  },
  {
    id: "M4",
    order: 4,
    icon: "🏟️",
    themeSlug: "stats-arena",
    maxStars: 12,
    title: {
      es: "Arena Estadística",
      en: "Stats Arena",
      fr: "Arène Statistique",
    },
    subtitle: {
      es: "Liga de eSports · Agregaciones y resúmenes",
      en: "eSports league · Aggregations & summaries",
      fr: "Ligue eSports · Agrégations et synthèses",
    },
    levelIds: ["N20", "N21", "N22", "N23"],
  },
  {
    id: "M5",
    order: 5,
    icon: "📚",
    themeSlug: "alexandria",
    maxStars: 15,
    title: {
      es: "Alejandría",
      en: "Alexandria",
      fr: "Alexandrie",
    },
    subtitle: {
      es: "Red bibliotecaria · Claves foráneas y JOINs",
      en: "Library network · Foreign keys & JOINs",
      fr: "Réseau bibliothécaire · Clés étrangères et JOIN",
    },
    levelIds: ["N24", "N25", "N26", "N27", "N28"],
  },
] as const;

export const LEVELS: readonly LevelManifestEntry[] = [
  // === World 1: Data Academy (N01–N07 · 21 stars) ===
  {
    id: "N01",
    order: 1,
    code: "01",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: null,
    title: {
      es: "¿Qué es una base de datos?",
      en: "What Is a Database?",
      fr: "Qu'est-ce qu'une base de données ?",
    },
    shortDesc: {
      es: "Compara notas caóticas frente a datos estructurados, persistentes y consultables.",
      en: "Compare messy notes against structured, persistent, queryable data.",
      fr: "Comparez des notes éparses à des données structurées, persistantes et interrogeables.",
    },
    topicTags: ["concepts", "structure", "persistence"],
  },
  {
    id: "N02",
    order: 2,
    code: "02",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N01",
    title: {
      es: "¿Qué es un SGBD?",
      en: "What Is a DBMS?",
      fr: "Qu'est-ce qu'un SGBD ?",
    },
    shortDesc: {
      es: "Actúa como el guardián entre apps y datos: permisos, integridad, concurrencia y copias.",
      en: "Act as the gatekeeper between apps and data: security, integrity, concurrency, and recovery.",
      fr: "Jouez le rôle du gardien entre applications et données : sécurité, intégrité, concurrence et sauvegarde.",
    },
    topicTags: ["dbms", "concurrency", "integrity"],
  },
  {
    id: "N03",
    order: 3,
    code: "03",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N02",
    title: {
      es: "Tipos de bases de datos",
      en: "Types of Databases",
      fr: "Types de bases de données",
    },
    shortDesc: {
      es: "Explora el mismo dato en cuatro modelos sincronizados: relacional, documental, clave-valor y grafos.",
      en: "Inspect the exact same data across four synced models: relational, document, key-value, and graph.",
      fr: "Observez la même donnée dans quatre modèles synchronisés : relationnel, documentaire, clé-valeur et graphes.",
    },
    topicTags: ["relational", "nosql", "polyglot"],
  },
  {
    id: "N04",
    order: 4,
    code: "04",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N03",
    title: {
      es: "Los motores del mundo real",
      en: "Real-World Database Engines",
      fr: "Les moteurs du monde réel",
    },
    shortDesc: {
      es: "Compara PostgreSQL, MySQL, MariaDB, SQLite, MongoDB y Firebase según requisitos reales.",
      en: "Compare PostgreSQL, MySQL, MariaDB, SQLite, MongoDB, and Firebase against real requirements.",
      fr: "Comparez PostgreSQL, MySQL, MariaDB, SQLite, MongoDB et Firebase selon des besoins concrets.",
    },
    topicTags: ["sqlite", "postgresql", "mariadb"],
  },
  {
    id: "N05",
    order: 5,
    code: "05",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N04",
    title: {
      es: "¿Por qué bases de datos relacionales?",
      en: "Why Relational Databases?",
      fr: "Pourquoi les bases relationnelles ?",
    },
    shortDesc: {
      es: "Detecta redundancia y anomalías de inserción, actualización y borrado en una tabla plana.",
      en: "Spot redundancy plus insertion, update, and deletion anomalies in a flat table.",
      fr: "Repérez la redondance et les anomalies d'insertion, de mise à jour et de suppression dans une table plate.",
    },
    topicTags: ["anomalies", "normalization", "sql"],
  },
  {
    id: "N06",
    order: 6,
    code: "06",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N05",
    title: {
      es: "Las Reglas de Codd (0 a 12)",
      en: "Codd's Rules (0 to 12)",
      fr: "Les règles de Codd (0 à 12)",
    },
    shortDesc: {
      es: "Recorre el manifiesto relacional de Edgar F. Codd y resuelve 8 inspecciones de violaciones.",
      en: "Walk through Edgar F. Codd's relational manifesto and solve 8 rule-violation inspections.",
      fr: "Parcourez le manifeste relationnel d'Edgar F. Codd et résolvez 8 inspections de violations.",
    },
    topicTags: ["codd", "null", "integrity"],
  },
  {
    id: "N07",
    order: 7,
    code: "07",
    worldId: "M1",
    kind: "concept",
    persistenceMode: "none",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N06",
    title: {
      es: "Anatomía relacional, Índices y CRUD",
      en: "Relational Anatomy, Indexes & CRUD",
      fr: "Anatomie relationnelle, Index et CRUD",
    },
    shortDesc: {
      es: "Identifica filas, columnas, PK/FK, compara Full Scan vs. B-Tree y domina la rueda CRUD.",
      en: "Identify rows, columns, PK/FK, compare Full Scan vs. B-Tree, and master the CRUD wheel.",
      fr: "Identifiez lignes, colonnes, PK/FK, comparez Scan complet et B-Tree et maîtrisez la roue CRUD.",
    },
    topicTags: ["pk", "indexes", "crud"],
  },

  // === World 2: PixelVault (N08–N15 · 24 stars) ===
  {
    id: "N08",
    order: 8,
    code: "08",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N07",
    title: {
      es: "CREATE TABLE I — Tu primera tabla",
      en: "CREATE TABLE I — Your First Table",
      fr: "CREATE TABLE I — Votre première table",
    },
    shortDesc: {
      es: "Define la estructura de la tabla `videojuegos` con tipos adecuados y clave primaria.",
      en: "Define the `videojuegos` table schema with proper column types and a primary key.",
      fr: "Définissez le schéma de la table `videojuegos` avec des types adaptés et une clé primaire.",
    },
    topicTags: ["DDL", "CREATE TABLE", "PRIMARY KEY"],
  },
  {
    id: "N09",
    order: 9,
    code: "09",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N08",
    title: {
      es: "INSERT I — Llena el escaparate",
      en: "INSERT I — Stock the Shelf",
      fr: "INSERT I — Remplissez la vitrine",
    },
    shortDesc: {
      es: "Inserta tus propios videojuegos con datos libres válidos y prueba la inserción múltiple.",
      en: "Insert your own video games with valid custom data and practice multi-row inserts.",
      fr: "Insérez vos propres jeux vidéo avec des données valides et essayez l'insertion multiple.",
    },
    topicTags: ["CRUD", "INSERT", "VALUES"],
  },
  {
    id: "N10",
    order: 10,
    code: "10",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N09",
    title: {
      es: "SELECT I — Explora y filtra",
      en: "SELECT I — Explore & Filter",
      fr: "SELECT I — Explorez et filtrez",
    },
    shortDesc: {
      es: "Proyecta columnas concretas y filtra tu propio catálogo usando condiciones WHERE.",
      en: "Project specific columns and filter your own catalog with WHERE conditions.",
      fr: "Projetez des colonnes précises et filtrez votre catalogue avec des conditions WHERE.",
    },
    topicTags: ["SELECT", "WHERE", "projection"],
  },
  {
    id: "N11",
    order: 11,
    code: "11",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N10",
    title: {
      es: "UPDATE I — Rebajas sin desastres",
      en: "UPDATE I — Safe Price Updates",
      fr: "UPDATE I — Promotions sans dégâts",
    },
    shortDesc: {
      es: "Modifica filas exactas con WHERE y aprende a evitar sobrescribir toda la tabla.",
      en: "Modify targeted rows using WHERE and learn to avoid overwriting the entire table.",
      fr: "Modifiez des lignes précises avec WHERE sans écraser toute la table.",
    },
    topicTags: ["UPDATE", "SET", "WHERE"],
  },
  {
    id: "N12",
    order: 12,
    code: "12",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N11",
    title: {
      es: "DELETE I — Retirar descatalogados",
      en: "DELETE I — Remove Discontinued Titles",
      fr: "DELETE I — Retirer les titres arrêtés",
    },
    shortDesc: {
      es: "Comprueba primero con SELECT y borra exactamente los registros deseados con WHERE.",
      en: "Verify first with SELECT and delete only the intended rows with WHERE.",
      fr: "Vérifiez d'abord avec SELECT puis supprimez exactement les lignes voulues avec WHERE.",
    },
    topicTags: ["DELETE", "WHERE", "safety"],
  },
  {
    id: "N13",
    order: 13,
    code: "13",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N12",
    title: {
      es: "CREATE TABLE II — Restricciones de calidad",
      en: "CREATE TABLE II — Quality Constraints",
      fr: "CREATE TABLE II — Contraintes de qualité",
    },
    shortDesc: {
      es: "Blinda la tabla `clientes` con NOT NULL, UNIQUE, CHECK y DEFAULT (Regla 10 de Codd).",
      en: "Harden the `clientes` table using NOT NULL, UNIQUE, CHECK, and DEFAULT (Codd's Rule 10).",
      fr: "Protégez la table `clientes` avec NOT NULL, UNIQUE, CHECK et DEFAULT (Règle 10 de Codd).",
    },
    topicTags: ["NOT NULL", "UNIQUE", "CHECK", "DEFAULT"],
  },
  {
    id: "N14",
    order: 14,
    code: "14",
    worldId: "M2",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N13",
    title: {
      es: "SELECT II — Búsquedas de precisión",
      en: "SELECT II — Precision Searches",
      fr: "SELECT II — Recherches de précision",
    },
    shortDesc: {
      es: "Domina AND/OR, LIKE, BETWEEN, IN, ORDER BY, LIMIT y DISTINCT.",
      en: "Master AND/OR, LIKE, BETWEEN, IN, ORDER BY, LIMIT, and DISTINCT.",
      fr: "Maîtrisez AND/OR, LIKE, BETWEEN, IN, ORDER BY, LIMIT et DISTINCT.",
    },
    topicTags: ["LIKE", "BETWEEN", "ORDER BY", "LIMIT"],
  },
  {
    id: "N15",
    order: 15,
    code: "15",
    worldId: "M2",
    kind: "challenge",
    persistenceMode: "clean_db",
    maxStars: 3,
    milestoneCount: 10,
    prerequisiteLevelId: "N14",
    title: {
      es: "Reto #1 — Inaugura tu propia tienda",
      en: "Challenge #1 — Launch Your Own Shop",
      fr: "Défi #1 — Ouvrez votre boutique",
    },
    shortDesc: {
      es: "Reto autónomo con 10 hitos: diseña, puebla, consulta y mantén una tienda con tu firma.",
      en: "Autonomous 10-milestone challenge: design, populate, query, and maintain your signed shop.",
      fr: "Défi autonome à 10 jalons : concevez, peuplez, interrogez et gérez votre boutique signée.",
    },
    topicTags: ["challenge", "DDL", "CRUD"],
  },

  // === World 3: Codd Bank (N16–N19 · 12 stars) ===
  {
    id: "N16",
    order: 16,
    code: "16",
    worldId: "M3",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N15",
    title: {
      es: "Transacciones: BEGIN y COMMIT",
      en: "Transactions: BEGIN & COMMIT",
      fr: "Transactions : BEGIN et COMMIT",
    },
    shortDesc: {
      es: "Comprende ACID y confirma cambios pendientes con seguridad desde el borrador de transacción.",
      en: "Understand ACID and safely commit staged changes from an open transaction.",
      fr: "Comprenez ACID et validez vos changements en attente en toute sécurité.",
    },
    topicTags: ["ACID", "BEGIN", "COMMIT"],
  },
  {
    id: "N17",
    order: 17,
    code: "17",
    worldId: "M3",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N16",
    title: {
      es: "Arrepentirse a tiempo: ROLLBACK",
      en: "Undo Safely: ROLLBACK",
      fr: "Revenir en arrière : ROLLBACK",
    },
    shortDesc: {
      es: "Simula un error grave dentro de BEGIN y restaura todos los saldos intactos con ROLLBACK.",
      en: "Simulate a critical mistake inside BEGIN and restore every balance intact with ROLLBACK.",
      fr: "Simulez une erreur critique dans BEGIN et restaurez tous les soldes avec ROLLBACK.",
    },
    topicTags: ["ROLLBACK", "atomicity", "safety"],
  },
  {
    id: "N18",
    order: 18,
    code: "18",
    worldId: "M3",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N17",
    title: {
      es: "Atomicidad y SAVEPOINT",
      en: "Atomicity & SAVEPOINT",
      fr: "Atomicité et SAVEPOINT",
    },
    shortDesc: {
      es: "Ejecuta una transferencia atómica y revierte solo un tramo mediante SAVEPOINT / ROLLBACK TO.",
      en: "Run an atomic transfer and roll back only one step with SAVEPOINT / ROLLBACK TO.",
      fr: "Effectuez un virement atomique et annulez une étape précise grâce à SAVEPOINT / ROLLBACK TO.",
    },
    topicTags: ["SAVEPOINT", "ROLLBACK TO", "transfers"],
  },
  {
    id: "N19",
    order: 19,
    code: "19",
    worldId: "M3",
    kind: "challenge",
    persistenceMode: "clean_db",
    maxStars: 3,
    milestoneCount: 8,
    prerequisiteLevelId: "N18",
    title: {
      es: "Reto #2 — Auditoría en la Cámara Acorazada",
      en: "Challenge #2 — Vault Audit",
      fr: "Défi #2 — Audit du coffre-fort",
    },
    shortDesc: {
      es: "Reto autónomo con 8 hitos: opera cuentas, revierte desastres y cuadra una transferencia atómica.",
      en: "Autonomous 8-milestone challenge: manage accounts, revert errors, and balance atomic transfers.",
      fr: "Défi autonome à 8 jalons : gérez des comptes, annulez des erreurs et équilibrez un virement.",
    },
    topicTags: ["challenge", "ACID", "SAVEPOINT"],
  },

  // === World 4: Stats Arena (N20–N23 · 12 stars) ===
  {
    id: "N20",
    order: 20,
    code: "20",
    worldId: "M4",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N19",
    title: {
      es: "Funciones de agregación y AS",
      en: "Aggregate Functions & AS",
      fr: "Fonctions d'agrégation et AS",
    },
    shortDesc: {
      es: "Resume partidas con COUNT, SUM, AVG, ROUND, MIN, MAX y alias claros.",
      en: "Summarize matches using COUNT, SUM, AVG, ROUND, MIN, MAX, and readable aliases.",
      fr: "Résumez les matchs avec COUNT, SUM, AVG, ROUND, MIN, MAX et des alias clairs.",
    },
    topicTags: ["COUNT", "SUM", "AVG", "AS"],
  },
  {
    id: "N21",
    order: 21,
    code: "21",
    worldId: "M4",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N20",
    title: {
      es: "Agrupar datos: GROUP BY",
      en: "Grouping Rows: GROUP BY",
      fr: "Regrouper les données : GROUP BY",
    },
    shortDesc: {
      es: "Visualiza cómo se apilan filas por equipo, jugador o mapa antes de colapsar en métricas.",
      en: "Visualize rows stacking by team, player, or map before collapsing into summary metrics.",
      fr: "Visualisez le regroupement des lignes par équipe, joueur ou carte avant agrégation.",
    },
    topicTags: ["GROUP BY", "aggregation", "ORDER BY"],
  },
  {
    id: "N22",
    order: 22,
    code: "22",
    worldId: "M4",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N21",
    title: {
      es: "WHERE vs. HAVING",
      en: "WHERE vs. HAVING",
      fr: "WHERE vs HAVING",
    },
    shortDesc: {
      es: "Aprende el orden real de ejecución SQL para filtrar filas antes y grupos después.",
      en: "Learn SQL's real execution order to filter rows first and groups second.",
      fr: "Maîtrisez l'ordre d'exécution SQL pour filtrer les lignes puis les groupes.",
    },
    topicTags: ["HAVING", "WHERE", "execution-order"],
  },
  {
    id: "N23",
    order: 23,
    code: "23",
    worldId: "M4",
    kind: "challenge",
    persistenceMode: "clean_db",
    maxStars: 3,
    milestoneCount: 8,
    prerequisiteLevelId: "N22",
    title: {
      es: "Reto #3 — Informe de Temporada",
      en: "Challenge #3 — Season Report",
      fr: "Défi #3 — Rapport de saison",
    },
    shortDesc: {
      es: "Reto autónomo con 8 hitos: genera estadísticas, filtros de grupo y rankings Top 3.",
      en: "Autonomous 8-milestone challenge: deliver stats, group filters, and Top 3 leaderboards.",
      fr: "Défi autonome à 8 jalons : produisez statistiques, filtres de groupes et classements Top 3.",
    },
    topicTags: ["challenge", "GROUP BY", "HAVING"],
  },

  // === World 5: Alexandria (N24–N28 · 15 stars) ===
  {
    id: "N24",
    order: 24,
    code: "24",
    worldId: "M5",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N23",
    title: {
      es: "Tablas conectadas: FOREIGN KEY",
      en: "Connected Tables: FOREIGN KEY",
      fr: "Tables reliées : FOREIGN KEY",
    },
    shortDesc: {
      es: "Activa integridad referencial real impidiendo registros huérfanos entre autores y libros.",
      en: "Enforce true referential integrity preventing orphan records between authors and books.",
      fr: "Imposez l'intégrité référentielle réelle pour bloquer les enregistrements orphelins.",
    },
    topicTags: ["FOREIGN KEY", "references", "integrity"],
  },
  {
    id: "N25",
    order: 25,
    code: "25",
    worldId: "M5",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N24",
    title: {
      es: "Unir tablas: INNER JOIN",
      en: "Joining Tables: INNER JOIN",
      fr: "Joindre des tables : INNER JOIN",
    },
    shortDesc: {
      es: "Cruza dos y tres tablas por sus claves coincidentes con alias cortos y filtros.",
      en: "Match two and three tables on shared keys using short aliases and filters.",
      fr: "Croisez deux et trois tables par leurs clés avec alias courts et filtres.",
    },
    topicTags: ["INNER JOIN", "aliases", "multi-table"],
  },
  {
    id: "N26",
    order: 26,
    code: "26",
    worldId: "M5",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N25",
    title: {
      es: "Que nadie se quede fuera: LEFT JOIN e IS NULL",
      en: "Leave No Row Behind: LEFT JOIN & IS NULL",
      fr: "N'oublier personne : LEFT JOIN et IS NULL",
    },
    shortDesc: {
      es: "Conserva filas sin pareja con NULL y distingue COUNT(col) frente a COUNT(*).",
      en: "Preserve unmatched rows with NULL and distinguish COUNT(col) from COUNT(*).",
      fr: "Conservez les lignes sans correspondance avec NULL et distinguez COUNT(col) de COUNT(*).",
    },
    topicTags: ["LEFT JOIN", "IS NULL", "COUNT"],
  },
  {
    id: "N27",
    order: 27,
    code: "27",
    worldId: "M5",
    kind: "sql_guided",
    persistenceMode: "world_chain",
    maxStars: 3,
    milestoneCount: 0,
    prerequisiteLevelId: "N26",
    title: {
      es: "El combo maestro: JOIN + GROUP BY + HAVING",
      en: "Master Combo: JOIN + GROUP BY + HAVING",
      fr: "Combo maître : JOIN + GROUP BY + HAVING",
    },
    shortDesc: {
      es: "Combina cruces multi-tabla, filtros WHERE, agrupaciones, HAVING, ORDER BY y LIMIT.",
      en: "Combine multi-table joins, WHERE filters, grouping, HAVING, ORDER BY, and LIMIT.",
      fr: "Combinez jointures multi-tables, WHERE, regroupements, HAVING, ORDER BY et LIMIT.",
    },
    topicTags: ["JOIN", "GROUP BY", "HAVING"],
  },
  {
    id: "N28",
    order: 28,
    code: "28",
    worldId: "M5",
    kind: "challenge",
    persistenceMode: "clean_db",
    maxStars: 3,
    milestoneCount: 12,
    prerequisiteLevelId: "N27",
    title: {
      es: "Reto Final #4 — Arquitecto de Alejandría",
      en: "Final Challenge #4 — Architect of Alexandria",
      fr: "Défi final #4 — Architecte d'Alexandrie",
    },
    shortDesc: {
      es: "Proyecto integrador de 12 hitos: esquema 3 tablas con FK, CRUD, transacciones y JOINs.",
      en: "Capstone 12-milestone project: 3-table FK schema, CRUD, transactions, and JOINs.",
      fr: "Projet intégrateur à 12 jalons : schéma 3 tables avec FK, CRUD, transactions et JOIN.",
    },
    topicTags: ["challenge", "capstone", "FOREIGN KEY", "JOIN"],
  },
] as const;

export const TOTAL_LEVELS = LEVELS.length;
export const TOTAL_MAX_STARS = WORLDS.reduce((acc, world) => acc + world.maxStars, 0);
export const TOTAL_CHALLENGE_MILESTONES = LEVELS.reduce(
  (acc, level) => acc + level.milestoneCount,
  0,
);

const WORLD_MAP: ReadonlyMap<WorldId, WorldManifestEntry> = new Map(
  WORLDS.map((world) => [world.id, world]),
);

const LEVEL_MAP: ReadonlyMap<LevelId, LevelManifestEntry> = new Map(
  LEVELS.map((level) => [level.id, level]),
);

export function getWorldById(worldId: WorldId): WorldManifestEntry {
  const world = WORLD_MAP.get(worldId);
  if (!world) {
    throw new Error(`Unknown world ID: ${worldId}`);
  }
  return world;
}

export function getLevelById(levelId: LevelId): LevelManifestEntry {
  const level = LEVEL_MAP.get(levelId);
  if (!level) {
    throw new Error(`Unknown level ID: ${levelId}`);
  }
  return level;
}

export function getLevelsForWorld(worldId: WorldId): readonly LevelManifestEntry[] {
  return getWorldById(worldId).levelIds.map((id) => getLevelById(id));
}

export function getNextLevelId(levelId: LevelId): LevelId | null {
  const level = getLevelById(levelId);
  const next = LEVELS.find((entry) => entry.order === level.order + 1);
  return next ? next.id : null;
}

export const ALL_WORLD_IDS: readonly WorldId[] = ["M1", "M2", "M3", "M4", "M5"] as const;

const WORLD_LABEL_PREFIX: Readonly<Record<SupportedLang, string>> = {
  es: "Mundo",
  en: "World",
  fr: "Monde",
};

/** Returns the localized full world label (e.g. `Mundo 1`, `World 1`, `Monde 1`). */
export function formatWorldLabel(worldId: WorldId, lang: SupportedLang): string {
  return `${WORLD_LABEL_PREFIX[lang]} ${getWorldById(worldId).order}`;
}

/**
 * Deduplicates, filters, and sorts selected worlds by curriculum order.
 * Defaults to all 5 worlds when omitted or empty.
 */
export function normalizeSelectedWorlds(worlds?: readonly WorldId[]): WorldId[] {
  if (!worlds || worlds.length === 0) return [...ALL_WORLD_IDS];
  const validSet = new Set<WorldId>();
  for (const id of worlds) {
    if (WORLD_MAP.has(id)) validSet.add(id);
  }
  if (validSet.size === 0) return [...ALL_WORLD_IDS];
  return ALL_WORLD_IDS.filter((id) => validSet.has(id));
}

/** Returns all levels belonging to `selectedWorlds` ordered sequentially. */
export function getSelectedLevels(selectedWorlds: readonly WorldId[]): LevelManifestEntry[] {
  const chosenSet = new Set<WorldId>(normalizeSelectedWorlds(selectedWorlds));
  return LEVELS.filter((level) => chosenSet.has(level.worldId));
}

/** Computes total maximum achievable stars across `selectedWorlds`. */
export function getMaxStarsForWorlds(selectedWorlds: readonly WorldId[]): number {
  return normalizeSelectedWorlds(selectedWorlds).reduce(
    (sum, worldId) => sum + getWorldById(worldId).maxStars,
    0,
  );
}

/**
 * Returns the next level ID inside the student's selected itinerary,
 * cleanly bridging non-consecutive worlds (e.g. `N07 → N16` for `[M1, M3]`).
 */
export function getNextLevelIdInSelection(
  levelId: LevelId,
  selectedWorlds: readonly WorldId[],
): LevelId | null {
  const itinerary = getSelectedLevels(selectedWorlds);
  const idx = itinerary.findIndex((entry) => entry.id === levelId);
  if (idx < 0 || idx >= itinerary.length - 1) return null;
  return itinerary[idx + 1]!.id;
}
