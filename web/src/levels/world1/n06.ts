/**
 * World 1 · Level N06 — Codd's Rules (0 to 12) + 8 Codd Inspector scenes.
 */

import type { World1LevelDefinition } from "./types";

const CODD_OPTIONS = [
  { id: "R1", label: { es: "R1 · Información", en: "R1 · Information", fr: "R1 · Information" } },
  { id: "R2", label: { es: "R2 · Acceso garantizado", en: "R2 · Guaranteed access", fr: "R2 · Accès garanti" } },
  { id: "R3", label: { es: "R3 · Valores NULL", en: "R3 · NULL values", fr: "R3 · Valeurs NULL" } },
  { id: "R4", label: { es: "R4 · Catálogo en línea", en: "R4 · Online catalog", fr: "R4 · Catalogue en ligne" } },
  { id: "R7", label: { es: "R7 · Nivel de conjunto", en: "R7 · High-level set ops", fr: "R7 · Opérations d'ensemble" } },
  { id: "R8", label: { es: "R8 · Indep. física", en: "R8 · Physical indep.", fr: "R8 · Indép. physique" } },
  { id: "R10", label: { es: "R10 · Integridad en SGBD", en: "R10 · Integrity indep.", fr: "R10 · Intégrité en SGBD" } },
  { id: "R12", label: { es: "R12 · No subversión", en: "R12 · Non-subversion", fr: "R12 · Non-subversion" } },
] as const;

export const N06_LEVEL: World1LevelDefinition = {
  id: "N06",
  visualKind: "codd_rules_grid",
  steps: [
    {
      stepId: "n06-s1",
      title: {
        es: "Edgar F. Codd y sus 13 reglas (R0–R12)",
        en: "Edgar F. Codd & his 13 rules (R0–R12)",
        fr: "Edgar F. Codd et ses 13 règles (R0–R12)",
      },
      highlightTargets: ["codd-block-a", "codd-block-b", "codd-block-c", "codd-block-d"],
      captionText: {
        es: "En 1970 Codd propuso el modelo relacional en IBM y en 1985 publicó las reglas 0 a 12 para frenar el marketing engañoso de falsas BD «relacionales».",
        en: "In 1970 Codd invented the relational model at IBM; in 1985 he published rules 0–12 to stop misleading 'relational' marketing claims.",
        fr: "En 1970 Codd invente le modèle relationnel chez IBM ; en 1985 il publie les règles 0 à 12 contre le marketing trompeur.",
      },
    },
    {
      stepId: "n06-s2",
      title: {
        es: "Bloque A · Fundación y acceso (R0, R1, R2)",
        en: "Block A · Foundation & access (R0, R1, R2)",
        fr: "Bloc A · Fondation et accès (R0, R1, R2)",
      },
      highlightTargets: ["codd-block-a"],
      captionText: {
        es: "R0: todo se gestiona relacionalmente. R1: cada dato va en celdas de tablas. R2: cada celda se localiza por (tabla, clave primaria, columna), nunca por posición física.",
        en: "R0: manage everything relationally. R1: represent all data in table cells. R2: locate every value via (table, primary key, column)—never row position.",
        fr: "R0 : gestion relationnelle. R1 : toute donnée dans des cellules. R2 : accès garanti par (table, clé primaire, colonne), jamais par position.",
      },
      focusSelector: '[data-highlight-id="codd-block-a"]',
    },
    {
      stepId: "n06-s3",
      title: {
        es: "Bloque B · NULL y catálogo dinámico (R3, R4)",
        en: "Block B · NULLs & online catalog (R3, R4)",
        fr: "Bloc B · NULL et catalogue en ligne (R3, R4)",
      },
      highlightTargets: ["codd-block-b"],
      captionText: {
        es: "R3: NULL representa ausencia/desconocido y es distinto de 0 o \"\". R4: la propia estructura de la BD se guarda en tablas consultables con SQL (`sqlite_master`).",
        en: "R3: NULL means missing/unknown—distinct from 0 or \"\". R4: database metadata itself lives in SQL-queryable catalog tables (`sqlite_master`).",
        fr: "R3 : NULL signifie absent/inconnu (≠ 0 ou \"\"). R4 : la structure est elle-même stockée dans des tables SQL (`sqlite_master`).",
      },
      focusSelector: '[data-highlight-id="codd-block-b"]',
    },
    {
      stepId: "n06-s4",
      title: {
        es: "Bloque C · Lenguaje e independencia (R5–R9)",
        en: "Block C · Language & independence (R5–R9)",
        fr: "Bloc C · Langage et indépendance (R5–R9)",
      },
      highlightTargets: ["codd-block-c"],
      captionText: {
        es: "R5: SQL completo. R6: vistas actualizables. R7: operaciones por conjuntos (WHERE). R8: independencia física (índices sin romper apps). R9: independencia lógica.",
        en: "R5: complete SQL. R6: updatable views. R7: set-level writes (WHERE). R8: physical independence (indexes won't break apps). R9: logical independence.",
        fr: "R5 : SQL complet. R6 : vues modifiables. R7 : opérations ensemblistes. R8 : indépendance physique. R9 : indépendance logique.",
      },
      focusSelector: '[data-highlight-id="codd-block-c"]',
    },
    {
      stepId: "n06-s5",
      title: {
        es: "Bloque D · Integridad y blindaje (R10–R12)",
        en: "Block D · Integrity & armor (R10–R12)",
        fr: "Bloc D · Intégrité et blindage (R10–R12)",
      },
      highlightTargets: ["codd-block-d"],
      captionText: {
        es: "R10: PK/FK/CHECK viven en el SGBD. R11: independencia de distribución. R12: sin puertas traseras para saltarse reglas. Casi ningún SGBD cumple el 100 % literal, ¡pero guían todo buen diseño!",
        en: "R10: PK/FK/CHECK live inside the DBMS. R11: distribution independence. R12: no backdoor bypasses. Few engines hit 100% literally, yet they guide great design!",
        fr: "R10 : PK/FK/CHECK vivent dans le SGBD. R11 : distribution. R12 : aucune porte dérobée. Peu de moteurs atteignent 100 %, mais elles guident tout bon schéma !",
      },
      focusSelector: '[data-highlight-id="codd-block-d"]',
    },
  ],
  practiceTitle: {
    es: "Inspector de Codd: 8 violaciones reales",
    en: "Codd Inspector: 8 real violations",
    fr: "Inspecteur de Codd : 8 violations réelles",
  },
  practiceIntro: {
    es: "Identifica qué regla de Codd se está incumpliendo en cada una de las 8 escenas.",
    en: "Identify which Codd rule is violated in each of the 8 enterprise scenes.",
    fr: "Identifiez quelle règle de Codd est enfreinte dans chacune des 8 scènes.",
  },
  practiceTasks: [
    {
      id: "n06-p1",
      prompt: {
        es: "Una nota de examen aún sin corregir se guarda como `0` en lugar de `NULL`, desplomando la media real de la clase.",
        en: "An ungraded exam score is stored as `0` instead of `NULL`, dragging down the class average.",
        fr: "Une note non corrigée est enregistrée comme `0` au lieu de `NULL`, faussant la moyenne.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R3",
      hint: {
        es: "Trata sobre la diferencia entre «dato ausente» y el número cero.",
        en: "This rule governs missing/unknown values vs. zero.",
        fr: "Cette règle concerne les valeurs inconnues face à zéro.",
      },
      explanation: {
        es: "Regla 3 (Tratamiento sistemático de nulos): desconocido debe ser NULL, jamás 0 ni cadena vacía.",
        en: "Rule 3 (Systematic NULLs): unknown data must be NULL, never 0 or empty string.",
        fr: "Règle 3 : l'absence de valeur s'exprime avec NULL, jamais avec 0.",
      },
    },
    {
      id: "n06-p2",
      prompt: {
        es: "Una tabla carece de clave primaria y el programa pide: «borra la 4ª fila física del archivo».",
        en: "A table has no primary key and the app says: 'delete the 4th physical row'.",
        fr: "Une table n'a pas de clé primaire et l'appli demande : « supprime la 4e ligne physique ».",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R2",
      hint: {
        es: "Cada dato debe localizarse por tabla, PK y columna.",
        en: "Every datum must be addressed by table, PK, and column.",
        fr: "Chaque donnée doit être accessible via table, PK et colonne.",
      },
      explanation: {
        es: "Regla 2 (Acceso garantizado): nunca debe dependerse del orden físico de filas.",
        en: "Rule 2 (Guaranteed access): never rely on physical row ordering.",
        fr: "Règle 2 : ne dépendez jamais de l'ordre physique des lignes.",
      },
    },
    {
      id: "n06-p3",
      prompt: {
        es: "Un sistema guarda «teléfono1, teléfono2, teléfono3» juntos en una misma celda separada por comas y esconde datos en comentarios.",
        en: "A system packs 'phone1, phone2, phone3' into one comma-separated cell and hides facts in metadata comments.",
        fr: "Un système met « tel1, tel2, tel3 » dans une seule cellule et cache des données en commentaires.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R1",
      hint: {
        es: "Todo dato debe representarse explícitamente en celdas atómicas de tablas.",
        en: "All data must live explicitly as values in table cells.",
        fr: "Toute donnée doit être représentée explicitement dans des cellules de table.",
      },
      explanation: {
        es: "Regla 1 (Regla de la información): los datos solo existen como valores explícitos en celdas de tablas.",
        en: "Rule 1 (Information rule): data belongs solely as explicit table-cell values.",
        fr: "Règle 1 : les données n'existent que comme valeurs explicites en table.",
      },
    },
    {
      id: "n06-p4",
      prompt: {
        es: "La validación `precio > 0` solo existe en JavaScript del formulario; un script externo inserta `-50` en la tabla sin oposición.",
        en: "`price > 0` is only checked in frontend JS; an external script freely inserts `-50`.",
        fr: "La règle `prix > 0` n'existe qu'en JavaScript côté web ; un script insère `-50` sans blocage.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R10",
      hint: {
        es: "Las restricciones pertenecen al SGBD, no a una pantalla concreta.",
        en: "Constraints must reside inside the DBMS, not a single UI form.",
        fr: "Les contraintes doivent vivre dans le SGBD, pas seulement dans le formulaire.",
      },
      explanation: {
        es: "Regla 10 (Independencia de integridad): CHECK/PK/FK deben definirse dentro del propio SGBD.",
        en: "Rule 10 (Integrity independence): CHECK/PK/FK rules belong inside the DBMS.",
        fr: "Règle 10 : les règles d'intégrité doivent être stockées dans le SGBD.",
      },
    },
    {
      id: "n06-p5",
      prompt: {
        es: "Para saber qué columnas tiene la BD hay que leer manualmente un archivo `esquema.txt` externo porque no hay catálogo SQL.",
        en: "Developers must read a manual external `schema.txt` file because there is no SQL catalog.",
        fr: "Il faut lire un fichier externe `schema.txt` car il n'existe aucun catalogue SQL.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R4",
      hint: {
        es: "La descripción de la propia base debe poder consultarse como una tabla más.",
        en: "Database metadata itself should be queryable with SQL.",
        fr: "Les métadonnées doivent être interrogeables en SQL.",
      },
      explanation: {
        es: "Regla 4 (Catálogo dinámico en línea): `sqlite_master` e `information_schema` exponen el esquema en SQL.",
        en: "Rule 4 (Active online catalog): `sqlite_master` / `information_schema` expose schema via SQL.",
        fr: "Règle 4 : le catalogue en ligne permet d'interroger le schéma via SQL.",
      },
    },
    {
      id: "n06-p6",
      prompt: {
        es: "Tras añadir un índice para acelerar búsquedas en disco, hay que reescribir todas las pantallas de la aplicación.",
        en: "After adding a disk index to speed up reads, every app screen must be rewritten.",
        fr: "Après ajout d'un index pour accélérer les lectures, il faut réécrire tous les écrans de l'appli.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R8",
      hint: {
        es: "Cambios internos de almacenamiento físico no deben romper las consultas.",
        en: "Physical storage optimizations must never break application queries.",
        fr: "Les optimisations physiques ne doivent jamais casser les requêtes.",
      },
      explanation: {
        es: "Regla 8 (Independencia física): crear índices o cambiar almacenamiento es transparente para SQL.",
        en: "Rule 8 (Physical independence): indexing and storage layout stay invisible to SQL apps.",
        fr: "Règle 8 : les index restent totalement transparents pour les applications.",
      },
    },
    {
      id: "n06-p7",
      prompt: {
        es: "El gestor solo permite borrar clientes de uno en uno dentro de un bucle y prohíbe `DELETE FROM clientes WHERE activo = 0`.",
        en: "The engine only deletes one row at a time in a loop and forbids set-level `DELETE ... WHERE`.",
        fr: "Le moteur oblige à supprimer ligne par ligne en boucle et interdit `DELETE ... WHERE`.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R7",
      hint: {
        es: "SQL actúa sobre conjuntos completos de filas en una sola sentencia.",
        en: "Relational writes must work on whole sets of rows at once.",
        fr: "Les écritures doivent agir sur des ensembles complets de lignes.",
      },
      explanation: {
        es: "Regla 7 (Operaciones de alto nivel): INSERT, UPDATE y DELETE operan sobre conjuntos.",
        en: "Rule 7 (High-level set ops): INSERT, UPDATE, and DELETE act on sets.",
        fr: "Règle 7 : les opérations agissent sur des ensembles de lignes.",
      },
    },
    {
      id: "n06-p8",
      prompt: {
        es: "Una utilidad de «carga rápida» permite insertar pedidos saltándose las claves foráneas y dejando clientes inexistentes.",
        en: "A 'fast import' backdoor bypasses foreign keys, leaving orders pointing to nonexistent clients.",
        fr: "Un outil d'import rapide contourne les clés étrangères et crée des commandes orphelines.",
      },
      options: CODD_OPTIONS,
      correctOptionId: "R12",
      hint: {
        es: "Ninguna puerta trasera debe saltarse las reglas de integridad.",
        en: "No low-level path may bypass integrity rules.",
        fr: "Aucune porte dérobée ne doit contourner l'intégrité.",
      },
      explanation: {
        es: "Regla 12 (Regla de no subversión): ni siquiera una herramienta rápida puede evadir las restricciones.",
        en: "Rule 12 (Non-subversion): no low-level interface may circumvent constraints.",
        fr: "Règle 12 : aucune interface ne peut contourner les contraintes.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · NULL vs. 0 en AVG()",
    en: "Bonus (3rd ★) · NULL vs. 0 in AVG()",
    fr: "Bonus (3e ★) · NULL vs 0 dans AVG()",
  },
  bonusIntro: {
    es: "Predice con exactitud el efecto de la Regla 3 en dos cálculos reales.",
    en: "Predict the exact outcome of Rule 3 across two real calculations.",
    fr: "Prédisez l'effet exact de la Règle 3 sur deux calculs réels.",
  },
  bonusTasks: [
    {
      id: "n06-b1",
      prompt: {
        es: "La columna `nota` tiene las filas `[8, 10, NULL]`. ¿Qué devuelve `SELECT AVG(nota)` en SQL?",
        en: "Column `score` holds rows `[8, 10, NULL]`. What does `SELECT AVG(score)` return in SQL?",
        fr: "La colonne `note` contient `[8, 10, NULL]`. Que renvoie `SELECT AVG(note)` en SQL ?",
      },
      options: [
        { id: "9", label: { es: "9 (ignora el NULL)", en: "9 (ignores NULL)", fr: "9 (ignore NULL)" } },
        { id: "6", label: { es: "6 (trata NULL como 0)", en: "6 (treats NULL as 0)", fr: "6 (traite NULL comme 0)" } },
      ],
      correctOptionId: "9",
      hint: {
        es: "SQL ignora valores desconocidos al promediar.",
        en: "SQL ignores unknown values when computing AVG.",
        fr: "SQL ignore les valeurs inconnues dans AVG.",
      },
      explanation: {
        es: "(8 + 10) / 2 = 9. Por eso guardar `0` cuando falta una nota falsifica la media a 6.",
        en: "(8 + 10) / 2 = 9. Storing `0` instead would falsely drop the mean to 6.",
        fr: "(8 + 10) / 2 = 9. Mettre `0` abaisserait faussement la moyenne à 6.",
      },
    },
    {
      id: "n06-b2",
      prompt: {
        es: "Si usas `nota = NULL` dentro de un `WHERE`, ¿encuentra las filas vacías en SQL?",
        en: "If you write `score = NULL` in a `WHERE` clause, does SQL match missing rows?",
        fr: "Si vous écrivez `note = NULL` dans `WHERE`, SQL trouve-t-il les lignes absentes ?",
      },
      options: [
        { id: "no_is_null", label: { es: "No: debe escribirse `IS NULL`", en: "No: you must write `IS NULL`", fr: "Non : il faut écrire `IS NULL`" } },
        { id: "yes_eq", label: { es: "Sí: `= NULL` funciona igual", en: "Yes: `= NULL` works identically", fr: "Oui : `= NULL` est identique" } },
      ],
      correctOptionId: "no_is_null",
      hint: {
        es: "Desconocido comparado con desconocido nunca es «verdadero».",
        en: "Unknown compared to unknown is never 'true'.",
        fr: "Inconnu comparé à inconnu n'est jamais « vrai ».",
      },
      explanation: {
        es: "En lógica trivaluada SQL, `NULL = NULL` evalúa a desconocido; siempre usa `IS NULL` / `IS NOT NULL`.",
        en: "In SQL three-valued logic, `NULL = NULL` evaluates to UNKNOWN; always use `IS NULL`.",
        fr: "En logique SQL ternaire, `NULL = NULL` est inconnu ; utilisez toujours `IS NULL`.",
      },
    },
  ],
};
