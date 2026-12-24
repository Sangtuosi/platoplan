import { normalize } from './allergens';

export type ExpiryStatus = 'fresh' | 'soon' | 'urgent';
export interface Expirable { expiryStatus: ExpiryStatus; expiresOn?: string; expiresEstimated?: boolean; }

// Días orientativos en la nevera desde la compra, tirando a la baja. Gana la primera coincidencia; null = dura meses.
const SHELF_LIFE: [RegExp, number | null][] = [
  [/congelad|en conserva|\blatas? de|\ben lata\b|deshidratad|en polvo|\bseco\b|\bsecos\b|\bsecas\b|tostad/, null],
  [/carne.*molida|(ternera|cerdo|pollo|pavo) molid/, 1],
  [/molid[oa]s?\b/, null],
  [/carne picada|picada|hamburguesa|albondiga|casqueria|higado/, 1],
  [/pescado|merluza|salmon(?! ahumado)|dorada|lubina|boqueron|sardina|bacalao fresco|gamba|langostino|marisco|mejillon|almeja|calamar|sepia|pulpo/, 1],
  [/ahumad|jamon|pavo cocido|fiambre|embutido|chorizo|salchichon|bacon|beicon/, 5],
  [/pollo|pavo|conejo/, 2],
  [/ternera|cerdo|cordero|lomo|filete|chuleta|costilla|salchicha/, 2],
  [/lechuga|rucula|canonigo|espinaca|germinado|ensalada|albahaca|cilantro|perejil|hierbabuena/, 3],
  [/fresa|frambuesa|arandano|mora\b|cereza|higo/, 3],
  [/champinon|seta|esparrago|brocoli|judias? verde|guisante|maiz fresco|aguacate|platano/, 4],
  [/tomate frito|salsa/, 5],
  [/tomate|pepino|calabacin|berenjena|pimiento|coliflor|puerro|apio|uva|melocoton|pera|kiwi|mango/, 6],
  [/zanahoria|repollo|col\b|remolacha|limon|naranja|mandarina|manzana|lima\b/, 14],
  [/patata|cebolla|ajo\b|ajos\b|calabaza|boniato/, 21],
  [/leche (de|en) |bebida de/, 5],
  [/leche|nata/, 4],
  [/yogur|kefir|cuajada/, 10],
  [/queso (fresco|de burgos)|mozzarella|ricotta|requeson/, 4],
  [/queso|mantequilla|margarina/, 20],
  [/huevo/, 14],
  [/tofu|tempeh/, 5],
  [/\bpan\b|bolleria/, 3],
];
const BY_CATEGORY: Record<string, number | null> = { veg: 5, protein: 2, dairy: 5, pantry: null };

const toISO = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const estimateExpiry = (name: string, category: string, now = new Date()): { expiresOn?: string; expiresEstimated?: boolean } => {
  const text = normalize(name);
  const match = SHELF_LIFE.find(([words]) => words.test(text));
  const days = match ? match[1] : BY_CATEGORY[category] ?? null;
  if (days === null) return {};
  return { expiresOn: toISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days)), expiresEstimated: true };
};

export const daysLeft = (expiresOn: string, now = new Date()): number => {
  const [y, m, d] = expiresOn.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
};

export const isExpired = (food: { expiresOn?: string }, now = new Date()) => !!food.expiresOn && daysLeft(food.expiresOn, now) < 0;

/** Si hay fecha, el estado sale de ella; si no, se respeta el que puso el usuario a mano. */
export const withCurrentStatus = <T extends Expirable>(food: T, now = new Date()): T => {
  if (!food.expiresOn) return food;
  const left = daysLeft(food.expiresOn, now);
  const expiryStatus: ExpiryStatus = left <= 1 ? 'urgent' : left <= 3 ? 'soon' : 'fresh';
  return food.expiryStatus === expiryStatus ? food : { ...food, expiryStatus };
};

export const expiryLabel = (food: Expirable, now = new Date()): string => {
  if (!food.expiresOn) return food.expiryStatus === 'urgent' ? '¡Sálvame! 🆘' : food.expiryStatus === 'soon' ? 'Prontito ⏰' : 'Sin fecha';
  const left = daysLeft(food.expiresOn, now);
  const text = left < -1 ? `Pasó hace ${-left} días` : left === -1 ? 'Pasó ayer' : left === 0 ? 'Caduca hoy' : left === 1 ? 'Caduca mañana' : `Quedan ${left} días`;
  return food.expiresEstimated ? `${text} (aprox.)` : text;
};
