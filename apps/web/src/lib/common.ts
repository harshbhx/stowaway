// Common English names for species that appear in the demo and docs. The dataset has scientific names only;
// these are added by hand for readability and are never used by the model.
export const COMMON: Record<string, string> = {
  "Aedes albopictus": "Asian tiger mosquito",
  "Harmonia axyridis": "harlequin ladybird",
  "Cameraria ohridella": "horse-chestnut leaf miner",
  "Diabrotica virgifera virgifera": "western corn rootworm",
  "Bemisia tabaci": "silverleaf whitefly",
  "Phthorimaea absoluta": "tomato leafminer",
  "Columba livia": "rock dove",
  "Passer domesticus": "house sparrow",
  "Psittacula krameri": "rose-ringed parakeet",
  "Sceliphron curvatum": "Asian mud-dauber wasp",
  "Sceliphron caementarium": "black-and-yellow mud dauber",
  "Liriomyza huidobrensis": "pea leafminer",
  "Halyomorpha halys": "brown marmorated stink bug",
  "Vespa velutina": "Asian hornet",
  "Lantana camara": "lantana",
  "Parthenium hysterophorus": "parthenium weed",
  "Phenacoccus solenopsis": "cotton mealybug",
  "Rhynchophorus ferrugineus": "red palm weevil",
  "Dikerogammarus villosus": "killer shrimp",
  "Cyprinus carpio": "common carp",
  "Oreochromis niloticus": "Nile tilapia",
  "Penaeus vannamei": "whiteleg shrimp",
  "Monomorium destructor": "destructor ant",
  "Frankliniella occidentalis": "western flower thrips",
  "Thrips palmi": "melon thrips",
  "Corythucha ciliata": "sycamore lace bug",
  "Linepithema humile": "Argentine ant",
  "Solenopsis invicta": "red imported fire ant",
};

export const common = (name: string) => COMMON[name];
