import type { CustomPrompt } from './prompts';

/**
 * ADD YOUR OWN PROMPTS HERE.
 *
 * Each prompt needs a question, exactly one `core` answer (the single rarest
 * answer, +100), and as many other valid answers as you can think of, sorted
 * by how rare they are:
 *
 *   core    +100  the one answer almost nobody would give
 *   magma   +85   properly obscure
 *   bedrock +60   known, but few would say it
 *   clay    +30   common-ish
 *   topsoil +10   the obvious answers everyone blurts out
 *
 * Alternative spellings go in the same string, split by "/":
 *   'Jalapeño/Jalapeno'   (the first one is what the game displays)
 *
 * `ignore` lists filler words players might add, so "Jalapeño pepper" still
 * matches "Jalapeño". Case, accents, plurals and small typos are handled
 * automatically; typos and extra words ask the player to confirm first.
 *
 * `pack` is optional: one of 'food' | 'nature' | 'places' | 'culture' |
 * 'science' | 'everyday'. Leave it out and the prompt goes in a
 * "Your prompts" themed pack. Every prompt also joins the daily rotation.
 *
 * Example (remove the // to switch it on):
 */
export const CUSTOM_PROMPTS: CustomPrompt[] = [
  // {
  //   question: 'Name a type of apple',
  //   ignore: ['apple'],
  //   core: 'Knobbed Russet',
  //   magma: ['Egremont Russet', 'Cox Orange Pippin/Cox', 'Pink Pearl', 'Arkansas Black'],
  //   bedrock: ['Jazz', 'Envy', 'Pink Lady', 'Bramley', 'Fuji', 'Honeycrisp'],
  //   clay: ['Braeburn', 'Gala', 'Golden Delicious'],
  //   topsoil: ['Granny Smith', 'Red', 'Green'],
  // },
  {
    question: 'Name a famous criminal',
    core: 'Angus Granger',
    magma: [
      'Alex Manley', 'Jack Morris', 'D. B. Cooper/DB Cooper/Dan Cooper', 'H. H. Holmes/HH Holmes',
      'Victor Lustig', 'Griselda Blanco', 'Albert Fish', 'Andrei Chikatilo', 'Carlos the Jackal',
      'Ma Barker', 'Pretty Boy Floyd', 'Meyer Lansky', 'Frank Lucas', 'Howard Marks',
      'Kenneth Noye', 'Bruce Reynolds', 'Henri Landru', 'Mad Frankie Fraser/Frankie Fraser',
      'Elizabeth Bathory/Elizabeth Báthory', 'Ivar Kreuger',
    ],
    bedrock: [
      'Bonnie Parker', 'Clyde Barrow', 'Butch Cassidy', 'Sundance Kid', 'Lucky Luciano',
      'John Gotti', 'Whitey Bulger', 'Ed Gein', 'Richard Ramirez', 'Zodiac Killer/Zodiac',
      'Aileen Wuornos', 'Myra Hindley', 'Ian Brady', 'Peter Sutcliffe/Yorkshire Ripper',
      'Dennis Nilsen', 'Bugsy Siegel', 'Baby Face Nelson', 'Jordan Belfort', 'Dr Crippen/Crippen',
      'Burke and Hare', 'Charles Bronson', 'Fred West', 'Rose West', 'Ronnie Biggs',
    ],
    clay: [
      'John Dillinger', 'Ned Kelly', 'Billy the Kid', 'Jesse James', 'El Chapo/Joaquin Guzman',
      'Kray twins/The Krays/Krays/Ronnie Kray/Reggie Kray', 'Harold Shipman', 'John Wayne Gacy',
      'Frank Abagnale', 'Bernie Madoff', 'Dick Turpin', 'Charles Ponzi', 'Lee Harvey Oswald',
    ],
    topsoil: [
      'Al Capone', 'Pablo Escobar', 'Ted Bundy', 'Jack the Ripper', 'Jeffrey Dahmer',
      'Charles Manson', 'Bonnie and Clyde',
    ],
  },
  {
    question: 'Name a muscle in the male body',
    ignore: ['muscle', 'muscles'],
    core: "Dan Newhams left bicep/Dan Newham's left bicep/Dan Newhams bicep/Dan Newhams left arm",
    magma: [
      'Cremaster', 'Stapedius', 'Platysma', 'Buccinator', 'Orbicularis oculi', 'Piriformis',
      'Popliteus', 'Plantaris', 'Gracilis', 'Pronator teres', 'Levator scapulae', 'Coracobrachialis',
      'Supinator', 'Subclavius', 'Procerus', 'Anconeus', 'Zygomaticus', 'Temporalis',
      'Tensor fasciae latae', 'Vastus lateralis', 'Vastus medialis', 'Rectus femoris',
      'Semitendinosus', 'Biceps femoris', 'Teres minor', 'Supraspinatus', 'Subscapularis',
      'Pectineus', 'Quadratus lumborum', 'Levator ani', 'Bulbospongiosus',
    ],
    bedrock: [
      'Rotator cuff', 'Sartorius', 'Gastrocnemius', 'Soleus', 'Rhomboids/Rhomboid', 'Serratus anterior/Serratus',
      'Rectus abdominis', 'Erector spinae', 'Masseter', 'Sternocleidomastoid', 'Iliopsoas/Psoas/Hip flexors/Hip flexor',
      'Adductors/Adductor', 'Tibialis anterior/Shin', 'Brachioradialis', 'Teres major', 'Infraspinatus',
      'Pelvic floor', 'Pectoralis minor', 'Brachialis', 'Sphincter',
    ],
    clay: [
      'Deltoids/Deltoid/Delts/Shoulders', 'Lats/Latissimus dorsi', 'Traps/Trapezius', 'Obliques',
      'Heart', 'Tongue', 'Diaphragm', 'Forearm/Forearms', 'Neck',
    ],
    topsoil: [
      'Biceps/Bicep/Biceps brachii', 'Triceps/Tricep', 'Abs/Abdominals/Six pack', 'Glutes/Gluteus maximus',
      'Quads/Quadriceps', 'Pecs/Pectorals/Pectoralis major/Chest', 'Hamstrings/Hamstring', 'Calf/Calves',
    ],
  },
  {
    question: 'How much wood could a woodchuck chuck if a woodchuck could chuck wood?',
    core: 'Youre so pretty',
    magma: ['Im just so happy', 'Im 8/10 happy', '10 tonnes'],
    bedrock: ['A large amount', '10'],
    clay: ['Trees', 'Wood', 'So much'],
    topsoil: ['None', 'A lot', 'As much as it wants'],
  },
];
