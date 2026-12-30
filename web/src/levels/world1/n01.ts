/**
 * World 1 · Level N01 — What Is a Database?
 */

import type { World1LevelDefinition } from "./types";

const OPT_DB = {
  id: "db",
  label: {
    es: "Necesita Base de Datos",
    en: "Needs a Database",
    fr: "Nécessite une base de données",
  },
} as const;

const OPT_FILE = {
  id: "file",
  label: {
    es: "Basta archivo simple",
    en: "Simple file suffices",
    fr: "Un simple fichier suffit",
  },
} as const;

export const N01_LEVEL: World1LevelDefinition = {
  id: "N01",
  visualKind: "chaos_vs_db",
  steps: [
    {
      stepId: "n01-s1",
      title: {
        es: "El caos de las notas sueltas",
        en: "The chaos of scattered notes",
        fr: "Le chaos des notes éparses",
      },
      highlightTargets: ["chaos-pane"],
      captionText: {
        es: "Cuando guardas información en archivos sueltos o textos sin orden, aparecen duplicados, errores y búsquedas lentas.",
        en: "When data lives in random notes or unstructured files, duplicates, inconsistencies, and slow searches pile up fast.",
        fr: "Lorsque les données restent dans des notes désordonnées, les doublons, incohérences et recherches lentes s'accumulent.",
      },
      focusSelector: '[data-highlight-id="chaos-pane"]',
    },
    {
      stepId: "n01-s2",
      title: {
        es: "Datos estructurados en tablas",
        en: "Structured data in tables",
        fr: "Données structurées en tables",
      },
      highlightTargets: ["table-pane"],
      captionText: {
        es: "Una base de datos organiza la información en filas y columnas con reglas claras para encontrar cualquier dato al instante.",
        en: "A database organizes information into rows and columns with clear rules so any value can be found reliably.",
        fr: "Une base de données organise l'information en lignes et colonnes avec des règles claires pour tout retrouver instantanément.",
      },
      focusSelector: '[data-highlight-id="table-pane"]',
    },
    {
      stepId: "n01-s3",
      title: {
        es: "Persistencia y cero pérdidas",
        en: "Persistence and reliability",
        fr: "Persistance et fiabilité",
      },
      highlightTargets: ["table-pane", "locator-widget"],
      captionText: {
        es: "Los datos persisten en almacenamiento organizado aunque cierres la aplicación, listos para filtrarse sin leer todo a mano.",
        en: "Data persists reliably even after closing the app, ready to be filtered without reading every line manually.",
        fr: "Les données persistent durablement même après fermeture, prêtes à être filtrées sans tout relire à la main.",
      },
      focusSelector: '[data-highlight-id="locator-widget"]',
    },
    {
      stepId: "n01-s4",
      title: {
        es: "Prueba el mini-localizador",
        en: "Try the mini-locator",
        fr: "Essayez le mini-localisateur",
      },
      highlightTargets: ["chaos-pane", "table-pane", "locator-widget"],
      captionText: {
        es: "Pulsa los botones del buscador arriba para comparar cuántas comprobaciones hacen falta para encontrar a Elba Lazo en texto libre frente a una tabla indexada.",
        en: "Click the search buttons above to compare how many checks it takes to locate Elba Lazo in raw text versus an indexed table.",
        fr: "Cliquez sur les boutons ci-dessus pour comparer le nombre de vérifications nécessaires pour trouver Elba Lazo dans du texte brut ou une table indexée.",
      },
      focusSelector: '[data-highlight-id="locator-widget"]',
    },
  ],
  practiceTitle: {
    es: "Clasificador: ¿Base de datos o archivo simple?",
    en: "Classifier: Database or simple file?",
    fr: "Classificateur : Base de données ou fichier simple ?",
  },
  practiceIntro: {
    es: "Decide en cada uno de los 8 escenarios cotidianos si hace falta una base de datos real o basta un documento sencillo.",
    en: "For each of the 8 everyday scenarios, decide whether a real database is needed or a simple file is enough.",
    fr: "Pour chacun des 8 cas du quotidien, déterminez s'il faut une vraie base de données ou si un fichier simple suffit.",
  },
  practiceTasks: [
    {
      id: "n01-p1",
      prompt: {
        es: "Lista rápida de la compra con 5 productos para hoy",
        en: "Quick grocery list with 5 items for today",
        fr: "Liste de courses rapide de 5 produits pour aujourd'hui",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "6c3ae0bd6eb9eb3f975c44e537da5911ec5c347f4ef1d2c41a44e67e22942c7c",
      hint: {
        es: "¿Necesita búsquedas complejas, múltiples usuarios o historial permanente?",
        en: "Does it need complex queries, concurrent users, or permanent history?",
        fr: "A-t-elle besoin de requêtes complexes, d'accès simultanés ou d'un historique permanent ?",
      },
    },
    {
      id: "n01-p2",
      prompt: {
        es: "Historial médico de un hospital con miles de pacientes",
        en: "Hospital medical records for thousands of patients",
        fr: "Dossiers médicaux d'un hôpital avec des milliers de patients",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "88b8afed6120f3e43219ec4c3bd1121b44bb55e4ae44748b922e0470b02cb31e",
      hint: {
        es: "Piensa en concurrencia de médicos, seguridad y cero pérdida de datos.",
        en: "Think about concurrent doctors, strict security, and zero data loss.",
        fr: "Pensez aux médecins connectés en même temps, à la sécurité et à la fiabilité.",
      },
    },
    {
      id: "n01-p3",
      prompt: {
        es: "Nota recordatorio de 2 líneas: «Llamar a Esther Colero»",
        en: "Two-line reminder note: 'Call Justin Case'",
        fr: "Mémo de 2 lignes : « Appeler Alain Proviste »",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "091e9c9aa92dd0a379a679a4abfe2be1b67c08aaabccf4b3c258869539daf6dc",
      hint: {
        es: "Son solo unas pocas palabras sin estructura repetitiva.",
        en: "It is just a few words with no repeating structure.",
        fr: "Ce ne sont que quelques mots sans structure répétitive.",
      },
    },
    {
      id: "n01-p4",
      prompt: {
        es: "Catálogo de tienda online con stock, precios y pedidos",
        en: "Online store catalog with stock, prices, and orders",
        fr: "Catalogue de boutique en ligne avec stock, prix et commandes",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "5871c4a368e9ee257c1c642d06478a2dc725ed99a43eceff4e043dcc0fb88501",
      hint: {
        es: "Varias personas pueden comprar el último artículo al mismo tiempo.",
        en: "Multiple shoppers may buy the last item at the exact same moment.",
        fr: "Plusieurs clients peuvent acheter le dernier article simultanément.",
      },
    },
    {
      id: "n01-p5",
      prompt: {
        es: "Horarios de trenes con rutas, estaciones y retrasos en vivo",
        en: "Train timetables with routes, stations, and live delays",
        fr: "Horaires de trains avec trajets, gares et retards en direct",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "7ba2b5e0797ad7559527a44d6252d04c6c55f654721968bfb4b495a2850b4b6c",
      hint: {
        es: "Miles de viajeros consultan y filtran salidas cada segundo.",
        en: "Thousands of passengers filter departures every second.",
        fr: "Des milliers de voyageurs filtrent les départs chaque seconde.",
      },
    },
    {
      id: "n01-p6",
      prompt: {
        es: "Borrador de una redacción escolar en un procesador de texto",
        en: "Draft of a school essay in a word processor",
        fr: "Brouillon d'une rédaction scolaire dans un traitement de texte",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "dc011e9cbec38264554a4d1d4e04dd2b92983c46d4e89337f903c138c7b1826b",
      hint: {
        es: "Es texto narrativo escrito linealmente por una persona.",
        en: "It is linear narrative prose edited by one person.",
        fr: "C'est un texte narratif linéaire édité par une seule personne.",
      },
    },
    {
      id: "n01-p7",
      prompt: {
        es: "Biblioteca escolar con socios, libros y préstamos activos",
        en: "School library tracking members, books, and active loans",
        fr: "Bibliothèque scolaire suivant membres, livres et emprunts",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "7d78b22d5985a6ca056738458f599f86660b609fcdbb3a0136785909eebdd3f3",
      hint: {
        es: "Hay que relacionar qué socio tiene qué libro y su fecha de devolución.",
        en: "You must link which member holds which book and its due date.",
        fr: "Il faut relier chaque membre aux livres empruntés et à leur date de retour.",
      },
    },
    {
      id: "n01-p8",
      prompt: {
        es: "Mensajes y amistades de una red social",
        en: "Messages and friendships of a social network",
        fr: "Messages et relations d'un réseau social",
      },
      options: [OPT_DB, OPT_FILE],
      answerHash: "efcd1f8906a8cadafa9d23e382f3da912686a0eecb1c1b519f36bce6af7a3fc6",
      hint: {
        es: "Millones de mensajes concurrentes deben buscarse y persistirse al instante.",
        en: "Millions of concurrent messages must be indexed and stored instantaneously.",
        fr: "Des millions de messages simultanés doivent être stockés et recherchés immédiatement.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · Propiedad decisiva",
    en: "Bonus (3rd ★) · Decisive property",
    fr: "Bonus (3e ★) · Propriété décisive",
  },
  bonusIntro: {
    es: "Identifica qué propiedad clave de una base de datos resuelve cada escenario límite.",
    en: "Identify which core database property solves each edge-case scenario.",
    fr: "Identifiez quelle propriété clé d'une base de données résout chaque cas limite.",
  },
  bonusTasks: [
    {
      id: "n01-b1",
      prompt: {
        es: "Dos vendedores reservan la última entrada de un concierto en el mismo milisegundo.",
        en: "Two sellers book the very last concert ticket in the same millisecond.",
        fr: "Deux vendeurs réservent le dernier billet de concert à la même milliseconde.",
      },
      options: [
        { id: "concurrency", label: { es: "Concurrencia", en: "Concurrency", fr: "Concurrence" } },
        { id: "volume", label: { es: "Volumen", en: "Volume", fr: "Volume" } },
        { id: "style", label: { es: "Diseño visual", en: "Visual styling", fr: "Design visuel" } },
      ],
      answerHash: "c200af715cfa91a4132937f788ed1be93f8d3831e52dec083996512106cfe931",
      hint: {
        es: "El problema ocurre porque dos operaciones coinciden a la vez.",
        en: "The conflict happens because two actions collide at the same time.",
        fr: "Le conflit vient du fait que deux opérations arrivent simultanément.",
      },
    },
    {
      id: "n01-b2",
      prompt: {
        es: "Necesitas guardar facturas de 5 años y que sigan intactas tras reiniciar el servidor.",
        en: "You must keep 5 years of invoices intact across server restarts.",
        fr: "Vous devez conserver 5 ans de factures intactes après redémarrage.",
      },
      options: [
        { id: "persistence", label: { es: "Persistencia", en: "Persistence", fr: "Persistance" } },
        { id: "cache", label: { es: "Caché volátil", en: "Volatile cache", fr: "Cache volatile" } },
        { id: "colors", label: { es: "Colores de interfaz", en: "UI colors", fr: "Couleurs d'interface" } },
      ],
      answerHash: "add97ddab3a3c968ac7deed0a9e94ebcb4ae0e76f5fc2abcb8120bf66ec7b35b",
      hint: {
        es: "Los datos no deben desaparecer cuando se apaga el equipo.",
        en: "The data must survive power cycles without disappearing.",
        fr: "Les données ne doivent pas disparaître à l'extinction de la machine.",
      },
    },
  ],
};
