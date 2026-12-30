/**
 * World 1 · Level N07 — Relational Anatomy, Live B-Tree Index Simulator & CRUD Wheel.
 */

import type { World1LevelDefinition } from "./types";

const CRUD_OPTIONS = [
  { id: "C", label: { es: "Create (INSERT)", en: "Create (INSERT)", fr: "Create (INSERT)" } },
  { id: "R", label: { es: "Read (SELECT)", en: "Read (SELECT)", fr: "Read (SELECT)" } },
  { id: "U", label: { es: "Update (UPDATE)", en: "Update (UPDATE)", fr: "Update (UPDATE)" } },
  { id: "D", label: { es: "Delete (DELETE)", en: "Delete (DELETE)", fr: "Delete (DELETE)" } },
] as const;

export const N07_LEVEL: World1LevelDefinition = {
  id: "N07",
  visualKind: "anatomy_btree_crud",
  steps: [
    {
      stepId: "n07-s1",
      title: {
        es: "Anatomía de una tabla relacional",
        en: "Anatomy of a relational table",
        fr: "Anatomie d'une table relationnelle",
      },
      highlightTargets: ["tab-anatomy", "anat-pk", "anat-fk"],
      captionText: {
        es: "Una tabla agrupa columnas (atributos con tipo `INTEGER`, `REAL`, `TEXT`...), filas (registros/tuplas), celdas, una clave primaria (`PK`) única y claves foráneas (`FK`) que apuntan a otras tablas.",
        en: "A table holds typed columns (attributes like `INTEGER`, `REAL`, `TEXT`), rows (tuples), cells, a unique primary key (`PK`), and foreign keys (`FK`) linking to other tables.",
        fr: "Une table contient des colonnes typées, des lignes (tuples), des cellules, une clé primaire (`PK`) unique et des clés étrangères (`FK`).",
      },
      focusSelector: '[data-highlight-id="tab-anatomy"]',
    },
    {
      stepId: "n07-s2",
      title: {
        es: "Índices: Full Table Scan vs. B-Tree",
        en: "Indexes: Full Table Scan vs. B-Tree",
        fr: "Index : Scan complet vs B-Tree",
      },
      highlightTargets: ["tab-btree"],
      captionText: {
        es: "Sin índice, el motor revisa fila a fila (Full Scan). Con un índice B-Tree salta por la estructura en pocos pasos. Eso sí: los índices ocupan espacio y frenan ligeramente las escrituras.",
        en: "Without an index, the engine scans row by row. With a B-Tree index it jumps straight down in a few hops—trading a little disk space and write overhead for fast reads.",
        fr: "Sans index, le moteur parcourt chaque ligne. Avec un B-Tree, il trouve la donnée en quelques sauts au prix d'un léger surcoût en écriture.",
      },
      focusSelector: '[data-highlight-id="tab-btree"]',
    },
    {
      stepId: "n07-s3",
      title: {
        es: "La rueda CRUD y la trampa de CREATE",
        en: "The CRUD wheel & the CREATE trap",
        fr: "La roue CRUD et le piège de CREATE",
      },
      highlightTargets: ["tab-crud"],
      captionText: {
        es: "C = `INSERT` (crear fila), R = `SELECT`, U = `UPDATE`, D = `DELETE`. ¡Ojo! Crear la estructura vacía de la tabla es `CREATE TABLE` (DDL), no la C de CRUD.",
        en: "C = `INSERT` (new row), R = `SELECT`, U = `UPDATE`, D = `DELETE`. Watch out: creating the table structure itself is `CREATE TABLE` (DDL), not CRUD's C.",
        fr: "C = `INSERT` (nouvelle ligne), R = `SELECT`, U = `UPDATE`, D = `DELETE`. Créer la structure de la table est `CREATE TABLE` (DDL), pas le C de CRUD.",
      },
      focusSelector: '[data-highlight-id="tab-crud"]',
    },
    {
      stepId: "n07-s4",
      title: {
        es: "¡Prueba el simulador B-Tree!",
        en: "Test the live B-Tree simulator!",
        fr: "Testez le simulateur B-Tree !",
      },
      highlightTargets: ["tab-btree"],
      captionText: {
        es: "Cambia a la pestaña de Índices arriba, elige un ID y compara «Buscar SIN índice» frente a «Buscar CON índice» antes de pasar al Mundo 2 (SQL real).",
        en: "Open the Indexes tab above, pick an ID, and compare 'Search WITHOUT index' vs. 'Search WITH index' before entering World 2 (real SQL).",
        fr: "Ouvrez l'onglet Index ci-dessus, choisissez un ID et comparez les deux recherches avant d'entrer dans le Monde 2 (SQL réel).",
      },
    },
  ],
  practiceTitle: {
    es: "Anatomía de tablas y clasificación CRUD",
    en: "Table anatomy & CRUD classification",
    fr: "Anatomie des tables et classification CRUD",
  },
  practiceIntro: {
    es: "Domina los 4 conceptos estructurales y clasifica 6 acciones cotidianas en C / R / U / D.",
    en: "Check the 4 structural concepts and classify 6 everyday app actions into C / R / U / D.",
    fr: "Validez les 4 concepts clés et classez 6 actions du quotidien en C / R / U / D.",
  },
  practiceTasks: [
    {
      id: "n07-p1",
      prompt: {
        es: "¿Qué columna sirve mejor como clave primaria (`PRIMARY KEY`) en una tabla `clientes`?",
        en: "Which column makes the safest `PRIMARY KEY` in a `customers` table?",
        fr: "Quelle colonne constitue la meilleure clé primaire (`PRIMARY KEY`) dans `clients` ?",
      },
      options: [
        { id: "id", label: { es: "`id` entero único e inmutable", en: "Unique, immutable integer `id`", fr: "`id` entier unique et immuable" } },
        { id: "name", label: { es: "`nombre` (dos clientes pueden llamarse igual)", en: "`name` (two customers can share it)", fr: "`nom` (deux clients peuvent porter le même)" } },
      ],
      correctOptionId: "id",
      hint: {
        es: "Nunca debe repetirse ni estar vacío.",
        en: "It must never repeat or be empty.",
        fr: "Elle ne doit jamais être dupliquée ni vide.",
      },
      explanation: {
        es: "Un `id` entero garantiza unicidad estable aunque cambie el nombre o correo.",
        en: "An integer `id` stays unique and stable even if a name or email changes.",
        fr: "Un `id` entier reste unique et stable même si le nom change.",
      },
    },
    {
      id: "n07-p2",
      prompt: {
        es: "¿Qué tipo de dato encaja mejor para un precio con céntimos como `19.99`?",
        en: "Which data type fits a decimal price such as `19.99`?",
        fr: "Quel type convient le mieux pour un prix décimal comme `19.99` ?",
      },
      options: [
        { id: "real", label: { es: "`REAL`", en: "`REAL`", fr: "`REAL`" } },
        { id: "text", label: { es: "`TEXT`", en: "`TEXT`", fr: "`TEXT`" } },
        { id: "int", label: { es: "`INTEGER`", en: "`INTEGER`", fr: "`INTEGER`" } },
      ],
      correctOptionId: "real",
      hint: {
        es: "`INTEGER` recorta decimales y `TEXT` impide sumar como número.",
        en: "`INTEGER` drops decimals and `TEXT` prevents numeric math.",
        fr: "`INTEGER` perd les décimales et `TEXT` empêche les calculs.",
      },
      explanation: {
        es: "`REAL` almacena números con parte decimal en SQLite.",
        en: "`REAL` stores floating-point numeric values in SQLite.",
        fr: "`REAL` stocke les nombres décimaux dans SQLite.",
      },
    },
    {
      id: "n07-p3",
      prompt: {
        es: "En la tabla `prestamos(id, socio_id, libro_id)`, ¿qué son `socio_id` y `libro_id`?",
        en: "In `loans(id, member_id, book_id)`, what are `member_id` and `book_id`?",
        fr: "Dans `emprunts(id, membre_id, livre_id)`, que sont `membre_id` et `livre_id` ?",
      },
      options: [
        { id: "fk", label: { es: "Claves foráneas (`FOREIGN KEY`)", en: "Foreign keys (`FOREIGN KEY`)", fr: "Clés étrangères (`FOREIGN KEY`)" } },
        { id: "pk_only", label: { es: "Índices de texto", en: "Text indexes", fr: "Index texte" } },
      ],
      correctOptionId: "fk",
      hint: {
        es: "Apuntan a las claves primarias de `socios` y `libros`.",
        en: "They reference the primary keys of `members` and `books`.",
        fr: "Elles pointent vers les clés primaires de `membres` et `livres`.",
      },
      explanation: {
        es: "Son claves foráneas que enlazan préstamos con socios y libros existentes.",
        en: "They are foreign keys linking loans to existing members and books.",
        fr: "Ce sont des clés étrangères reliant les emprunts aux membres et livres.",
      },
    },
    {
      id: "n07-p4",
      prompt: {
        es: "¿Qué sentencia SQL corresponde a la letra **C** (Create) de CRUD para guardar un usuario nuevo?",
        en: "Which SQL statement corresponds to CRUD's **C** (Create) when adding a new user?",
        fr: "Quelle instruction SQL correspond au **C** (Create) de CRUD pour ajouter un utilisateur ?",
      },
      options: [
        { id: "insert", label: { es: "`INSERT INTO`", en: "`INSERT INTO`", fr: "`INSERT INTO`" } },
        { id: "create_table", label: { es: "`CREATE TABLE`", en: "`CREATE TABLE`", fr: "`CREATE TABLE`" } },
      ],
      correctOptionId: "insert",
      hint: {
        es: "CRUD manipula registros (filas) dentro de una tabla ya creada.",
        en: "CRUD operates on rows inside an already-existing table.",
        fr: "CRUD manipule les lignes dans une table déjà existante.",
      },
      explanation: {
        es: "`INSERT INTO` crea una fila nueva; `CREATE TABLE` solo define la estructura.",
        en: "`INSERT INTO` adds a row; `CREATE TABLE` defines the schema.",
        fr: "`INSERT INTO` crée une ligne ; `CREATE TABLE` crée le schéma.",
      },
    },
    { id: "n07-p5", prompt: { es: "Publicar una foto nueva en una red social", en: "Posting a brand-new photo on a social app", fr: "Publier une nouvelle photo sur un réseau social" }, options: CRUD_OPTIONS, correctOptionId: "C", hint: { es: "Añade un nuevo registro.", en: "Adds a new row.", fr: "Ajoute une nouvelle ligne." }, explanation: { es: "Insertar una nueva publicación es Create (`INSERT`).", en: "Adding a post is Create (`INSERT`).", fr: "Ajouter un post est Create (`INSERT`)." } },
    { id: "n07-p6", prompt: { es: "Ver tu perfil o buscar un producto en la tienda", en: "Viewing your profile or searching a product", fr: "Consulter votre profil ou chercher un produit" }, options: CRUD_OPTIONS, correctOptionId: "R", hint: { es: "Solo consulta datos sin cambiarlos.", en: "Only reads data without modifying it.", fr: "Lit les données sans les modifier." }, explanation: { es: "Consultar información es Read (`SELECT`).", en: "Querying data is Read (`SELECT`).", fr: "Interroger les données est Read (`SELECT`)." } },
    { id: "n07-p7", prompt: { es: "Cambiar tu contraseña o editar la dirección de envío", en: "Changing your password or shipping address", fr: "Changer votre mot de passe ou adresse" }, options: CRUD_OPTIONS, correctOptionId: "U", hint: { es: "Modifica un registro que ya existía.", en: "Edits an already-existing record.", fr: "Modifie un enregistrement existant." }, explanation: { es: "Modificar campos existentes es Update (`UPDATE`).", en: "Modifying existing fields is Update (`UPDATE`).", fr: "Modifier des champs existants est Update (`UPDATE`)." } },
    { id: "n07-p8", prompt: { es: "Borrar definitivamente un mensaje enviado", en: "Permanently deleting a sent message", fr: "Supprimer définitivement un message envoyé" }, options: CRUD_OPTIONS, correctOptionId: "D", hint: { es: "Elimina la fila de la tabla.", en: "Removes the row from the table.", fr: "Retire la ligne de la table." }, explanation: { es: "Eliminar registros es Delete (`DELETE`).", en: "Removing rows is Delete (`DELETE`).", fr: "Supprimer des lignes est Delete (`DELETE`)." } },
    { id: "n07-p9", prompt: { es: "Dar un nuevo «me gusta» a un comentario", en: "Leaving a new 'like' on a comment", fr: "Ajouter un nouveau « j'aime » sur un commentaire" }, options: CRUD_OPTIONS, correctOptionId: "C", hint: { es: "Crea una relación/fila de like.", en: "Inserts a new like row.", fr: "Insère une nouvelle ligne de mention j'aime." }, explanation: { es: "Registrar un nuevo like es Create (`INSERT`).", en: "Recording a new like is Create (`INSERT`).", fr: "Enregistrer un j'aime est Create (`INSERT`)." } },
    { id: "n07-p10", prompt: { es: "Cancelar una reserva eliminándola del calendario", en: "Canceling a booking by removing it from the schedule", fr: "Annuler une réservation en la retirant du planning" }, options: CRUD_OPTIONS, correctOptionId: "D", hint: { es: "La reserva deja de existir en la tabla.", en: "The booking row is removed from the table.", fr: "La réservation est supprimée de la table." }, explanation: { es: "Borrar la reserva es Delete (`DELETE`).", en: "Removing the booking is Delete (`DELETE`).", fr: "Retirer la réservation est Delete (`DELETE`)." } },
  ],
  bonusTitle: {
    es: "Bonus (3ª ★) · ¿Cuándo conviene un índice?",
    en: "Bonus (3rd ★) · When does an index pay off?",
    fr: "Bonus (3e ★) · Quand ajouter un index ?",
  },
  bonusIntro: {
    es: "Decide con criterio profesional si merece la pena crear un índice en cada caso.",
    en: "Decide whether creating an index pays off in each real-world scenario.",
    fr: "Décidez si la création d'un index est pertinente dans chaque cas.",
  },
  bonusTasks: [
    {
      id: "n07-b1",
      prompt: {
        es: "Tabla `usuarios` con 5 millones de filas buscada 10 000 veces/minuto por `email`.",
        en: "A `users` table with 5 million rows queried 10,000 times/min by `email`.",
        fr: "Table `utilisateurs` de 5 millions de lignes cherchée 10 000 fois/min par `email`.",
      },
      options: [
        { id: "yes", label: { es: "Sí, crear índice en `email`", en: "Yes, index `email`", fr: "Oui, indexer `email`" } },
        { id: "no", label: { es: "No, mejor Full Scan", en: "No, keep Full Scan", fr: "Non, garder Full Scan" } },
      ],
      correctOptionId: "yes",
      hint: {
        es: "Lecturas masivas sobre millones de filas: el B-Tree ahorra muchísimo tiempo.",
        en: "Massive reads over millions of rows save huge latency with a B-Tree.",
        fr: "Lectures massives sur millions de lignes : le B-Tree fait gagner un temps énorme.",
      },
      explanation: {
        es: "Un índice B-Tree en `email` evita escanear 5 millones de filas en cada inicio de sesión.",
        en: "A B-Tree index on `email` avoids scanning 5 million rows on every login.",
        fr: "Un index B-Tree sur `email` évite de parcourir 5 millions de lignes à chaque connexion.",
      },
    },
    {
      id: "n07-b2",
      prompt: {
        es: "Tabla de registro temporal con 20 filas que solo recibe escrituras masivas y rara vez se busca por `comentario`.",
        en: "Tiny 20-row staging log receiving heavy writes and rarely queried by `comment`.",
        fr: "Petite table tampon de 20 lignes très écrite et rarement filtrée par `commentaire`.",
      },
      options: [
        { id: "no", label: { es: "No hace falta índice en `comentario`", en: "No index needed on `comment`", fr: "Pas d'index nécessaire sur `commentaire`" } },
        { id: "yes", label: { es: "Indexar todas las columnas siempre", en: "Always index every column", fr: "Toujours tout indexer" } },
      ],
      correctOptionId: "no",
      hint: {
        es: "Los índices ocupan espacio y deben mantenerse al insertar/actualizar.",
        en: "Indexes consume space and add overhead on every write.",
        fr: "Les index consomment de l'espace et ralentissent les écritures.",
      },
      explanation: {
        es: "No indexes columnas sin búsquedas frecuentes: añadirías coste de escritura sin beneficio.",
        en: "Never index rarely queried columns—it adds write overhead with no gain.",
        fr: "N'indexez pas une colonne rarement filtrée : surcoût en écriture sans gain.",
      },
    },
  ],
};
