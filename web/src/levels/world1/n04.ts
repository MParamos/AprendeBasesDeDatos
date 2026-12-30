/**
 * World 1 · Level N04 — Real-World Database Engines.
 */

import type { World1LevelDefinition } from "./types";

const ENGINE_OPTIONS = [
  { id: "postgresql", label: { es: "PostgreSQL", en: "PostgreSQL", fr: "PostgreSQL" } },
  { id: "mysql", label: { es: "MySQL", en: "MySQL", fr: "MySQL" } },
  { id: "mariadb", label: { es: "MariaDB", en: "MariaDB", fr: "MariaDB" } },
  { id: "sqlite", label: { es: "SQLite", en: "SQLite", fr: "SQLite" } },
  { id: "mongodb", label: { es: "MongoDB", en: "MongoDB", fr: "MongoDB" } },
  { id: "firebase", label: { es: "Firebase", en: "Firebase", fr: "Firebase" } },
] as const;

export const N04_LEVEL: World1LevelDefinition = {
  id: "N04",
  visualKind: "engine_cards",
  steps: [
    {
      stepId: "n04-s1",
      title: {
        es: "Relacionales servidor: PostgreSQL, MySQL y MariaDB",
        en: "Client-server relational: PostgreSQL, MySQL & MariaDB",
        fr: "Relationnels client-serveur : PostgreSQL, MySQL et MariaDB",
      },
      highlightTargets: ["eng-postgresql", "eng-mysql", "eng-mariadb"],
      captionText: {
        es: "PostgreSQL destaca por rigor SQL y analítica; MySQL es un clásico web; MariaDB nació como fork libre de MySQL tras la compra por Oracle.",
        en: "PostgreSQL leads in SQL rigor and analytics; MySQL powers classic web stacks; MariaDB forked from MySQL to stay fully open-source.",
        fr: "PostgreSQL excelle en rigueur SQL ; MySQL est un classique web ; MariaDB est né comme fork libre de MySQL.",
      },
      focusSelector: '[data-highlight-id="eng-mariadb"]',
    },
    {
      stepId: "n04-s2",
      title: {
        es: "SQLite: el motor embebido que corre AQUÍ",
        en: "SQLite: the embedded engine running HERE",
        fr: "SQLite : le moteur embarqué qui tourne ICI",
      },
      highlightTargets: ["eng-sqlite"],
      captionText: {
        es: "Sin servidor aparte: vive en un único archivo (o en memoria). ¡Es exactamente el motor real que ejecuta esta web en la RAM de tu navegador!",
        en: "No separate server—it lives in one file (or RAM). It is the exact real engine powering this web app inside your browser memory!",
        fr: "Sans serveur dédié : un seul fichier (ou en mémoire). C'est exactement le moteur réel qui tourne dans votre navigateur ici !",
      },
      focusSelector: '[data-highlight-id="eng-sqlite"]',
    },
    {
      stepId: "n04-s3",
      title: {
        es: "Motores NoSQL y nube: MongoDB y Firebase",
        en: "NoSQL & cloud engines: MongoDB & Firebase",
        fr: "Moteurs NoSQL et cloud : MongoDB et Firebase",
      },
      highlightTargets: ["eng-mongodb", "eng-firebase"],
      captionText: {
        es: "MongoDB almacena documentos JSON variables; Firebase ofrece sincronización en tiempo real en la nube para prototipos y apps móviles.",
        en: "MongoDB stores flexible JSON documents; Firebase delivers managed real-time cloud sync for mobile prototypes.",
        fr: "MongoDB stocke des documents JSON flexibles ; Firebase propose une synchronisation cloud temps réel pour applis mobiles.",
      },
      focusSelector: '[data-highlight-id="eng-mongodb"]',
    },
    {
      stepId: "n04-s4",
      title: {
        es: "Elige con criterio de arquitectura",
        en: "Choose by architecture constraints",
        fr: "Choisissez selon l'architecture",
      },
      highlightTargets: ["eng-postgresql", "eng-sqlite", "eng-mongodb", "eng-firebase"],
      captionText: {
        es: "No mires solo la moda: compara licencia, presupuesto, si hace falta modo offline o servidor dedicado y qué tipo de datos manejas.",
        en: "Look beyond hype: weigh license, budget, offline vs. client-server architecture, and the shape of your data.",
        fr: "Regardez au-delà des modes : licence, budget, hors-ligne vs client-serveur et forme des données.",
      },
    },
  ],
  practiceTitle: {
    es: "Consultor técnico: elige el motor adecuado",
    en: "Tech consultant: pick the right engine",
    fr: "Consultant technique : choisissez le bon moteur",
  },
  practiceIntro: {
    es: "Analiza los requisitos de cada cliente y selecciona el SGBD que mejor encaja.",
    en: "Read each client's brief and recommend the best-fitting database engine.",
    fr: "Analysez les besoins de chaque client et recommandez le moteur adapté.",
  },
  practiceTasks: [
    {
      id: "n04-p1",
      prompt: {
        es: "App móvil de notas offline que guarda todo dentro del propio teléfono sin servidor.",
        en: "Offline mobile notes app storing everything inside the phone with no server.",
        fr: "Appli mobile de notes hors-ligne stockant tout sur le téléphone sans serveur.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "00b2a018b0c99e5dd2a0b8dc66d0d3c2c271bd001ecc81e3813594ae24e24649",
      hint: {
        es: "Necesitas una base de datos embebida ligera en un solo archivo.",
        en: "You need an embedded, lightweight, single-file database.",
        fr: "Il faut une base embarquée légère dans un seul fichier.",
      },
    },
    {
      id: "n04-p2",
      prompt: {
        es: "Startup que exige máximo cumplimiento del estándar SQL, tipos ricos y analítica compleja.",
        en: "Startup demanding strict SQL standards compliance, rich types, and complex analytics.",
        fr: "Startup exigeant respect strict du standard SQL, types riches et analyses complexes.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "7b2ee8f407cc0ddb841f085962e015d86b18a2a5684fc0193c57c909d2f02345",
      hint: {
        es: "Es el referente open-source más potente en consultas avanzadas.",
        en: "The flagship open-source engine for advanced relational workloads.",
        fr: "Le moteur open-source de référence pour les requêtes avancées.",
      },
    },
    {
      id: "n04-p3",
      prompt: {
        es: "Web clásica tipo WordPress en hosting compartido tradicional.",
        en: "Classic WordPress-style website on traditional shared hosting.",
        fr: "Site web classique type WordPress sur hébergement mutualisé.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "4f670a80bfeb04f16e6ef214ff49a961a7b1f1847fe86fec9cbb91443e2c1313",
      hint: {
        es: "El compañero histórico de PHP y WordPress desde hace décadas.",
        en: "The historic companion of PHP and WordPress for decades.",
        fr: "Le compagnon historique de PHP et WordPress.",
      },
    },
    {
      id: "n04-p4",
      prompt: {
        es: "Organismo público que migra desde MySQL buscando un reemplazo compatible y 100 % open-source liderado por la comunidad.",
        en: "Public agency migrating from MySQL to a drop-in, community-led open-source fork.",
        fr: "Organisme public migrant depuis MySQL vers un fork compatible 100 % communautaire.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "3c7826d26b1fc5aca21190baf0892fc2146c3e7c12f8840394252eeba46c9bb3",
      hint: {
        es: "Nació directamente como bifurcación (fork) de MySQL.",
        en: "Born directly as an open-source fork of MySQL.",
        fr: "Né directement comme fork libre de MySQL.",
      },
    },
    {
      id: "n04-p5",
      prompt: {
        es: "Red de sensores IoT que envía documentos JSON muy distintos según el modelo de dispositivo.",
        en: "IoT sensor fleet sending varying JSON payloads per hardware model.",
        fr: "Réseau IoT envoyant des documents JSON variables selon le modèle de capteur.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "1d8d9e95c3a80795c944212fcbc6a3f23e6eb6e16f5a0044148c8c299b1a2095",
      hint: {
        es: "Un motor documental sin esquema rígido fijo.",
        en: "A document database without a rigid fixed table schema.",
        fr: "Une base documentaire sans schéma tabulaire figé.",
      },
    },
    {
      id: "n04-p6",
      prompt: {
        es: "Prototipo rápido de chat en tiempo real sin administrar servidor propio.",
        en: "Rapid real-time chat prototype with zero self-managed backend server.",
        fr: "Prototype rapide de chat temps réel sans serveur à administrer.",
      },
      options: ENGINE_OPTIONS,
      answerHash: "8a681a6ededa954ced3fe4de0ed1627a21641761ca6565b170702df87e09ac44",
      hint: {
        es: "Servicio gestionado en la nube con sincronización automática.",
        en: "Managed cloud service with built-in live sync.",
        fr: "Service cloud géré avec synchronisation en direct.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · Comparativas finas",
    en: "Bonus (3rd ★) · Head-to-head comparisons",
    fr: "Bonus (3e ★) · Comparatifs avancés",
  },
  bonusIntro: {
    es: "Resuelve 2 decisiones entre motores parecidos cuando manda la arquitectura.",
    en: "Decide between two closely related engines under explicit architecture constraints.",
    fr: "Tranchez entre deux moteurs proches selon la contrainte d'architecture.",
  },
  bonusTasks: [
    {
      id: "n04-b1",
      prompt: {
        es: "200 usuarios escriben simultáneamente desde oficinas distintas en una app bancaria. ¿Por qué NO elegir SQLite en un solo archivo compartido?",
        en: "200 remote users write concurrently to a banking app. Why avoid a single shared SQLite file?",
        fr: "200 utilisateurs écrivent en parallèle dans une appli bancaire. Pourquoi éviter un seul fichier SQLite partagé ?",
      },
      options: [
        { id: "server", label: { es: "Es embebida; conviene un motor cliente-servidor como PostgreSQL", en: "It is embedded; prefer client-server like PostgreSQL", fr: "C'est embarqué ; préférez client-serveur (PostgreSQL)" } },
        { id: "nosql", label: { es: "Porque SQLite no entiende SELECT", en: "Because SQLite cannot run SELECT", fr: "Car SQLite ne gère pas SELECT" } },
      ],
      answerHash: "9534a5e4102a4a1e0467211e1fd3e4418ebf6273080082550738d9445768742d",
      hint: {
        es: "Piensa en concurrencia de escritura en red frente a archivo local.",
        en: "Think about networked concurrent writers vs. a local file.",
        fr: "Comparez des écritures réseau concurrentes à un fichier local.",
      },
    },
    {
      id: "n04-b2",
      prompt: {
        es: "¿Por qué suele funcionar casi todo el SQL que aprendas en SQLite al pasar a PostgreSQL o MariaDB?",
        en: "Why does most SQL you learn in SQLite carry over to PostgreSQL or MariaDB?",
        fr: "Pourquoi presque tout le SQL appris sur SQLite fonctionne-t-il sur PostgreSQL ou MariaDB ?",
      },
      options: [
        { id: "standard", label: { es: "Porque SQL es un lenguaje estándar compartido", en: "Because SQL is a shared standard language", fr: "Parce que SQL est un langage standard partagé" } },
        { id: "same_file", label: { es: "Porque todos usan el mismo binario exacto", en: "Because they share the exact same binary", fr: "Parce qu'ils partagent le même binaire" } },
      ],
      answerHash: "01f1eb445285178eb56c00bc22cb02c6fa828a0eae8ac83d271c60be257316a1",
      hint: {
        es: "SELECT, WHERE, JOIN y GROUP BY son comunes a todos ellos.",
        en: "SELECT, WHERE, JOIN, and GROUP BY belong to the SQL standard.",
        fr: "SELECT, WHERE, JOIN et GROUP BY font partie du standard SQL.",
      },
    },
  ],
};
