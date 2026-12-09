import type { AnswerTier } from './tiers';
import { CUSTOM_PROMPTS } from './custom-prompts';

export type Category = 'food' | 'nature' | 'places' | 'culture' | 'science' | 'everyday' | 'custom';

const BASE_CATEGORIES: { id: Category; name: string; blurb: string }[] = [
  { id: 'food', name: 'Food & Drink', blurb: 'Peppers, pasta and the back of the spice rack.' },
  { id: 'nature', name: 'Wild Things', blurb: 'Birds, beasts, blooms and bugs.' },
  { id: 'places', name: 'Atlas', blurb: 'Capitals, rivers, islands and peaks.' },
  { id: 'culture', name: 'Culture', blurb: 'Plays, songs, films and games.' },
  { id: 'science', name: 'Lab Coat', blurb: 'Elements, moons, bones and clouds.' },
  { id: 'everyday', name: 'Everyday', blurb: 'Kitchens, colours, hats and jobs.' },
];

/** The friendly format used in custom-prompts.ts. */
export interface CustomPrompt {
  question: string;
  pack?: Exclude<Category, 'custom'>;
  ignore?: string[];
  core: string;
  magma?: string[];
  bedrock?: string[];
  clay?: string[];
  topsoil?: string[];
}

export interface Answer {
  text: string; // display form
  aliases: string[]; // accepted spellings (includes text)
  tier: AnswerTier;
}

export interface Prompt {
  id: string;
  q: string;
  cat: Category;
  strip: string[]; // filler words ignored when matching ("pepper" in "jalapeño pepper")
  answers: Answer[];
}

type TierLists = Partial<Record<AnswerTier, string>>;

// Lists are written compactly: answers split by "|", aliases by "/".
function def(id: string, cat: Category, q: string, strip: string[], lists: TierLists): Prompt {
  const answers: Answer[] = [];
  const seen = new Set<string>();
  for (const tier of ['core', 'magma', 'bedrock', 'clay', 'topsoil'] as AnswerTier[]) {
    const raw = lists[tier];
    if (!raw) continue;
    for (const item of raw.split('|')) {
      const aliases = item.split('/').map((s) => s.trim()).filter(Boolean);
      if (!aliases.length) continue;
      const key = aliases[0].toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      answers.push({ text: aliases[0], aliases, tier });
    }
  }
  return { id, q, cat, strip, answers };
}

const BUILT_IN: Prompt[] = [
  // ------------------------------------------------------------------ food
  def('pepper', 'food', 'Name a type of pepper', ['pepper', 'chili', 'chilli', 'chile', 'peppercorn'], {
    core: 'Aji Charapita/Charapita',
    magma: 'Fresno|Datil|Rocoto|Ancho|Guajillo|Pasilla|Piri piri/Peri peri|Aji Amarillo|Hungarian Wax/Wax|Cubanelle|Long pepper|Espelette|Urfa/Urfa Biber|Aleppo|Chiltepin|Cascabel|Manzano|Pequin/Piquin|Mulato|Dorset Naga/Naga|Peppadew|Calabrian|Cherry|Fatalii|Scorpion/Trinidad Scorpion|Sichuan/Szechuan|Pink',
    bedrock: 'Scotch Bonnet|Serrano|Poblano|Anaheim|Banana|Thai/Birds eye/Bird\'s eye|Paprika|Pimento/Pimiento|Padron|Shishito|Peperoncino|Piquillo|Tabasco|White',
    clay: 'Habanero|Cayenne|Ghost/Bhut Jolokia|Carolina Reaper/Reaper|Chipotle|Green',
    topsoil: 'Jalapeño/Jalapeno|Bell/Red/Yellow/Orange/Sweet/Capsicum|Black',
  }),
  def('cheese', 'food', 'Name a type of cheese', ['cheese'], {
    core: 'Casu Marzu',
    magma: 'Taleggio|Reblochon|Epoisses|Limburger|Munster/Muenster|Stinking Bishop|Fontina|Gjetost/Brunost/Brown|Queso fresco|Cotija|Oaxaca|Manouri|Kefalotyri|Leerdammer|Tomme|Vacherin/Mont d\'Or|Saint Agur|Shropshire Blue|Red Windsor|Ossau Iraty|Mimolette|Morbier|Pont l\'Eveque|Scamorza|Stracchino|Caciocavallo|Labneh|Graviera|Bergkase|Beaufort|Cornish Yarg/Yarg|Tete de Moine|Appenzeller|Pule',
    bedrock: 'Gruyere|Emmental/Emmentaler|Roquefort|Gorgonzola|Manchego|Wensleydale|Monterey Jack/Jack|Pepper Jack|Colby|Provolone|Mascarpone|Paneer|Pecorino|Double Gloucester|Cottage|Burrata|Havarti|Comte|Jarlsberg|Lancashire|Cheshire|Caerphilly|Asiago|Port Salut|Raclette|String|Babybel|Boursin|Danish Blue',
    clay: 'Brie|Feta|Swiss|Gouda|Camembert|Stilton|Blue/Bleu|Cream|Goat/Goats|Halloumi|Edam|Red Leicester|Ricotta|American',
    topsoil: 'Cheddar|Mozzarella|Parmesan/Parmigiano/Parmigiano Reggiano',
  }),
  def('pasta', 'food', 'Name a type of pasta', ['pasta'], {
    core: 'Su Filindeu',
    magma: 'Strozzapreti|Trofie|Casarecce|Mafaldine/Mafalde|Garganelli|Cavatelli|Pici|Bigoli|Malloreddus|Corzetti|Fregola/Fregula|Lumache|Anelletti|Calamarata|Mezzelune|Cappelletti|Sorpresine|Fileja|Busiate|Tagliolini|Trenette|Bavette|Scialatielli|Culurgiones|Rotelle/Wagon wheels|Gramigna|Reginette',
    bedrock: 'Orzo|Gnocchi|Cannelloni|Pappardelle|Orecchiette|Ziti|Rotini|Vermicelli|Angel hair/Capellini|Tortelloni|Bucatini|Ditalini|Cavatappi|Radiatori|Manicotti|Gemelli|Paccheri|Campanelle|Agnolotti|Stelline|Alphabet',
    clay: 'Lasagne/Lasagna|Fusilli|Tagliatelle|Linguine|Ravioli|Farfalle/Bow tie/Bowtie|Tortellini|Rigatoni|Fettuccine/Fettucine|Conchiglie/Shells',
    topsoil: 'Spaghetti|Penne|Macaroni',
  }),
  def('citrus', 'food', 'Name a citrus fruit', ['fruit'], {
    core: 'Hebesu',
    magma: 'Citron|Calamansi/Calamondin|Finger lime|Sudachi|Dekopon/Sumo/Sumo citrus|Buddhas hand/Buddha\'s hand|Minneola|Etrog|Kabosu|Rangpur|Chinotto|Limetta/Sweet lemon|Oroblanco|Jabara|Amanatsu|Iyokan|Hassaku|Kinnow|Desert lime|Mandarinquat|Limequat|Orangequat|Ponkan|Natsumikan',
    bedrock: 'Kumquat|Blood orange|Pomelo|Yuzu|Key lime|Bergamot|Seville orange/Bitter orange|Ugli/Ugli fruit|Tangelo|Kaffir lime/Makrut lime/Makrut|Meyer lemon|Cara Cara|Navel|Valencia|Jaffa',
    clay: 'Lime|Grapefruit|Clementine|Tangerine|Mandarin|Satsuma',
    topsoil: 'Orange|Lemon',
  }),
  def('spice', 'food', 'Name a herb or spice', [], {
    core: 'Grains of Selim',
    magma: 'Asafoetida/Hing|Grains of paradise|Mace|Galangal|Lovage|Sorrel|Savory/Summer savory|Epazote|Nigella/Kalonji|Ajwain|Annatto/Achiote|Juniper|Mahleb/Mahlab|Long pepper|Zaatar/Za\'atar|Borage|Hyssop|Shiso/Perilla|Culantro|Amchur/Amchoor|Sichuan pepper|Wattleseed|Angelica|Rue|Woodruff|Lemon verbena|Kokum|Black cardamom|Sassafras/File|Pandan|Curry leaf|Tonka/Tonka bean',
    bedrock: 'Cardamom|Clove/Cloves|Dill|Chives|Tarragon|Bay/Bay leaf|Saffron|Fennel|Allspice|Star anise|Mustard|Curry/Curry powder|Lemongrass|Cayenne|Marjoram|Vanilla|Fenugreek|Caraway|Anise/Aniseed|Sumac|Chervil|Garam masala|Five spice',
    clay: 'Oregano|Thyme|Rosemary|Parsley|Mint|Paprika|Cumin|Ginger|Garlic|Coriander/Cilantro|Chilli/Chili|Nutmeg|Turmeric|Sage',
    topsoil: 'Basil|Pepper/Black pepper|Cinnamon|Salt',
  }),
  def('bread', 'food', 'Name a type of bread', ['bread', 'loaf'], {
    core: 'Laufabraud/Laufabrauð/Leaf bread',
    magma: 'Injera|Pane carasau/Carta di musica|Bammy|Barmbrack|Stottie/Stottie cake|Fougasse|Pandoro|Panettone|Stollen|Lefse|Bannock|Farl|Puri|Bhatura|Kulcha|Pan de muerto|Pao de queijo|Arepa|Pandesal|Bolillo|Tsoureki|Simit|Khachapuri|Grissini|Rugbrod|Knackebrod/Crispbread|Barbari|Sangak|Taftoon|Lahoh|Kesra|Bazlama|Piadina|Msemen|Damper|Johnnycake',
    bedrock: 'Pumpernickel|Challah|Chapati/Roti|Cornbread|Bloomer|Cob|Bap|Crumpet|English muffin|Flatbread|Banana|Paratha|Pretzel|Matzo/Matzah|Lavash|Tiger/Dutch crunch|Spelt|Malt loaf|Teacake|Zopf',
    clay: 'Ciabatta|Wholemeal/Whole wheat/Wholewheat|Rye|Bagel|Naan|Pitta/Pita|Focaccia|Brioche|Garlic|Croissant|Tortilla|Granary|Multigrain|Soda',
    topsoil: 'White|Brown|Sourdough|Baguette',
  }),
  def('nut', 'food', 'Name a type of nut', ['nut'], {
    core: 'Keluak/Kluwak/Pangium',
    magma: 'Baru|Sacha inchi|Mongongo|Bunya|Ginkgo|Yellowhorn|Shea|Breadnut|Paradise|Gevuina/Chilean hazelnut|Heartnut|Ogbono|Water chestnut/Water caltrop|Bambara/Bambara groundnut|Chufa|Marcona',
    bedrock: 'Acorn|Monkey/Groundnut|Cobnut|Filbert|Kola/Cola|Betel|Tiger nut|Beech/Beechnut|Hickory|Candlenut|Butternut|Pili|Kukui',
    clay: 'Hazelnut|Pistachio|Brazil|Pecan|Macadamia|Coconut|Chestnut|Pine',
    topsoil: 'Peanut|Almond|Cashew|Walnut',
  }),
  def('soup', 'food', 'Name a soup', ['soup'], {
    core: 'Kulajda',
    magma: 'Okroshka|Solyanka|Shchi|Caldo verde|Sopa de lima|Menudo|Pozole|Tarator|Salmorejo|Ajoblanco|Birds nest/Bird\'s nest|Sinigang|Fanesca|Erwtensoep/Snert|Zurek/Żurek|Kharcho|Cioppino|Mohinga|Tteokguk|Sundubu|Bun bo hue|Pepperpot|Groundnut|Egusi|Cawl|Partan bree|Brown Windsor|Mock turtle|Turtle',
    bedrock: 'Borscht/Borsch|Pho|Ramen|Bouillabaisse|Gumbo|Mulligatawny|Goulash|Cock-a-leekie/Cock a leekie|Scotch broth|Vichyssoise|Bisque/Lobster bisque|Tom yum|Wonton|Laksa|Oxtail|Cullen skink|Hot and sour|Egg drop|Avgolemono|Ribollita|Harira|Callaloo',
    clay: 'Minestrone|Pea and ham/Pea|Leek and potato/Potato and leek|Mushroom|French onion/Onion|Lentil|Carrot and coriander|Gazpacho|Chowder/Clam chowder|Miso|Butternut squash/Squash|Broccoli and stilton/Broccoli',
    topsoil: 'Tomato|Chicken/Chicken noodle|Vegetable',
  }),

  // ------------------------------------------------------------------ nature
  def('bird', 'nature', 'Name a bird', ['bird'], {
    core: 'Wrybill',
    magma: 'Hoatzin|Shoebill|Kakapo|Bowerbird|Hoopoe|Nuthatch|Treecreeper|Wryneck|Dunnock|Bittern|Spoonbill|Avocet|Dipper|Godwit|Turnstone|Shrike|Bee-eater/Bee eater|Roller|Oriole|Waxwing|Capercaillie|Ptarmigan|Smew|Gannet|Fulmar|Frigatebird|Tropicbird|Kea|Takahe|Quetzal|Cassowary|Secretary bird|Lammergeier/Bearded vulture|Oilbird|Potoo|Frogmouth|Jacana|Sunbittern|Tui|Pitohui|Dodo|Firecrest|Hammerkop|Rhea|Tinamou|Weka|Chough|Twite|Brambling|Hawfinch|Corncrake|Nightjar|Ruff|Dunlin|Kittiwake|Razorbill|Guillemot|Shag',
    bedrock: 'Heron|Kestrel|Puffin|Albatross|Pelican|Emu|Vulture|Cuckoo|Swallow|Swift|Jay|Jackdaw|Raven|Rook|Nightingale|Kiwi|Condor|Stork|Crane|Cormorant|Goldfinch|Chaffinch|Thrush|Lark/Skylark|Pheasant|Grouse|Partridge|Kookaburra|Cockatoo|Budgie/Budgerigar|Canary|Macaw|Osprey|Buzzard|Kite/Red kite|Dove|Turkey|Quail|Moorhen|Coot|Lapwing|Curlew|Mallard',
    clay: 'Blackbird|Owl|Parrot|Penguin|Seagull/Gull|Swan|Duck|Flamingo|Hawk|Magpie|Blue tit/Bluetit|Ostrich|Peacock/Peafowl|Chicken|Falcon|Starling|Wren|Finch|Woodpecker|Hummingbird|Kingfisher|Toucan|Goose',
    topsoil: 'Robin|Pigeon|Eagle|Sparrow|Crow',
  }),
  def('sea', 'nature', 'Name a sea creature', ['sea'], {
    core: 'Pom-pom crab/Pom pom crab/Boxer crab',
    magma: 'Blobfish|Gulper eel|Vampire squid|Sea pig|Dumbo octopus|Mantis shrimp|Frilled shark|Goblin shark|Sea butterfly|Siphonophore|Comb jelly/Ctenophore|Oarfish|Coelacanth|Leafy sea dragon/Sea dragon|Nudibranch|Sea slug|Hagfish|Lamprey|Isopod/Giant isopod|Yeti crab|Barreleye|Viperfish|Fangtooth|Sea angel|Salp|Pyrosome|Portuguese man o war/Man o war|Box jellyfish|Sea spider|Sea squirt|Wobbegong|Sawfish|Vaquita|Lionfish|Stonefish|Wolffish|Hatchetfish|Lanternfish|Cookiecutter shark|Greenland shark',
    bedrock: 'Manta ray|Sea lion|Walrus|Narwhal|Eel|Moray eel|Barracuda|Pufferfish/Blowfish|Swordfish|Anglerfish|Hammerhead|Sea urchin|Cuttlefish|Beluga|Humpback|Coral|Sea cucumber|Krill|Manatee|Dugong|Anemone/Sea anemone|Plankton|Tuna|Marlin|Oyster|Clam|Mussel|Barnacle|Sunfish|Whale shark|Nautilus|Sperm whale|Sea otter',
    clay: 'Octopus|Jellyfish|Starfish/Sea star|Crab|Turtle/Sea turtle|Seal|Squid|Lobster|Clownfish|Stingray/Ray|Shrimp/Prawn|Orca/Killer whale|Seahorse|Blue whale|Great white',
    topsoil: 'Shark|Whale|Dolphin|Fish',
  }),
  def('flower', 'nature', 'Name a flower', ['flower'], {
    core: 'Franklinia',
    magma: 'Rafflesia|Corpse flower/Titan arum|Ghost orchid|Middlemist red|Kadupul|Jade vine|Hellebore|Scabious|Astrantia|Love in a mist/Nigella|Gaillardia|Echinacea/Coneflower|Agapanthus|Allium|Verbena|Salvia|Lisianthus|Stephanotis|Statice|Gypsophila/Babys breath/Baby\'s breath|Celosia|Red hot poker/Kniphofia|Penstemon|Columbine/Aquilegia|Campanula|Fritillary|Trillium|Bloodroot|Moonflower|Tuberose|Waratah|Kangaroo paw|Banksia|Heliconia|Passionflower/Passion flower|Cyclamen|Gentian|Saxifrage|Oxlip|Cowslip|Toadflax|Teasel|Mallow|Bleeding heart|Chocolate cosmos|Bat flower/Black bat flower',
    bedrock: 'Begonia|Dahlia|Gerbera|Freesia|Petunia|Primrose|Foxglove|Hyacinth|Magnolia|Azalea|Camellia|Fuchsia|Gardenia|Lilac|Lupin|Snapdragon|Sweet pea|Wisteria|Zinnia|Aster|Anemone|Cornflower|Clematis|Honeysuckle|Heather|Edelweiss|Protea|Bird of paradise|Amaryllis|Gladiolus|Cosmos|Delphinium|Rhododendron|Hollyhock|Water lily|Bougainvillea|Frangipani/Plumeria|Ranunculus|Alstroemeria|Calla lily',
    clay: 'Daffodil|Lily|Orchid|Poppy|Lavender|Dandelion|Carnation|Bluebell|Buttercup|Violet|Lotus|Iris|Marigold|Chrysanthemum|Hydrangea|Peony|Pansy|Forget me not/Forget-me-not|Jasmine|Geranium|Snowdrop|Crocus|Hibiscus|Cherry blossom',
    topsoil: 'Rose|Daisy|Tulip|Sunflower',
  }),
  def('tree', 'nature', 'Name a tree', ['tree'], {
    core: 'Wild service',
    magma: 'Dragon blood/Dragon\'s blood|Ginkgo|Wollemi pine|Bristlecone/Bristlecone pine|Rainbow eucalyptus|Quaking aspen|Kapok|Ceiba|Sandalwood|Ebony|Balsa|Tamarind|Moringa|Neem|Cork oak|Wych elm|Whitebeam|Spindle|Buckthorn|Sweetgum|Tulip|Tupelo|Catalpa|Paulownia|Sassafras|Persimmon|Pawpaw|Medlar|Quince|Mulberry|Joshua|Dragon|Ombu|Strangler fig|Bottle|Sausage|Upas|Manchineel|Kauri|Totara|Rimu|Pohutukawa|Huon pine|Boab|Monkeypod|Lacebark|Elder|Blackthorn',
    bedrock: 'Sequoia|Baobab|Eucalyptus/Gum|Cypress|Larch|Magnolia|Hawthorn|Rowan|Hazel|Alder|Aspen|Lime/Linden|Hornbeam|Juniper|Olive|Monkey puzzle|Acacia|Mahogany|Teak|Banyan|Fig|Walnut|Plane|Dogwood|Jacaranda|Hemlock|Mango|Coconut|Pear|Plum',
    clay: 'Birch|Willow|Maple|Cherry|Elm|Ash|Beech|Fir|Christmas|Spruce|Chestnut|Sycamore|Redwood|Holly|Weeping willow|Yew|Cedar|Poplar|Lemon|Orange',
    topsoil: 'Oak|Pine|Apple|Palm',
  }),
  def('insect', 'nature', 'Name an insect', ['insect', 'bug'], {
    core: 'Ice crawler/Grylloblattid/Rock crawler',
    magma: 'Assassin|Caddisfly|Stonefly|Scorpionfly|Snakefly|Alderfly|Antlion|Thrips/Thunderbug|Bristletail|Webspinner|Walking leaf|Weta/Giant weta|Atlas moth|Goliath beetle|Hercules beetle|Bombardier beetle|Jewel beetle|Lanternfly/Lantern fly|Treehopper|Leafhopper|Froghopper|Spittlebug|Scale insect|Mealybug|Cochineal|Velvet ant|Tarantula hawk|Ichneumon|Sawfly|Gall wasp|Fig wasp|Mole cricket|Cave cricket|Jerusalem cricket|Owlfly|Bee fly|Robber fly|Click beetle|Devils coach horse/Devil\'s coach horse',
    bedrock: 'Stag beetle|Dung beetle|Cicada|Locust|Aphid/Greenfly|Weevil|Silverfish|Damselfly|Mayfly|Lacewing|Horsefly|Bedbug/Bed bug|Hoverfly|Crane fly/Daddy long legs|Glow worm|Scarab|Leaf insect|Water boatman|Pond skater|Firebug|Tsetse|Botfly|Katydid',
    clay: 'Beetle|Ladybird/Ladybug|Wasp|Mosquito|Moth|Dragonfly|Grasshopper|Cockroach|Cricket|Bumblebee|Caterpillar|Termite|Flea|Housefly|Firefly|Stick insect|Praying mantis/Mantis|Earwig|Gnat|Hornet|Louse/Lice|Midge',
    topsoil: 'Ant|Bee|Fly|Butterfly',
  }),
  def('dog', 'nature', 'Name a dog breed', ['dog', 'breed'], {
    core: 'Telomian',
    magma: 'Xoloitzcuintli/Xolo|Komondor|Puli|Lagotto Romagnolo/Lagotto|Bergamasco|Otterhound|Sloughi|Azawakh|Catahoula|Leonberger|Kuvasz|Spinone|Sealyham|Dandie Dinmont|Bedlington|Skye terrier|Norfolk terrier|Norwich terrier|Lowchen|Affenpinscher|Schipperke|Keeshond|Kooikerhondje|Pharaoh hound|Ibizan hound|Thai ridgeback|Mudi|Pumi|Vallhund|Lundehund/Norwegian lundehund|Tibetan mastiff|Tibetan spaniel|Coton de Tulear|Glen of Imaal|Chinook|Boykin|Plott hound|Treeing walker|Bluetick|Redbone|Kai ken|Jindo|Peruvian Inca orchid|Chinese crested|Mexican hairless',
    bedrock: 'Doberman|Whippet|Bichon frise/Bichon|Akita|Shiba inu/Shiba|Samoyed|Malamute|Bloodhound|Basset hound/Basset|Saint Bernard/St Bernard|Newfoundland|Great pyrenees|Weimaraner|Vizsla|Pointer|Setter/Irish setter|Springer spaniel/Springer|Schnauzer|Westie/West highland terrier|Scottie/Scottish terrier|Maltese|Cavalier King Charles/Cavalier|Afghan hound/Afghan|Bernese mountain/Bernese|Chow chow/Chow|Shar pei|Lhasa apso|Pekingese|Papillon|Mastiff|Bull terrier|Airedale|Rhodesian ridgeback/Ridgeback|Australian shepherd/Aussie|Old english sheepdog/Sheepdog|Irish wolfhound/Wolfhound|Pit bull/Pitbull|Cane corso|Basenji|Saluki|Borzoi',
    clay: 'Bulldog|Chihuahua|Pug|Beagle|Dachshund/Sausage|Husky/Siberian husky|Border collie/Collie|Cocker spaniel/Spaniel|Rottweiler|Dalmatian|Boxer|Jack Russell|Yorkshire terrier/Yorkie|Pomeranian|Shih tzu|Great dane|Staffordshire/Staffie/Staffy|French bulldog/Frenchie|Corgi|Greyhound|Labradoodle|Cockapoo',
    topsoil: 'Labrador/Lab/Labrador retriever|Golden retriever|German shepherd/Alsatian|Poodle',
  }),
  def('reptile', 'nature', 'Name a reptile', [], {
    core: 'Mussurana',
    magma: 'Tuatara|Amphisbaenian/Worm lizard|Mata mata/Matamata|Pig-nosed turtle/Pig nosed turtle|Mary River turtle|Flying dragon/Draco|Shingleback|Blue-tongued skink/Blue tongue|Crocodile monitor|Marine iguana|Uromastyx|Tegu|Boomslang|Gaboon viper|Fer-de-lance/Fer de lance|Bushmaster|Krait|Sand lizard|Smooth snake|Glass lizard|Tokay|Leaf-tailed gecko/Leaf tailed gecko|Armadillo lizard|Hawksbill|Kemps ridley/Kemp\'s ridley|Loggerhead|Softshell turtle|False gharial|Dwarf caiman|Tiger snake|Inland taipan|Blind snake|Sunbeam snake|Hognose|Kingsnake',
    bedrock: 'Monitor lizard/Monitor|Gila monster|Skink|Caiman|Gharial|Black mamba/Mamba|Taipan|Sea snake|Horned lizard/Horned toad|Frilled lizard|Leatherback|Grass snake|Slow worm|Basilisk/Jesus lizard|Anole|King cobra|Corn snake|Milk snake|Garter snake|Sidewinder|Galapagos tortoise|Snapping turtle|Box turtle|Thorny devil|Coral snake|Green tree python',
    clay: 'Alligator|Tortoise|Gecko|Chameleon|Iguana|Python|Cobra|Komodo dragon/Komodo|Rattlesnake|Bearded dragon|Anaconda|Boa/Boa constrictor|Viper|Adder|Terrapin',
    topsoil: 'Snake|Lizard|Crocodile|Turtle',
  }),
  def('veg', 'nature', 'Name a vegetable', ['vegetable', 'veg'], {
    core: 'Skirret',
    magma: 'Salsify|Scorzonera|Romanesco|Cardoon|Samphire|Oca|Jicama|Mooli|Chayote/Christophine|Mashua|Ulluco|Yacon|Burdock/Gobo|Lotus root|Bitter melon/Karela|Water spinach|Mizuna|Tatsoi|Purslane|Sea kale|Kai lan/Chinese broccoli|Sunchoke|Malanga|Fiddlehead|Nopales/Nopal|Crosne|Hamburg parsley|Celtuce|Choy sum|Drumstick/Moringa|Tindora/Ivy gourd|Snake gourd|Bottle gourd/Lauki|Good King Henry|Orache',
    bedrock: 'Artichoke|Swede/Rutabaga|Squash/Butternut squash|Okra/Ladies fingers|Fennel|Pak choi/Bok choy|Celeriac|Kohlrabi|Chard/Swiss chard|Watercress|Rocket/Arugula|Shallot|Mangetout/Snow pea|Edamame|Yam|Cassava|Endive|Chicory|Spring onion/Scallion|Broad bean/Fava|Radicchio|Daikon|Gherkin|Taro|Jerusalem artichoke',
    clay: 'Cabbage|Onion|Cauliflower|Lettuce|Sweetcorn/Corn|Spinach|Cucumber|Tomato|Pepper|Courgette/Zucchini|Aubergine/Eggplant|Leek|Brussels sprout/Sprout/Brussel sprout|Green bean/Bean/Runner bean|Mushroom|Celery|Sweet potato|Parsnip|Beetroot/Beet|Kale|Asparagus|Turnip|Garlic|Radish|Pumpkin',
    topsoil: 'Carrot|Potato|Broccoli|Pea/Peas',
  }),

  // ------------------------------------------------------------------ places
  def('africa', 'places', 'Name a country in Africa', [], {
    core: 'Sao Tome and Principe/Sao Tome/São Tomé and Príncipe',
    magma: 'Equatorial Guinea|Guinea-Bissau/Guinea Bissau|Cape Verde/Cabo Verde|Comoros|Western Sahara|Djibouti|Seychelles|Mauritius|Eswatini/Swaziland|Lesotho|Burundi',
    bedrock: 'Mali|Niger|Chad|Ivory Coast/Cote d\'Ivoire|Sierra Leone|Liberia|Malawi|Burkina Faso|Eritrea|Gambia/The Gambia|Guinea|Benin|Togo|Gabon|Mauritania|South Sudan|Central African Republic/CAR|Republic of the Congo',
    clay: 'Morocco|Ethiopia|Ghana|Tanzania|Uganda|Zimbabwe|Algeria|Tunisia|Libya|Somalia|Sudan|Senegal|Madagascar|Rwanda|Congo/Democratic Republic of the Congo/DRC|Cameroon|Namibia|Botswana|Zambia|Angola|Mozambique',
    topsoil: 'Egypt|South Africa|Nigeria|Kenya',
  }),
  def('capital', 'places', 'Name a capital city', ['city'], {
    core: 'Ngerulmud',
    magma: 'Ouagadougou|Thimphu|Ashgabat|Bishkek|Dushanbe|Naypyidaw/Nay Pyi Taw|Vientiane|Phnom Penh|Dili|Port Moresby|Honiara|Port Vila|Suva|Nukualofa|Apia|Funafuti|Tarawa/South Tarawa|Majuro|Palikir|Yaren|Malabo|Bangui|Ndjamena/N\'Djamena|Niamey|Bamako|Nouakchott|Banjul|Bissau|Conakry|Freetown|Monrovia|Yamoussoukro|Lome|Porto-Novo/Porto Novo|Libreville|Brazzaville|Gitega|Kigali|Dodoma|Lilongwe|Maputo|Mbabane|Maseru|Gaborone|Windhoek|Antananarivo|Moroni|Port Louis|Asmara|Juba|Paramaribo|Georgetown|Belmopan|Tegucigalpa|Managua|San Jose|Castries|Kingstown|Bridgetown|Roseau|Basseterre|Nassau|Port of Spain|Male|Vaduz|San Marino|Sucre|La Paz|Asuncion|Sanaa|Manama|Kuwait City|Praia',
    bedrock: 'Reykjavik|Kyiv/Kiev|Bucharest|Sofia|Belgrade|Zagreb|Ljubljana|Bratislava|Tallinn|Riga|Vilnius|Minsk|Ankara|Tehran|Baghdad|Riyadh|Kabul|Islamabad|Dhaka|Kathmandu|Hanoi|Manila|Jakarta|Kuala Lumpur|Singapore|Nairobi|Pretoria|Lima|Santiago|Bogota|Caracas|Havana|Brasilia|Montevideo|Quito|Valletta|Nicosia|Luxembourg|Monaco|Andorra la Vella|Doha|Abu Dhabi|Muscat|Beirut|Damascus|Amman|Jerusalem|Tirana|Skopje|Sarajevo|Podgorica|Chisinau|Tbilisi|Yerevan|Baku|Astana|Tashkent|Ulaanbaatar/Ulan Bator|Taipei|Pyongyang|Addis Ababa|Accra|Abuja|Rabat|Algiers|Tunis|Dakar|Kampala|Harare|Lusaka|Kinshasa|Luanda|Khartoum|Mogadishu|Tripoli',
    clay: 'Dublin|Moscow|Beijing|Canberra|Ottawa|Cardiff|Edinburgh|Athens|Lisbon|Amsterdam|Brussels|Vienna|Cairo|New Delhi/Delhi|Oslo|Stockholm|Copenhagen|Helsinki|Warsaw|Prague|Budapest|Bern|Wellington|Mexico City|Buenos Aires|Bangkok|Seoul|Belfast',
    topsoil: 'London|Paris|Rome|Washington/Washington DC|Berlin|Madrid|Tokyo',
  }),
  def('state', 'places', 'Name a US state', ['state'], {
    core: 'Delaware',
    magma: 'Rhode Island|New Hampshire|North Dakota|South Dakota|West Virginia',
    bedrock: 'Idaho|Iowa|Nebraska|Oklahoma|Missouri|Minnesota|Wisconsin|Indiana|Arkansas|North Carolina|South Carolina|Maryland|Maine|Vermont|Connecticut|New Mexico|Wyoming',
    clay: 'Alaska|Hawaii|Nevada|Arizona|Washington|Colorado|Georgia|Ohio|Michigan|Illinois|Oregon|Utah|Virginia|Tennessee|Massachusetts|Louisiana|Kentucky|Pennsylvania|New Jersey|Montana|Kansas|Alabama|Mississippi',
    topsoil: 'California|Texas|Florida|New York',
  }),
  def('island', 'places', 'Name an island', ['island', 'isle'], {
    core: 'Rockall',
    magma: 'Tristan da Cunha|Pitcairn|St Helena/Saint Helena|Ascension|Socotra|Kerguelen|Bouvet|Nauru|Niue|Tokelau|Wake|Midway|Clipperton|Jan Mayen|Heard|Macquarie|Lord Howe|Foula|Fair Isle|North Ronaldsay|Papa Westray|Ailsa Craig|Bass Rock|Skomer|Bardsey|Lampedusa|Pantelleria|Stromboli|Surtsey|Heimaey|Okinawa|Yakushima|Sakhalin|Wrangel|Novaya Zemlya|Tierra del Fuego|Chiloe|Robinson Crusoe/Juan Fernandez|Diego Garcia|Mayotte|Reunion|Rodrigues|Andaman|Lakshadweep',
    bedrock: 'Borneo|Sumatra|Java|Honshu|Hokkaido|Lewis|Harris|Mull|Islay|Arran|Orkney|Shetland|Lundy|Lindisfarne/Holy Island|St Kilda|Capri|Santorini|Mykonos|Rhodes|Kos|Zakynthos/Zante|Lanzarote|Fuerteventura|Gran Canaria|Madeira|Azores|Bermuda|Trinidad|Tobago|Martinique|Guadeloupe|Aruba|Curacao|St Lucia|Antigua|Maui|Oahu|Kauai|Alcatraz|Ellis|Marthas Vineyard/Martha\'s Vineyard|Nantucket|Sri Lanka|Zanzibar|Mauritius|Seychelles|Phuket|Ko Samui|Sentosa|Svalbard|Baffin|Vancouver|Newfoundland|Prince Edward Island/PEI|Christmas|Norfolk|Robben|Sark|Alderney|Herm|Tresco|Iona|Staffa|Rum|Eigg',
    clay: 'Wight/Isle of Wight|Sicily|Greenland|Madagascar|Bali|Crete|Cuba|Tenerife|Majorca/Mallorca|Ibiza|Malta|Cyprus|Barbados|Tasmania|Man/Isle of Man|Skye/Isle of Skye|Anglesey|Jersey|Guernsey|Corfu|Sardinia|Corsica|Fiji|Tahiti|Maldives|Galapagos|Easter/Rapa Nui|Long|Manhattan|New Zealand',
    topsoil: 'Hawaii|Ireland|Jamaica|Iceland|Great Britain/Britain',
  }),
  def('river', 'places', 'Name a river', ['river'], {
    core: 'Onyx',
    magma: 'Ubangi|Kasai|Purus|Madeira|Jurua|Xingu|Tocantins|Salween|Kolyma|Indigirka|Pechora|Irtysh|Syr Darya|Amu Darya|Helmand|Karun|Sepik|Fly|Waikato|Clutha|Whanganui|Fitzroy|Snowy|Swan|Torrens|Fraser|Skeena|Nelson|Churchill|Athabasca|Peace|Pecos|Brazos|Sabine|Suwannee|Shenandoah|Potomac|Rappahannock|Monongahela|Allegheny|Susquehanna|Merrimack|Kennebec|Penobscot|Wabash|Platte|Arkansas|Snake|Klamath|Sacramento|San Joaquin|Usumacinta|Magdalena|Cauca|Maranon/Marañón|Ucayali|Pilcomayo|Uruguay|Lualaba|Benue|Volta|Gambia|Senegal|Shebelle|Rufiji|Ruvuma|Kagera|Atbara|Blue Nile|White Nile',
    bedrock: 'Mekong|Euphrates|Tigris|Indus|Congo|Niger|Zambezi|Rio Grande|Loire|Rhone|Elbe|Oder|Vistula|Dnieper|Don|Ob|Yenisei|Lena|Yellow/Huang He|Murray|Darling|St Lawrence/Saint Lawrence|Mackenzie|Yukon|Columbia|Ohio|Tennessee|Avon|Wye|Tweed|Dee|Ouse|Tay|Spey|Exe|Cam|Isis|Douro|Tagus|Ebro|Po|Arno|Orinoco|Parana|Limpopo|Orange|Brahmaputra|Irrawaddy|Amur|Okavango|Moselle/Mosel|Main|Garonne|Dordogne|Humber|Wear|Tees',
    clay: 'Seine|Danube|Rhine|Ganges|Yangtze|Severn|Tyne|Mersey|Missouri|Colorado|Hudson|Volga|Jordan|Tiber|Liffey|Clyde|Shannon|Trent',
    topsoil: 'Thames|Nile|Amazon|Mississippi',
  }),
  def('mountain', 'places', 'Name a mountain', ['mount', 'mountain', 'mt'], {
    core: 'Hkakabo Razi',
    magma: 'Cho Oyu|Dhaulagiri|Manaslu|Shishapangma|Gasherbrum|Broad Peak|Ama Dablam|Siula Grande|Huascaran|Ojos del Salado|Pico de Orizaba/Citlaltepetl|Puncak Jaya/Carstensz|Wilhelm|Rwenzori/Stanley|Ras Dashen|Damavand|Khan Tengri|Ismoil Somoni|Belukha|Gerlach|Rysy|Moldoveanu|Grossglockner|Piz Bernina|Gran Paradiso|Aneto|Mulhacen|Galdhopiggen|Kebnekaise|Snaefell|Cadair Idris|Tryfan|Schiehallion|Suilven|Stac Pollaidh|Sgurr Alasdair|An Teallach|Liathach|Buachaille Etive Mor|Roseberry Topping|Pendle|Kinder Scout|Cross Fell|Whernside|Ingleborough|Pen-y-ghent/Pen y ghent|Cheviot|Shasta|Hood|Baker|Elbert|Mitchell|Katahdin|Marcy|Robson|Waddington|Assiniboine',
    bedrock: 'Kangchenjunga|Lhotse|Makalu|Annapurna|Nanga Parbat|Eiger|Jungfrau|Aconcagua|Elbrus|Vinson|Kosciuszko|Cook/Aoraki|Rainier|Whitney|St Helens/Saint Helens|Kinabalu|Ararat|Toubkal|Kenya|Cotopaxi|Chimborazo|Pen y Fan|Helvellyn|Skiddaw|Cairn Gorm/Cairngorm|Ben Macdui|Slieve Donard|Carrauntoohil|Teide|Krakatoa|Pinatubo|Popocatepetl|Logan|Erebus|Ruapehu|Zugspitze|Monte Rosa|Ventoux/Mont Ventoux|Triglav|Musala|Olympus Mons|Mauna Kea|Mauna Loa|Kilauea|Washington',
    clay: 'K2|Mont Blanc|Matterhorn|Fuji|Olympus|Scafell Pike/Scafell|Etna|Vesuvius|Denali/McKinley|Rushmore|Table|Sinai',
    topsoil: 'Everest|Kilimanjaro|Ben Nevis|Snowdon/Yr Wyddfa',
  }),
  def('desert', 'places', 'Name a desert', ['desert'], {
    core: 'Carcross',
    magma: 'Dasht-e Kavir/Kavir|Dasht-e Lut/Lut|Ordos|Badain Jaran|Tengger|Kubuqi|Strzelecki|Tanami|Sturt Stony|Little Sandy|Pedirka|Nefud|Dahna|Tenere/Ténéré|Libyan|Nubian|Chalbi|Owyhee|Red|Accona|Bardenas Reales|Oleshky|Bledow/Błędów|Lencois Maranhenses|Monte|Sechura|La Guajira|Tatacoa',
    bedrock: 'Thar|Great Victoria|Simpson|Great Sandy|Gibson|Chihuahuan|Great Basin|Taklamakan|Syrian|Karakum|Kyzylkum|Arctic|Patagonian|Empty Quarter/Rub al Khali|Negev|Danakil|Judean|Painted|Black Rock|Death Valley|Tabernas|Sinai',
    clay: 'Gobi|Kalahari|Atacama|Mojave|Arabian|Sonoran|Antarctic/Antarctica|Namib',
    topsoil: 'Sahara',
  }),

  // ------------------------------------------------------------------ culture
  def('shakespeare', 'culture', 'Name a Shakespeare play', [], {
    core: 'Cardenio',
    magma: 'Timon of Athens|Pericles|Cymbeline|King John|Henry VI/Henry 6|Henry VIII/Henry 8|Two Noble Kinsmen/The Two Noble Kinsmen|Edward III/Edward 3|Sir Thomas More',
    bedrock: 'As You Like It|Richard III/Richard 3|Henry V/Henry 5|Antony and Cleopatra|The Winters Tale/Winters Tale/The Winter\'s Tale|Richard II/Richard 2|Henry IV/Henry 4|Coriolanus|Measure for Measure|Comedy of Errors/The Comedy of Errors|Alls Well That Ends Well/All\'s Well|Loves Labours Lost/Love\'s Labour\'s Lost|Merry Wives of Windsor/The Merry Wives of Windsor/Merry Wives|Two Gentlemen of Verona|Titus Andronicus|Troilus and Cressida',
    clay: 'Othello|King Lear/Lear|A Midsummer Nights Dream/Midsummer Nights Dream/Midsummer|The Tempest/Tempest|Twelfth Night|Much Ado About Nothing/Much Ado|Julius Caesar|The Merchant of Venice/Merchant of Venice|The Taming of the Shrew/Taming of the Shrew',
    topsoil: 'Romeo and Juliet/Romeo & Juliet/Romeo|Hamlet|Macbeth',
  }),
  def('beatles', 'culture', 'Name a Beatles song', ['song'], {
    core: 'You Know My Name/You Know My Name Look Up the Number',
    magma: 'Savoy Truffle|Wild Honey Pie|Long Long Long|Glass Onion|Piggies|Honey Pie|Martha My Dear|Im So Tired/I\'m So Tired|Yer Blues|Sexy Sadie|Cry Baby Cry|Revolution 9|Good Night|Hey Bulldog|Only a Northern Song|Its All Too Much|Flying|Blue Jay Way|Baby Youre a Rich Man|Your Mother Should Know|Fixing a Hole|Lovely Rita|Good Morning Good Morning|Within You Without You|Being for the Benefit of Mr Kite/Mr Kite|Shes Leaving Home|Getting Better|Doctor Robert|Im Only Sleeping|Love You To|For No One|And Your Bird Can Sing|She Said She Said|Good Day Sunshine|I Want to Tell You|Think for Yourself|The Word|What Goes On|You Wont See Me|Im Looking Through You|Run for Your Life|Dizzy Miss Lizzy|Act Naturally|Yes It Is|I Call Your Name|Mr Moonlight|Words of Love|Every Little Thing|Ill Follow the Sun|Babys in Black|No Reply|Dig It|Maggie Mae|I Me Mine|For You Blue|One After 909|Mean Mr Mustard|Polythene Pam|Sun King|Her Majesty|Old Brown Shoe|The Inner Light|Hold Me Tight|Anna|Chains|Boys|Misery',
    bedrock: 'Paperback Writer|Ticket to Ride|Revolution|Michelle|Norwegian Wood|Across the Universe|The Long and Winding Road/Long and Winding Road|While My Guitar Gently Weeps|A Day in the Life|With a Little Help from My Friends|Sgt Peppers Lonely Hearts Club Band/Sgt Pepper|When Im Sixty-Four/When Im 64|Drive My Car|Nowhere Man|We Can Work It Out|I Am the Walrus|Back in the USSR|Helter Skelter|Octopuss Garden/Octopus\'s Garden|Golden Slumbers|Got to Get You into My Life|Taxman|Eight Days a Week|I Feel Fine|From Me to You|Please Please Me|Rain|Hello Goodbye|Lady Madonna|Dear Prudence|Two of Us|Dont Let Me Down|The Ballad of John and Yoko/Ballad of John and Yoko|I Saw Her Standing There|And I Love Her|Tomorrow Never Knows|Girl|Birthday|Julia|Mother Natures Son|Rocky Raccoon|Maxwells Silver Hammer|Because|Carry That Weight|The End|Free as a Bird|Now and Then',
    clay: 'Help|Here Comes the Sun|Come Together|All You Need Is Love|Twist and Shout|She Loves You|I Want to Hold Your Hand|Love Me Do|A Hard Days Night/Hard Days Night|Penny Lane|Strawberry Fields Forever/Strawberry Fields|Eleanor Rigby|Something|Blackbird|Lucy in the Sky with Diamonds|Ob-La-Di Ob-La-Da/Obladi Oblada|Cant Buy Me Love|Get Back|Day Tripper|In My Life|Here There and Everywhere',
    topsoil: 'Hey Jude|Yesterday|Let It Be|Yellow Submarine',
  }),
  def('disney', 'culture', 'Name a Disney or Pixar animated film', ['film', 'movie'], {
    core: 'Saludos Amigos',
    magma: 'The Black Cauldron/Black Cauldron|The Three Caballeros/Three Caballeros|Make Mine Music|Fun and Fancy Free|Melody Time|The Adventures of Ichabod and Mr Toad/Ichabod and Mr Toad|The Rescuers Down Under/Rescuers Down Under|Return to Never Land|Piglets Big Movie|Poohs Heffalump Movie|The Tigger Movie/Tigger Movie|DuckTales the Movie|A Goofy Movie/Goofy Movie|Planes|The Good Dinosaur/Good Dinosaur|Lightyear|Elio',
    bedrock: 'Lady and the Tramp|The Aristocats/Aristocats|Robin Hood|The Rescuers/Rescuers|The Fox and the Hound/Fox and the Hound|The Hunchback of Notre Dame/Hunchback of Notre Dame|The Emperors New Groove/Emperors New Groove|Atlantis/Atlantis The Lost Empire|Treasure Planet|Brother Bear|Bolt|The Princess and the Frog/Princess and the Frog|Raya and the Last Dragon/Raya|Wish|Strange World|Alice in Wonderland|The Sword in the Stone/Sword in the Stone|Oliver and Company/Oliver & Company|The Great Mouse Detective/Great Mouse Detective|Ratatouille|WALL-E/Wall E|The Incredibles/Incredibles|Brave|Luca|Turning Red|Elemental|Soul|Onward|A Bugs Life/Bugs Life|Meet the Robinsons|Chicken Little|Home on the Range|Dinosaur|Winnie the Pooh|Fantasia 2000',
    clay: 'Aladdin|The Little Mermaid/Little Mermaid|Beauty and the Beast|Cinderella|Moana|Tangled|Bambi|Dumbo|Pinocchio|The Jungle Book/Jungle Book|Peter Pan|Sleeping Beauty|Mulan|Encanto|Zootopia/Zootropolis|Toy Story|Finding Nemo|Up|Cars|Coco|Monsters Inc|Inside Out|Fantasia|101 Dalmatians/One Hundred and One Dalmatians|Lilo and Stitch/Lilo & Stitch|Pocahontas|Hercules|Tarzan|Frozen 2/Frozen II|Wreck-It Ralph/Wreck it Ralph|Big Hero 6',
    topsoil: 'Frozen|The Lion King/Lion King|Snow White/Snow White and the Seven Dwarfs',
  }),
  def('boardgame', 'culture', 'Name a board game', ['game', 'board'], {
    core: 'Mehen',
    magma: 'Nine Mens Morris/Nine Men\'s Morris|Senet|Royal Game of Ur/Ur|Hnefatafl/Tafl|Fox and Geese|Pachisi|Parcheesi|Carrom|Halma|Abalone|Blokus|Hive|Onitama|Santorini|Tigris and Euphrates|El Grande|Brass|Root|Spirit Island|Mage Knight|Arkham Horror|Eldritch Horror|Mysterium|Cosmic Encounter|Acquire|Survive|Fireball Island|Crossbows and Catapults|Escape from Colditz|Mall Madness|Dark Tower|Pente|Gomoku|Hex|Kalah|Oware|Bao|Liubo|Patolli|Alquerque|Lasca|Arimaa|Quarto|Quoridor|Tantrix|Ingenious|Lost Cities|Hanabi|Coup|Galaxy Trucker|Through the Ages|Caylus|Le Havre',
    bedrock: 'Ticket to Ride|Carcassonne|Pandemic|Mancala|Othello/Reversi|Stratego|Mastermind|Boggle|Articulate|Taboo|Cranium|Labyrinth|Downfall|Buckaroo|Frustration|Dominoes|Mahjong|Shogi|Xiangqi/Chinese chess|Chinese checkers|Pay Day|Axis and Allies|Diplomacy|Twilight Imperium|Gloomhaven|Wingspan|Azul|Splendor|Codenames|Dixit|Dominion|Agricola|Puerto Rico|7 Wonders|Terraforming Mars|Scythe|King of Tokyo|Kingdomino|HeroQuest/Hero Quest|Talisman|Rummikub|Yahtzee',
    clay: 'Snakes and Ladders/Chutes and Ladders|Checkers/Draughts|Risk|Trivial Pursuit|Battleship/Battleships|Connect Four/Connect 4|Ludo|Backgammon|Guess Who|Operation|Mouse Trap/Mousetrap|Game of Life/Life|Pictionary|Jenga|Catan/Settlers of Catan|Sorry|Kerplunk|Hungry Hippos/Hungry Hungry Hippos|Go',
    topsoil: 'Monopoly|Chess|Scrabble|Cluedo/Clue',
  }),
  def('superhero', 'culture', 'Name a superhero', [], {
    core: 'Arm-Fall-Off-Boy/Arm Fall Off Boy',
    magma: 'Catman/Cat-Man/Cat Man|Squirrel Girl|Matter-Eater Lad/Matter Eater Lad|Bouncing Boy|Doop|Moon Girl|Frog-Man/Frog Man|Ambush Bug|Brother Voodoo|Power Pack|Darkhawk|Sleepwalker|Quasar|Speedball|Hourman|Starman|Wildcat|Black Lightning|Animal Man|Metamorpho|Doctor Fate|Spectre|Etrigan|Deadman|Ragman|Vibe|Firestorm|Captain Atom|Blue Marvel|Night Thrasher|Captain Planet|The Tick/Tick|Flaming Carrot|Hit-Girl/Hit Girl|Kick-Ass/Kick Ass|Bananaman|Danger Mouse|Miracleman/Marvelman|Savage Dragon|Rom|Howard the Duck|Man-Thing|Tigra|Hellcat|Spider-Woman/Spider Woman|Silk|Ironheart|America Chavez',
    bedrock: 'Cyclops|Jean Grey/Phoenix|Rogue|Gambit|Silver Surfer|Scarlet Witch|Vision|Falcon|Winter Soldier|Ghost Rider|Punisher|Blade|Luke Cage|Jessica Jones|Iron Fist|Moon Knight|Ms Marvel|She-Hulk/She Hulk|Shazam|Cyborg|Martian Manhunter|Green Arrow|Nightwing|Hellboy|Invisible Woman|Mister Fantastic/Mr Fantastic|Human Torch|The Thing/Thing|Beast|Nightcrawler|Colossus|Iceman|Wasp|Rocket|Gamora|Drax|Mantis|Nova|Captain Britain|Static|Blue Beetle|Booster Gold|Zatanna|Plastic Man|Swamp Thing|Hawkman|Hawkgirl|Judge Dredd|Invincible|Omni-Man|Spawn|Shang-Chi/Shang Chi',
    clay: 'Captain America|Hulk/Incredible Hulk|Thor|Black Panther|Wolverine|The Flash/Flash|Black Widow|Aquaman|Captain Marvel|Deadpool|Ant-Man/Antman|Doctor Strange/Dr Strange|Green Lantern|Hawkeye|Robin|Catwoman|Supergirl|Batgirl|Storm|Daredevil|Groot|Star-Lord/Starlord',
    topsoil: 'Batman|Superman|Spider-Man/Spiderman|Iron Man|Wonder Woman',
  }),
  def('instrument', 'culture', 'Name a musical instrument', [], {
    core: 'Tromba marina',
    magma: 'Nyckelharpa|Hang/Handpan|Celesta|Crumhorn|Sackbut|Serpent|Ophicleide|Shawm|Rebec|Viola da gamba/Viol|Theorbo|Psaltery|Dulcimer|Hammered dulcimer|Cimbalom|Kalimba/Mbira/Thumb piano|Kora|Ngoni|Duduk|Zurna|Ney|Oud|Saz|Qanun/Kanun|Santur/Santoor|Sarangi|Sarod|Veena|Shehnai|Harmonium|Tanpura|Mridangam|Ghatam|Dhol|Taiko|Shakuhachi|Sheng|Guzheng|Pipa|Dizi|Suona|Gamelan|Angklung|Berimbau|Cuica|Charango|Quena|Bandoneon|Glass harmonica/Glass armonica|Waterphone|Musical saw|Stylophone|Ondes Martenot|Mellotron|Chapman stick|Jaw harp/Jews harp|Alphorn|Bullroarer|Hulusi|Contrabassoon|Heckelphone|Sarrusophone|Washtub bass',
    bedrock: 'Bassoon|Piccolo|Harpsichord|Organ|Mandolin|Sitar|Didgeridoo|Glockenspiel|Cymbals|Bongos|Maracas|Castanets|Lute|Cornet|Euphonium|Tabla|Steel drum/Steel pan|Kazoo|Ocarina|Marimba|Vibraphone|Synthesizer/Synth|Theremin|Zither|Bodhran|Tin whistle/Penny whistle|Fiddle|Cor anglais/English horn|Timpani/Kettle drum|Spoons|Washboard|Djembe|Cajon|Pan pipes/Panpipes|Lyre|Keytar|Melodica|Concertina|Bugle|Sousaphone|Flugelhorn|Hurdy gurdy|Koto|Shamisen|Erhu|Balalaika|Bouzouki',
    clay: 'Flute|Trumpet|Saxophone/Sax|Clarinet|Cello|Harp|Bass/Bass guitar|Recorder|Keyboard|Trombone|Ukulele|Tuba|Harmonica|Triangle|Banjo|Tambourine|Xylophone|Oboe|Viola|Double bass|French horn/Horn|Accordion|Bagpipes',
    topsoil: 'Guitar|Piano|Drums/Drum|Violin',
  }),
  def('sport', 'culture', 'Name a sport', [], {
    core: 'Hornussen',
    magma: 'Sepak takraw|Buzkashi|Jai alai|Pelota|Bandy|Floorball|Underwater hockey|Underwater rugby|Bossaball|Chess boxing/Chessboxing|Quidditch/Quadball|Kin-ball/Kin ball|Teqball|Footvolley|Pesapallo|Fistball|Tchoukball|Throwball|Goalball|Boccia|Real tennis|Rackets|Fives/Eton fives/Rugby fives|Pato|Kendo|Sambo|Calcio storico|Cheese rolling|Bog snorkelling|Toe wrestling|Shin kicking|Wife carrying|Elephant polo|Camel racing|Dragon boat racing|Canyoning|Ski jumping|Skijoring|Mushing/Sled dog racing|Camogie|Stoolball|Knattleikr|Gateball|Petanque/Boules|Bocce|Crokinole|Shuffleboard',
    bedrock: 'Lacrosse|Polo|Water polo|Curling|Fencing|Archery|Judo|Karate|Taekwondo|Handball|Rounders|Hurling|Gaelic football|Bowls/Lawn bowls|Croquet|Sailing|Canoeing/Kayaking|Diving|Triathlon|Bobsleigh|Luge|Skeleton|Snowboarding|Figure skating/Ice skating|Speed skating|Ultimate frisbee/Ultimate|Dodgeball|Softball|Pool|Billiards|Bowling/Ten pin bowling|Climbing/Rock climbing|Weightlifting|Powerlifting|Kickboxing|MMA|Biathlon|Modern pentathlon/Pentathlon|Decathlon|Heptathlon|Show jumping/Equestrian|Dressage|Korfball|Kabaddi|Sumo|Futsal|Padel|Pickleball|Aussie rules/Australian rules football|Shinty',
    clay: 'Golf|Swimming|Baseball|Hockey/Ice hockey/Field hockey|Boxing|Netball|Volleyball|Badminton|Athletics|Cycling|Snooker|Darts|Table tennis/Ping pong|Skiing|Gymnastics|American football|Rowing|Running|Formula 1/F1/Motor racing|Horse racing|Surfing|Wrestling|Skateboarding|Squash',
    topsoil: 'Football/Soccer|Tennis|Basketball|Cricket|Rugby',
  }),

  // ------------------------------------------------------------------ science
  def('moon', 'science', 'Name a planet or moon', ['planet', 'moon'], {
    core: 'Hippocamp',
    magma: 'Mimas|Iapetus|Rhea|Dione|Tethys|Hyperion|Phoebe|Miranda|Ariel|Umbriel|Titania|Oberon|Nereid|Proteus|Amalthea|Ceres|Eris|Makemake|Haumea|Sedna|Vesta|Pallas|Pan|Atlas|Prometheus|Pandora|Janus|Epimetheus|Thebe|Metis|Adrastea|Himalia|Elara|Puck|Cordelia|Ophelia|Juliet|Desdemona|Larissa|Galatea|Despina|Thalassa|Naiad|Nix|Hydra|Kerberos|Styx|Dysnomia|Proxima b|Kepler-22b|TRAPPIST-1e',
    bedrock: 'Titan|Europa|Io|Ganymede|Callisto|Phobos|Deimos|Triton|Charon|Enceladus',
    clay: 'Venus|Mercury|Neptune|Uranus|Pluto',
    topsoil: 'Mars|Earth|Jupiter|Saturn|Moon/The Moon',
  }),
  def('element', 'science', 'Name a chemical element', [], {
    core: 'Thulium',
    magma: 'Hafnium|Rhenium|Ruthenium|Niobium|Tantalum|Technetium|Promethium|Lanthanum|Cerium|Praseodymium|Samarium|Europium|Gadolinium|Terbium|Dysprosium|Holmium|Erbium|Ytterbium|Lutetium|Actinium|Protactinium|Neptunium|Curium|Berkelium|Californium|Fermium|Mendelevium|Lawrencium|Rutherfordium|Dubnium|Seaborgium|Bohrium|Hassium|Meitnerium|Darmstadtium|Roentgenium|Copernicium|Nihonium|Flerovium|Moscovium|Livermorium|Tennessine|Thallium|Astatine',
    bedrock: 'Argon|Krypton|Xenon|Radon|Boron|Beryllium|Cobalt|Chromium|Manganese|Tungsten|Arsenic|Radium|Bromine|Barium|Strontium|Caesium/Cesium|Bismuth|Cadmium|Selenium|Palladium|Rhodium|Osmium|Iridium|Vanadium|Gallium|Germanium|Antimony|Thorium|Polonium|Francium|Rubidium|Molybdenum|Zirconium|Neodymium|Americium|Einsteinium|Nobelium|Oganesson|Tellurium|Indium|Scandium|Yttrium',
    clay: 'Helium|Nitrogen|Silver|Copper|Lead|Sodium|Calcium|Potassium|Chlorine|Neon|Zinc|Aluminium/Aluminum|Uranium|Mercury|Tin|Magnesium|Sulfur/Sulphur|Platinum|Lithium|Plutonium|Phosphorus|Silicon|Titanium|Fluorine|Iodine|Nickel',
    topsoil: 'Oxygen|Hydrogen|Carbon|Gold|Iron',
  }),
  def('bone', 'science', 'Name a bone in the human body', ['bone'], {
    core: 'Fabella',
    magma: 'Navicular|Cuboid|Cuneiform|Scaphoid|Lunate|Triquetrum|Pisiform|Trapezium|Trapezoid|Capitate|Hamate|Lacrimal|Vomer|Palatine|Nasal concha/Turbinate/Inferior nasal concha|Sesamoid|Xiphoid|Manubrium|Os trigonum',
    bedrock: 'Metacarpal|Metatarsal|Phalanges/Phalanx|Sacrum|Tarsal|Carpal|Maxilla|Hyoid|Stapes/Stirrup|Incus/Anvil|Malleus/Hammer|Ilium|Ischium|Pubis|Calcaneus/Heel|Talus/Ankle|Atlas|Axis|Occipital|Parietal|Temporal|Frontal|Zygomatic/Cheekbone|Nasal|Ethmoid|Sphenoid',
    clay: 'Tibia|Fibula|Humerus/Funny|Pelvis/Hip|Mandible/Jaw/Jawbone|Clavicle/Collarbone|Patella/Kneecap|Sternum/Breastbone|Radius|Ulna|Scapula/Shoulder blade|Vertebra/Vertebrae|Coccyx/Tailbone|Cranium',
    topsoil: 'Skull|Femur|Rib|Spine/Backbone',
  }),
  def('dinosaur', 'science', 'Name a dinosaur', ['dinosaur'], {
    core: 'Mei long/Mei',
    magma: 'Nigersaurus|Irritator|Masiakasaurus|Mononykus|Yutyrannus|Sinosauropteryx|Scelidosaurus|Hypsilophodon|Leaellynasaura|Muttaburrasaurus|Minmi|Kosmoceratops|Einiosaurus|Nasutoceratops|Zuniceratops|Borealopelta|Gastonia|Euoplocephalus|Nodosaurus|Sauropelta|Saltasaurus|Rapetosaurus|Patagotitan|Supersaurus|Sauroposeidon|Europasaurus|Magyarosaurus|Balaur|Halszkaraptor|Austroraptor|Rahonavis|Concavenator|Deinocheirus|Gigantoraptor|Incisivosaurus|Shuvuuia|Tsintaosaurus|Olorotitan|Ouranosaurus|Lurdusaurus|Tenontosaurus|Thescelosaurus|Dracorex|Stygimoloch|Ornithomimus|Struthiomimus|Megaraptor|Neovenator|Eustreptospondylus|Cryolophosaurus|Sinraptor|Monolophosaurus|Torvosaurus|Majungasaurus|Rugops|Skorpiovenator|Abelisaurus|Tyrannotitan|Mapusaurus|Carcharodontosaurus|Ampelosaurus|Saurophaganax',
    bedrock: 'Pachycephalosaurus|Giganotosaurus|Carnotaurus|Megalosaurus|Baryonyx|Deinonychus|Oviraptor|Therizinosaurus|Argentinosaurus|Mosasaurus|Plesiosaurus/Plesiosaur|Archaeopteryx|Maiasaura|Corythosaurus|Edmontosaurus|Hadrosaurus|Protoceratops|Styracosaurus|Utahraptor|Microraptor|Coelophysis|Kentrosaurus|Dreadnoughtus|Titanosaurus|Ichthyosaurus|Quetzalcoatlus|Troodon|Psittacosaurus|Herrerasaurus|Eoraptor|Plateosaurus|Camarasaurus|Mamenchisaurus|Amargasaurus|Ceratosaurus|Suchomimus|Acrocanthosaurus|Albertosaurus|Gorgosaurus|Daspletosaurus|Tarbosaurus|Pentaceratops|Chasmosaurus|Centrosaurus|Lambeosaurus|Dimetrodon',
    clay: 'Brachiosaurus|Diplodocus|Pterodactyl|Spinosaurus|Brontosaurus|Ankylosaurus|Allosaurus|Iguanodon|Parasaurolophus|Apatosaurus|Pteranodon|Dilophosaurus|Gallimimus|Compsognathus',
    topsoil: 'Tyrannosaurus/T-Rex/T Rex/Tyrannosaurus rex/Trex|Triceratops|Velociraptor/Raptor|Stegosaurus',
  }),
  def('unit', 'science', 'Name a unit of measurement', [], {
    core: 'Smoot',
    magma: 'Rod/Pole/Perch|Cubit|Hogshead|Firkin|Kilderkin|Bushel|Peck|Gill|Dram|Grain|Scruple|Pennyweight|Troy ounce|Slug|Poundal|Dyne|Erg|Gauss|Weber|Henry|Farad|Siemens|Becquerel|Gray|Sievert|Katal|Steradian|Radian|Parsec|Astronomical unit/AU|Angstrom|Micron|Barn|Shed|Jiffy|Fortnight|Ell|Span|Cable|Mil|Thou|Hundredweight|Quintal|Tael|Catty|Shaku|Tsubo|Verst|Arpent|Morgen|Oxgang|Hide|Rood|Chaldron|Butt|Tun|Pottle|Noggin',
    bedrock: 'Newton|Joule|Watt|Volt|Amp/Ampere|Ohm|Kelvin|Hertz|Pascal|Calorie|Acre|Hectare|Furlong|Nautical mile|Knot|Fathom|Light year|Decibel|Mole|Candela|Byte|Bit|Horsepower|Millilitre/Milliliter|Teaspoon|Tablespoon|Cup|Bar|Hand|Chain|League|Carat|Barrel|Tesla|Coulomb|Lumen|Lux|Fluid ounce',
    clay: 'Foot/Feet|Yard|Gram|Pound|Litre/Liter|Ounce|Stone|Kilometre/Kilometer|Millimetre/Millimeter|Pint|Gallon|Tonne/Ton|Second|Minute|Hour|Celsius/Degree|Fahrenheit',
    topsoil: 'Metre/Meter|Inch|Kilogram/Kilo|Mile|Centimetre/Centimeter',
  }),
  def('cloud', 'science', 'Name a type of cloud', ['cloud'], {
    core: 'Silvagenitus',
    magma: 'Noctilucent|Nacreous/Mother of pearl|Kelvin-Helmholtz/Kelvin Helmholtz|Asperitas|Pileus|Arcus|Roll|Virga|Fallstreak/Hole punch|Pyrocumulus|Flammagenitus|Undulatus|Castellanus|Floccus|Fractus|Velum|Incus|Tuba|Murus|Cauda|Morning glory|Banner|Cap|Congestus/Cumulus congestus|Duplicatus|Radiatus|Lacunosus|Translucidus|Opacus|Homogenitus|Cataractagenitus|Pannus|Praecipitatio|Polar stratospheric',
    bedrock: 'Altostratus|Altocumulus|Cirrostratus|Cirrocumulus|Nimbostratus|Stratocumulus|Mammatus|Lenticular|Funnel|Wall|Shelf|Mushroom|Contrail',
    clay: 'Cirrus|Stratus|Nimbus|Cumulonimbus|Fog/Mist|Thundercloud',
    topsoil: 'Cumulus|Rain|Storm|Thunder',
  }),
  def('gem', 'science', 'Name a gemstone', ['stone', 'gem', 'gemstone'], {
    core: 'Kyawthuite',
    magma: 'Benitoite|Painite|Taaffeite|Grandidierite|Musgravite|Red beryl/Bixbite|Poudretteite|Jeremejevite|Serendibite|Tsavorite|Demantoid|Paraiba|Padparadscha|Larimar|Charoite|Sugilite|Seraphinite|Ammolite|Chrysoprase|Prehnite|Sphene/Titanite|Andalusite|Kyanite|Diopside|Hiddenite|Scapolite|Euclase|Phenakite|Hauyne|Sapphirine|Jadeite|Nephrite|Moldavite|Chrysocolla|Variscite|Smithsonite|Cuprite|Danburite|Sinhalite|Kornerupine|Ekanite|Pezzottaite',
    bedrock: 'Tanzanite|Tourmaline|Lapis lazuli/Lapis|Moonstone|Obsidian|Jasper|Agate|Malachite|Tigers eye/Tiger\'s eye|Bloodstone|Morganite|Alexandrite|Zircon|Spinel|Rose quartz|Coral|Jet|Carnelian|Hematite|Labradorite|Sunstone|Kunzite|Iolite|Chrysoberyl|Beryl|Rhodochrosite|Fluorite|Amazonite|Sodalite|Pyrite',
    clay: 'Amethyst|Pearl|Opal|Topaz|Jade|Garnet|Turquoise|Quartz|Amber|Onyx|Aquamarine|Peridot|Citrine',
    topsoil: 'Diamond|Ruby|Emerald|Sapphire',
  }),

  // ------------------------------------------------------------------ everyday
  def('kitchen', 'everyday', 'Name something you find in a kitchen', [], {
    core: 'Pie bird/Pie funnel',
    magma: 'Spurtle|Mezzaluna|Bain marie|Tagine|Chinois|Dariole|Ramekin|Ricer|Pastry brush|Bench scraper|Banneton/Proving basket|Pizza peel|Cleaver|Honing steel/Steel|Fish slice|Slotted spoon|Spider strainer/Spider|Kitchen twine|Cheesecloth/Muslin|Egg separator|Melon baller|Apple corer|Cherry pitter|Nutcracker|Lemon squeezer/Reamer|Dough hook|Piping bag|Cake tester|Cooling rack/Wire rack|Splatter guard|Larder|Pantry|Aga|Range hood|Lazy Susan|Soda siphon|Sous vide|Dehydrator|Gravy boat|Tureen|Butter churn',
    bedrock: 'Rolling pin|Peeler|Can opener/Tin opener|Corkscrew|Garlic press|Mixer/Stand mixer|Food processor|Slow cooker/Crockpot|Air fryer|Pressure cooker|Rice cooker|Wok|Casserole dish/Dutch oven|Baking tray|Muffin tin|Measuring jug|Scales|Timer|Pestle and mortar/Mortar and pestle|Salad spinner|Masher/Potato masher|Zester|Bread bin|Toast rack|Egg cup|Butter dish|Spice rack|Knife block|Extractor fan|Coffee machine|Cafetiere/French press|Juicer|Toastie maker/Sandwich toaster|Waffle iron|Thermometer|Funnel|Skewer|Trivet|Coaster|Apron|Ice cube tray|Mandoline|Salt shaker|Pepper grinder',
    clay: 'Cooker/Stove/Hob|Dishwasher|Freezer|Knife|Fork|Spoon|Plate|Bowl|Cup|Mug|Pan/Frying pan|Saucepan|Chopping board/Cutting board|Spatula|Whisk|Blender|Kitchen roll/Paper towel|Table|Chair|Bin/Trash can|Tap/Faucet|Cupboard|Glass|Teapot|Colander|Sieve|Grater|Ladle|Tongs|Oven glove/Oven mitt|Tea towel',
    topsoil: 'Fridge/Refrigerator|Oven|Sink|Kettle|Microwave|Toaster',
  }),
  def('colour', 'everyday', 'Name a colour', ['colour', 'color'], {
    core: 'Sarcoline',
    magma: 'Vermilion|Cerulean|Chartreuse|Puce|Periwinkle|Celadon|Viridian|Gamboge|Carmine|Cinnabar|Heliotrope|Smaragdine|Glaucous|Coquelicot|Falu|Xanadu|Wenge|Zaffre|Verdigris|Mikado|Malachite|Fallow|Isabelline|Feldgrau|Eburnean|Amaranth|Aureolin|Byzantium|Eminence|Fulvous|Gainsboro|Harlequin|Liseran|Nyanza|Persimmon|Razzmatazz|Sinopia|Umber/Raw umber|Wisteria|Zomp|Sienna/Burnt sienna|Prussian blue|Paynes grey/Payne\'s grey|Ultramarine|Alizarin|Phthalo|Titian|Celeste|Eau de nil|Bistre|Caput mortuum',
    bedrock: 'Turquoise|Violet|Indigo|Magenta|Cyan|Beige|Maroon|Navy|Teal|Lilac|Lavender|Crimson|Scarlet|Burgundy|Cream|Ivory|Khaki|Olive|Mint|Coral|Peach|Mustard|Lime|Aqua|Bronze|Tan|Fuchsia|Salmon|Mauve|Ochre|Rust|Charcoal|Amber|Emerald|Sky blue|Royal blue|Ruby|Plum|Sapphire|Champagne|Sepia|Taupe|Jade|Cobalt',
    clay: 'Orange|Purple|Pink|Black|White|Brown|Grey/Gray|Gold|Silver',
    topsoil: 'Red|Blue|Green|Yellow',
  }),
  def('job', 'everyday', 'Name a job', ['job'], {
    core: 'Sagger makers bottom knocker/Sagger maker\'s bottom knocker',
    magma: 'Farrier|Cooper|Wheelwright|Fletcher|Bowyer|Thatcher|Chandler|Ostler|Saddler|Lorimer|Milliner|Haberdasher|Costermonger|Lamplighter|Knocker-upper/Knocker upper|Town crier|Rat catcher|Tosher|Mudlark|Cartographer|Lexicographer|Etymologist|Ornithologist|Entomologist|Herpetologist|Ichthyologist|Mycologist|Glaciologist|Volcanologist|Seismologist|Speleologist|Palaeontologist/Paleontologist|Numismatist|Horologist|Luthier|Campanologist|Dowser|Falconer|Gamekeeper|Ghillie/Gillie|Ferryman|Lock keeper|Lighthouse keeper|Signalman|Stevedore|Docker|Longshoreman|Foley artist|Gaffer|Best boy|Key grip/Grip|Boom operator|Colourist|Perfumer|Flavourist|Ice sculptor|Snake milker|Golf ball diver|Professional mourner|Chicken sexer|Crossword setter/Crossword compiler',
    bedrock: 'Librarian|Astronaut|Plasterer|Bricklayer|Roofer|Glazier|Locksmith|Optician|Paramedic|Midwife|Surveyor|Barrister|Solicitor|Estate agent/Realtor|Undertaker/Funeral director|Florist|Tailor|Cobbler|Blacksmith|Fishmonger|Greengrocer|Zookeeper|Lifeguard|Referee|Translator/Interpreter|Psychologist|Physiotherapist|Pathologist|Anaesthetist|Radiographer|Archaeologist|Geologist|Astronomer|Economist|Actuary|Auditor|Air traffic controller|Flight attendant|Sommelier|Barista|Bartender/Barman|Welder|Tiler|Scaffolder|Joiner|Upholsterer|Jeweller|Watchmaker|Chimney sweep|Window cleaner|Milkman|Bin man/Refuse collector|Taxidermist|Puppeteer|Clown|Magician|Stuntman/Stunt performer|Dietitian|Podiatrist|Optometrist|Coroner|Bailiff|Notary|Sound engineer',
    clay: 'Lawyer|Builder|Chef|Plumber|Electrician|Pilot|Farmer|Dentist|Vet/Veterinarian|Accountant|Engineer|Scientist|Soldier|Mechanic|Hairdresser|Waiter/Waitress|Shopkeeper|Cleaner|Postman/Postwoman/Mail carrier|Actor|Singer|Artist|Writer/Author|Programmer/Developer/Software engineer|Architect|Journalist|Banker|Baker|Butcher|Carpenter|Gardener|Driver|Pharmacist|Surgeon|Judge',
    topsoil: 'Doctor|Teacher|Nurse|Police officer/Policeman/Policewoman/Police|Firefighter/Fireman',
  }),
  def('packing', 'everyday', 'Name something you pack for a holiday', [], {
    core: 'Sink plug/Universal sink plug',
    magma: 'Packing cubes|Clothes pegs|Door wedge|Duct tape|Carabiner|Sewing kit|Ziplock bags/Zip lock bags|Travel kettle|Mosquito net|Water purification tablets|Head torch/Headlamp|Compass|Whistle|Penknife/Pocket knife|Spork|Collapsible cup|Lilo/Airbed|Crocs|Bum bag/Fanny pack|Money belt|Padlock|Luggage scales|Pillowcase|Tea bags|Marmite|Hot sauce|Teddy|Frisbee|Kite|Bucket and spade|Body board|Wetsuit|Rash vest|Sarong|Kaftan|Pashmina|Neck fan|Cooling towel|Rehydration salts|Imodium|Phrasebook|Postcards|Diary/Journal|Polaroid',
    bedrock: 'Plug adapter/Adapter/Travel adapter|Shorts|T-shirt|Dress|Jacket|Raincoat|Umbrella|Insect repellent/Bug spray|After sun/Aftersun|Kindle/E-reader|Tablet/iPad|Laptop|Snacks|Water bottle|Travel pillow/Neck pillow|Earplugs|Eye mask|Razor|Hairdryer|Straighteners|Contact lenses|Glasses|Moisturiser|Lip balm|First aid kit|Plasters|Painkillers|Sandals|Trainers|Hoodie|Jumper|Goggles|Snorkel|Beach bag|Guidebook|Map|Visa|Travel insurance|Driving licence/Driving license|Pen|Playing cards/Cards|Power bank|Wash bag/Toiletry bag|Laundry bag',
    clay: 'Swimsuit/Swimming costume/Bikini/Swimwear/Swim shorts/Trunks|Sunglasses|Towel|Phone|Charger|Shoes|Toothpaste|Book|Money/Cash|Hat|Underwear/Pants|Socks|Shampoo|Camera|Flip flops|Pyjamas/Pajamas|Tickets|Medication/Medicine|Headphones|Wallet/Purse|Deodorant|Hairbrush|Makeup',
    topsoil: 'Clothes|Toothbrush|Passport|Sunscreen/Suncream/Sun cream',
  }),
  def('hat', 'everyday', 'Name a type of hat', ['hat'], {
    core: 'Tantour',
    magma: 'Phrygian|Petasos|Pileus|Hennin|Chaperon|Coif|Wimple|Galero|Zucchetto|Biretta|Camauro|Kalpak|Karakul|Papakha|Taqiyah|Kufi|Chullo|Montera|Sola topi|Tarboosh|Shtreimel|Spodik|Kolpik|Capotain|Gibus/Opera|Cavalier|Slouch|Bush|Boonie|Gatsby|Cabbie|Kettle|Morion|Sallet|Bascinet|Pickelhaube|Shako|Calotte|Snood|Kokoshnik|Ascot',
    bedrock: 'Stetson|Trucker|Snapback|Deerstalker|Fez|Turban|Balaclava|Bonnet|Boater|Pork pie|Fascinator|Tiara|Mortarboard|Bearskin/Busby|Chefs/Toque|Witch/Witches|Wizard|Newsboy|Pith helmet|Visor|Trapper|Ushanka|Tam o shanter/Tam|Bandana|Headscarf|Hijab|Kippah/Yarmulke|Mitre|Cloche|Pillbox|Bicorne|Tricorne|Jester|Santa|Dunce|Shower cap|Swimming cap|Nightcap|Glengarry|Akubra|Conical/Rice/Non la|Stovepipe|Homburg|Derby|Kepi|Garrison|Peaked|Sailor',
    clay: 'Bowler|Sun|Bucket|Fedora|Beret|Woolly/Bobble|Party|Sombrero|Crown|Helmet|Hard|Trilby|Panama|Flat cap/Flat|Straw',
    topsoil: 'Baseball cap/Baseball/Cap|Beanie|Cowboy|Top',
  }),
  def('breakfast', 'everyday', 'Name a breakfast food', [], {
    core: 'Livermush',
    magma: 'Laverbread|Haggis|White pudding|Lorne sausage/Square sausage|Devilled kidneys|Ful medames|Menemen|Khao tom|Nasi lemak|Roti canai|Kaya toast|Youtiao|Jianbing|Tamago kake gohan/Tamagokake gohan/TKG|Gallo pinto|Pastel de nata|Vegemite toast/Vegemite|Pikelets|Johnnycakes|Scrapple|Goetta|Loco moco|Spam musubi|Kolache|Beignets|Bear claw|Shrimp and grits|Migas|Hagelslag|Uitsmijter|Kaiserschmarrn|Syrniki|Blini|Kasha|Gofio|Mandazi|Akara|Mielie pap/Pap',
    bedrock: 'Black pudding|Kippers|Kedgeree|Crumpets|Eggs Benedict|Grits|Biscuits and gravy|Corned beef hash/Hash|Shakshuka|Pain au chocolat|Danish|Weetabix|Cornflakes|Bircher|Smoked salmon|Mushrooms|Grilled tomato/Tomatoes|Bubble and squeak|Fried bread|Oatcakes|Potato scone/Tattie scone|Soda bread|Bacon sandwich/Bacon butty|Breakfast burrito|Huevos rancheros|Chilaquiles|Congee|Dosa|Idli|Paratha|Poha|Upma|Miso soup|Natto|Dim sum|Acai bowl|Chia pudding|Overnight oats|Frittata|Marmite toast',
    clay: 'Porridge/Oatmeal|Sausage|Croissant|Waffles/Waffle|Yoghurt/Yogurt|Fruit|Muesli|Granola|Baked beans/Beans|Hash browns|Bagel|Avocado toast/Avocado|French toast|Omelette/Omelet|Scrambled eggs|Fried egg|Boiled egg|Full English/Fry up|Muffin|Smoothie',
    topsoil: 'Toast|Cereal|Eggs/Egg|Bacon|Pancakes/Pancake',
  }),
  def('cards', 'everyday', 'Name a game you play with a deck of cards', ['game'], {
    core: 'Klaberjass/Klob/Clobyosh',
    magma: 'Piquet|Bezique|Ecarte/Écarté|Skat|Belote|Jass|Sheepshead/Schafkopf|Briscola|Scopa|Tressette|Durak|Mus|Truco|Tute|Pishti|Cassino/Casino|Oh Hell|Nap/Napoleon|Loo|Faro|Commerce|Cuckoo|Spite and malice|Golf|Kemps|Egyptian ratscrew|Mao|Pounce|Bourre|Pitch|Hand and foot|Bid whist|All fours|German whist|Sixty-six|Calypso',
    bedrock: 'Canasta|Cribbage|Baccarat|Euchre|Speed|Spit|President|Newmarket|Sevens|Black Lady|Knockout whist/Knock out whist|Shithead/Palace|Kings in the corner|Pinochle|Pig|Spoons|Slapjack|Nertz|Klondike|Spider solitaire/Spider|FreeCell|Pyramid|Texas holdem/Texas Hold\'em|Omaha|Stud|Brag/Three card brag|Racing demon|Irish snap',
    clay: 'Blackjack/Pontoon/21/Twenty one|Rummy|Go Fish|Cheat/BS|Old Maid|Crazy Eights|War|Beggar my neighbour/Beggar thy neighbour|Gin rummy|Bridge|Whist|Hearts|Spades',
    topsoil: 'Snap|Poker|Solitaire/Patience',
  }),

  // ============================================================ expansion
  // ------------------------------------------------------------------ food
  def('fruit', 'food', 'Name a fruit', ['fruit'], {
    core: 'Salak/Snake fruit',
    magma: 'Mangosteen|Rambutan|Longan|Cherimoya/Custard apple|Soursop/Guanabana|Jabuticaba|Durian|Jackfruit|Breadfruit|Ackee|Tamarind|Medlar|Quince|Loquat|Persimmon/Sharon fruit|Feijoa|Jujube|Sapodilla|Mamey|Langsat|Horned melon/Kiwano|Physalis/Cape gooseberry|Cloudberry|Lingonberry|Sloe|Damson|Greengage|Mulberry|Elderberry|Boysenberry|Loganberry|Tayberry|Acerola|Miracle fruit|Buddhas hand/Buddha\'s hand|Pawpaw|Bilberry|Huckleberry|Salmonberry|Marula|Baobab|Noni',
    bedrock: 'Lychee/Litchi|Passion fruit|Guava|Papaya|Fig|Date|Pomegranate|Apricot|Nectarine|Plum|Cranberry|Blackcurrant|Redcurrant|Blackberry|Coconut|Kumquat|Star fruit/Carambola|Avocado|Tomato|Olive|Rhubarb|Clementine|Satsuma|Tangerine|Lime|Grapefruit|Gooseberry|Cantaloupe|Honeydew',
    clay: 'Mango|Pineapple|Kiwi/Kiwifruit|Peach|Pear|Cherry|Watermelon|Melon|Raspberry|Blueberry|Lemon|Dragon fruit/Pitaya',
    topsoil: 'Apple|Banana|Orange|Strawberry|Grape/Grapes',
  }),
  def('cocktail', 'food', 'Name a cocktail', ['cocktail'], {
    core: 'Corpse Reviver/Corpse Reviver No 2',
    magma: 'Sazerac|Last Word|Aviation|Paper Plane|Penicillin|Vieux Carre/Vieux Carré|Boulevardier|Clover Club|Bees Knees|Hanky Panky|Ramos Gin Fizz|Pisco Sour|Caipirinha|Gimlet|Sidecar|French 75|Brandy Alexander|Grasshopper|Rusty Nail|Godfather|Bramble|Hurricane|Zombie|Painkiller|Dark and Stormy|Jungle Bird|Singapore Sling|Sea Breeze|Bay Breeze|Harvey Wallbanger|Tom Collins|Gin Fizz|Salty Dog|Greyhound|Kir Royale|Americano|Sbagliato/Negroni Sbagliato|Hugo/Hugo Spritz|Michelada|Bloody Caesar/Caesar|Mint Julep|Stinger|Paloma|Mudslide|B-52/B52|Tommys Margarita/Tommy\'s Margarita|Hemingway Daiquiri|El Diablo|Bellini',
    bedrock: 'Manhattan|Whiskey Sour/Whisky Sour|Negroni|Aperol Spritz/Spritz|Pornstar Martini/Passion fruit martini|Blue Lagoon|Woo Woo|Amaretto Sour|Moscow Mule|Bloody Mary|Cuba Libre/Rum and Coke|Irish Coffee|White Russian|Black Russian|Pimms/Pimm\'s/Pimms Cup|Tequila Sunrise|Screwdriver|Mai Tai|Gin and Tonic/G and T|Mimosa|Bucks Fizz/Buck\'s Fizz',
    clay: 'Pina Colada/Piña Colada|Daiquiri/Strawberry Daiquiri|Cosmopolitan/Cosmo|Martini/Dry Martini|Old Fashioned|Long Island Iced Tea/Long Island|Espresso Martini|Sex on the Beach',
    topsoil: 'Mojito|Margarita',
  }),
  def('dessert', 'food', 'Name a dessert', ['dessert'], {
    core: 'Clootie dumpling/Clootie',
    magma: 'Clafoutis|Semifreddo|Zabaglione/Zabaione|Cassata|Gulab jamun|Kulfi|Halo-halo/Halo halo|Tres leches|Crema catalana|Knickerbocker glory|Syllabub|Posset|Junket|Blancmange|Charlotte russe/Charlotte|Baked Alaska|Bombe|Floating island/Ile flottante|Tarte Tatin|Paris-Brest/Paris Brest|Mille-feuille/Mille feuille/Vanilla slice|Croquembouche|Kouign-amann|Dutch baby|Cobbler|Bread and butter pudding|Queen of puddings|Jam roly-poly/Roly poly|Gypsy tart|Manchester tart|Cranachan|Malva pudding|Lamington|Eve\'s pudding/Eves pudding|Summer pudding|Figgy pudding|Shoofly pie|Kheer|Rasmalai|Mochi ice cream|Bingsu|Basbousa|Knafeh/Kunafa',
    bedrock: 'Pavlova|Eton mess|Banoffee pie/Banoffee|Panna cotta|Creme brulee/Crème brûlée|Profiteroles|Eclair/Éclair|Baklava|Cannoli|Churros|Mochi|Sorbet|Spotted dick|Bakewell tart|Treacle tart|Sticky toffee pudding|Key lime pie|Lemon meringue pie|Black Forest gateau/Black Forest cake|Flan|Creme caramel|Rice pudding|Jelly/Jello|Custard|Fondue|Apple strudel/Strudel|Gelato|Sundae|Victoria sponge|Carrot cake|Red velvet|Pecan pie|Pumpkin pie|Christmas pudding|Arctic roll|Angel Delight|Rocky road|Fudge|Meringue|Bread pudding',
    clay: 'Brownie/Brownies|Cheesecake|Tiramisu|Trifle|Crumble/Apple crumble|Apple pie|Doughnut/Donut|Cookie/Cookies/Biscuit/Biscuits|Chocolate mousse/Mousse|Cupcake|Banana split|Milkshake|Pudding|Tart|Pie',
    topsoil: 'Ice cream|Cake/Chocolate cake',
  }),
  def('sauce', 'food', 'Name a sauce', ['sauce'], {
    core: 'Soubise',
    magma: 'Romesco|Gribiche|Ravigote|Sauce Robert/Robert|Bordelaise|Espagnole|Veloute/Velouté|Mornay|Beurre blanc|Remoulade/Rémoulade|Chimichurri|Salsa verde|Mole|Ponzu|Nuoc cham|XO|Gochujang|Harissa|Zhoug|Toum|Tahini|Tkemali|Ajvar|Muhammara|Piri piri/Peri peri|Mojo|Agrodolce|Bagna cauda|Puttanesca|Amatriciana|Cumberland|Chasseur|Marie Rose|Nam pla|Chermoula|Sofrito|Pico de gallo|Enchilada|Katsu|Tonkatsu|Gentleman\'s relish',
    bedrock: 'Hollandaise|Bearnaise/Béarnaise|Arrabbiata/Arrabiata|Alfredo|Carbonara|Bolognese/Bolognaise|Marinara|Hoisin|Teriyaki|Oyster|Fish|Sriracha|Tabasco|Satay/Peanut|Pesto|Tzatziki|Raita|Salsa|Guacamole|Aioli/Aïoli|Mint|Apple|Cranberry|Horseradish|Bread|Brown/HP|Worcestershire|Tartare/Tartar|Thousand Island|Ranch|Buffalo|Sweet chilli/Sweet chili|Sweet and sour|Black bean|Plum|Peppercorn/Pepper|Diane|Bechamel/Béchamel/White|Parsley|Caramel/Toffee|Chocolate|Custard|Honey mustard',
    clay: 'Soy/Soya|Gravy|Hot/Chilli/Chili|Curry|Cheese|Garlic|Mustard|Tomato/Pasta|Salad cream',
    topsoil: 'Ketchup/Tomato ketchup|Mayonnaise/Mayo|BBQ/Barbecue/Barbeque',
  }),

  // ---------------------------------------------------------------- nature
  def('catbreed', 'nature', 'Name a breed of cat', ['cat', 'breed'], {
    core: 'Khao Manee',
    magma: 'Turkish Van|Turkish Angora|Chartreux|Korat|Singapura|Havana Brown/Havana|Ocicat|LaPerm|Selkirk Rex|Cornish Rex|Devon Rex|Peterbald|Donskoy/Don Sphynx|Lykoi|Toyger|Nebelung|Somali|Balinese|Tonkinese|Burmilla|Chausie|Savannah|Egyptian Mau|Japanese Bobtail|Kurilian Bobtail|Manx|Cymric|Snowshoe|Ojos Azules|Pixie-bob/Pixiebob|American Curl|American Bobtail|Bombay|Sokoke|Australian Mist|Thai|Minuet|Munchkin|Highlander|Serengeti|Ragamuffin',
    bedrock: 'Norwegian Forest|Abyssinian|Scottish Fold|Siberian|Burmese|Birman|Russian Blue|British Shorthair|Exotic Shorthair/Exotic|Himalayan|Oriental/Oriental Shorthair|American Shorthair|Domestic shorthair|Domestic longhair|Calico|Tortoiseshell/Tortie|Tuxedo',
    clay: 'Bengal|Ragdoll|Maine Coon|Sphynx/Sphinx/Hairless',
    topsoil: 'Persian|Siamese|Tabby|Ginger|Moggy/Moggie',
  }),
  def('horse', 'nature', 'Name a breed of horse or pony', ['horse', 'pony', 'breed'], {
    core: 'Akhal-Teke/Akhal Teke',
    magma: 'Marwari|Haflinger|Lipizzaner/Lipizzan|Fjord/Norwegian Fjord|Knabstrupper|Lusitano|Trakehner|Hanoverian|Holsteiner|Percheron|Suffolk Punch/Suffolk|Dales|Fell|Eriskay|Exmoor|Dartmoor|New Forest|Highland|Connemara|Icelandic|Falabella|Przewalski/Przewalski\'s/Przewalskis|Brumby|Paso Fino|Criollo|Tennessee Walker/Tennessee Walking|Missouri Fox Trotter|Standardbred|Morgan|Mongolian|Kathiawari|Boulonnais|Ardennes|Comtois|Noriker|Kladruber|Waler|Cleveland Bay|Camargue|Barb|Hackney|Belgian/Brabant|Selle Francais/Selle Français|Gypsy Vanner/Gypsy cob/Irish cob|Mangalarga',
    bedrock: 'Friesian|Andalusian|Pinto|Paint|Welsh/Welsh pony/Welsh cob|Cob|Warmblood|Irish Draught|Irish Sport Horse|Shire|Mustang|Appaloosa|Palomino|Quarter horse/American Quarter',
    clay: 'Clydesdale|Shetland',
    topsoil: 'Thoroughbred|Arabian/Arab',
  }),
  def('fish', 'nature', 'Name a fish', ['fish'], {
    core: 'Sarcastic fringehead/Fringehead',
    magma: 'Coelacanth|Wobbegong|Oarfish|Sunfish/Mola/Mola mola|Blobfish|Frogfish|Hagfish|Lamprey|Gar|Bowfin|Arowana|Arapaima|Barramundi|Snakehead|Mudskipper|Lungfish|Wrasse|Blenny|Goby|Tilefish|Wahoo|Opah|John Dory|Gurnard|Pollock/Pollack|Coley/Saithe|Hake|Whiting|Ling|Turbot|Brill|Megrim|Dab|Flounder|Sprat|Pilchard|Bream|Zander|Chub|Dace|Roach|Rudd|Tench|Barbel|Grayling|Char/Arctic char|Paddlefish|Molly|Tetra/Neon tetra|Danio/Zebrafish|Discus|Oscar|Plec/Pleco|Loach|Anglerfish|Viperfish|Gulper eel|Moray/Moray eel|Remora|Triggerfish|Surgeonfish|Tang/Blue tang|Butterflyfish|Damselfish|Snook|Tarpon|Bonefish|Mullet|Garfish|Skate',
    bedrock: 'Lionfish|Stonefish|Grouper|Mahi-mahi/Mahi mahi/Dorado|Halibut|Perch|Sturgeon|Betta/Siamese fighting fish|Marlin|Barracuda|Seahorse|Koi|Pike|Herring|Anchovy|Sea bass/Bass|Plaice|Sole|Monkfish|Snapper|Stingray/Ray|Angelfish|Flying fish|Parrotfish|Guppy|Minnow|Tilapia',
    clay: 'Clownfish/Nemo|Trout|Haddock|Mackerel|Carp|Catfish|Pufferfish/Puffer/Blowfish|Swordfish|Piranha|Eel|Sardine',
    topsoil: 'Salmon|Cod|Tuna|Goldfish|Shark',
  }),
  def('mushroom', 'nature', 'Name a mushroom or fungus', ['mushroom', 'fungus', 'fungi'], {
    core: 'Devils fingers/Devil\'s fingers/Octopus stinkhorn',
    magma: 'Stinkhorn|Ink cap/Shaggy ink cap/Shaggy mane|Jelly ear/Wood ear|Turkey tail|Reishi|Cordyceps|Chaga|Honey fungus|Dryads saddle/Dryad\'s saddle|Hedgehog|King trumpet/King oyster|Black trumpet/Horn of plenty|Blewit|Parasol|Fairy ring/Fairy ring champignon|Amethyst deceiver|Saffron milk cap|Matsutake|Shimeji|Candlesnuff/Candle snuff|Witches butter|Bracket|Earthstar|Bleeding tooth|Indigo milk cap|Ergot|Destroying angel|Beefsteak|Cauliflower|Scarlet elf cup|Lobster|Velvet shank|Slippery jack|Panther cap|Sulphur tuft|Bird\'s nest/Birds nest|Bootlace',
    bedrock: 'Chanterelle/Girolle|Porcini/Cep/Penny bun/Boletus|Enoki|Cremini/Crimini|Morel|Puffball|Death cap|Field|Chicken of the woods|Lions mane/Lion\'s mane|Maitake/Hen of the woods|Liberty cap|Athlete\'s foot/Athletes foot|Penicillin/Penicillium',
    clay: 'Oyster|Truffle|Toadstool|Chestnut|Fly agaric/Amanita|Magic/Psilocybin/Shroom|Mould/Mold|Yeast',
    topsoil: 'Button/White/Common|Shiitake|Portobello/Portabella/Portabello',
  }),

  // ---------------------------------------------------------------- places
  def('europe', 'places', 'Name a country in Europe', [], {
    core: 'Moldova',
    magma: 'Liechtenstein|San Marino|Andorra|Monaco|Vatican City/Vatican/Holy See|Malta|Montenegro|North Macedonia/Macedonia|Kosovo|Bosnia and Herzegovina/Bosnia|Albania|Belarus|Slovenia|Slovakia|Latvia|Lithuania|Estonia|Luxembourg|Georgia|Armenia|Azerbaijan|Cyprus|Kazakhstan',
    bedrock: 'Serbia|Croatia|Bulgaria|Romania|Hungary|Czech Republic/Czechia|Ukraine|Finland|Iceland|Denmark|Norway|Austria|Belgium|Poland|Switzerland|Turkey/Türkiye|Ireland/Republic of Ireland/Eire|Wales|Scotland|Northern Ireland',
    clay: 'Portugal|Greece|Netherlands/Holland|Sweden|Russia|England|United Kingdom/UK/Britain/Great Britain',
    topsoil: 'France|Germany|Spain|Italy',
  }),
  def('ukcity', 'places', 'Name a city in the UK', ['city'], {
    core: 'St Davids/St David\'s/Saint Davids',
    magma: 'Armagh|Bangor|Wells|Ely|Ripon|Lichfield|Truro|Chichester|Hereford|Worcester|Salisbury|Wakefield|Lancaster|Carlisle|Durham|Sunderland|Perth|Stirling|Inverness|Dundee|Lisburn|Newry|Derry/Londonderry|St Asaph|Wrexham|Chelmsford|Southend/Southend-on-Sea|Doncaster|Milton Keynes|Colchester|Preston|Gloucester|Winchester|St Albans|Peterborough|Lincoln|Wolverhampton|Salford|Dunfermline|Westminster',
    bedrock: 'Coventry|Leicester|Nottingham|Derby|Stoke/Stoke-on-Trent|Plymouth|Exeter|Portsmouth|Southampton|Brighton/Brighton and Hove|Oxford|Cambridge|Canterbury|Bath|York|Hull/Kingston upon Hull|Bradford|Sheffield|Newcastle/Newcastle upon Tyne|Aberdeen|Swansea|Newport|Norwich|Chester',
    clay: 'Liverpool|Leeds|Bristol|Glasgow|Edinburgh|Cardiff|Birmingham|Belfast',
    topsoil: 'London|Manchester',
  }),
  def('lake', 'places', 'Name a lake', ['lake', 'loch', 'lough'], {
    core: 'Natron',
    magma: 'Tanganyika|Malawi/Nyasa|Onega|Issyk-Kul/Issyk Kul|Balkhash|Toba|Inle|Tonle Sap|Turkana|Kivu|Nicaragua|Maracaibo|Athabasca|Lugano|Hallstatt|Annecy|Ohrid|Vanern/Vänern|Saimaa|Bala|Wakatipu|Crater|Mono|Retba|Hillier|Vostok|Volta|Kariba|Peyto|Moraine|Atitlan/Atitlán|Van|Sevan|Prespa|Iseo|Orta|Bracciano|Starnberg|Plitvice|Thirlmere|Buttermere|Wastwater|Grasmere|Rydal|Katrine|Tay|Awe|Morar|Erne|Corrib|Derg|Llyn Tegid',
    bedrock: 'Great Salt Lake/Great Salt|Caspian/Caspian Sea|Aral/Aral Sea|Constance/Bodensee|Lucerne|Maggiore|Bled|Balaton|Chad|Nasser|Placid|Champlain|Coniston|Ullswater|Derwentwater|Neagh|Louise|Taupo|Eyre|Okeechobee|Winnipeg|Great Bear|Great Slave|Ladoga',
    clay: 'Victoria|Erie|Huron|Ontario|Geneva/Leman/Léman|Como|Baikal|Titicaca|Tahoe|Garda|Lomond|Dead Sea',
    topsoil: 'Ness|Superior|Michigan|Windermere',
  }),
  def('volcano', 'places', 'Name a volcano', ['mount', 'mt', 'volcano'], {
    core: 'Ojos del Salado',
    magma: 'Nyiragongo|Erebus|Popocatepetl/Popocatépetl|Cotopaxi|Chimborazo|Pinatubo|Merapi|Tambora|Sakurajima|Taal|Mayon|Ruapehu|Tongariro/Ngauruhoe|Taranaki|Lassen|Shasta|Hood|Baker|Elbrus|Ararat|Stromboli|Hekla|Katla|Grimsvotn/Grímsvötn|Laki|Surtsey|Paricutin/Parícutin|Nevado del Ruiz|Soufriere Hills/Soufrière Hills/Soufriere|Pelee/Pelée|Hunga Tonga/Hunga Tonga-Hunga Haapai|Mauna Kea|Erta Ale|Ol Doinyo Lengai|Eldfell|Arthurs Seat/Arthur\'s Seat|Fuego|Villarrica|Galeras|Unzen|Aso|Kliuchevskoi/Klyuchevskaya Sopka|Bezymianny|Novarupta|Redoubt|Pavlof|Agung|Rinjani|Bromo|Kelud|Semeru|Mayon',
    bedrock: 'Kilimanjaro|Teide|Rainier|Eyjafjallajokull/Eyjafjallajökull|Fagradalsfjall|Santorini/Thera|Cumbre Vieja/La Palma|Vulcano|Pinatubo|Mount Doom',
    clay: 'St Helens/Saint Helens|Fuji/Fujiyama|Krakatoa/Krakatau|Yellowstone|Mauna Loa|Kilauea/Kīlauea',
    topsoil: 'Vesuvius|Etna',
  }),

  // --------------------------------------------------------------- culture
  def('greekgod', 'culture', 'Name a Greek god or goddess', ['god', 'goddess'], {
    core: 'Achlys',
    magma: 'Hecate|Nemesis|Eris|Tyche|Hebe|Iris|Eos|Selene|Helios|Nyx|Erebus|Chaos|Uranus/Ouranos|Rhea|Asclepius|Morpheus|Hypnos|Thanatos|Psyche|Tethys|Oceanus|Hyperion|Themis|Mnemosyne|Triton|Proteus|Nereus|Boreas|Zephyrus|Aeolus|Priapus|Plutus|Ananke|Leto|Dione|Metis|Hymen/Hymenaios|Deimos|Phobos|Enyo|Momus|Charon|Hestia|Persephone|Pan|Nike|Gaia/Gaea|Cronus/Kronos|Prometheus|Atlas|Eros',
    bedrock: 'Ares|Artemis|Hermes|Dionysus|Hephaestus|Demeter',
    clay: 'Athena/Athene|Poseidon|Hades|Aphrodite|Apollo|Hera',
    topsoil: 'Zeus',
  }),
  def('console', 'culture', 'Name a video game console', ['console'], {
    core: 'Pippin/Apple Bandai Pippin',
    magma: 'Virtual Boy|Vectrex|ColecoVision|Intellivision|Magnavox Odyssey/Odyssey|Neo Geo|TurboGrafx-16/TurboGrafx/PC Engine|3DO|Atari Jaguar/Jaguar|Atari Lynx/Lynx|Sega Saturn/Saturn|Sega CD/Mega CD|32X/Sega 32X|Game Gear|WonderSwan|N-Gage|Ouya|CD-i/Philips CD-i|Amiga CD32/CD32|Playdate|Analogue Pocket|Evercade|Game.com|Neo Geo Pocket|Atari 7800|Atari 5200|Channel F/Fairchild Channel F|Master System/Sega Master System|64DD|Pokemon Mini|Gizmondo|Zeebo|Game and Watch/Game & Watch|Nintendo DSi/DSi|PSP Go|Xbox One X|Xbox One S',
    bedrock: 'Dreamcast/Sega Dreamcast|Steam Deck|Game Boy Advance/GBA|Game Boy Color|GameCube|Wii U|PS Vita/PlayStation Vita/Vita|PSP/PlayStation Portable|3DS/Nintendo 3DS|Atari 2600/Atari|Mega Drive/Sega Mega Drive/Genesis/Sega Genesis|SNES/Super Nintendo|NES/Nintendo Entertainment System/Nintendo|N64/Nintendo 64|Xbox 360|PS1/PlayStation 1/PS One/PSX|PS2/PlayStation 2|PS3/PlayStation 3|Xbox One|Xbox Series X/Series X|Xbox Series S/Series S|Switch 2/Nintendo Switch 2',
    clay: 'Game Boy/Gameboy|Wii|Nintendo DS/DS|PS4/PlayStation 4|PS5/PlayStation 5',
    topsoil: 'PlayStation/PS|Xbox|Switch/Nintendo Switch',
  }),
  def('painter', 'culture', 'Name a famous painter', ['painter', 'artist'], {
    core: 'Hilma af Klint/Af Klint',
    magma: 'Artemisia Gentileschi/Gentileschi|Caspar David Friedrich/Friedrich|Egon Schiele/Schiele|Jan van Eyck/Van Eyck|Giotto|Tintoretto|Giorgione|Piero della Francesca|Fra Angelico|Mantegna|Velazquez/Velázquez|Zurbaran/Zurbarán|Chardin|Fragonard|Watteau|Ingres|Delacroix|Gericault/Géricault|Courbet|Corot|Pissarro|Sisley|Berthe Morisot/Morisot|Mary Cassatt/Cassatt|Caillebotte|De Chirico|De Kooning|Andrew Wyeth/Wyeth|Diego Rivera/Rivera|Francis Bacon/Bacon|Lucian Freud/Freud|Gainsborough|Joshua Reynolds/Reynolds|Stubbs|Hogarth|William Blake/Blake|Rossetti|Millais|Waterhouse|Hiroshige|Paula Rego/Rego|Bridget Riley/Riley|Yayoi Kusama/Kusama|Kerry James Marshall|Jenny Saville|Peter Doig|Gerhard Richter/Richter|Anselm Kiefer/Kiefer|Cy Twombly/Twombly|Agnes Martin|Helen Frankenthaler/Frankenthaler|Lee Krasner/Krasner|Tamara de Lempicka/Lempicka|Alphonse Mucha/Mucha|Paul Klee/Klee|Franz Marc|Kazimir Malevich/Malevich|Hans Holbein/Holbein|Albrecht Durer/Dürer/Durer|Pieter Bruegel/Bruegel/Brueghel|Hieronymus Bosch/Bosch|Henri Rousseau/Rousseau|Edward Hopper/Hopper|James McNeill Whistler/Whistler|Georgia O\'Keeffe/O\'Keeffe/Okeeffe|Hokusai|Seurat|Toulouse-Lautrec/Toulouse Lautrec|Modigliani|Chagall|Miro/Miró|L. S. Lowry/Lowry',
    bedrock: 'Gustav Klimt/Klimt|Caravaggio|Titian|El Greco|Edouard Manet/Édouard Manet/Manet|Edgar Degas/Degas|Paul Gauguin/Gauguin|Wassily Kandinsky/Kandinsky|Piet Mondrian/Mondrian|Rene Magritte/René Magritte/Magritte|Mark Rothko/Rothko|Jackson Pollock/Pollock|Jean-Michel Basquiat/Basquiat|David Hockney/Hockney|J. M. W. Turner/JMW Turner/Turner|John Constable/Constable|Francisco Goya/Goya|Peter Paul Rubens/Rubens|Edvard Munch/Munch|Roy Lichtenstein/Lichtenstein',
    clay: 'Michelangelo|Rembrandt|Salvador Dali/Salvador Dalí/Dali|Frida Kahlo/Kahlo|Andy Warhol/Warhol|Raphael|Banksy|Bob Ross|Johannes Vermeer/Vermeer|Henri Matisse/Matisse|Pierre-Auguste Renoir/Renoir|Paul Cezanne/Paul Cézanne/Cezanne|Sandro Botticelli/Botticelli',
    topsoil: 'Leonardo da Vinci/Da Vinci/Leonardo|Pablo Picasso/Picasso|Vincent van Gogh/Van Gogh|Claude Monet/Monet',
  }),
  def('harrypotter', 'culture', 'Name a Harry Potter character', [], {
    core: 'Mundungus Fletcher/Mundungus',
    magma: 'Kingsley Shacklebolt/Kingsley/Shacklebolt|Nymphadora Tonks/Tonks|Aberforth Dumbledore/Aberforth|Viktor Krum/Krum|Cho Chang/Cho|Lavender Brown/Lavender|Seamus Finnigan/Seamus|Dean Thomas|Oliver Wood|Percy Weasley/Percy|Bill Weasley|Charlie Weasley|Fleur Delacour/Fleur|Gregory Goyle/Goyle|Vincent Crabbe/Crabbe|Pansy Parkinson/Pansy|Cormac McLaggen|Romilda Vane|Colin Creevey|Ernie Macmillan|Justin Finch-Fletchley|Hannah Abbott|Susan Bones|Parvati Patil/Parvati|Padma Patil/Padma|Marcus Flint|Lee Jordan|Katie Bell|Angelina Johnson|Kreacher|Winky|Griphook|Fenrir Greyback/Greyback|Barty Crouch/Barty Crouch Jr|Ludo Bagman|Rufus Scrimgeour/Scrimgeour|Cornelius Fudge/Fudge|Horace Slughorn/Slughorn|Sybill Trelawney/Trelawney|Professor Sprout/Pomona Sprout/Sprout|Filius Flitwick/Flitwick|Madam Hooch/Hooch|Madam Pomfrey/Pomfrey|Mrs Norris|Firenze|Aragog|Fawkes|Buckbeak|Crookshanks|Scabbers|Nearly Headless Nick|Peeves|Bloody Baron|Xenophilius Lovegood|Madame Maxime/Olympe Maxime|Igor Karkaroff/Karkaroff|Arabella Figg/Mrs Figg|Aunt Marge/Marge Dursley|Narcissa Malfoy/Narcissa|Regulus Black/Regulus|Andromeda Tonks|Teddy Lupin|Scorpius Malfoy|Godric Gryffindor|Salazar Slytherin|Helga Hufflepuff|Rowena Ravenclaw|Nicolas Flamel/Flamel|Nagini|Norbert|Fluffy|Grawp|Gellert Grindelwald/Grindelwald|Bathilda Bagshot|Gilderoy Lockhart/Lockhart|Quirinus Quirrell/Quirrell',
    bedrock: 'Lucius Malfoy/Lucius|Bellatrix Lestrange/Bellatrix|Sirius Black/Sirius|Remus Lupin/Lupin/Remus|Peter Pettigrew/Wormtail/Pettigrew|Cedric Diggory/Cedric|Arthur Weasley/Mr Weasley|Molly Weasley/Mrs Weasley|Argus Filch/Filch|Moaning Myrtle/Myrtle|Rita Skeeter|Aunt Petunia/Petunia Dursley/Petunia|Uncle Vernon/Vernon Dursley/Vernon|Dudley Dursley/Dudley|James Potter|Lily Potter|Ollivander|Hedwig|Fred Weasley/Fred|George Weasley/George|Mad-Eye Moody/Mad Eye Moody/Moody',
    clay: 'Draco Malfoy/Draco/Malfoy|Severus Snape/Snape|Rubeus Hagrid/Hagrid|Albus Dumbledore/Dumbledore|Voldemort/Lord Voldemort/Tom Riddle/He Who Must Not Be Named|Dobby|Neville Longbottom/Neville|Luna Lovegood/Luna|Ginny Weasley/Ginny|Minerva McGonagall/McGonagall|Dolores Umbridge/Umbridge',
    topsoil: 'Harry Potter/Harry|Hermione Granger/Hermione|Ron Weasley/Ron',
  }),

  // --------------------------------------------------------------- science
  def('constellation', 'science', 'Name a constellation', ['constellation'], {
    core: 'Microscopium',
    magma: 'Antlia|Caelum|Circinus|Horologium|Mensa|Norma|Octans|Pictor|Reticulum|Sculptor|Telescopium|Volans|Chamaeleon|Apus|Pavo|Tucana|Indus|Grus|Phoenix|Dorado|Hydrus|Fornax|Lepus|Columba|Puppis|Vela|Carina|Pyxis|Sextans|Crater|Corvus|Lupus|Ara|Triangulum Australe|Corona Australis|Sagitta|Vulpecula|Delphinus|Equuleus|Lacerta|Camelopardalis|Lynx|Leo Minor|Canes Venatici|Coma Berenices|Monoceros|Triangulum|Serpens|Musca|Eridanus|Cetus|Corona Borealis|Piscis Austrinus|Argo Navis',
    bedrock: 'Ophiuchus|Draco|Hercules|Cygnus|Southern Cross/Crux|Perseus|Andromeda|Pegasus|Canis Major|Ursa Minor/Little Dipper/Little Bear|Lyra|Aquila|Centaurus|Hydra|Auriga|Bootes/Boötes|Cepheus|Canis Minor',
    clay: 'Leo|Scorpius/Scorpio|Cassiopeia|Gemini|Taurus|Aries|Virgo|Libra|Cancer|Pisces|Aquarius|Sagittarius|Capricornus/Capricorn',
    topsoil: 'Orion|Ursa Major/Big Dipper/Plough/The Plough/Great Bear',
  }),
  def('organ', 'science', 'Name an organ in the human body', ['organ', 'gland'], {
    core: 'Vomeronasal/Vomeronasal organ/Jacobsons organ/Jacobson\'s organ',
    magma: 'Thymus|Pineal|Pituitary|Hypothalamus|Adrenal/Adrenals|Parathyroid|Islets of Langerhans|Interstitium|Mesentery|Omentum|Duodenum|Jejunum|Ileum|Caecum/Cecum|Pharynx|Epiglottis|Urethra|Ureter|Seminal vesicle|Epididymis|Cochlea|Retina|Cornea|Tonsils/Tonsil|Adenoids|Uvula|Placenta|Cervix|Fallopian tube/Fallopian tubes|Lymph node/Lymph nodes|Bone marrow/Marrow|Hippocampus|Cerebellum|Amygdala|Medulla|Salivary/Salivary glands|Sweat glands|Spinal cord|Nerves',
    bedrock: 'Spleen|Gallbladder/Gall bladder|Pancreas|Thyroid|Larynx/Voice box|Trachea/Windpipe|Oesophagus/Esophagus/Gullet|Prostate|Small intestine|Large intestine|Colon|Rectum|Uterus/Womb|Ovary/Ovaries|Testicles/Testes/Testicle/Testis|Tongue|Eye/Eyes|Ear/Ears|Nose|Teeth/Tooth|Bones/Skeleton|Muscles|Blood vessels|Arteries|Veins|Penis|Anus',
    clay: 'Stomach|Kidney/Kidneys|Liver|Intestines/Intestine/Gut/Bowel/Bowels|Skin|Bladder|Appendix',
    topsoil: 'Heart|Brain|Lungs/Lung',
  }),
  def('proglang', 'science', 'Name a programming language', ['language', 'programming', 'lang'], {
    core: 'Befunge',
    magma: 'Lisp/Common Lisp|Scheme|Racket|Clojure|OCaml|F#/F sharp|Erlang|Elixir|Prolog|Smalltalk|Ada|Delphi|Forth|APL|Julia|Nim|Zig|Crystal|Groovy|Elm|PureScript|Idris|Agda|Coq/Rocq|Lean|Solidity|VHDL|Verilog|Logo|Brainfuck|Malbolge|Whitespace|LOLCODE|Piet|Tcl|Awk|Sed|Haxe|CoffeeScript|Gleam|Mojo|Odin|Carbon|Hack|Raku|ALGOL|Simula|PL/I|Modula-2|Oberon|Eiffel|ABAP|RPG|Lua|Fortran|COBOL',
    bedrock: 'Haskell|Pascal|Dart|Scala|Scratch|BASIC|Visual Basic/VB/VBA/VB.NET|Assembly/Assembler/ASM|PowerShell|Perl|Objective-C/Objective C|R|MATLAB|Bash/Shell|Kotlin|Swift|Ruby|Go/Golang',
    clay: 'C|C#/C sharp/Csharp|Rust|TypeScript|PHP|SQL|HTML|CSS',
    topsoil: 'Python|JavaScript/JS|Java|C++/C plus plus/CPP',
  }),
  def('scientist', 'science', 'Name a famous scientist', ['scientist'], {
    core: 'Emmy Noether/Noether',
    magma: 'Lise Meitner/Meitner|Srinivasa Ramanujan/Ramanujan|Carl Linnaeus/Linnaeus|Gregor Mendel/Mendel|Antoine Lavoisier/Lavoisier|Dmitri Mendeleev/Mendeleev|James Clerk Maxwell/Maxwell|Niels Bohr/Bohr|Werner Heisenberg/Heisenberg|Erwin Schrodinger/Erwin Schrödinger/Schrodinger/Schrödinger|Paul Dirac/Dirac|Richard Feynman/Feynman|Enrico Fermi/Fermi|Max Planck/Planck|Ernest Rutherford/Rutherford|J. J. Thomson/JJ Thomson|Robert Hooke/Hooke|Robert Boyle/Boyle|Tycho Brahe/Brahe|Johannes Kepler/Kepler|Alfred Russel Wallace|Edward Jenner/Jenner|Joseph Lister/Lister|Dorothy Hodgkin/Hodgkin|Barbara McClintock/McClintock|Rachel Carson|Edwin Hubble/Hubble|Vera Rubin|Chien-Shiung Wu|Katherine Johnson|Grace Hopper|Alessandro Volta/Volta|Andre-Marie Ampere/André-Marie Ampère/Ampere|Georg Ohm/Ohm|Heinrich Hertz/Hertz|James Watt|Ibn al-Haytham/Alhazen|Al-Khwarizmi|Euclid|Hypatia|Leonhard Euler/Euler|Carl Friedrich Gauss/Gauss|Pierre-Simon Laplace/Laplace|John Dalton/Dalton|Humphry Davy|Fritz Haber/Haber|Linus Pauling/Pauling|Francis Crick/Crick|James Watson|Peter Higgs/Higgs|Tim Berners-Lee/Berners-Lee|Alexander von Humboldt/Humboldt|Mary Anning/Anning|Caroline Herschel|William Herschel|Robert Koch|Paul Ehrlich|Jocelyn Bell Burnell|Rosalind Franklin|Nicolaus Copernicus/Copernicus|Jane Goodall/Goodall|Michael Faraday/Faraday',
    bedrock: 'Ada Lovelace/Lovelace|Alan Turing/Turing|Robert Oppenheimer/J. Robert Oppenheimer/Oppenheimer|Louis Pasteur/Pasteur|Alexander Fleming/Fleming|Carl Sagan/Sagan|Archimedes|Pythagoras|Benjamin Franklin/Ben Franklin|Thomas Edison/Edison|Neil deGrasse Tyson/Neil deGrasse|Brian Cox|David Attenborough/Attenborough|Bill Nye|Aristotle|Leonardo da Vinci/Da Vinci',
    clay: 'Nikola Tesla/Tesla|Stephen Hawking/Hawking|Galileo/Galileo Galilei|Charles Darwin/Darwin|Marie Curie/Curie',
    topsoil: 'Albert Einstein/Einstein|Isaac Newton/Newton',
  }),

  // -------------------------------------------------------------- everyday
  def('carbrand', 'everyday', 'Name a car brand', ['car', 'cars', 'motors', 'motor'], {
    core: 'Spyker',
    magma: 'Koenigsegg|Pagani|Rimac|Morgan|TVR|Caterham|Noble|Ariel|Ginetta|Bristol|Alvis|Rover|Triumph|Austin|Morris|Hillman|Sunbeam|Talbot|Reliant|Trabant|Lada|Proton|Perodua|Tata|Mahindra|Geely|Chery|Great Wall|NIO|Polestar|Lucid|Rivian|Fisker|Saab|Holden|Daewoo|SsangYong/KGM|Lancia|Abarth|Cupra|Smart|Datsun|Isuzu|Daihatsu|Infiniti|Acura|Lincoln|Buick|Pontiac|Oldsmobile|Plymouth|DeLorean|Hummer|Scion|Saturn|Mercury|Studebaker|Packard|Hispano-Suiza|Opel|DS|Genesis|Lynk and Co/Lynk & Co|Xpeng|Zeekr|MG Rover|Wiesmann|Maybach|Hennessey|Vector|Saleen|Tucker|Duesenberg',
    bedrock: 'Bugatti|Lotus|MG|Dacia|BYD|Alfa Romeo|Maserati|Seat|Cadillac|Chrysler|Dodge|Jeep|Chevrolet/Chevy|Subaru|Mitsubishi|Suzuki|Mazda|Lexus|Skoda/Škoda|Citroen/Citroën|Peugeot|Renault|Fiat|Jaguar|Land Rover/Range Rover|Mini|Aston Martin|Bentley|Rolls-Royce/Rolls Royce|McLaren|Volvo',
    clay: 'Tesla|Kia|Hyundai|Nissan|Honda|Vauxhall|Audi|Mercedes/Mercedes-Benz/Benz|Volkswagen/VW|Porsche|Ferrari|Lamborghini',
    topsoil: 'Ford|Toyota|BMW',
  }),
  def('tool', 'everyday', 'Name a tool', ['tool'], {
    core: 'Spokeshave',
    magma: 'Adze|Awl|Bradawl|Froe|Drawknife|Bevel|Plumb bob/Plumb line|Scribe|Rasp|Burin|Gouge|Router|Planer|Jointer|Lathe|Bandsaw|Coping saw|Fretsaw|Tenon saw|Mitre saw/Miter saw|Rivet gun|Heat gun|Multimeter|Crimper|Wire strippers|Pipe wrench|Torque wrench|Mole grips/Vise grips/Locking pliers|Needle-nose pliers/Needle nose pliers|Tin snips|Bolt cutters|Float|Set square|T-square|Calipers|Micrometer|Feeler gauge|Stud finder|Caulking gun|Putty knife|Scraper|Tile cutter|Mattock|Pitchfork|Scythe|Sickle|Billhook|Machete|Loppers|Dibber|Wheelbarrow|Tongs|Bellows|Whetstone/Sharpening stone|Punch|Centre punch|Countersink|Hole saw|Auger|Brace|Gimlet|Pincers|Nail punch|Club hammer|Lump hammer|Claw hammer|Ball-peen hammer/Ball peen hammer|Glue gun|Oil can|Grease gun|Jack|Wrecking bar',
    bedrock: 'Jigsaw|Hacksaw|Angle grinder/Grinder|Crowbar/Pry bar|Sledgehammer|Mallet|Trowel|Spirit level/Level|Chisel|File|Sandpaper|Sander|Plane|Vice/Vise|Clamp|Anvil|Axe|Hatchet|Pickaxe/Pick|Rake|Spade|Shovel|Hoe|Shears|Secateurs|Stanley knife/Utility knife/Box cutter|Allen key/Hex key|Socket set/Socket|Soldering iron|Nail gun|Staple gun|Chainsaw|Circular saw|Tape measure/Measuring tape|Ladder|Torch|Scissors|Knife|Paintbrush/Brush|Roller|Stepladder',
    clay: 'Spanner/Wrench|Pliers|Drill|Saw',
    topsoil: 'Hammer|Screwdriver',
  }),
  def('furniture', 'everyday', 'Name a piece of furniture', [], {
    core: 'Escritoire',
    magma: 'Chiffonier|Credenza|Armoire|Tallboy|Highboy|Lowboy|Davenport|Secretaire/Secretary|Bureau|Hall tree|Hatstand/Hat stand|Coat stand|Settle|Pew|Divan|Daybed|Chesterfield|Wingback/Wingback chair|Windsor chair|Fainting couch|Loveseat/Love seat|Four-poster/Four poster bed|Canopy bed|Murphy bed|Trundle bed|Cot|Crib|Cradle|Commode|Washstand|Whatnot|Etagere/Étagère|Console table|Nest of tables/Nesting tables|Occasional table|Drop-leaf table|Gateleg table|Trestle table|Hutch|Welsh dresser|Dumbwaiter|Cheval mirror|Vanity|Dressing table|Blanket box/Chest|Hall table|Magazine rack|Room divider/Screen|Tea trolley/Trolley|Shoe rack|Bar stool|High chair|Sofa bed|Ottoman bed|Lazy Susan|Card table|Writing desk|Rolltop desk/Roll top desk|Display cabinet|China cabinet|Corner unit|TV stand/TV unit|Footrest|Throne|Hammock',
    bedrock: 'Ottoman|Pouffe/Pouf|Chaise longue/Chaise lounge|Futon|Recliner|Rocking chair|Bunk bed/Bunk beds|Sideboard|Settee|Footstool|Stool|Bean bag/Beanbag|Bedside table/Nightstand/Bedside cabinet|Cabinet|Cupboard|Dresser|Dining table|Bench|Office chair/Desk chair|Kitchen table|Side table|Mirror|Lamp|Rug',
    clay: 'Bed|Desk|Wardrobe|Bookcase/Bookshelf|Shelf/Shelves|Armchair|Coffee table|Chest of drawers/Drawers',
    topsoil: 'Chair|Table|Sofa/Couch',
  }),
  def('fabric', 'everyday', 'Name a fabric', ['fabric', 'cloth', 'material', 'textile'], {
    core: 'Barathea',
    magma: 'Bombazine|Brocade|Calico|Cambric|Chambray|Chenille|Crepe/Crêpe|Damask|Dimity|Gabardine|Georgette|Hessian/Burlap|Jacquard|Lawn|Madras|Muslin|Organza|Organdy|Percale|Poplin|Sateen|Seersucker|Shantung|Taffeta|Toile|Twill|Velour|Voile|Worsted|Moleskin|Oilcloth|Cheesecloth|Mohair|Alpaca|Angora|Bamboo|Hemp|Ramie|Jute|Sisal|Modal|Lyocell/Tencel|Gore-Tex/Goretex|Kevlar|Neoprene|Microfibre/Microfiber|Terry/Terry cloth/Towelling|Chintz|Crinoline|Batiste|Duck|Ticking|Herringbone|Houndstooth|Tartan/Plaid|Harris Tweed|Pashmina|Vicuna/Vicuña|Cashmere|Merino',
    bedrock: 'Chiffon|Gingham|Tulle|Tweed|Rayon|Viscose|Spandex/Lycra/Elastane|Corduroy|Flannel|Felt|Canvas|Lace|Acrylic|Mesh|Jersey|Chino|Khaki|PVC|Latex|Vinyl|Faux fur/Fur',
    clay: 'Silk|Wool|Polyester|Leather|Suede|Fleece|Velvet|Satin|Linen|Nylon',
    topsoil: 'Cotton|Denim',
  }),
];

const join = (list?: string[]) => (list ?? []).join('|');

const CUSTOM: Prompt[] = CUSTOM_PROMPTS.map((c, i) =>
  def(`custom-${i}`, c.pack ?? 'custom', c.question, c.ignore ?? [], {
    core: c.core,
    magma: join(c.magma),
    bedrock: join(c.bedrock),
    clay: join(c.clay),
    topsoil: join(c.topsoil),
  }),
);

/**
 * Hand-written prompts only. The game plays `PROMPTS` from bank.ts, which adds
 * the answers generated from Wikidata (scripts/build-answers.ts).
 */
export const CURATED: Prompt[] = [...BUILT_IN, ...CUSTOM];

export const CATEGORIES = CUSTOM.some((p) => p.cat === 'custom')
  ? [...BASE_CATEGORIES, { id: 'custom' as Category, name: 'Your prompts', blurb: 'Prompts you added yourself.' }]
  : BASE_CATEGORIES;
