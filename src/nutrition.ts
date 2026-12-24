import { normalize } from './allergens';

// Datos por ración que calcula la IA. Son orientativos: aquí solo se comprueba que tengan sentido.
export interface Nutrition { protein: number; carbs: number; fat: number; fiber: number | null; sugar: number | null; saturated: number | null; salt: number | null; micros: { name: string; source: string }[]; }

export const NUTRITION_FORMAT = '"nutrition":{"protein_g":0,"carbs_g":0,"sugar_g":0,"fat_g":0,"saturated_fat_g":0,"fiber_g":0,"salt_g":0,"micronutrients":[{"name":"","source":""}]}';
export const NUTRITION_RULE = '"calories" y "nutrition" son SIEMPRE por persona (una ración), y deben cuadrar entre sí (4 kcal/g proteína e hidratos, 9 kcal/g grasa). "micronutrients": 2 a 4 vitaminas o minerales destacados y el ingrediente que los aporta, sin cifras. "health_benefit": un dato nutricional sencillo; NUNCA digas que un plato previene, trata o cura nada.';

const amount = (value: unknown, max: number): number | null => {
  const n = typeof value === 'number' ? value : typeof value === 'string' ? parseFloat(value.replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
};

export const readNutrition = (recipe: { calories?: unknown; nutrition?: any }): Nutrition | null => {
  const raw = recipe.nutrition;
  if (!raw || typeof raw !== 'object') return null;
  const protein = amount(raw.protein_g, 200), carbs = amount(raw.carbs_g, 400), fat = amount(raw.fat_g, 200);
  if (protein === null || carbs === null || fat === null) return null;
  const energy = 4 * protein + 4 * carbs + 9 * fat;
  const calories = Number(recipe.calories) || 0;
  // Si los gramos no cuadran con las calorías, algo está mal: mejor no enseñarlos
  if (energy < 20 || (calories > 0 && Math.abs(energy - calories) / calories > 0.3)) return null;
  const micros = (Array.isArray(raw.micronutrients) ? raw.micronutrients : [])
    .filter((m: any) => typeof m?.name === 'string' && m.name.trim()).slice(0, 4)
    .map((m: any) => ({ name: m.name.trim(), source: typeof m.source === 'string' ? m.source.trim() : '' }));
  const sugar = amount(raw.sugar_g, 400), saturated = amount(raw.saturated_fat_g, 200);
  return { protein, carbs, fat, fiber: amount(raw.fiber_g, 100), sugar: sugar !== null && sugar <= carbs ? sugar : null, saturated: saturated !== null && saturated <= fat ? saturated : null, salt: amount(raw.salt_g, 30), micros };
};

// Alimentos vegetales reconocibles. Cada uno cuenta una vez, aunque salga en varias recetas.
const PLANTS: Record<string, RegExp> = {
  Ajo: /\bajos?\b/, Cebolla: /cebolla|cebolleta|chalota/, Puerro: /puerro/, Tomate: /tomate/, Zanahoria: /zanahoria/, Pimiento: /pimientos?\b/, Calabacín: /calabacin/, Berenjena: /berenjena/, Calabaza: /calabaza/, Pepino: /pepino/,
  Lechuga: /lechuga|canonigo/, Espinaca: /espinaca/, Acelga: /acelga/, Rúcula: /rucula/, Kale: /\bkale\b/, Brócoli: /brocoli/, Coliflor: /coliflor/, Col: /\bcol\b|repollo|lombarda|chucrut|kimchi/, Alcachofa: /alcachofa/, Espárrago: /esparrago/, Apio: /\bapio\b/, Remolacha: /remolacha/, Setas: /champinon|\bsetas?\b|shiitake|portobello/,
  Patata: /patata/, Boniato: /boniato/, Guisantes: /guisante/, 'Judías verdes': /judias? verde/, Maíz: /\bmaiz\b/, Lentejas: /lenteja/, Garbanzos: /garbanzo|hummus/, Alubias: /alubia|judias? (blanca|pinta|roja|negra)|frijol/, Soja: /\bsoja\b|tofu|tempeh|edamame|miso/,
  Arroz: /\barroz\b/, Avena: /\bavena\b/, Quinoa: /quinoa/, Trigo: /\bpan\b|\bpasta\b|harina(?! de)|trigo|cuscus|bulgur|macarron|espagueti|fideos(?! de arroz)/, Centeno: /centeno/, Cebada: /cebada/,
  Almendras: /almendra/, Nueces: /\bnuez\b(?! moscada)|\bnueces\b/, Avellanas: /avellana/, Pistachos: /pistacho/, Anacardos: /anacardo/, Cacahuete: /cacahuete/, Sésamo: /sesamo|tahin/, Chía: /\bchia\b/, Lino: /\blino\b|linaza/, Pipas: /\bpipas?\b/,
  Limón: /limon/, Naranja: /naranja/, Manzana: /manzana/, Pera: /\bperas?\b/, Plátano: /platano|banana/, Aguacate: /aguacate/, Fresas: /fresa/, Arándanos: /arandano/, Kiwi: /kiwi/, Mango: /mango/, Piña: /\bpina\b/, Uva: /\buvas?\b|\bpasas\b/, Aceitunas: /aceituna/,
  Perejil: /perejil/, Cilantro: /cilantro/, Albahaca: /albahaca/, Romero: /romero/, Tomillo: /tomillo/, Orégano: /oregano/, Jengibre: /jengibre/, Cúrcuma: /curcuma/, Comino: /comino/, Pimentón: /pimenton/,
};
const PREBIOTIC = ['Ajo', 'Cebolla', 'Puerro', 'Alcachofa', 'Espárrago', 'Lentejas', 'Garbanzos', 'Alubias', 'Avena', 'Cebada', 'Plátano'];
const FERMENTED: Record<string, RegExp> = { Yogur: /yogur/, Kéfir: /kefir/, Chucrut: /chucrut/, Kimchi: /kimchi/, Miso: /\bmiso\b/, Kombucha: /kombucha/ };

const found = (foods: unknown[], list: Record<string, RegExp>) => {
  const texts = foods.map(normalize);
  return Object.keys(list).filter(name => texts.some(text => list[name].test(text)));
};
export const plantsIn = (foods: unknown[]) => found(foods, PLANTS);
export const prebioticsIn = (foods: unknown[]) => plantsIn(foods).filter(name => PREBIOTIC.includes(name));
export const fermentedIn = (foods: unknown[]) => found(foods, FERMENTED);

const LOG = 'platoplan_plants';
export const WEEKLY_PLANTS = 30;
type LogEntry = { day: number; plants: string[] };
const readLog = (now: number): LogEntry[] => {
  try {
    const log = JSON.parse(localStorage.getItem(LOG) || '[]');
    return Array.isArray(log) ? log.filter(e => Array.isArray(e?.plants) && now - e.day < 7 * 86400000) : [];
  } catch { return []; }
};
/** Plantas distintas de lo cocinado en los últimos 7 días. Solo se guarda en este dispositivo. */
export const plantsThisWeek = (now = Date.now()) => [...new Set(readLog(now).flatMap(e => e.plants))];
export const logPlants = (foods: unknown[], now = Date.now()) => localStorage.setItem(LOG, JSON.stringify([...readLog(now), { day: now, plants: plantsIn(foods) }]));
