// Comprueba los ingredientes que propone la IA contra las alergias y la dieta.
// Es una red de seguridad por palabras: reduce errores, pero no garantiza que un plato sea apto.

interface RecipeLike { title?: unknown; ingredients?: unknown; steps?: unknown; }
interface PlanLike { lunch?: RecipeLike; lunch_alt?: RecipeLike; dinner?: RecipeLike; dinner_alt?: RecipeLike; days?: { lunch?: RecipeLike; dinner?: RecipeLike }[]; shopping_list?: unknown; }
interface Rule { name: string; words: string[]; safe?: RegExp; } // safe: expresiones que no cuentan como ese alimento

const PLANT_BASED = /\b(vegan[oa]s?|vegetal(es)?|vegetarian[oa]s?)\b/;

const BEEF = ['ternera', 'vaca', 'vacuno', 'buey', 'entrecot', 'carne picada', 'carne de res'];
const PORK = ['cerdo', 'jamon', 'bacon', 'beicon', 'panceta', 'chorizo', 'tocino', 'salchichon', 'butifarra', 'morcilla', 'fuet', 'sobrasada'];
const FISH = ['pescado', 'salmon', 'atun', 'merluza', 'bacalao', 'dorada', 'lubina', 'sardina', 'anchoa', 'boqueron', 'caballa', 'trucha', 'rape', 'lenguado', 'bonito del norte', 'emperador', 'pez espada', 'panga', 'gulas', 'surimi', 'fumet'];
const SHELLFISH = ['marisco', 'gamba', 'langostino', 'camaron', 'cigala', 'bogavante', 'langosta', 'cangrejo', 'mejillon', 'almeja', 'berberecho', 'ostra', 'vieira', 'navajas', 'calamar', 'sepia', 'pulpo', 'chipiron', 'surimi', 'percebe', 'necora', 'zamburina', 'buey de mar'];
const DAIRY = ['leche', 'queso', 'quesito', 'nata', 'yogur', 'mantequilla', 'mozzarella', 'parmesano', 'ricotta', 'requeson', 'feta', 'kefir', 'cuajada', 'bechamel', 'mascarpone', 'cheddar', 'burrata', 'manchego', 'gorgonzola', 'suero de leche'];
const EGG = ['huevo', 'clara', 'mayonesa', 'merengue'];
const SAFE_DAIRY = /\b(leche|bebida|yogur|nata|crema) (de )?(coco|almendras?|soja|avena|arroz|avellanas?)\b|\b(mantequilla|manteca) de (cacahuete|almendras?|cacao|anacardos?)\b/g;
const SAFE_BEEF = /\bbuey de mar\b|\bcarne picada de (pollo|pavo|cerdo|soja)\b/g;
const SAFE_PORK = /\bjamon (cocido )?de (pavo|pollo|pato)\b/g;

const RULES: { key: RegExp; words: string[]; safe?: RegExp; marker?: RegExp }[] = [
  { key: /gluten|trigo|celia/, marker: /\bsin gluten\b/, safe: /\btrigo sarraceno\b|\bharina de (maiz|arroz|garbanzos?|almendras?|coco|tapioca|yuca)\b|\b(pasta|fideos|tallarines|espaguetis|macarrones) de (arroz|maiz|lentejas?|garbanzos?|trigo sarraceno)\b|\bpasta de (tomate|curry|sesamo|miso|aceitunas?|anchoas?)\b/g,
    words: ['gluten', 'trigo', 'harina', 'pan', 'pasta', 'espagueti', 'macarron', 'fideo', 'tallarin', 'noqui', 'lasana', 'canelon', 'cuscus', 'bulgur', 'cebada', 'centeno', 'espelta', 'avena', 'semola', 'seitan', 'panko', 'hojaldre', 'masa de pizza', 'galleta', 'picatoste', 'cerveza', 'salsa de soja'] },
  { key: /^queso de cabra$/, words: ['queso de cabra', 'rulo de cabra'] },
  { key: /lactosa/, marker: /\bsin lactosa\b|\bvegan[oa]s?\b/, safe: SAFE_DAIRY, words: DAIRY },
  { key: /lacteo|leche|aplv|caseina/, marker: PLANT_BASED, safe: SAFE_DAIRY, words: DAIRY },
  { key: /huevo/, marker: PLANT_BASED, words: EGG },
  { key: /marisco|crustaceo|molusco/, words: SHELLFISH },
  { key: /pescado/, words: FISH },
  { key: /frutos? secos?|nuez|nueces/, safe: /\bnuez moscada\b/g, words: ['frutos secos', 'nuez', 'nueces', 'almendra', 'avellana', 'pistacho', 'anacardo', 'pinon', 'macadamia', 'pecana', 'praline', 'cacahuete', 'mazapan', 'turron'] },
  { key: /cacahuete|^mani(es)?$/, words: ['cacahuete', 'cacahuate', 'mani', 'frutos secos'] },
  { key: /soja/, words: ['soja', 'tofu', 'tempeh', 'miso', 'edamame', 'tamari', 'teriyaki'] },
  { key: /sesamo/, words: ['sesamo', 'tahini', 'tahin', 'ajonjoli', 'hummus'] },
  { key: /ternera/, safe: SAFE_BEEF, words: BEEF },
  { key: /cerdo/, safe: SAFE_PORK, words: PORK },
  { key: /champinon|setas?/, words: ['champinon', 'seta', 'boletus', 'portobello', 'shiitake', 'niscalo'] },
  { key: /pimiento/, words: ['pimiento', 'piquillo', 'pimenton'] },
  { key: /picante/, marker: /\bsin picante\b/, words: ['picante', 'guindilla', 'chile', 'cayena', 'jalapeno', 'tabasco', 'sriracha', 'harissa'] },
];

export const normalize = (value: unknown): string =>
  (typeof value === 'string' ? value : JSON.stringify(value ?? '')).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const hasWord = (text: string, word: string) => new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|es)?\\b`).test(text);
const singular = (word: string) => word.replace(/(?<=[lnrdz])es$|(?<=[aeiou])s$/, '');

type Check = Rule & { marker?: RegExp };

const checksFor = (allergies: string[], diet: string): Check[] => {
  const checks: Check[] = allergies.map(name => {
    const key = normalize(name).trim();
    const rule = RULES.find(r => r.key.test(key));
    return rule ? { name, words: rule.words, safe: rule.safe, marker: rule.marker } : { name, words: [key.split(/\s+/).length > 1 ? key : singular(key)] };
  }).filter(c => c.words[0]);
  if (diet === 'Vegetariana' || diet === 'Vegana') {
    checks.push({ name: `carne o pescado (dieta ${diet.toLowerCase()})`, marker: PLANT_BASED, safe: /\bcarne de membrillo\b/g,
      words: ['carne', 'pollo', 'pavo', 'cordero', 'conejo', 'pato', ...BEEF, ...PORK, ...FISH, ...SHELLFISH] });
  }
  if (diet === 'Vegana') checks.push({ name: 'productos de origen animal (dieta vegana)', marker: PLANT_BASED, safe: SAFE_DAIRY, words: [...DAIRY, ...EGG, 'miel'] });
  return checks;
};

const asList = (value: unknown): string[] => (Array.isArray(value) ? value : value ? [value] : []).map(normalize);

const breaks = (text: string, check: Check) => {
  if (check.marker?.test(text)) return false;
  const clean = check.safe ? text.replace(check.safe, ' ') : text;
  return check.words.some(word => hasWord(clean, word));
};

/** Devuelve los nombres de las alergias o dietas que el menú no respeta. */
export const findForbidden = (plan: PlanLike, allergies: string[], diet: string): string[] => {
  const recipes = [plan.lunch, plan.lunch_alt, plan.dinner, plan.dinner_alt, ...(Array.isArray(plan.days) ? plan.days : []).flatMap(d => [d?.lunch, d?.dinner])].filter((r): r is RecipeLike => !!r);
  const shopping = asList(plan.shopping_list);
  return checksFor(allergies, diet).filter(check =>
    shopping.some(text => breaks(text, check)) ||
    recipes.some(recipe => {
      const ingredients = asList(recipe.ingredients);
      if (ingredients.some(text => breaks(text, check))) return true;
      // Si usa una versión apta ("pan sin gluten"), los pasos dirán solo "pan": no es un error.
      const usesSafeVersion = ingredients.some(text => check.marker?.test(text) || (check.safe && text.search(check.safe) >= 0));
      return !usesSafeVersion && [normalize(recipe.title ?? ''), ...asList(recipe.steps)].some(text => breaks(text, check));
    })
  ).map(check => check.name);
};

export const isForbiddenFood = (food: string, allergies: string[], diet: string) => findForbidden({ shopping_list: [food] }, allergies, diet);
