/**
 * World 1 · Level N05 — Why Relational Databases?
 * Explicitly sets the course focus on relational databases & SQL, and exposes
 * redundancy plus insertion, update, and deletion anomalies on a flat table.
 */

import type { World1LevelDefinition } from "./types";

export const N05_LEVEL: World1LevelDefinition = {
  id: "N05",
  visualKind: "flat_table_anomalies",
  steps: [
    {
      stepId: "n05-s1",
      title: {
        es: "Nuestro rumbo: 100 % Relacional y SQL",
        en: "Our path: 100% Relational & SQL",
        fr: "Notre cap : 100 % Relationnel et SQL",
      },
      highlightTargets: ["course-focus-banner"],
      captionText: {
        es: "A partir de aquí nos centramos al 100 % en bases de datos relacionales y SQL: lo que aprendas en SQLite te servirá en PostgreSQL, MySQL y MariaDB.",
        en: "From here on we focus 100% on relational databases and SQL: skills learned in SQLite transfer straight to PostgreSQL, MySQL, and MariaDB.",
        fr: "À partir d'ici, nous nous concentrons à 100 % sur le relationnel et SQL : tout se transfère vers PostgreSQL, MySQL et MariaDB.",
      },
      focusSelector: '[data-highlight-id="course-focus-banner"]',
    },
    {
      stepId: "n05-s2",
      title: {
        es: "Redundancia y anomalía de actualización",
        en: "Redundancy & update anomaly",
        fr: "Redondance et anomalie de mise à jour",
      },
      highlightTargets: ["flat-row-dup", "flat-conflict"],
      captionText: {
        es: "Si repites el despacho del profesor en cada fila, cambiarlo obliga a tocar decenas de filas. Si olvidas una, ¡los datos se contradicen!",
        en: "Repeating a teacher's office on every row means updating dozens of rows. Miss just one and your database contradicts itself!",
        fr: "Répéter le bureau du professeur sur chaque ligne force des dizaines de modifications. En oublier une crée une contradiction !",
      },
      focusSelector: '[data-highlight-id="flat-conflict"]',
    },
    {
      stepId: "n05-s3",
      title: {
        es: "Anomalías de inserción y borrado",
        en: "Insertion & deletion anomalies",
        fr: "Anomalies d'insertion et de suppression",
      },
      highlightTargets: ["flat-row-unique"],
      captionText: {
        es: "Sin alumnos no puedes dar de alta una asignatura nueva (inserción), y borrar al único alumno de una materia ¡borra también la materia y su profesor (borrado)!",
        en: "You cannot add a new course without a student (insertion anomaly), and deleting the last enrolled student wipes out the course itself (deletion anomaly)!",
        fr: "Impossible d'ajouter un cours sans élève (insertion), et supprimer le dernier élève efface aussi le cours et le professeur (suppression) !",
      },
      focusSelector: '[data-highlight-id="flat-row-unique"]',
    },
    {
      stepId: "n05-s4",
      title: {
        es: "La solución relacional (y cuándo usar NoSQL)",
        en: "The relational fix (and when NoSQL fits)",
        fr: "La solution relationnelle (et quand NoSQL convient)",
      },
      highlightTargets: ["split-tables-box"],
      captionText: {
        es: "Dividir la tabla gigante en tablas limpias conectadas elimina duplicados. NoSQL sigue siendo ideal para grafos profundos, caché o escala sin esquema fijo.",
        en: "Splitting the giant flat table into linked clean tables removes duplicates. NoSQL still shines for deep graphs, caching, or schema-less scale.",
        fr: "Séparer la table plate en tables liées supprime les doublons. NoSQL reste idéal pour les graphes, caches ou schémas très variables.",
      },
      focusSelector: '[data-highlight-id="split-tables-box"]',
    },
  ],
  cellAnomalyChallenge: {
    prompt: {
      es: "Haz clic en TODAS las celdas que muestran datos redundantes o contradictorios (despacho repetido o distinto para Armando Bronca).",
      en: "Click ALL cells showing redundant or contradictory data (repeated or mismatched office for Armando Bronca).",
      fr: "Cliquez sur TOUTES les cellules présentant une donnée redondante ou contradictoire (bureau répété ou différent pour Armando Bronca).",
    },
    headers: [
      { es: "Alumno", en: "Student", fr: "Élève" },
      { es: "Asignatura", en: "Course", fr: "Matière" },
      { es: "Profesor", en: "Teacher", fr: "Professeur" },
      { es: "Despacho", en: "Office", fr: "Bureau" },
    ],
    rows: [
      {
        rowId: "r1",
        cells: [
          { cellId: "r1-c1", text: { es: "Esther Colero", en: "Justin Case", fr: "Alain Proviste" }, isAnomaly: false },
          { cellId: "r1-c2", text: { es: "Bases de Datos", en: "Databases", fr: "Bases de Données" }, isAnomaly: false },
          { cellId: "r1-c3", text: { es: "Armando Bronca", en: "Armando Bronca", fr: "Armando Bronca" }, isAnomaly: false },
          { cellId: "r1-c4", text: { es: "D-204", en: "D-204", fr: "D-204" }, isAnomaly: true },
        ],
      },
      {
        rowId: "r2",
        cells: [
          { cellId: "r2-c1", text: { es: "Aitor Tilla", en: "Paige Turner", fr: "Eva Nouie" }, isAnomaly: false },
          { cellId: "r2-c2", text: { es: "Bases de Datos", en: "Databases", fr: "Bases de Données" }, isAnomaly: false },
          { cellId: "r2-c3", text: { es: "Armando Bronca", en: "Armando Bronca", fr: "Armando Bronca" }, isAnomaly: false },
          { cellId: "r2-c4", text: { es: "D-310 (!)", en: "D-310 (!)", fr: "D-310 (!)" }, isAnomaly: true },
        ],
      },
      {
        rowId: "r3",
        cells: [
          { cellId: "r3-c1", text: { es: "Lola Mento", en: "Barry Cade", fr: "Sarah Croche" }, isAnomaly: false },
          { cellId: "r3-c2", text: { es: "Redes", en: "Networks", fr: "Réseaux" }, isAnomaly: false },
          { cellId: "r3-c3", text: { es: "Zoila Guerra", en: "Sue Flay", fr: "Jean Aymar" }, isAnomaly: false },
          { cellId: "r3-c4", text: { es: "D-112", en: "D-112", fr: "D-112" }, isAnomaly: false },
        ],
      },
    ],
    hint: {
      es: "Mira la columna «Despacho» de las dos filas donde aparece el mismo profesor (Armando Bronca).",
      en: "Look at the 'Office' column in the two rows belonging to Armando Bronca.",
      fr: "Regardez la colonne « Bureau » des deux lignes d'Armando Bronca.",
    },
    explanation: {
      es: "¡Exacto! Armando Bronca aparece con D-204 en una fila y D-310 en otra: un error clásico por no separar `profesores` en su propia tabla.",
      en: "Spot on! Armando Bronca shows both D-204 and D-310—a classic update anomaly caused by not splitting teachers into their own table.",
      fr: "Exact ! Armando Bronca affiche D-204 puis D-310 : anomalie classique faute d'une table dédiée aux professeurs.",
    },
  },
  practiceTitle: {
    es: "Detector de anomalías y diseño relacional",
    en: "Anomaly detector & relational splitting",
    fr: "Détecteur d'anomalies et découpage relationnel",
  },
  practiceIntro: {
    es: "Predice qué problema aparece en cada operación y cómo dividirías la tabla plana en tablas limpias.",
    en: "Predict what breaks in each operation and choose how to split the flat table cleanly.",
    fr: "Prédisez ce qui casse à chaque opération et comment découper proprement la table plate.",
  },
  practiceTasks: [
    {
      id: "n05-p1",
      prompt: {
        es: "Se cambia el despacho de Armando Bronca en 1 fila pero se olvida actualizar otras 19.",
        en: "Armando Bronca's office is updated in 1 row, forgetting 19 other rows.",
        fr: "Le bureau d'Armando Bronca est modifié dans 1 ligne en oubliant 19 autres.",
      },
      options: [
        { id: "update", label: { es: "Anomalía de actualización", en: "Update anomaly", fr: "Anomalie de mise à jour" } },
        { id: "insert", label: { es: "Anomalía de inserción", en: "Insertion anomaly", fr: "Anomalie d'insertion" } },
        { id: "delete", label: { es: "Anomalía de borrado", en: "Deletion anomaly", fr: "Anomalie de suppression" } },
      ],
      correctOptionId: "update",
      hint: {
        es: "El dato ya existía y falló al modificarlo en todos sus duplicados.",
        en: "Existing data became contradictory after a partial edit.",
        fr: "Des données existantes deviennent contradictoires après modification partielle.",
      },
      explanation: {
        es: "Cuando un dato repetido se edita parcialmente ocurre una anomalía de actualización.",
        en: "Partially editing duplicated facts causes an update anomaly.",
        fr: "Modifier partiellement une donnée dupliquée crée une anomalie de mise à jour.",
      },
    },
    {
      id: "n05-p2",
      prompt: {
        es: "Quieres registrar la nueva asignatura «Ciberseguridad» antes de que se matricule el primer alumno, pero `alumno` es obligatorio.",
        en: "You want to add the new course 'Cybersecurity' before any student enrolls, but student is required.",
        fr: "Vous voulez ajouter le cours « Cybersécurité » sans aucun élève inscrit, mais l'élève est obligatoire.",
      },
      options: [
        { id: "insert", label: { es: "Anomalía de inserción", en: "Insertion anomaly", fr: "Anomalie d'insertion" } },
        { id: "update", label: { es: "Anomalía de actualización", en: "Update anomaly", fr: "Anomalie de mise à jour" } },
        { id: "delete", label: { es: "Anomalía de borrado", en: "Deletion anomaly", fr: "Anomalie de suppression" } },
      ],
      correctOptionId: "insert",
      hint: {
        es: "No te deja dar de alta un elemento nuevo de forma independiente.",
        en: "You are blocked from inserting a new independent entity.",
        fr: "Impossible d'insérer une nouvelle entité indépendante.",
      },
      explanation: {
        es: "Mezclar dos entidades en una tabla impide crear una sin la otra (anomalía de inserción).",
        en: "Mixing entities in one table prevents creating one without the other.",
        fr: "Mélanger deux entités empêche d'en créer une sans l'autre.",
      },
    },
    {
      id: "n05-p3",
      prompt: {
        es: "Borras la fila de Lola Mento (la única matriculada en Redes) y desaparece por completo el profesor Zoila Guerra y la asignatura Redes.",
        en: "Deleting Barry Cade (the only student in Networks) erases the teacher and course entirely.",
        fr: "Supprimer Sarah Croche (seule inscrite en Réseaux) efface complètement le cours et le professeur.",
      },
      options: [
        { id: "delete", label: { es: "Anomalía de borrado", en: "Deletion anomaly", fr: "Anomalie de suppression" } },
        { id: "insert", label: { es: "Anomalía de inserción", en: "Insertion anomaly", fr: "Anomalie d'insertion" } },
        { id: "update", label: { es: "Anomalía de actualización", en: "Update anomaly", fr: "Anomalie de mise à jour" } },
      ],
      correctOptionId: "delete",
      hint: {
        es: "Se pierde información valiosa como efecto secundario de eliminar otra fila.",
        en: "Unrelated valuable info vanishes when deleting one row.",
        fr: "Une information utile disparaît en supprimant une autre ligne.",
      },
      explanation: {
        es: "Una anomalía de borrado destruye datos independientes al eliminar un registro ligado.",
        en: "A deletion anomaly destroys independent data alongside a removed row.",
        fr: "Une anomalie de suppression détruit des faits indépendants.",
      },
    },
    {
      id: "n05-p4",
      prompt: {
        es: "¿Cuál es la mejor división de la tabla plana de la escuela?",
        en: "What is the cleanest split for the school's flat table?",
        fr: "Quel est le meilleur découpage pour la table plate de l'école ?",
      },
      options: [
        {
          id: "split_clean",
          label: {
            es: "Tablas `alumnos`, `profesores`, `asignaturas` y `matriculas` conectadas por ID",
            en: "Tables `students`, `teachers`, `courses`, and `enrollments` linked by ID",
            fr: "Tables `eleves`, `professeurs`, `cours` et `inscriptions` liées par ID",
          },
        },
        {
          id: "keep_one",
          label: {
            es: "Una sola tabla de 50 columnas",
            en: "One giant 50-column table",
            fr: "Une seule table de 50 colonnes",
          },
        },
      ],
      correctOptionId: "split_clean",
      hint: {
        es: "Cada entidad real debe vivir en su propia tabla una sola vez.",
        en: "Each real-world entity belongs once in its own dedicated table.",
        fr: "Chaque entité réelle doit vivre une seule fois dans sa propre table.",
      },
      explanation: {
        es: "Separar cada entidad y conectarlas con claves evita duplicados y anomalías.",
        en: "Separating entities and linking them by keys eliminates redundancy and anomalies.",
        fr: "Séparer les entités et les relier par clés supprime redondance et anomalies.",
      },
    },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · Relacional vs. NoSQL sin mitos",
    en: "Bonus (3rd ★) · Relational vs. NoSQL myth-busting",
    fr: "Bonus (3e ★) · Relationnel vs NoSQL sans mythes",
  },
  bonusIntro: {
    es: "Evalúa 3 casos reales evitando tópicos como «NoSQL siempre es mejor por ser más moderno».",
    en: "Evaluate 3 real situations without falling for hype like 'NoSQL is always better because it is newer'.",
    fr: "Évaluez 3 situations réelles en évitant le mythe « NoSQL est toujours meilleur ».",
  },
  bonusTasks: [
    {
      id: "n05-b1",
      prompt: {
        es: "«Como NoSQL es más reciente, toda app de reservas y facturas debería dejar SQL.»",
        en: "'Since NoSQL is newer, every booking and billing app should drop SQL.'",
        fr: "« Comme NoSQL est plus récent, toute appli de facturation doit abandonner SQL. »",
      },
      options: [
        { id: "rel", label: { es: "Mito: Relacional es la opción recomendada", en: "Myth: Relational is recommended", fr: "Mythe : le relationnel est recommandé" } },
        { id: "nosql", label: { es: "Cierto: NoSQL siempre gana", en: "True: NoSQL always wins", fr: "Vrai : NoSQL gagne toujours" } },
      ],
      correctOptionId: "rel",
      hint: {
        es: "Reservas y facturas exigen integridad y transacciones exactas.",
        en: "Bookings and invoices require strict integrity and transactions.",
        fr: "Réservations et factures exigent intégrité et transactions.",
      },
      explanation: {
        es: "SQL lleva décadas evolucionando y sigue siendo el estándar para datos estructurados y transaccionales.",
        en: "SQL continues to evolve and remains the gold standard for structured transactional data.",
        fr: "SQL évolue constamment et reste la référence pour les données structurées.",
      },
    },
    {
      id: "n05-b2",
      prompt: {
        es: "Una plataforma global guarda millones de eventos JSON sin esquema fijo repartidos en 80 nodos.",
        en: "A global platform ingests millions of schema-less JSON events across 80 cluster nodes.",
        fr: "Une plateforme mondiale stocke des millions d'événements JSON sans schéma fixe sur 80 nœuds.",
      },
      options: [
        { id: "nosql", label: { es: "NoSQL justificada", en: "NoSQL justified", fr: "NoSQL justifié" } },
        { id: "rel", label: { es: "Solo relacional clásica", en: "Relational only", fr: "Relationnel uniquement" } },
      ],
      correctOptionId: "nosql",
      hint: {
        es: "Escala horizontal masiva y documentos sin estructura rígida.",
        en: "Massive horizontal scale paired with flexible documents.",
        fr: "Échelle horizontale massive et documents variables.",
      },
      explanation: {
        es: "Ahí sí brilla un motor NoSQL documental distribuido.",
        en: "Distributed document NoSQL engines excel at this exact profile.",
        fr: "Les moteurs NoSQL documentaires distribués y excellent.",
      },
    },
    {
      id: "n05-b3",
      prompt: {
        es: "Una clínica veterinaria gestiona dueños, mascotas, vacunas y citas con consultas cruzadas.",
        en: "A vet clinic tracks owners, pets, vaccines, and appointments with cross-table queries.",
        fr: "Une clinique vétérinaire gère propriétaires, animaux, vaccins et rendez-vous croisés.",
      },
      options: [
        { id: "rel", label: { es: "Relacional recomendada", en: "Relational recommended", fr: "Relationnel recommandé" } },
        { id: "nosql", label: { es: "NoSQL obligatoria", en: "NoSQL required", fr: "NoSQL obligatoire" } },
      ],
      correctOptionId: "rel",
      hint: {
        es: "Entidades bien definidas con relaciones claras y volumen moderado.",
        en: "Well-defined entities with clear relationships and moderate scale.",
        fr: "Entités claires reliées entre elles à volume modéré.",
      },
      explanation: {
        es: "Una base relacional garantiza integridad de historiales y cruces sencillos con JOIN.",
        en: "A relational DB secures history integrity and enables effortless JOINs.",
        fr: "Une base relationnelle assure l'intégrité et des jointures simples.",
      },
    },
  ],
};
