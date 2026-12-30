/**
 * World 1 · Level N03 — Types of Databases (4-model synced viewer).
 */

import type { World1LevelDefinition } from "./types";

const MODEL_OPTIONS = [
  { id: "relational", label: { es: "Relacional (tablas SQL)", en: "Relational (SQL tables)", fr: "Relationnel (tables SQL)" } },
  { id: "document", label: { es: "Documental (JSON)", en: "Document (JSON)", fr: "Documentaire (JSON)" } },
  { id: "kv", label: { es: "Clave-Valor (ultra-rápida)", en: "Key-Value (ultra-fast)", fr: "Clé-Valeur (ultra-rapide)" } },
  { id: "graph", label: { es: "Grafos (nodos/aristas)", en: "Graph (nodes/edges)", fr: "Graphes (nœuds/arêtes)" } },
] as const;

export const N03_LEVEL: World1LevelDefinition = {
  id: "N03",
  visualKind: "multi_model_sync",
  steps: [
    {
      stepId: "n03-s1",
      title: {
        es: "Mismo dato en 4 mundos",
        en: "Same data across 4 models",
        fr: "Même donnée dans 4 modèles",
      },
      highlightTargets: ["mm-rel", "mm-doc", "mm-kv", "mm-graph"],
      captionText: {
        es: "El jugador Alex, su puntuación y su equipo pueden representarse en tablas, JSON, pares clave-valor o un grafo conectado.",
        en: "Player Alex, their score, and their team can be stored in tables, JSON, key-value pairs, or a connected graph.",
        fr: "Le joueur Alex, son score et son équipe peuvent être stockés en tables, JSON, clé-valeur ou graphe.",
      },
      focusSelector: '[data-highlight-id="mm-rel"]',
    },
    {
      stepId: "n03-s2",
      title: {
        es: "Relacional vs. Documental",
        en: "Relational vs. Document",
        fr: "Relationnel vs Documentaire",
      },
      highlightTargets: ["mm-rel", "mm-doc"],
      captionText: {
        es: "Las tablas separan entidades con claves (PK/FK) y esquema estricto; el modelo documental agrupa todo en un JSON flexible.",
        en: "Tables split entities using strict schemas and keys (PK/FK); document stores bundle nested JSON flexibly.",
        fr: "Les tables séparent les entités avec clés (PK/FK) ; le modèle documentaire regroupe tout en JSON flexible.",
      },
      focusSelector: '[data-highlight-id="mm-doc"]',
    },
    {
      stepId: "n03-s3",
      title: {
        es: "Clave-Valor y Grafos",
        en: "Key-Value & Graph",
        fr: "Clé-Valeur et Graphes",
      },
      highlightTargets: ["mm-kv", "mm-graph"],
      captionText: {
        es: "Clave-Valor responde en milisegundos por ID exacto; los grafos brillan recorriendo relaciones profundas de varios saltos.",
        en: "Key-Value answers in milliseconds by exact key; graph DBs excel at multi-hop relationship traversals.",
        fr: "Clé-Valeur répond en millisecondes par clé exacte ; les graphes excellent sur les relations à plusieurs sauts.",
      },
      focusSelector: '[data-highlight-id="mm-graph"]',
    },
    {
      stepId: "n03-s4",
      title: {
        es: "No hay un único modelo mágico",
        en: "No single magic model",
        fr: "Pas de modèle unique magique",
      },
      highlightTargets: ["mm-rel", "mm-doc", "mm-kv", "mm-graph"],
      captionText: {
        es: "Cada problema encaja mejor con un modelo. Pulsa los botones de campo encima para ver cómo se resalta el mismo dato en los 4 a la vez.",
        en: "Each problem fits a different model best. Click the field chips above to highlight the exact same datum across all 4 models.",
        fr: "Chaque besoin a son modèle idéal. Cliquez sur les puces ci-dessus pour surligner la même donnée dans les 4 modèles.",
      },
    },
  ],
  practiceTitle: {
    es: "Asigna el modelo de BD idóneo",
    en: "Match each scenario to the best DB model",
    fr: "Associez chaque cas au meilleur modèle de BD",
  },
  practiceIntro: {
    es: "Selecciona qué modelo se adapta mejor a cada uno de los 6 casos reales.",
    en: "Choose the database model that fits each of the 6 real-world scenarios best.",
    fr: "Choisissez le modèle de base de données le plus adapté à chacun des 6 cas.",
  },
  practiceTasks: [
    {
      id: "n03-p1",
      prompt: {
        es: "Transferencias bancarias con saldo exacto y transacciones estrictas",
        en: "Bank transfers requiring exact balances and strict transactions",
        fr: "Virements bancaires exigeant soldes exacts et transactions strictes",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "relational",
      hint: {
        es: "Busca el modelo famoso por sus tablas estrictas y garantías ACID.",
        en: "Pick the model famous for strict schemas and ACID guarantees.",
        fr: "Choisissez le modèle réputé pour son schéma strict et ACID.",
      },
      explanation: {
        es: "Las BD relacionales garantizan consistencia fuerte y transacciones atómicas.",
        en: "Relational databases guarantee strong consistency and atomic transactions.",
        fr: "Les bases relationnelles garantissent cohérence forte et transactions atomiques.",
      },
    },
    {
      id: "n03-p2",
      prompt: {
        es: "Carrito de sesión temporal / caché que debe responder en menos de 1 ms por token",
        en: "Temporary session cart / cache accessed in under 1 ms by token",
        fr: "Panier de session temporaire / cache accédé en < 1 ms par jeton",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "kv",
      hint: {
        es: "Solo necesitas buscar directamente por una clave única.",
        en: "You only look up values directly by a unique key.",
        fr: "Vous lisez uniquement une valeur grâce à sa clé unique.",
      },
      explanation: {
        es: "Clave-Valor (como Redis) está diseñado para lecturas ultra-rápidas por clave.",
        en: "Key-Value stores (like Redis) excel at ultra-fast key lookups.",
        fr: "Les bases clé-valeur (comme Redis) sont conçues pour cet accès instantané.",
      },
    },
    {
      id: "n03-p3",
      prompt: {
        es: "Recomendaciones tipo «amigos de los amigos de tus amigos»",
        en: "'Friends of friends of your friends' recommendations",
        fr: "Recommandations « amis des amis de vos amis »",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "graph",
      hint: {
        es: "Las conexiones entre nodos son la protagonista principal.",
        en: "Multi-hop connections between entities take center stage.",
        fr: "Les liens profonds entre nœuds sont au cœur de la requête.",
      },
      explanation: {
        es: "Las bases de grafos recorren aristas de varios saltos con gran rapidez.",
        en: "Graph databases traverse multi-hop relationships effortlessly.",
        fr: "Les bases orientées graphes parcourent efficacement les connexions multiples.",
      },
    },
    {
      id: "n03-p4",
      prompt: {
        es: "Catálogo de productos heterogéneos (zapatos con talla, portátiles con RAM y GPU)",
        en: "Heterogeneous catalog (shoes with size, laptops with RAM and GPU)",
        fr: "Catalogue hétérogène (chaussures avec pointure, PC avec RAM et GPU)",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "document",
      hint: {
        es: "Cada ficha tiene atributos diferentes y encaja bien en JSON.",
        en: "Every product carries different attributes inside a flexible JSON payload.",
        fr: "Chaque fiche possède des attributs différents en JSON flexible.",
      },
      explanation: {
        es: "Las BD documentales almacenan objetos variables cómodamente sin columnas vacías.",
        en: "Document databases store variable product shapes cleanly without sparse columns.",
        fr: "Les bases documentaires stockent facilement des objets aux champs variables.",
      },
    },
    {
      id: "n03-p5",
      prompt: {
        es: "Sistema de facturación legal con clientes, líneas de factura e impuestos fijos",
        en: "Legal invoicing system with clients, invoice lines, and strict tax fields",
        fr: "Système de facturation légale avec clients, lignes et taxes strictes",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "relational",
      hint: {
        es: "Esquema rígido y relaciones claras entre cliente y factura.",
        en: "Rigid schema and clear client-to-invoice relationships.",
        fr: "Schéma rigide et relations claires entre client et facture.",
      },
      explanation: {
        es: "El modelo relacional evita inconsistencias y facilita auditorías contables.",
        en: "The relational model prevents inconsistencies and simplifies accounting audits.",
        fr: "Le modèle relationnel évite les incohérences et facilite les audits.",
      },
    },
    {
      id: "n03-p6",
      prompt: {
        es: "Marcador global de puntuaciones en tiempo real por clave de jugador",
        en: "Real-time global leaderboard looked up strictly by player key",
        fr: "Classement mondial en temps réel consulté par clé de joueur",
      },
      options: MODEL_OPTIONS,
      correctOptionId: "kv",
      hint: {
        es: "Mínima latencia leyendo/actualizando un valor asociado a un ID.",
        en: "Minimal latency updating a single score bound to an ID.",
        fr: "Latence minimale pour lire/mettre à jour un score lié à un ID.",
      },
      explanation: {
        es: "Clave-Valor ofrece altísimo rendimiento en contadores y marcadores en memoria.",
        en: "Key-Value engines deliver extreme speed for in-memory scores and counters.",
        fr: "Le modèle clé-valeur offre une vitesse extrême pour les scores en mémoire.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · Persistencia políglota",
    en: "Bonus (3rd ★) · Polyglot persistence",
    fr: "Bonus (3e ★) · Persistance polyglotte",
  },
  bonusIntro: {
    es: "Las apps grandes combinan varios motores según cada necesidad. Resuelve estos 2 casos híbridos.",
    en: "Modern apps often combine two engines for distinct jobs. Solve these 2 hybrid cases.",
    fr: "Les grandes applis combinent souvent plusieurs moteurs. Résolvez ces 2 cas hybrides.",
  },
  bonusTasks: [
    {
      id: "n03-b1",
      prompt: {
        es: "Un e-commerce guarda los pagos confirmados en SQL y las sesiones activas en memoria. ¿Cómo se llama esta estrategia?",
        en: "An e-commerce app keeps confirmed payments in SQL and active sessions in memory. What is this called?",
        fr: "Un site e-commerce garde les paiements en SQL et les sessions actives en mémoire. Comment appelle-t-on cette approche ?",
      },
      options: [
        { id: "polyglot", label: { es: "Persistencia políglota", en: "Polyglot persistence", fr: "Persistance polyglotte" } },
        { id: "flat", label: { es: "Tabla plana única", en: "Single flat table", fr: "Table plate unique" } },
        { id: "redundancy", label: { es: "Redundancia forzada", en: "Forced redundancy", fr: "Redondance forcée" } },
      ],
      correctOptionId: "polyglot",
      hint: {
        es: "Igual que una persona que habla varios idiomas según con quién conversa.",
        en: "Like a person speaking multiple languages depending on the audience.",
        fr: "Comme une personne parlant plusieurs langues selon le contexte.",
      },
      explanation: {
        es: "Combinar SQL (pagos) + Clave-Valor (sesiones) aprovecha lo mejor de cada modelo.",
        en: "Pairing SQL (payments) + Key-Value (sessions) leverages each model's strengths.",
        fr: "Associer SQL (paiements) + Clé-Valeur (sessions) tire le meilleur des deux mondes.",
      },
    },
    {
      id: "n03-b2",
      prompt: {
        es: "Una red social quiere guardar cuentas/facturación y recomendar amigos a 3 saltos. ¿Qué pareja encaja mejor?",
        en: "A social network manages billing accounts and recommends 3-hop friends. Which pair fits best?",
        fr: "Un réseau social gère la facturation et recommande des amis à 3 sauts. Quelle paire convient ?",
      },
      options: [
        { id: "rel_graph", label: { es: "Relacional + Grafos", en: "Relational + Graph", fr: "Relationnel + Graphes" } },
        { id: "kv_only", label: { es: "Solo Clave-Valor", en: "Key-Value only", fr: "Clé-Valeur uniquement" } },
        { id: "txt_only", label: { es: "Archivos .txt sueltos", en: "Loose .txt files", fr: "Fichiers .txt épars" } },
      ],
      correctOptionId: "rel_graph",
      hint: {
        es: "Facturación necesita integridad estricta; recomendaciones necesitan aristas.",
        en: "Billing needs strict integrity; friend discovery needs graph edges.",
        fr: "La facturation exige intégrité stricte ; les amis exigent des arêtes.",
      },
      explanation: {
        es: "Relacional asegura los cobros y Grafos resuelve saltos sociales al instante.",
        en: "Relational secures billing while Graph handles social hops rapidly.",
        fr: "Le relationnel sécurise les paiements et le graphe accélère les liens sociaux.",
      },
    },
  ],
};
