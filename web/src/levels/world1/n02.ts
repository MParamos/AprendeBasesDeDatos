/**
 * World 1 · Level N02 — What Is a DBMS?
 */

import type { World1LevelDefinition } from "./types";

const DBMS_OPTIONS = [
  { id: "approve", label: { es: "Aprobar", en: "Approve", fr: "Approuver" } },
  {
    id: "reject_perm",
    label: {
      es: "Rechazar (permisos)",
      en: "Reject (permissions)",
      fr: "Refuser (droits)",
    },
  },
  {
    id: "reject_integrity",
    label: {
      es: "Rechazar (integridad)",
      en: "Reject (integrity)",
      fr: "Refuser (intégrité)",
    },
  },
  {
    id: "lock_queue",
    label: {
      es: "Encolar / bloquear",
      en: "Queue / lock",
      fr: "Mettre en file / verrouiller",
    },
  },
  {
    id: "recover",
    label: {
      es: "Recuperar copia",
      en: "Recover backup",
      fr: "Restaurer sauvegarde",
    },
  },
] as const;

export const N02_LEVEL: World1LevelDefinition = {
  id: "N02",
  visualKind: "dbms_layers",
  steps: [
    {
      stepId: "n02-s1",
      title: {
        es: "El SGBD está en medio",
        en: "The DBMS sits in the middle",
        fr: "Le SGBD se place au milieu",
      },
      highlightTargets: ["layer-app", "layer-dbms", "layer-disk"],
      captionText: {
        es: "Los usuarios y apps nunca tocan los archivos crudos del disco: hablan con el SGBD, que gestiona los datos por ellos.",
        en: "Users and apps never touch raw disk files directly: they talk to the DBMS, which safely manages the data.",
        fr: "Les utilisateurs et applis ne touchent jamais les fichiers bruts : ils passent par le SGBD.",
      },
      focusSelector: '[data-highlight-id="layer-dbms"]',
    },
    {
      stepId: "n02-s2",
      title: {
        es: "Motor de consultas y concurrencia",
        en: "Query engine & concurrency",
        fr: "Moteur de requêtes et concurrence",
      },
      highlightTargets: ["dbms-query", "dbms-concurrency"],
      captionText: {
        es: "Traduce tus peticiones SQL en búsquedas rápidas y ordena turnos cuando dos personas editan el mismo registro.",
        en: "It turns SQL requests into fast reads/writes and coordinates turns when two users touch the same record.",
        fr: "Il traduit vos requêtes SQL et coordonne l'accès lorsque deux personnes modifient la même donnée.",
      },
      focusSelector: '[data-highlight-id="dbms-concurrency"]',
    },
    {
      stepId: "n02-s3",
      title: {
        es: "Seguridad e integridad",
        en: "Security & integrity",
        fr: "Sécurité et intégrité",
      },
      highlightTargets: ["dbms-security", "dbms-integrity"],
      captionText: {
        es: "Verifica quién tiene permiso para leer o borrar, y rechaza automáticamente valores imposibles como una edad negativa.",
        en: "It checks who can read or delete data, and automatically blocks invalid values like negative ages.",
        fr: "Il contrôle les droits d'accès et bloque automatiquement les valeurs impossibles comme un âge négatif.",
      },
      focusSelector: '[data-highlight-id="dbms-integrity"]',
    },
    {
      stepId: "n02-s4",
      title: {
        es: "Recuperación ante fallos",
        en: "Crash recovery & backups",
        fr: "Reprise après panne",
      },
      highlightTargets: ["dbms-recovery", "layer-disk"],
      captionText: {
        es: "Si se corta la luz a mitad de una escritura, el SGBD usa registros y copias para devolver la base a un estado sano.",
        en: "If power drops mid-write, the DBMS uses journals and backups to restore the database to a consistent state.",
        fr: "En cas de coupure en pleine écriture, le SGBD utilise ses journaux et sauvegardes pour restaurer un état cohérent.",
      },
      focusSelector: '[data-highlight-id="dbms-recovery"]',
    },
    {
      stepId: "n02-s5",
      title: {
        es: "Dato ≠ Base de Datos ≠ SGBD",
        en: "Data ≠ Database ≠ DBMS",
        fr: "Donnée ≠ Base ≠ SGBD",
      },
      highlightTargets: ["layer-dbms", "layer-disk"],
      captionText: {
        es: "«42» es un dato; las tablas guardadas forman la base de datos; SQLite o PostgreSQL es el SGBD (el programa).",
        en: "'42' is a datum; the stored tables form the database; SQLite or PostgreSQL is the DBMS software managing it.",
        fr: "« 42 » est une donnée ; les tables stockées forment la base ; SQLite ou PostgreSQL est le SGBD (le logiciel).",
      },
      focusSelector: '[data-highlight-id="layer-disk"]',
    },
  ],
  practiceTitle: {
    es: "Simulador: «Haz de SGBD»",
    en: "Simulator: 'Be the DBMS'",
    fr: "Simulateur : « Jouez le SGBD »",
  },
  practiceIntro: {
    es: "Llegan 8 peticiones a la cola. Elige la acción exacta que debe ejecutar el SGBD en cada caso.",
    en: "Eight requests just arrived in the queue. Choose the exact action the DBMS must perform for each one.",
    fr: "Huit requêtes arrivent dans la file. Choisissez l'action exacte que le SGBD doit effectuer.",
  },
  practiceTasks: [
    {
      id: "n02-p1",
      prompt: {
        es: "Dos alumnos piden el último ejemplar de un libro en el mismo instante.",
        en: "Two students request the very last copy of a book at the exact same instant.",
        fr: "Deux élèves demandent le dernier exemplaire d'un livre au même instant.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "lock_queue",
      hint: {
        es: "Hay que atender una petición detrás de otra para no prestarlo dos veces.",
        en: "Process one request before the other so the book is not loaned twice.",
        fr: "Traitez une demande après l'autre pour éviter un double prêt.",
      },
      explanation: {
        es: "El control de concurrencia encola/bloquea la segunda petición hasta terminar la primera.",
        en: "Concurrency control queues or locks the second request until the first finishes.",
        fr: "Le contrôle de concurrence verrouille la seconde requête le temps de la première.",
      },
    },
    {
      id: "n02-p2",
      prompt: {
        es: "Un usuario invitado con rol de solo lectura intenta ejecutar DROP TABLE facturas.",
        en: "A read-only guest account attempts to run DROP TABLE invoices.",
        fr: "Un compte invité en lecture seule tente d'exécuter DROP TABLE factures.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "reject_perm",
      hint: {
        es: "El problema no es el formato de los datos, sino quién lo intenta.",
        en: "The issue is not data format—it is who is attempting the action.",
        fr: "Le problème ne vient pas du format, mais des droits de l'utilisateur.",
      },
      explanation: {
        es: "La capa de seguridad bloquea operaciones destructivas sin privilegios.",
        en: "The security layer blocks destructive statements lacking privileges.",
        fr: "La couche de sécurité bloque les opérations sans privilèges suffisants.",
      },
    },
    {
      id: "n02-p3",
      prompt: {
        es: "Un formulario envía edad = -5 para un nuevo socio.",
        en: "A form submits age = -5 for a new club member.",
        fr: "Un formulaire envoie âge = -5 pour un nouveau membre.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "reject_integrity",
      hint: {
        es: "Una edad negativa viola la validez lógica de los datos.",
        en: "A negative age breaks the logical validity of the record.",
        fr: "Un âge négatif enfreint la validité logique des données.",
      },
      explanation: {
        es: "El SGBD rechaza valores que incumplen reglas de integridad (ej. CHECK edad >= 0).",
        en: "The DBMS rejects values violating integrity constraints (e.g. CHECK age >= 0).",
        fr: "Le SGBD rejette les valeurs contraires aux règles d'intégrité.",
      },
    },
    {
      id: "n02-p4",
      prompt: {
        es: "Se produce un corte eléctrico justo a mitad de una escritura en disco.",
        en: "A power outage hits halfway through writing a batch to disk.",
        fr: "Une coupure de courant survient en pleine écriture sur le disque.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "recover",
      hint: {
        es: "Hay que volver al último estado íntegro guardado.",
        en: "You must revert to the last consistent state on record.",
        fr: "Il faut revenir au dernier état cohérent sauvegardé.",
      },
      explanation: {
        es: "El módulo de recuperación restaura los datos desde el diario/copia de seguridad.",
        en: "The recovery module restores data from the journal or backup.",
        fr: "Le module de reprise restaure les données depuis le journal ou la sauvegarde.",
      },
    },
    {
      id: "n02-p5",
      prompt: {
        es: "Una bibliotecaria autorizada consulta el listado de libros disponibles.",
        en: "An authorized librarian runs a read query for available books.",
        fr: "Une bibliothécaire autorisée consulte la liste des livres disponibles.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "approve",
      hint: {
        es: "Tiene permisos y no modifica ni invalida ningún dato.",
        en: "She is authorized and does not alter or invalidate any data.",
        fr: "Elle est autorisée et ne modifie aucune donnée.",
      },
      explanation: {
        es: "Es una consulta válida de solo lectura: se ejecuta y devuelve resultados.",
        en: "A valid authorized read query is approved immediately.",
        fr: "Une lecture valide et autorisée est immédiatement approuvée.",
      },
    },
    {
      id: "n02-p6",
      prompt: {
        es: "Un script intenta insertar un segundo alumno con el mismo id primario ya existente.",
        en: "A script attempts to insert a second student with an already-used primary key id.",
        fr: "Un script tente d'insérer un deuxième élève avec un identifiant primaire déjà utilisé.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "reject_integrity",
      hint: {
        es: "Duplicar la clave primaria rompe la unicidad de las filas.",
        en: "Duplicating a primary key breaks row uniqueness.",
        fr: "Dupliquer une clé primaire brise l'unicité des lignes.",
      },
      explanation: {
        es: "La integridad de entidad prohíbe claves primarias repetidas.",
        en: "Entity integrity forbids duplicate primary key values.",
        fr: "L'intégrité d'entité interdit les clés primaires en double.",
      },
    },
    {
      id: "n02-p7",
      prompt: {
        es: "Un profesor borra por error un archivo de tabla y pide restaurar el estado de ayer.",
        en: "A teacher accidentally wiped a table file and asks to restore yesterday's state.",
        fr: "Un professeur efface par erreur une table et demande l'état d'hier.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "recover",
      hint: {
        es: "Solo una copia de seguridad permite recuperar datos ya perdidos.",
        en: "Only a backup recovery can bring back deleted history.",
        fr: "Seule une sauvegarde permet de retrouver les données supprimées.",
      },
      explanation: {
        es: "El sistema de copias y recuperación permite restaurar puntos anteriores.",
        en: "Backup and recovery systems restore earlier clean checkpoints.",
        fr: "Les sauvegardes permettent de restaurer un point antérieur sain.",
      },
    },
    {
      id: "n02-p8",
      prompt: {
        es: "El administrador autorizado corrige el precio de un artículo a 19.99 €.",
        en: "An authorized admin updates an item price to €19.99.",
        fr: "L'administrateur autorisé met à jour le prix d'un article à 19,99 €.",
      },
      options: DBMS_OPTIONS,
      correctOptionId: "approve",
      hint: {
        es: "Permisos correctos y precio positivo válido.",
        en: "Valid privileges and a valid positive price.",
        fr: "Droits valides et prix positif conforme.",
      },
      explanation: {
        es: "Cumple seguridad e integridad, por lo que el SGBD aprueba el cambio.",
        en: "Security and integrity checks both pass, so the DBMS approves it.",
        fr: "Sécurité et intégrité sont respectées : le SGBD approuve la modification.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · Dato vs. BD vs. SGBD",
    en: "Bonus (3rd ★) · Data vs. DB vs. DBMS",
    fr: "Bonus (3e ★) · Donnée vs Base vs SGBD",
  },
  bonusIntro: {
    es: "Distingue con precisión estos tres términos en las 3 afirmaciones trampa.",
    en: "Distinguish these three concepts accurately across 3 tricky statements.",
    fr: "Distinguez précisément ces trois notions dans les 3 affirmations pièges.",
  },
  bonusTasks: [
    {
      id: "n02-b1",
      prompt: {
        es: "«PostgreSQL es el programa que gestiona permisos, consultas y copias.»",
        en: "'PostgreSQL is the software managing permissions, queries, and backups.'",
        fr: "« PostgreSQL est le logiciel qui gère droits, requêtes et sauvegardes. »",
      },
      options: [
        { id: "true", label: { es: "Verdadero (describe el SGBD)", en: "True (describes the DBMS)", fr: "Vrai (décrit le SGBD)" } },
        { id: "false", label: { es: "Falso (eso es un dato)", en: "False (that is raw data)", fr: "Faux (c'est une donnée)" } },
      ],
      correctOptionId: "true",
      hint: {
        es: "PostgreSQL es software gestor, no los registros en sí.",
        en: "PostgreSQL is management software, not the records themselves.",
        fr: "PostgreSQL est un logiciel de gestion, pas les lignes elles-mêmes.",
      },
      explanation: {
        es: "Correcto: el motor/software es el SGBD.",
        en: "Correct: the engine software is the DBMS.",
        fr: "Exact : le logiciel moteur est bien le SGBD.",
      },
    },
    {
      id: "n02-b2",
      prompt: {
        es: "«La palabra 'Granada' suelta sin contexto ya es una base de datos completa.»",
        en: "'The single word \"Granada\" alone with no context is a full database.'",
        fr: "« Le mot \"Granada\" isolé sans contexte est déjà une base de données complète. »",
      },
      options: [
        { id: "false", label: { es: "Falso (es solo un dato aislado)", en: "False (just a single datum)", fr: "Faux (c'est une donnée isolée)" } },
        { id: "true", label: { es: "Verdadero", en: "True", fr: "Vrai" } },
      ],
      correctOptionId: "false",
      hint: {
        es: "Falta estructura, colección y relaciones.",
        en: "It lacks structure, collection, and relationships.",
        fr: "Il manque la structure, la collection et les relations.",
      },
      explanation: {
        es: "Un valor aislado es únicamente un dato; una BD agrupa datos estructurados.",
        en: "An isolated value is only a datum; a DB holds structured collections.",
        fr: "Une valeur isolée n'est qu'une donnée ; une base regroupe des données structurées.",
      },
    },
    {
      id: "n02-b3",
      prompt: {
        es: "«El conjunto estructurado de tablas con libros y socios de la biblioteca es la base de datos.»",
        en: "'The structured collection of library books and members tables is the database.'",
        fr: "« L'ensemble structuré des tables livres et membres forme la base de données. »",
      },
      options: [
        { id: "true", label: { es: "Verdadero", en: "True", fr: "Vrai" } },
        { id: "false", label: { es: "Falso (es un SGBD)", en: "False (that is a DBMS)", fr: "Faux (c'est un SGBD)" } },
      ],
      correctOptionId: "true",
      hint: {
        es: "Habla de los datos organizados, no del programa que los ejecuta.",
        en: "It refers to the organized collection, not the software serving it.",
        fr: "On parle des données organisées, pas du logiciel qui les exécute.",
      },
      explanation: {
        es: "Exacto: los datos estructurados forman la BD y el motor es el SGBD.",
        en: "Exactly: the organized data is the database, served by a DBMS.",
        fr: "Exactement : les données organisées forment la base, gérée par le SGBD.",
      },
    },
  ],
};
