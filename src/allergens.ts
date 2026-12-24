// Comprueba los ingredientes que propone la IA contra las alergias y la dieta.
// Es una red de seguridad por palabras: reduce errores, pero no garantiza que un plato sea apto.

interface RecipeLike { title?: unknown; ingredients?: unknown; steps?: unknown; to_buy?: unknown; }
type DayLike = { breakfast?: RecipeLike; lunch?: RecipeLike; dinner?: RecipeLike };
interface PlanLike extends DayLike { breakfast_alt?: RecipeLike; lunch_alt?: RecipeLike; dinner_alt?: RecipeLike; days?: DayLike[]; shopping_list?: unknown; batch_masterclass?: { step_by_step?: unknown }; }
interface Rule { name: string; words: string[]; safe?: RegExp; } // safe: expresiones que no cuentan como ese alimento

const PLANT_BASED = /\b(vegan[oa]s?|vegetal(es)?|vegetarian[oa]s?)\b/;

const BEEF = ['ternera', 'vaca', 'vacuno', 'buey', 'entrecot', 'carne picada', 'carne de res'];
const PORK = ['cerdo', 'jamon', 'bacon', 'beicon', 'panceta', 'chorizo', 'tocino', 'salchichon', 'butifarra', 'morcilla', 'fuet', 'sobrasada'];
const FISH = ['pescado', 'salmon', 'atun', 'merluza', 'bacalao', 'dorada', 'lubina', 'sardina', 'anchoa', 'boqueron', 'caballa', 'trucha', 'rape', 'lenguado', 'bonito del norte', 'emperador', 'pez espada', 'panga', 'gulas', 'surimi', 'fumet'];
const SHELLFISH = ['marisco', 'gamba', 'langostino', 'camaron', 'cigala', 'bogavante', 'langosta', 'cangrejo', 'mejillon', 'almeja', 'berberecho', 'ostra', 'vieira', 'navajas', 'calamar', 'sepia', 'pulpo', 'chipiron', 'surimi', 'percebe', 'necora', 'zamburina', 'buey de mar'];
const DAIRY = ['leche', 'queso', 'quesito', 'nata', 'yogur', 'mantequilla', 'mozzarella', 'parmesano', 'ricotta', 'requeson', 'feta', 'kefir', 'cuajada', 'bechamel', 'mascarpone', 'cheddar', 'burrata', 'manchego', 'gorgonzola', 'suero de leche'];
const EGG = ['huevo', 'clara', 'mayonesa', 'merengue'];
const PEANUT = ['cacahuete', 'cacahuate', 'mani', 'peanut', 'satay', 'mole'];
const PEANUT_KEY = /cacah|cacag|cacaue|cacaho|\bmani(es)?\b/;
const SAFE_DAIRY = /\b(leche|bebida|yogur|nata|crema) (de )?(coco|almendras?|soja|avena|arroz|avellanas?)\b|\b(mantequilla|manteca) de (cacahuete|almendras?|cacao|anacardos?)\b/g;
const SAFE_BEEF = /\bbuey de mar\b|\bcarne picada de (pollo|pavo|cerdo|soja)\b/g;
const SAFE_PORK = /\bjamon (cocido )?de (pavo|pollo|pato)\b/g;

const RULES: { key: RegExp; words: string[]; safe?: RegExp; marker?: RegExp }[] = [
  { key: /gluten|trigo|celia/, marker: /\bsin gluten\b/, safe: /\btrigo sarraceno\b|\bharina de (maiz|arroz|garbanzos?|almendras?|coco|tapioca|yuca)\b|\b(pasta|fideos|tallarines|espaguetis|macarrones) de (arroz|maiz|lentejas?|garbanzos?|trigo sarraceno)\b|\bpasta de (tomate|curry|sesamo|miso|aceitunas?|anchoas?)\b/g,
    words: ['gluten', 'trigo', 'harina', 'pan', 'pasta', 'espagueti', 'macarron', 'fideo', 'tallarin', 'noqui', 'lasana', 'canelon', 'cuscus', 'bulgur', 'cebada', 'centeno', 'espelta', 'avena', 'semola', 'seitan', 'panko', 'hojaldre', 'masa de pizza', 'galleta', 'picatoste', 'cruasan', 'croissant', 'brioche', 'bollo', 'bolleria', 'bizcocho', 'magdalena', 'gofre', 'granola', 'muesli', 'cereales', 'cerveza', 'salsa de soja'] },
  { key: /^queso de cabra$/, words: ['queso de cabra', 'rulo de cabra'] },
  { key: /lactosa/, marker: /\bsin lactosa\b|\bvegan[oa]s?\b/, safe: SAFE_DAIRY, words: DAIRY },
  { key: /lacteo|leche|aplv|caseina/, marker: PLANT_BASED, safe: SAFE_DAIRY, words: DAIRY },
  { key: /huevo/, marker: PLANT_BASED, words: EGG },
  { key: /marisco|crustaceo|molusco/, words: SHELLFISH },
  { key: /pescado/, words: FISH },
  { key: /frutos? secos?|frutos de cascara|nuez|nueces|almendra|avellana|pistacho|anacardo/, safe: /\bnuez moscada\b/g, words: ['frutos secos', 'nuez', 'nueces', 'almendra', 'avellana', 'pistacho', 'anacardo', 'pinon', 'macadamia', 'pecana', 'praline', 'mazapan', 'turron', 'pesto', 'gianduja', ...PEANUT] },
  { key: PEANUT_KEY, words: PEANUT },
  { key: /mostaza/, words: ['mostaza', 'dijon'] },
  { key: /altramu|lupino/, words: ['altramuz', 'altramuces', 'lupino'] },
  { key: /sulfito/, words: ['sulfito', 'vino', 'vinagre', 'orejones', 'sidra', 'mosto'] },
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

// "Sin cacahuete" o "que no contenga trazas de cacahuete" avisan de la alergia: no son un ingrediente.
const NEGATED = "\\b(sin|ni|libres? de|no (contiene|contienen|contenga|contengan|lleva|llevan|lleve|lleven))( trazas de)? ";

const foundWords = (text: string, check: Check): string[] => {
  if (check.marker?.test(text)) return [];
  const clean = check.safe ? text.replace(check.safe, ' ') : text;
  return check.words.filter(word => hasWord(clean.replace(new RegExp(`${NEGATED}${word}(s|es)?\\b`, 'g'), ' '), word));
};

/** Devuelve cada alergia o dieta que el menú no respeta, con los alimentos que lo provocan. `unwanted`: lo descartado solo para este menú, palabra por palabra. */
export const findConflicts = (plan: PlanLike, allergies: string[], diet: string, unwanted: string[] = []): { name: string; foods: string[] }[] => {
  const recipes = [plan.breakfast, plan.breakfast_alt, plan.lunch, plan.lunch_alt, plan.dinner, plan.dinner_alt, ...(Array.isArray(plan.days) ? plan.days : []).flatMap(d => [d?.breakfast, d?.lunch, d?.dinner])].filter((r): r is RecipeLike => !!r);
  const shopping = asList(plan.shopping_list);
  const session = plan.batch_masterclass?.step_by_step;
  if (session) recipes.push({ ingredients: recipes.flatMap(r => asList(r.ingredients)), steps: Array.isArray(session) ? session : [session] });
  const checks: Check[] = [...checksFor(allergies, diet), ...unwanted.map(food => normalize(food).trim()).filter(Boolean).map(food => ({ name: 'descartado hoy', words: [food.includes(' ') ? food : singular(food)] }))];
  return checks.map(check => {
    const texts = [...shopping];
    recipes.forEach(recipe => {
      const ingredients = asList(recipe.ingredients);
      texts.push(...ingredients, ...asList(recipe.to_buy));
      // Si usa una versión apta ("pan sin gluten"), los pasos dirán solo "pan": no es un error.
      const usesSafeVersion = ingredients.some(text => check.marker?.test(text) || (check.safe && text.search(check.safe) >= 0));
      if (!usesSafeVersion) texts.push(normalize(recipe.title ?? ''), ...asList(recipe.steps));
    });
    return { name: check.name, foods: [...new Set(texts.flatMap(text => foundWords(text, check)))] };
  }).filter(conflict => conflict.foods.length > 0);
};

/** Devuelve los nombres de las alergias o dietas que el menú no respeta. */
export const findForbidden = (plan: PlanLike, allergies: string[], diet: string): string[] => findConflicts(plan, allergies, diet).map(c => c.name);

// El cacahuete es una legumbre, no un fruto seco, pero muchas mezclas lo llevan: hay que preguntar.
export const mayHidePeanut = (food: string, allergies: string[]): boolean =>
  allergies.some(a => PEANUT_KEY.test(normalize(a))) && /\bfrutos secos\b/.test(normalize(food)) && !/\bsin cacahuetes?\b/.test(normalize(food));

export const isForbiddenFood = (food: string, allergies: string[], diet: string) => findForbidden({ shopping_list: [food] }, allergies, diet);

/** Los 14 alérgenos que la Unión Europea obliga a declarar (crustáceos y moluscos van juntos en "Marisco"). */
export const ALLERGENS = ['Gluten', 'Lácteos', 'Huevos', 'Cacahuete', 'Frutos secos', 'Pescado', 'Marisco', 'Soja', 'Sésamo', 'Mostaza', 'Apio', 'Altramuces', 'Sulfitos'];
const LABELLED_ALLERGY = /gluten|trigo|celia|lacteo|leche|lactosa|aplv|caseina|huevo|cacah|cacag|cacaue|cacaho|\bmani(es)?\b|frutos? secos?|frutos de cascara|nuez|nueces|almendra|avellana|pistacho|anacardo|pescado|marisco|crustaceo|molusco|soja|sesamo|mostaza|apio|altramu|lupino|sulfito/;

// Productos elaborados o a granel que a menudo comparten fábrica con alérgenos. No es una lista completa.
const CHECK_LABEL = ['pan', 'panecillo', 'picatoste', 'panko', 'tostada', 'biscote', 'tortilla de trigo', 'tortilla de maiz', 'fajita', 'harina', 'masa', 'hojaldre', 'empanadilla', 'pasta', 'galleta', 'bizcocho', 'bolleria', 'cruasan', 'croissant', 'brioche', 'bollo', 'magdalena', 'gofre', 'tortita', 'barrita',
  'especia', 'curry', 'comino', 'pimenton', 'curcuma', 'canela', 'pimienta', 'oregano', 'garam masala', 'ras el hanout', 'sazonador', 'ajo en polvo', 'cebolla en polvo', 'nuez moscada',
  'salsa', 'pesto', 'mayonesa', 'mostaza', 'ketchup', 'hummus', 'tahini', 'caldo', 'pastilla de caldo', 'sopa',
  'chocolate', 'cacao', 'cereal', 'muesli', 'granola', 'avena', 'semilla', 'chia', 'lino', 'linaza', 'pipas', 'sesamo', 'frutos secos', 'almendra', 'nuez', 'nueces', 'avellana', 'anacardo', 'pistacho', 'pinon', 'pasas', 'datil', 'crema de',
  'embutido', 'salchicha', 'chorizo', 'hamburguesa', 'albondiga', 'seitan', 'tofu', 'tempeh', 'rebozado', 'empanado', 'helado', 'yogur', 'turron', 'mazapan', 'margarina', 'aceite vegetal', 'aceite de semillas', 'proteina en polvo'];

export const labelledAllergies = (allergies: string[]) => allergies.filter(a => LABELLED_ALLERGY.test(normalize(a)));

/** Dice si conviene mirar la etiqueta de ese producto por posibles trazas. */
export const needsLabelCheck = (food: unknown, allergies: string[]): boolean => {
  if (labelledAllergies(allergies).length === 0) return false;
  const text = normalize(food);
  return CHECK_LABEL.some(word => hasWord(text, word));
};
