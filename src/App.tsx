import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createClient, type User as SupabaseUser } from '@supabase/supabase-js';
import posthog from 'posthog-js';
import OneSignal from 'react-onesignal';
import { 
  LayoutGrid, ChefHat, Plus, Trash2, 
  Sparkles, Clock, Flame, ArrowLeft, ShoppingBag, CheckCircle2, TrendingUp, 
  Save, Leaf, Scale, Check, BookOpen, 
  RefreshCw, ShoppingCart, CalendarDays, ListChecks, ChevronRight, 
  Utensils, PartyPopper, Star, Share2, Trash, Search, 
  ChevronLeft, ThermometerSnowflake, Settings2, X, Loader2, User, AlertCircle, Bell, Camera, Heart, XOctagon, Crown, Video, FileText, Bookmark
} from 'lucide-react';
import { APP_NAME, SUPPORT_EMAIL } from './brand';
import { NUTRITION_FORMAT, NUTRITION_RULE, WEEKLY_PLANTS, fermentedIn, logPlants, plantsIn, plantsThisWeek, prebioticsIn, readNutrition } from './nutrition';
import { estimateExpiry, expiryLabel, isExpired, withCurrentStatus, type ExpiryStatus } from './expiry';
import { ALLERGENS, findConflicts, findForbidden, isForbiddenFood, labelledAllergies, mayHidePeanut, needsLabelCheck } from './allergens';

// --- 1. CONFIGURACIÓN DE SERVIDORES Y PRODUCCIÓN ---
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || ''; 
const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY || '';
const ONESIGNAL_APP_ID = import.meta.env.VITE_ONESIGNAL_APP_ID || '';

// Hay que mirarlo antes de crear el cliente, que limpia la dirección
const CAME_FROM_RECOVERY = window.location.hash.includes('type=recovery');
const LINK_ERROR = (() => {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const query = new URLSearchParams(window.location.search);
  if (!hash.has('error') && !query.has('error')) return '';
  const code = hash.get('error_code') || query.get('error_code') || '';
  if (code === 'otp_expired') return "Ese enlace ha caducado o ya se usó. Pide otro. ✉️";
  return "No se ha podido entrar. Prueba otra vez o entra con tu correo. 🔑";
})();

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const startAnalytics = () => {
  if (POSTHOG_KEY) posthog.init(POSTHOG_KEY, {
    api_host: 'https://eu.i.posthog.com',
    capture_pageview: true,
    autocapture: true,
    mask_all_text: true, // los botones muestran alergias y dietas
    disable_session_recording: true,
  });
};
// Al volver de Google o de un correo, la dirección lleva la llave de la sesión.
// Las estadísticas guardan la dirección, así que esperan a que esté limpia.
if (window.location.hash.includes('access_token=')) {
  supabase.auth.getSession().finally(() => {
    window.history.replaceState(null, '', window.location.pathname);
    startAnalytics();
  });
} else startAnalytics();

let isOneSignalInitialized = false;
if (ONESIGNAL_APP_ID) {
  OneSignal.init({ appId: ONESIGNAL_APP_ID, allowLocalhostAsSecureOrigin: true }).then(() => {
    isOneSignalInitialized = true;
  }).catch(console.error);
}

// --- 2. ESTILOS ANIMADOS PREMIUM (NIVEL DIOS) ---
const CustomStyles = () => (
  <style dangerouslySetInnerHTML={{__html: `
    @keyframes wiggle { 0%, 100% { transform: rotate(-10deg) scale(1); } 50% { transform: rotate(10deg) scale(1.1); } }
    .animate-wiggle { animation: wiggle 1s ease-in-out infinite; }
    
    @keyframes float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
    .animate-float { animation: float 3s ease-in-out infinite; }
    
    @keyframes popIn { 0% { transform: scale(0.8); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
    .animate-pop-in { animation: popIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    
    @keyframes fadeSlide { 0% { opacity: 0; transform: translateY(20px); } 100% { opacity: 1; transform: translateY(0); } }
    .animate-fade-slide { animation: fadeSlide 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    
    @keyframes swipeLeft { 0% { transform: translateX(0) rotate(0deg); opacity: 1; } 100% { transform: translateX(-150%) rotate(-15deg); opacity: 0; } }
    .animate-swipe-left { animation: swipeLeft 0.5s forwards; }

    @keyframes swipeRight { 0% { transform: translateX(0) scale(1); opacity: 1; } 50% { transform: scale(1.05); } 100% { transform: translateX(150%) rotate(15deg); opacity: 0; } }
    .animate-swipe-right { animation: swipeRight 0.5s forwards; }

    @keyframes shimmer { 100% { transform: translateX(100%); } }
    .animate-shimmer { position: relative; overflow: hidden; }
    .animate-shimmer::after {
      content: ''; position: absolute; top: 0; right: 0; bottom: 0; left: 0;
      transform: translateX(-100%);
      background-image: linear-gradient(90deg, rgba(255,255,255,0) 0, rgba(255,255,255,0.4) 50%, rgba(255,255,255,0));
      animation: shimmer 2.5s infinite;
    }

    @keyframes pulseGlow { 0%, 100% { box-shadow: 0 0 0 0 rgba(20, 184, 166, 0.4); } 50% { box-shadow: 0 0 20px 10px rgba(20, 184, 166, 0); } }
    .animate-pulse-glow { animation: pulseGlow 2s infinite; }

    .progress-bar-stripes { background-image: linear-gradient(45deg, rgba(255,255,255,.2) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.2) 50%, rgba(255,255,255,.2) 75%, transparent 75%, transparent); background-size: 1rem 1rem; animation: progress-stripes 1s linear infinite; }
    @keyframes progress-stripes { from { background-position: 1rem 0; } to { background-position: 0 0; } }
    
    .no-scrollbar::-webkit-scrollbar { display: none; }
    .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
    
    .glass-nav { background: rgba(253, 251, 247, 0.96); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); }
    .glass-modal { background: rgba(253, 251, 247, 0.95); backdrop-filter: blur(24px); -webkit-backdrop-filter: blur(24px); }
  `}} />
);

// --- ALGORITMO VISUAL PARA EL RECETARIO ---
const getEmojiForRecipe = (title: string) => {
  const t = (title || "").toLowerCase();
  if (t.includes('tostada') || t.includes('tosta ')) return '🍞';
  if (t.includes('tortitas') || t.includes('crepe')) return '🥞';
  if (t.includes('avena') || t.includes('gachas') || t.includes('porridge') || t.includes('yogur') || t.includes('granola') || t.includes('muesli')) return '🥣';
  if (t.includes('pollo') || t.includes('pavo')) return '🍗';
  if (t.includes('ensalada') || t.includes('verdura') || t.includes('verde') || t.includes('calabacín') || t.includes('brócoli') || t.includes('espárrago')) return '🥗';
  if (t.includes('pasta') || t.includes('macarrones') || t.includes('espagueti') || t.includes('ñoquis')) return '🍝';
  if (t.includes('arroz') || t.includes('paella') || t.includes('risotto')) return '🥘';
  if (t.includes('pescado') || t.includes('salmón') || t.includes('atún') || t.includes('merluza') || t.includes('dorada') || t.includes('lubina') || t.includes('bacalao')) return '🐟';
  if (t.includes('huevo') || t.includes('tortilla') || t.includes('revuelto')) return '🍳';
  if (t.includes('sopa') || t.includes('crema') || t.includes('puré') || t.includes('caldo')) return '🥣';
  if (t.includes('carne') || t.includes('ternera') || t.includes('cerdo') || t.includes('hamburguesa') || t.includes('lomo')) return '🥩';
  if (t.includes('pizza') || t.includes('masa')) return '🍕';
  if (t.includes('taco') || t.includes('fajita') || t.includes('burrito')) return '🌮';
  if (t.includes('patata') || t.includes('frita') || t.includes('bravas')) return '🍟';
  if (t.includes('postre') || t.includes('dulce') || t.includes('tarta') || t.includes('bizcocho') || t.includes('batido')) return '🍰';
  if (t.includes('lentejas') || t.includes('garbanzos') || t.includes('alubias') || t.includes('frijoles') || t.includes('empedrado')) return '🍲';
  if (t.includes('alioli') || t.includes('ajo') || t.includes('salsa')) return '🧄';
  return '🍽️'; 
};

// 🚀 ESCUDO ANTI-CRASHES
const getSafeString = (val: any): string => {
  try {
    if (!val) return "";
    if (typeof val === 'string') return val;
    if (Array.isArray(val)) return val.map(getSafeString).join(', ');
    if (typeof val === 'object') {
      if (val.title && val.description) return `**${val.title}**: ${val.description}`;
      if (val.step && val.description) return `**${val.step}**: ${val.description}`;
      if (val.name && val.quantity) return `${val.quantity} ${val.name}`;
      if (val.name) return val.name;
      if (val.description) return val.description;
      if (val.instruction) return val.instruction;
      if (val.text) return val.text;
      return Object.values(val).map(v => typeof v === 'string' ? v : JSON.stringify(v)).join(' ');
    }
    return String(val);
  } catch (e) {
    return "Detalle mágico...";
  }
};

// --- 3. TIPOS E INTERFACES ESTRICTAS ---
type IngredientCat = 'veg' | 'protein' | 'dairy' | 'pantry';

interface Ingredient { id: string; name: string; quantity: string; expiryStatus: ExpiryStatus; expiresOn?: string; expiresEstimated?: boolean; category: IngredientCat; }
interface Recipe { id?: string; title: string; description: string; health_benefit?: string; time: string; calories: number; ingredients: any[]; steps: any[]; priceEstimate: number; wasteValue: number; date?: string; meal?: Meal; nutrition?: unknown; to_buy?: unknown; }
interface BatchMasterclass { intro: string; storage_tips: string[]; step_by_step: { phase: string; tasks: string[] }[]; }
type Meal = 'breakfast' | 'lunch' | 'dinner';
interface MealPlan extends Partial<Record<Meal | `${Meal}_alt`, Recipe>> { type: 'daily' | 'batch'; days?: ({ day: number } & Partial<Record<Meal, Recipe>>)[]; batch_masterclass?: BatchMasterclass; shopping_list?: string[]; askedDays?: number; extra?: Partial<Record<Meal, Recipe[]>>; request?: MenuRequest; bought?: string[]; } // extra: ideas pedidas después para una comida; bought: lo ya pasado a la lista
interface UserProfile { name: string; style: string; allergies: string[]; people: number; ages: string; robot: string; dietContext?: string; }
interface ShoppingItem { id: string; name: string; checked: boolean; }
interface MenuRequest { craving: string; skip: string[]; other: string; } // skip: ids de la nevera que hoy no se usan
interface BatchConfig { days: number; meals: Meal[]; }
type ViewState = 'auth' | 'onboarding' | 'dashboard' | 'pantry' | 'planner' | 'recipe-detail' | 'history' | 'shopping';

// --- 4. CONSTANTES DE DATOS ---
const MEALS: { id: Meal; name: string; plural: string; card: string; prompt: string }[] = [
  { id: 'breakfast', name: 'Desayuno', plural: 'Desayunos', card: 'Tu Desayuno', prompt: 'Desayuno' },
  { id: 'lunch', name: 'Comida', plural: 'Comidas', card: 'Tu Comida', prompt: 'Almuerzo (comida del mediodía)' },
  { id: 'dinner', name: 'Cena', plural: 'Cenas', card: 'Tu Cena', prompt: 'Cena' },
];
const FAVOURITE_BREAKFAST = 'tostada de pan de masa madre con aguacate, huevo pochado y semillas de chía, con zumo de naranja natural';

const DIET_OPTIONS = [
  { id: 'Clásica', desc: 'Sin restricciones' },
  { id: 'Baja en Carbos', desc: 'Pocos azúcares y harinas' },
  { id: 'Keto', desc: 'Grasas saludables, cero carbos' },
  { id: 'Vegetariana', desc: 'Sin carne ni pescado' },
  { id: 'Vegana', desc: '100% origen vegetal' },
  { id: 'Antiinflamatoria', desc: 'Para cuidar tu intestino' },
  { id: 'Dieta Médica/Nutricionista', desc: 'Sigue el PDF adjunto' }
];

const DISLIKES_OPTIONS = [
  'Aguacate', 'Ternera', 'Pimientos', 'Coliflor', 'Berenjena',
  'Queso de cabra', 'Champiñones', 'Cerdo', 'Salmón',
  'Atún', 'Cilantro', 'Picante'
];

const ROBOT_OPTIONS = [
  'Ninguno (A mano)', 'Robot tipo TM', 'Freidora de aire', 'Robot Multifunción', 'Olla lenta'
];

const LOADING_MESSAGES = [
  "Afilando los cuchillos virtuales... 🔪",
  "Consultando el libro secreto de la abuela... 📖",
  "Precalentando el horno a tope... 🔥",
  "Dándole un toque de amor a la receta... ❤️",
  "Preguntando a los ingredientes qué quieren ser de mayores... 🍅",
  "Haciendo magia con lo que tienes... ✨"
];

// --- 5. LÓGICA DE IA CON FALLBACK Y ANTOJOS Y LECTOR DE PDF ---

const FRIDGE_DAYS = 2; // Lo cocinado para más tarde se congela (criterio de consumer.es)
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : value ? [value] : [];
const EATING_OUT_PRICE = 15; // Euros por persona con los que se compara el ahorro
const BREAKFAST_OUT_PRICE = 5;
const MAX_FILE_BYTES = 3 * 1024 * 1024; // El servidor admite 4,5 MB y en base64 el archivo crece un tercio

const CHEF_ERRORS: Record<string, string> = {
  sesion: "Tu sesión ha caducado. Sal de tu cuenta y vuelve a entrar. 🔑",
  limite: "El Chef ha llegado a su límite de peticiones. Espera un rato y prueba otra vez. ⏳",
  falta_clave: "El Chef todavía no está conectado: falta la clave de Gemini en el servidor. 🔌",
  ocupado: "El servicio de inteligencia artificial de Google está saturado ahora mismo. No es cosa tuya: espera un minuto y prueba otra vez. ⏳",
  incompleto: "El Chef ha contestado con un menú a medias, dos veces. Prueba otra vez o pide menos días o comidas. 📝",
  no_disponible: "El Chef no responde ahora mismo. Prueba otra vez en un minuto. 🔌",
  sin_conexion: "No hay conexión con el Chef. Mira tu internet y prueba otra vez. 📶",
  clave_rechazada: "El Chef no puede entrar en la cocina: Google rechaza la clave de Gemini. 🔌",
};
const CHEF_ERROR_DEFAULT = "No se ha podido hacer el menú por un fallo de la app. Inténtalo de nuevo. 👨‍🍳";

class ChefError extends Error {
  code: string;
  detail: string;
  constructor(code: string, detail = '') { super(`Error del Chef (${code} ${detail})`); this.code = code; this.detail = detail; }
}

const askChef = async (prompt: string, options: { file?: { data: string; mimeType: string }; json?: boolean } = {}): Promise<string> => {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new ChefError('sesion');
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
    body: JSON.stringify({ prompt, ...options })
  }).catch(() => { throw new ChefError('sin_conexion'); });
  if (!response.ok) {
    const problem = await response.json().catch(() => null);
    throw new ChefError(problem?.code || 'no_disponible', problem?.detail || String(response.status));
  }
  return (await response.json()).text;
};

const parseChefJson = (text: string) => JSON.parse(text.replace(/```json/g, '').replace(/```/g, '').trim());

const hasMeals = (value: any): boolean => !!value && typeof value === 'object' && MEALS.some(m => value[m.id]);

// El Chef a veces envuelve el menú en una lista o en otro objeto: {"menu": {...}} o [{...}]
const unwrapPlan = (raw: any): MealPlan | null => {
  const isPlan = (value: any) => hasMeals(value) || (Array.isArray(value?.days) && value.days.some(hasMeals));
  if (Array.isArray(raw)) return raw.length === 1 && isPlan(raw[0]) ? raw[0] : raw.some(hasMeals) ? { type: 'batch', days: raw } as MealPlan : raw.find(isPlan) || null;
  if (isPlan(raw)) return raw;
  return Object.values(raw || {}).find(isPlan) as MealPlan || null;
};

const askForPlan = async (prompt: string): Promise<MealPlan> => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const plan = unwrapPlan(parseChefJson(await askChef(prompt, { json: true })));
    if (plan) return plan;
  }
  throw new ChefError('incompleto', 'recetas');
};

const readAsBase64 = (blob: Blob): Promise<string> => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve((reader.result as string).split(',')[1]);
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// Las fotos del móvil pesan demasiado para enviarlas enteras
const shrinkPhoto = async (file: File): Promise<Blob> => {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const small = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    return small || file;
  } catch (e) {
    return file;
  }
};

const scanDietPDF = async (file: File): Promise<string> => {
  try {
    const prompt = `Eres un nutricionista clínico experto. Analiza este informe de dieta personalizado en PDF. 
    Tu objetivo es extraer un resumen EXTREMADAMENTE DETALLADO de las comidas de la semana y las calorías diarias exactas. 
    Este resumen será usado por otro Chef IA para preparar un Batch Cooking perfecto. 
    Devuelve un texto claro que indique: Calorías objetivo, macronutrientes, y una lista de los platos principales de la dieta.`;
    return await askChef(prompt, { file: { data: await readAsBase64(file), mimeType: 'application/pdf' } });
  } catch (error) {
    console.error("Error escaneando PDF de la Dieta:", error);
    return "";
  }
};

const scanIngredientsFromImage = async (file: File): Promise<any[]> => {
  try {
    const prompt = `Eres una IA experta en nutrición. Extrae SOLO los ingredientes. Tradúcelos a ESPAÑOL ESTÁNDAR. Clasifícalos en "category": 'veg', 'protein', 'dairy', 'pantry'. Devuelve SOLO JSON: [ { "name": "Tomate", "category": "veg" } ]`;
    const photo = await shrinkPhoto(file);
    return parseChefJson(await askChef(prompt, { file: { data: await readAsBase64(photo), mimeType: photo.type }, json: true }));
  } catch (error) {
    console.error("Error escaneando imagen:", error);
    return [];
  }
};

const calculateSubstitute = async (originalIngredient: string, newIngredient: string, dietContext?: string): Promise<string> => {
  try {
    const context = dietContext ? `Ten en cuenta esta dieta del usuario: ${dietContext}` : '';
    return await askChef(`El usuario tiene una receta que pide: "${originalIngredient}". Quiere sustituirlo por: "${newIngredient}".
    ${context}
    Calcula qué cantidad de "${newIngredient}" necesita para acercarse lo máximo posible a los macronutrientes (sobre todo proteína y grasa) de "${originalIngredient}". Si hace falta compensar con otra cosa (ej: aceite), dilo.
    Responde en español, en dos o tres frases claras y amigables, sin formato. Ejemplo: "Necesitas unos 230g de pollo y 1 cucharada de aceite para igualar los macros de tus 195g de ternera."`);
  } catch (error) {
    console.error("Error calculando el sustituto:", error);
    return "";
  }
};

const optionsFor = (plan: MealPlan | null, meal: Meal): Recipe[] => [plan?.[meal], plan?.[`${meal}_alt`], ...(plan?.extra?.[meal] || [])].filter((r): r is Recipe => !!r?.title);

const asAllergyList = (allergies: unknown): string[] => Array.isArray(allergies) ? allergies : typeof allergies === 'string' ? [allergies] : [];

const describeConflicts = (plan: MealPlan, allergies: string[], diet: string, unwanted: string[] = []) => findConflicts(plan, allergies, diet, unwanted).map(c => { const foods = c.foods.join(', '); return foods === c.name.toLowerCase() ? foods : `${foods} (por: ${c.name})`; }).join('; ');

const generateRealPlan = async (
  ingredients: Ingredient[],
  profile: UserProfile,
  mode: 'aprovechamiento' | 'chef',
  planType: 'daily' | 'batch',
  batchConfig: BatchConfig,
  craving: string,
  gutFriendly: boolean,
  unwanted: string[] = [],
  avoid: string[] = [] // platos ya propuestos que no convencen
): Promise<MealPlan | { unsafe: string; plan: MealPlan } | { chefError: string }> => {
  try {
    // Lo que choca con una alergia o con la dieta no llega al Chef, aunque esté en la nevera
    ingredients = ingredients.filter(i => !isExpired(i) && isForbiddenFood(i.name, asAllergyList(profile.allergies), profile.style).length === 0);
    const urgentIngs = ingredients.filter(i => i.expiryStatus === 'urgent').map(i => i.name).join(", ");
    const availableIngs = ingredients.map(i => i.name).join(", ");
    const context = mode === 'aprovechamiento' ? `CRÍTICO (caduca ya): ${urgentIngs}. OTROS: ${availableIngs}.` : `USAR: ${availableIngs}.`;
    
    const safeAllergies = asAllergyList(profile.allergies);
    const allergiesText = safeAllergies.length > 0 ? safeAllergies.join(", ") : "Ninguna";

    const cravingInstruction = craving.trim() 
      ? `\n\n🚨 ¡ÓRDEN MÁXIMA DEL CHEF!: El usuario tiene este antojo exacto: "${craving.trim()}". Aplícalo a la comida del día en la que mejor encaje. Si falta algo para cumplirlo, añádelo a la shopping_list.` 
      : '';
    const unwantedInstruction = unwanted.length > 0 ? `\nHOY NO QUIERE (no lo uses ni lo nombres en ninguna receta ni en la compra): ${unwanted.join(', ')}.` : '';

    // 🚀 INYECCIÓN DEL PDF CLÍNICO
    const dietInstruction = profile.dietContext 
      ? `\n\n🏥 ¡PROTOCOLO MÉDICO ACTIVADO!: El usuario sigue esta dieta estricta de su nutricionista: [ ${profile.dietContext} ]. 
      ES OBLIGATORIO que diseñes las recetas (y especialmente el Batch Cooking) preparando ESTOS platos recomendados, adaptando las cantidades para cumplir con las calorías objetivo que se mencionan. 
      Tus recetas deben ser clones deliciosos de la dieta médica proporcionada.`
      : '';

    let taskPrompt = "";
    let jsonSchema = "";

    const modeInstructions = mode === 'aprovechamiento'
      ? `ESTÁS EN MODO 'CERO SOBRAS'. Usa EXCLUSIVAMENTE los ingredientes disponibles y gasta antes lo que caduca. PROHIBIDO añadir nada a la 'shopping_list', salvo que lo exijan la dieta médica o el antojo. Asigna un 'wasteValue' (Ej: 3.50) del dinero salvado de la basura.`
      : `MODO CHEF. Libertad creativa. De los ingredientes disponibles usa solo los que mejoren el plato: no hace falta gastarlos todos ni mezclar cosas que no pegan. Añade a la 'shopping_list' lo que falte.`;

    const agesInstruction = profile.ages ? ` Comen: ${profile.ages}. Si hay niños pequeños, evita lo que puede atragantar (frutos secos enteros, uvas enteras) y el picante.` : '';
    const commonRules = `REGLAS GENERALES: 1. GRAMOS EXACTOS para ${profile.people} personas.${agesInstruction} 2. Usa: ${profile.robot || 'olla/sartén'}. 3. TÍTULOS CLAROS. 4. CENAS LIGERAS (Si no están definidas por la dieta médica). 5. Da por hecho que hay sal, agua, aceite y especias: no los pongas en shopping_list.${labelledAllergies(safeAllergies).length > 0 ? ' 6. HAY UNA ALERGIA: prioriza alimentos frescos sin procesar y evita, si puedes, pan, salsas, caldos y mezclas de especias envasados, que pueden llevar trazas. NUNCA afirmes que un plato es seguro o apto para alérgicos.' : ''}`;

    const meals = MEALS.filter(m => batchConfig.meals.includes(m.id));
    const mealNames = meals.map(m => m.prompt).join(', ');
    const recipeKeys = (alternatives: boolean) => meals.flatMap(m => alternatives ? [m.id, `${m.id}_alt`] : [m.id]).map(key => `"${key}": {Recipe}`).join(', ');
    // El ejemplo no se da si choca con una alergia o con la dieta
    const breakfastExample = isForbiddenFood(FAVOURITE_BREAKFAST, safeAllergies, profile.style).length === 0 ? ` Este es el nivel que se busca, sin repetirlo siempre: "${FAVOURITE_BREAKFAST}".` : '';
    const breakfastInstruction = batchConfig.meals.includes('breakfast')
      ? `\nDESAYUNO: que sea un momento para disfrutar, rico y completo, con alimentos frescos y poco procesados, y listo en unos 20 minutos.${breakfastExample} Varía entre salado y dulce. La bebida forma parte de la receta: ponla en "ingredients" y en "steps".${planType === 'batch' ? ' En cada receta de desayuno separa lo que se puede adelantar de lo que se hace al momento (tostar, huevo, aguacate, zumo).' : ''}`
      : '';

    if (planType === 'daily') {
      taskPrompt = `TAREA: Menú 1 día. Genera Opción A y B SOLO para: ${mealNames}. A y B tienen que ser platos claramente distintos: otra base y otra forma de cocinar.${avoid.length > 0 ? ` YA SE LE HA PROPUESTO Y NO LE CONVENCE: ${avoid.join('; ')}. No repitas esos platos ni variantes parecidas: cambia de ingrediente principal y de estilo.` : ''}\n${modeInstructions}${breakfastInstruction}`;
      jsonSchema = `ESTRUCTURA JSON EXACTA: { "type": "daily", ${recipeKeys(true)}, "shopping_list": ["Ingrediente 1"] }. En cada receta añade "to_buy": lo que hay que comprar solo para ese plato, con cantidad ([] si no falta nada).`;
    } else {
      taskPrompt = `TAREA: BATCH COOKING de ${batchConfig.days} DÍAS. Se cocina todo en UNA sesión de unas 2 horas y cada día solo se termina y se sirve. ${profile.dietContext ? 'Cocina los platos de la dieta médica.' : 'Diseña platos que aguanten bien hechos.'} "days" debe tener EXACTAMENTE ${batchConfig.days} días. Cada día lleva SOLO: ${mealNames}.
REGLAS DEL BATCH: a) Elige pocas bases (una o dos proteínas, un cereal o legumbre y verduras) y combínalas en platos distintos; no repitas el mismo plato más de dos veces. b) "step_by_step" es la sesión de cocina: ordena las fases para aprovechar horno y fuegos a la vez y pon la cantidad TOTAL de cada cosa y los minutos. Solo tareas con ingredientes que salgan en las recetas. c) En cada receta, "ingredients" es lo de ese día y "steps" es solo lo que queda por hacer ese día: descongelar, recalentar, montar o aliñar. d) CONSERVACIÓN: lo cocinado para los días 1 y 2 va a la nevera; lo del día 3 en adelante se congela el mismo día de cocinar, así que elige para esos días platos que congelen bien. Ensaladas, huevo pochado y tostadas se hacen al momento. Lo congelado se descongela en la nevera la noche anterior. e) "storage_tips": di qué plato va en cada tupper, para qué día y si va a nevera o a congelador. f) "shopping_list" suma las cantidades de todos los días.
${modeInstructions}${breakfastInstruction}`;
      jsonSchema = `ESTRUCTURA JSON EXACTA: { "type": "batch", "batch_masterclass": { "intro": "Resumen", "storage_tips": ["..."], "step_by_step": [{"phase": "Fase", "tasks": ["..."]}] }, "days": [ { "day": 1, ${recipeKeys(false)} } ], "shopping_list": ["Ingrediente 1"] }`;
    }

    const nutsForbidden = isForbiddenFood('Frutos secos', safeAllergies, profile.style).length > 0;
    const nutsInstruction = mayHidePeanut('Frutos secos', safeAllergies) ? " Si usas frutos secos que no estén en INGREDIENTES, nombra cuáles (nueces, almendras...), nunca una mezcla." : '';
    const gutInstruction = gutFriendly
      ? `\nMICROBIOTA: busca variedad de vegetales, legumbres, integrales, ${nutsForbidden ? 'semillas' : 'frutos secos o semillas'} y fibra. Si encaja, añade un fermentado (yogur, kéfir, chucrut, kimchi, miso) al final y sin cocinarlo. Respeta por encima de todo las alergias, la dieta y ${mode === 'aprovechamiento' ? 'los ingredientes disponibles' : 'la dieta médica'}.`
      : '';
    const basePrompt = `Chef Experto. PERFIL: ${profile.style}. PAX: ${profile.people}. ALERGIAS Y ALIMENTOS PROHIBIDOS (no los uses nunca, ni sus derivados ni trazas): ${allergiesText}.${nutsInstruction} INGREDIENTES: ${context}. ${taskPrompt} ${commonRules} ${cravingInstruction}${unwantedInstruction} ${dietInstruction} \nRecipe format: {"title":"","description":"","health_benefit":"","time":"","calories":0,"ingredients":[""],"steps":[""],"priceEstimate":0,"wasteValue":0,${NUTRITION_FORMAT}}\n${NUTRITION_RULE}${gutInstruction}`;
    const fullPrompt = basePrompt + "\n" + jsonSchema;

    // Si el Chef se salta una alergia o la dieta, se le corrige una vez; si insiste, decide la persona
    let parsed: MealPlan = await askForPlan(fullPrompt);
    const describe = (plan: MealPlan) => describeConflicts(plan, safeAllergies, profile.style, unwanted);
    const missingDays = (plan: MealPlan) => planType === 'batch' && (Array.isArray(plan.days) ? plan.days.length : 0) < batchConfig.days;
    let forbidden = describe(parsed);
    if (forbidden.length > 0 || missingDays(parsed)) {
      const problems = [forbidden && `incluía algo prohibido: ${forbidden}. No lo uses ni lo nombres en ingredientes, pasos, títulos ni lista de la compra`, missingDays(parsed) && `no tenía los ${batchConfig.days} días pedidos`].filter(Boolean).join('; y ');
      parsed = await askForPlan(`${fullPrompt}\n\nCORRECCIÓN OBLIGATORIA: tu propuesta anterior ${problems}. Repite el menú completo.`);
      forbidden = describe(parsed);
      if (forbidden.length > 0) {
        if (POSTHOG_KEY) posthog.capture('plan_rejected_unsafe');
      }
    }
    // Fuera lo que no se ha pedido, y cada receta sabe a qué comida pertenece
    const tidy = (day: Partial<Record<Meal | `${Meal}_alt`, Recipe>>) => MEALS.forEach(({ id }) => ([id, `${id}_alt`] as const).forEach(key => {
      const recipe = day[key];
      if (!recipe?.title || !batchConfig.meals.includes(id)) delete day[key]; else recipe.meal = id;
    }));
    tidy(parsed);
    if (Array.isArray(parsed.days)) parsed.days = parsed.days.slice(0, planType === 'batch' ? batchConfig.days : undefined).map((day, i) => ({ ...day, day: i + 1 }));
    if (Array.isArray(parsed.days)) parsed.days.forEach(tidy);
    if (planType === 'batch') parsed.askedDays = batchConfig.days;
    if (![parsed, ...(Array.isArray(parsed.days) ? parsed.days : [])].some(day => MEALS.some(m => day[m.id]))) throw new ChefError('incompleto', 'comidas');
    if (POSTHOG_KEY) posthog.capture('plan_generated', { mode, planType, meals: batchConfig.meals, days: batchConfig.days, has_craving: !!craving, has_diet: !!profile.dietContext });
    return forbidden ? { unsafe: forbidden, plan: parsed } : parsed;
  } catch (error: any) {
    console.error("Error silencioso del motor:", error);
    if (POSTHOG_KEY) posthog.capture('plan_generation_error', { error: error.message });
    const detail = error instanceof ChefError ? error.detail : String(error?.message || '').slice(0, 80);
    return { chefError: ((error instanceof ChefError && CHEF_ERRORS[error.code]) || CHEF_ERROR_DEFAULT) + (detail ? ` (Código: ${detail})` : '') };
  }
};

// --- 6. COMPONENTES VISUALES VIP ---

const CustomAlert = ({ message, onClose }: { message: string, onClose: () => void }) => {
  if (!message) return null;
  return (
    <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-6 z-[200] animate-in fade-in duration-300">
      <div className="glass-modal w-full max-w-sm rounded-[2rem] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.15)] animate-pop-in text-center border border-white/50 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-teal-300 to-teal-500"></div>
        <div className="w-16 h-16 bg-teal-50 text-teal-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-4 ring-teal-50/50">
          <Sparkles size={32} className="animate-wiggle" />
        </div>
        <p className="text-stone-800 font-bold text-lg mb-8 leading-relaxed">{message}</p>
        <button onClick={onClose} className="w-full py-4 bg-stone-900 hover:bg-black text-white rounded-[1.2rem] font-black text-sm uppercase tracking-widest active:scale-95 transition-all shadow-xl hover:shadow-2xl">
          ¡Oído Cocina!
        </button>
      </div>
    </div>
  );
};

interface Question { title: string; message: string; options: { label: string; onPick: () => void }[]; }
const QuestionModal = ({ question, onClose }: { question: Question; onClose: () => void }) => (
  <div role="dialog" aria-modal="true" aria-label={question.title} className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-6 z-[200] animate-in fade-in duration-300">
    <div className="glass-modal w-full max-w-sm max-h-full overflow-y-auto rounded-[2rem] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.15)] text-center border border-white/50">
      <div className="text-4xl mb-4">⚠️</div>
      <h2 className="text-stone-800 font-black text-xl mb-3">{question.title}</h2>
      <p className="text-stone-600 font-medium mb-6 leading-relaxed">{question.message}</p>
      <div className="flex flex-col gap-3">
        {question.options.map((o, i) => (
          <button key={o.label} onClick={() => { onClose(); o.onPick(); }} className={`w-full py-4 px-4 rounded-[1.2rem] font-black text-sm active:scale-95 transition-all ${i === 0 ? 'bg-stone-900 text-white' : 'bg-white text-stone-700 border border-stone-200'}`}>{o.label}</button>
        ))}
        <button onClick={onClose} className="w-full py-2 text-sm font-bold text-stone-500 underline">Cancelar</button>
      </div>
    </div>
  </div>
);

const CustomConfirm = ({ message, onConfirm, onCancel }: { message: string, onConfirm: () => void, onCancel: () => void }) => {
  if (!message) return null;
  return (
    <div className="fixed inset-0 bg-stone-900/40 backdrop-blur-sm flex items-center justify-center p-6 z-[200] animate-in fade-in duration-300">
      <div className="glass-modal w-full max-w-sm rounded-[2rem] p-8 shadow-[0_20px_60px_rgba(0,0,0,0.15)] animate-pop-in text-center border border-white/50 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-rose-400 to-rose-600"></div>
        <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner ring-4 ring-rose-50/50">
          <Trash2 size={32} className="animate-wiggle" />
        </div>
        <p className="text-stone-800 font-bold text-lg mb-8 leading-relaxed">{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-4 bg-white hover:bg-stone-50 text-stone-600 rounded-[1.2rem] font-black text-sm uppercase tracking-widest active:scale-95 transition-all border border-stone-200 shadow-sm">
            Mejor no
          </button>
          <button onClick={onConfirm} className="flex-1 py-4 bg-rose-500 hover:bg-rose-600 text-white rounded-[1.2rem] font-black text-sm uppercase tracking-widest active:scale-95 transition-all shadow-lg hover:shadow-rose-500/30">
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
};

// 🚀 MURO DE PAGO (PAYWALL) 
const PaywallModal = ({ onClose, onComingSoon }: { onClose: () => void, onComingSoon: () => void }) => {
  return (
    <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-md flex items-end justify-center p-4 z-[200] animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] p-6 shadow-[0_-20px_60px_rgba(0,0,0,0.3)] animate-in slide-in-from-bottom-8 relative overflow-hidden max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="absolute top-0 left-0 w-full h-3 bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-400"></div>
        <button onClick={onClose} className="absolute top-6 right-6 text-stone-500 hover:text-stone-800 bg-stone-50 p-2 rounded-full active:scale-90 transition-all"><X size={20}/></button>
        
        <div className="text-center mt-4 mb-8">
          <div className="w-16 h-16 bg-gradient-to-br from-yellow-100 to-amber-50 rounded-full flex items-center justify-center mx-auto mb-4 shadow-inner ring-4 ring-yellow-50">
            <Crown size={32} className="text-amber-500 animate-wiggle"/>
          </div>
          <h2 className="text-2xl font-black text-stone-800 tracking-tight">{APP_NAME} <span className="text-amber-500">Premium</span></h2>
          <p className="text-stone-500 text-sm font-medium mt-1">Desbloquea todo el poder del Chef</p>
        </div>

        <div className="space-y-3 mb-8">
          <div className="relative p-5 rounded-[1.5rem] border-2 border-amber-400 bg-amber-50/30 flex justify-between items-center cursor-pointer transform scale-[1.02] shadow-[0_10px_20px_rgba(251,191,36,0.15)]">
            <div className="absolute -top-3 left-4 bg-amber-400 text-white text-[11px] font-black uppercase tracking-widest px-3 py-1 rounded-full shadow-sm">
              Prueba gratis 14 días
            </div>
            <div>
              <h3 className="font-black text-stone-800 text-lg">Anual</h3>
              <p className="text-stone-500 text-xs font-bold line-through">3,99€ /mes</p>
              <p className="text-amber-600 text-sm font-black mt-0.5">2,49€ <span className="text-xs font-bold text-amber-600/70">/mes</span></p>
            </div>
            <div className="text-right">
              <h3 className="font-black text-stone-800 text-xl">29,99€ <span className="text-xs font-bold text-stone-500">/año</span></h3>
              <div className="mt-2 w-6 h-6 rounded-full bg-amber-400 flex items-center justify-center ml-auto">
                <Check size={14} className="text-white" strokeWidth={3}/>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-[1.5rem] border border-stone-200 bg-white flex justify-between items-center cursor-pointer hover:border-amber-300 transition-all">
            <div><h3 className="font-black text-stone-800 text-lg">Mensual</h3></div>
            <div className="text-right flex items-center gap-4">
              <h3 className="font-black text-stone-800 text-xl">3,99€ <span className="text-xs font-bold text-stone-500">/mes</span></h3>
              <div className="w-6 h-6 rounded-full border-2 border-stone-200"></div>
            </div>
          </div>
        </div>

        <div className="bg-stone-50 rounded-[1.5rem] p-5 mb-8 border border-stone-100">
          <h4 className="font-black text-stone-800 mb-4 text-sm uppercase tracking-widest">Beneficios Premium</h4>
          <ul className="space-y-3">
            <li className="flex items-center gap-3 text-sm font-bold text-stone-600"><Sparkles size={16} className="text-amber-500"/> Más menús con IA cada mes</li>
            <li className="flex items-center gap-3 text-sm font-bold text-stone-600"><FileText size={16} className="text-amber-500"/> Seguimiento de tu dieta en PDF</li>
            <li className="flex items-center gap-3 text-sm font-bold text-stone-600"><Camera size={16} className="text-amber-500"/> Más escaneos de fotos y tickets</li>
          </ul>
        </div>

        <button onClick={onComingSoon} className="w-full py-5 bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-[1.5rem] font-black text-lg shadow-[0_10px_25px_rgba(245,158,11,0.4)] active:scale-95 transition-all mb-4">
          Comenzar prueba gratis
        </button>

        <button onClick={onComingSoon} className="w-full py-4 bg-white border-2 border-stone-100 text-stone-500 rounded-[1.5rem] font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition-all hover:bg-stone-50">
          <Video size={18} className="text-stone-500"/> 1 Magia Extra (Ver Anuncio)
        </button>

        <p className="text-center text-[11px] text-stone-500 font-medium mt-6 px-4 leading-relaxed">
          Premium todavía no está a la venta. Estos precios son orientativos.
        </p>
      </div>
    </div>
  );
};

const FormattedText = ({ text }: { text: string }) => {
  if (typeof text !== 'string') return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return (
    <span>
      {parts.map((part, i) => (
        part.startsWith('**') && part.endsWith('**')
          ? <strong key={i} className="font-black text-teal-700">{part.slice(2, -2)}</strong>
          : <span key={i}>{part}</span>
      ))}
    </span>
  );
};

const PsychologicalLoader = ({ startTime, mode = 'recipe' }: { startTime: number, mode?: 'recipe' | 'scanner' | 'diet' }) => {
  const [progress, setProgress] = useState(0);
  const [msgIdx, setMsgIdx] = useState(0);
  
  const SCANNER_MESSAGES = [
    "🤖 El Asistente se está poniendo sus gafas mágicas...",
    "Leyendo entre líneas y manchas de kétchup... 🔍",
    "Traduciendo letra de médico a ingredientes... 📝",
    "¡Casi lo tengo! Clasificando todo en su cajón... 🧊"
  ];

  const DIET_MESSAGES = [
    "🩺 El Chef se está poniendo la bata médica...",
    "Analizando tus macros y calorías objetivo... ⚖️",
    "Leyendo los platos del nutricionista... 🥗",
    "Memorizando el plan para el Batch Cooking... 🧠",
    "¡Entendido! Modo Clínico Activado. ✨"
  ];

  const messagesToUse = mode === 'scanner' ? SCANNER_MESSAGES : mode === 'diet' ? DIET_MESSAGES : LOADING_MESSAGES;
  const totalTime = mode === 'scanner' || mode === 'diet' ? 8000 : 14000;

  useEffect(() => {
    const timer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const calculatedProgress = Math.min(98, Math.floor((elapsed / totalTime) * 100));
      setProgress(calculatedProgress);
      setMsgIdx(Math.floor(elapsed / (totalTime / messagesToUse.length)) % messagesToUse.length);
    }, 500);
    return () => clearInterval(timer);
  }, [startTime, mode, messagesToUse.length, totalTime]);

  return (
    <div className="text-center py-16 bg-white rounded-[2.5rem] border border-stone-100 shadow-[0_10px_40px_rgba(0,0,0,0.04)] animate-in fade-in zoom-in-95 mt-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-stone-100">
        <div className="h-full bg-teal-400 animate-shimmer w-1/2"></div>
      </div>
      
      <div className="w-24 h-24 bg-teal-50 rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-inner animate-pulse-glow rotate-3">
        {mode === 'scanner' 
          ? <Camera className="text-teal-500 animate-wiggle transform -rotate-3" size={48} />
          : mode === 'diet' 
          ? <FileText className="text-teal-500 animate-wiggle transform -rotate-3" size={48} />
          : <ChefHat className="text-teal-500 animate-wiggle transform -rotate-3" size={48} />
        }
      </div>
      <h3 className="text-xl font-black text-stone-800 mb-2 px-6 h-14 flex items-center justify-center animate-fade-slide" key={msgIdx}>
        {messagesToUse[msgIdx]}
      </h3>
      
      <div className="w-3/4 mx-auto space-y-3 mb-8 opacity-40">
        <div className="h-3 bg-stone-100 rounded-full w-full animate-pulse"></div>
        <div className="h-3 bg-stone-100 rounded-full w-5/6 mx-auto animate-pulse" style={{animationDelay: '150ms'}}></div>
        <div className="h-3 bg-stone-100 rounded-full w-4/6 mx-auto animate-pulse" style={{animationDelay: '300ms'}}></div>
      </div>

      <div className="w-4/5 mx-auto bg-stone-100 h-3 rounded-full overflow-hidden shadow-inner relative">
        <div className="absolute top-0 left-0 h-full bg-gradient-to-r from-teal-400 to-teal-500 rounded-full transition-all duration-300 ease-out" style={{width: `${Math.min(progress, 98)}%`}}>
           <div className="w-full h-full progress-bar-stripes opacity-50"></div>
        </div>
      </div>
    </div>
  );
};

// --- 7. VISTAS PRINCIPALES ---

interface AuthViewProps { onAlert: (msg: string) => void; }
const AuthView = ({ onAlert }: AuthViewProps) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);

  // El botón solo sale cuando Google está activado en Supabase
  useEffect(() => {
    fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } })
      .then(res => res.json())
      .then(settings => setGoogleReady(settings?.external?.google === true))
      .catch(() => {});
  }, []);

  const handleGoogle = async () => {
    setLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/`, queryParams: { prompt: 'select_account' } },
    });
    if (error) { setLoading(false); onAlert("No se ha podido abrir Google. Prueba otra vez o entra con tu correo."); }
  };

  // Si se vuelve atrás desde Google, el navegador puede recuperar la pantalla con el botón bloqueado
  useEffect(() => {
    const unlock = (event: PageTransitionEvent) => { if (event.persisted) setLoading(false); };
    window.addEventListener('pageshow', unlock);
    return () => window.removeEventListener('pageshow', unlock);
  }, []);

  const handleAuth = async () => {
    if (!email || !password) return onAlert("¡Ey! Faltan datos para entrar a tu cocina secreta. 🤫");
    setLoading(true);
    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/` } });
      if (error) onAlert("Mmm, algo falló: " + error.message);
      else {
        if (POSTHOG_KEY) posthog.capture('user_signed_up');
        if (!data.session) onAlert("Te hemos enviado un correo para confirmar tu cuenta. Ábrelo y ya podrás entrar. Mira también en spam. ✉️");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) onAlert("No reconocemos esa llave. Revisa tu email y contraseña. 🔑");
      else if (POSTHOG_KEY) posthog.capture('user_logged_in');
    }
    setLoading(false);
  };

  const handleForgot = async () => {
    if (!email) return onAlert("Escribe tu correo arriba y vuelve a pulsar. Te mandaré un enlace. ✉️");
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/` });
    setLoading(false);
    onAlert(error ? "No se ha podido enviar el correo. Espera un minuto y prueba otra vez." : "Si hay una cuenta con ese correo, te llegará un enlace para cambiar la contraseña. Mira también en spam. ✉️");
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col justify-center p-8 animate-in fade-in duration-500">
      <CustomStyles />
      <div className="max-w-md mx-auto w-full">
        <div className="text-center mb-10">
          <img src="/favicon.svg" alt="" width={128} height={128} className="w-32 h-32 mx-auto mb-6 rounded-[1.75rem] shadow-[0_10px_30px_rgba(0,0,0,0.12)]"/>
          <h1 className="text-4xl font-black text-stone-800 mb-2 tracking-tight">{APP_NAME}</h1>
          <p className="text-stone-500 font-medium text-lg">Tu Asistente de Cocina Personal. 🧑‍🍳</p>
        </div>
        
        <div className="space-y-4">
          <input 
            type="email" 
            value={email} 
            onChange={e => setEmail(e.target.value)} 
            placeholder="Tu correo electrónico" 
            className="w-full p-5 rounded-[1.5rem] border-2 border-transparent bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] outline-none focus:border-teal-400 focus:shadow-[0_4px_20px_rgba(20,184,166,0.1)] font-bold text-stone-800 transition-all" 
          />
          <input 
            type="password" 
            value={password} 
            onChange={e => setPassword(e.target.value)} 
            placeholder="Tu contraseña secreta" 
            className="w-full p-5 rounded-[1.5rem] border-2 border-transparent bg-white shadow-[0_4px_20px_rgba(0,0,0,0.03)] outline-none focus:border-teal-400 focus:shadow-[0_4px_20px_rgba(20,184,166,0.1)] font-bold text-stone-800 transition-all" 
          />
          <button 
            onClick={handleAuth} 
            disabled={loading} 
            className="w-full py-5 bg-stone-900 text-white rounded-[1.5rem] font-black text-xl shadow-[0_10px_30px_rgba(0,0,0,0.2)] active:scale-95 transition-all mt-4 flex justify-center items-center h-16 hover:bg-black hover:shadow-[0_15px_40px_rgba(0,0,0,0.3)]"
          >
            {loading ? <Loader2 className="animate-spin" size={24}/> : (isSignUp ? 'Unirse a la tribu ✨' : 'Entrar a la cocina 🍳')}
          </button>
          {!isSignUp && <button onClick={handleForgot} disabled={loading} className="w-full text-center text-teal-700 font-bold text-sm py-2">¿Olvidaste tu contraseña?</button>}
          
          {googleReady && <>
            <div className="flex py-4 items-center">
              <div className="flex-grow border-t border-stone-200"></div>
              <span className="flex-shrink-0 mx-4 text-stone-500 text-sm font-bold">o</span>
              <div className="flex-grow border-t border-stone-200"></div>
            </div>
            <button onClick={handleGoogle} disabled={loading} className="w-full py-4 bg-white border border-stone-200 rounded-[1.2rem] font-bold text-stone-700 flex items-center justify-center gap-3 active:scale-95 transition-all shadow-sm hover:bg-stone-50 disabled:opacity-60">
              <svg className="w-5 h-5" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
              Continuar con Google
            </button>
          </>}

          <p onClick={() => setIsSignUp(!isSignUp)} className="text-center text-stone-500 font-bold text-sm cursor-pointer mt-6 hover:text-stone-600 transition-colors">
            {isSignUp ? '¿Ya tienes cuenta? Inicia sesión aquí 👇' : '¿Eres nuevo? Crea tu cuenta con Email 🎁'}
          </p>
          <p className="text-center text-xs text-stone-500 mt-4"><a href="/privacidad" className="underline">Privacidad</a> · <a href="/terminos" className="underline">Términos</a></p>
        </div>
      </div>
    </div>
  );
};

const HEALTH_CONSENT_TEXT = "Acepto que mi dieta y mis alergias se envíen a la inteligencia artificial de Google para crear mis menús.";

const HealthConsentModal = ({ onAccept, onClose }: { onAccept: () => void; onClose: () => void }) => (
  <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm flex items-end justify-center p-4 z-[200] animate-in fade-in duration-300">
    <div role="dialog" aria-modal="true" aria-label="Permiso para usar tu dieta y tus alergias" className="bg-white w-full max-w-md rounded-[2rem] p-6 shadow-2xl">
      <h2 className="text-2xl font-black text-stone-800 mb-3">Necesito tu permiso</h2>
      <p className="text-stone-600 font-medium leading-relaxed mb-2">{HEALTH_CONSENT_TEXT}</p>
      <p className="text-stone-500 text-sm leading-relaxed mb-6">Puedes retirarlo en Ajustes. Sin permiso no se pueden crear menús. <a href="/privacidad" target="_blank" className="text-teal-700 underline">Privacidad</a></p>
      <button onClick={onAccept} className="w-full py-4 bg-stone-900 text-white rounded-[1.2rem] font-black active:scale-95 mb-3">Acepto</button>
      <button onClick={onClose} className="w-full py-4 bg-stone-50 text-stone-600 rounded-[1.2rem] font-bold active:scale-95">Ahora no</button>
    </div>
  </div>
);

const NewPasswordView = ({ onDone, onAlert }: { onDone: () => void; onAlert: (msg: string) => void }) => {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const save = async () => {
    if (password.length < 8) return onAlert("Pon al menos 8 caracteres. 🔑");
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return onAlert("No se ha podido cambiar. Pide otro enlace desde \"¿Olvidaste tu contraseña?\".");
    onAlert("¡Contraseña cambiada! 🔑");
    onDone();
  };
  return (
    <div className="min-h-screen bg-[#FDFBF7] flex flex-col justify-center p-8 max-w-md mx-auto">
      <h1 className="text-3xl font-black text-stone-800 mb-2">Elige una contraseña nueva</h1>
      <p className="text-stone-500 font-medium mb-6">Al menos 8 caracteres.</p>
      <input type="password" autoComplete="new-password" aria-label="Contraseña nueva" value={password} onChange={e => setPassword(e.target.value)} className="w-full p-5 rounded-[1.5rem] border-2 border-stone-200 bg-white outline-none focus:border-teal-400 font-bold text-stone-800 mb-4" />
      <button onClick={save} disabled={loading} className="w-full py-5 bg-stone-900 text-white rounded-[1.5rem] font-black text-lg active:scale-95 flex justify-center">{loading ? <Loader2 className="animate-spin" size={24}/> : 'Guardar contraseña'}</button>
    </div>
  );
};

interface OnboardingProps { profile: UserProfile; onComplete: (profile: UserProfile, healthConsent: boolean) => void; }
const OnboardingView = ({ profile, onComplete }: OnboardingProps) => {
  const [step, setStep] = useState(0); 
  const [style, setStyle] = useState(profile.style);
  const [avoided, setAvoided] = useState<string[]>(profile.allergies);
  const [customFood, setCustomFood] = useState('');
  const [healthConsent, setHealthConsent] = useState(false);

  const toggleFood = (food: string) => setAvoided(avoided.includes(food) ? avoided.filter(f => f !== food) : [...avoided, food]);
  const withCustomFood = () => {
    const food = customFood.trim();
    return food && !avoided.some(f => f.toLowerCase() === food.toLowerCase()) ? [...avoided, food] : avoided;
  };
  const addCustomFood = () => { setAvoided(withCustomFood()); setCustomFood(''); };
  
  const INTRO_SLIDES = [
    { title: "El Escáner Mágico", text: "Hazle una foto a tu ticket del súper o a tu encimera. Nuestro Asistente Virtual identificará y ordenará toda tu comida en un segundo. 📸", icon: <Camera size={80} className="text-stone-700"/>, color: "bg-teal-100" },
    { title: "Magia Anti-Sobras", text: "Dile al Chef qué ingredientes están a punto de caducar y él inventará una receta de aprovechamiento espectacular de la nada. 🦸‍♂️", icon: <Leaf size={80} className="text-stone-700"/>, color: "bg-green-100" },
    { title: "Batch Cooking Clínico", text: "Sube el PDF de tu nutricionista y el Chef te organizará la semana para cocinar tu dieta entera en 2 horas los domingos. 🩺", icon: <FileText size={80} className="text-stone-700"/>, color: "bg-amber-100" },
    { title: "La Hucha Feliz", text: "Cada vez que cocinas en casa en vez de pedir comida o ir a restaurantes, tu cerdito se llena. Mira cuánto ahorras al mes sin darte cuenta. 🐷", icon: <TrendingUp size={80} className="text-stone-700"/>, color: "bg-orange-100" },
    { title: "Lista Inteligente", text: "Lo que te falte se añade solo a la lista de la compra. Tacha en el súper con un solo toque y domina tus recados. 🛒", icon: <CheckCircle2 size={80} className="text-stone-700"/>, color: "bg-blue-100" }
  ];
  const DIET_STEP = INTRO_SLIDES.length;
  const slide = INTRO_SLIDES[step];

  return (
    <div className="min-h-screen bg-white flex flex-col p-6 text-stone-900 animate-in fade-in">
      <CustomStyles />
      {step > 0 && (
        <div className="flex items-center mb-6 pt-4">
          <button onClick={() => setStep(step - 1)} className="text-stone-500 font-bold flex items-center gap-1 hover:text-stone-600 transition-colors">
            <ChevronLeft size={20}/> Atrás
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col justify-center max-w-md mx-auto w-full">
        {slide ? (
          <div className="text-center animate-in slide-in-from-right-8 duration-500 flex flex-col items-center justify-center h-full pb-10">
            <h1 className="text-3xl font-black mb-10 tracking-tight leading-tight px-4">{slide.title}</h1>
            <div className={`w-48 h-48 ${slide.color} rounded-[3rem] flex items-center justify-center mb-10 transform rotate-3 shadow-lg`}>
              <div className="transform -rotate-3">{slide.icon}</div>
            </div>
            <p className="text-stone-500 text-lg mb-12 font-medium leading-relaxed px-6">{slide.text}</p>
          
            <div className="flex gap-2 justify-center mb-10">
              {INTRO_SLIDES.map((_, i) => (
                <div key={i} className={`h-2.5 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-stone-800' : 'w-2 bg-stone-200'}`}></div>
              ))}
            </div>
          
            <button 
              onClick={() => setStep(step + 1)}
              className="w-full py-5 bg-[#5CB82C] text-white rounded-[1.2rem] font-bold text-lg shadow-lg active:scale-95 transition-all hover:bg-[#4a9c22] hover:shadow-xl"
            >
              {step === DIET_STEP - 1 ? 'Cuéntame tus gustos' : 'Siguiente Magia ✨'}
            </button>
          </div>
        ) : step === DIET_STEP ? (
          <div className="animate-in slide-in-from-right-8 duration-500 pb-6">
            <h1 className="text-3xl font-black mb-2 tracking-tight">¿Cómo comes?</h1>
            <p className="text-stone-500 font-medium mb-6">El Chef adaptará tus menús. Puedes cambiarlo cuando quieras en Ajustes.</p>
            <div className="space-y-3 mb-8">
              {DIET_OPTIONS.map(d => (
                <button key={d.id} aria-pressed={style === d.id} onClick={() => setStyle(d.id)} className={`w-full p-4 rounded-[1.2rem] text-left border-2 transition-all active:scale-95 ${style === d.id ? 'bg-teal-50 border-teal-500' : 'bg-stone-50 border-transparent'}`}>
                  <span className="font-black block">{d.id}</span>
                  <span className="text-sm text-stone-500 font-medium">{d.id === 'Dieta Médica/Nutricionista' ? 'Después podrás subir el PDF en Ajustes' : d.desc}</span>
                </button>
              ))}
            </div>
            <button onClick={() => setStep(step + 1)} className="w-full py-5 bg-[#5CB82C] text-white rounded-[1.2rem] font-bold text-lg shadow-lg active:scale-95 transition-all">Continuar</button>
          </div>
        ) : (
          <div className="animate-in slide-in-from-right-8 duration-500 pb-6">
            <h1 className="text-3xl font-black mb-2 tracking-tight">¿Alergias o algo que evitar?</h1>
            <p className="text-stone-500 font-medium mb-6">Marca lo que no quieras ver en tus platos. Si no hay nada, sigue adelante.</p>
            <div className="flex gap-2 mb-5">
              <input value={customFood} onChange={e => setCustomFood(e.target.value)} onKeyDown={e => e.key === 'Enter' && addCustomFood()} aria-label="Otro alimento que evitar" placeholder="Ej: Frutos secos..." className="flex-1 min-w-0 p-4 rounded-xl border border-stone-200 outline-none focus:border-teal-400 font-bold bg-white shadow-sm"/>
              <button onClick={addCustomFood} className="bg-stone-800 text-white px-5 rounded-xl font-bold text-sm shadow-md active:scale-95">Añadir</button>
            </div>
            {[{ title: 'Alergias e intolerancias', foods: ALLERGENS }, { title: 'No me gusta', foods: [...avoided.filter(f => !ALLERGENS.includes(f) && !DISLIKES_OPTIONS.includes(f)), ...DISLIKES_OPTIONS] }].map(group => (
              <div key={group.title} className="mb-6">
                <h2 className="font-black text-sm mb-3">{group.title}</h2>
                <div className="flex flex-wrap gap-2">
                  {group.foods.map(f => (
                    <button key={f} aria-pressed={avoided.includes(f)} onClick={() => toggleFood(f)} className={`px-4 py-3 rounded-xl font-bold text-sm transition-all active:scale-95 ${avoided.includes(f) ? 'bg-orange-700 text-white shadow-md' : 'bg-stone-100 text-stone-600'}`}>{f}</button>
                  ))}
                </div>
              </div>
            ))}
            <p className="text-sm text-amber-950 bg-amber-50 border border-amber-200 rounded-xl p-4 font-medium mb-6 leading-relaxed">Las recetas las crea una inteligencia artificial y puede equivocarse. No podemos saber si un producto lleva trazas: si hay una alergia, revisa siempre todos los ingredientes y sus etiquetas.</p>
            <label className="flex gap-3 items-start text-sm text-stone-600 font-medium mb-6 leading-relaxed">
              <input type="checkbox" checked={healthConsent} onChange={e => setHealthConsent(e.target.checked)} className="mt-1 w-5 h-5 shrink-0 accent-teal-600"/>
              <span>{HEALTH_CONSENT_TEXT} <a href="/privacidad" target="_blank" className="text-teal-700 underline">Privacidad</a></span>
            </label>
            <button onClick={() => onComplete({ ...profile, style, allergies: withCustomFood() }, healthConsent)} className="w-full py-5 bg-[#5CB82C] text-white rounded-[1.2rem] font-bold text-lg shadow-lg active:scale-95 transition-all">¡Empezar a Cocinar! 🍳</button>
          </div>
        )}
      </div>
    </div>
  );
};

const WeeklyPlants = () => {
  const [plants] = useState(() => plantsThisWeek());
  return (
    <details className="bg-white p-6 rounded-[2rem] border border-stone-100 shadow-[0_8px_30px_rgba(0,0,0,0.03)] mb-6">
      <summary className="cursor-pointer list-none">
        <span className="flex justify-between items-baseline gap-3 mb-3"><span className="font-black text-stone-800">Plantas esta semana 🌱</span><span className="font-black text-teal-800">{plants.length} de {WEEKLY_PLANTS}</span></span>
        <span className="block w-full bg-stone-100 h-3 rounded-full overflow-hidden"><span className="block h-full bg-teal-600 rounded-full" style={{ width: `${Math.min(100, plants.length / WEEKLY_PLANTS * 100)}%` }}></span></span>
      </summary>
      <div className="pt-4 text-sm text-stone-600 leading-relaxed space-y-2">
        <p>{plants.length > 0 ? plants.join(', ') : 'Cocina una receta y pulsa "Plato terminado" para empezar a contar.'}</p>
        <p className="text-xs text-stone-500">Cuenta verduras, frutas, legumbres, cereales, frutos secos, semillas y especias distintas de lo que cocinas en 7 días. Las 30 son una meta orientativa, no una recomendación médica.</p>
      </div>
    </details>
  );
};

interface DashboardProps { savings: number; wasteSaved: number; totalItems: number; profileName: string; urgentFoods: Ingredient[]; onViewPantry: () => void; streak: number; onOpenSettings: () => void; }
const DashboardView = ({ savings, wasteSaved, totalItems, urgentFoods, onViewPantry, streak, onOpenSettings }: DashboardProps) => {
  const level = useMemo(() => {
    if (savings < 30) return { name: "Pinche Aprendiz", icon: "🌱", color: "text-stone-500", next: 30 };
    if (savings < 100) return { name: "Chef con Arte", icon: "👨‍🍳", color: "text-teal-500", next: 100 };
    if (savings < 250) return { name: "Héroe del Tupper", icon: "🍱", color: "text-blue-500", next: 250 };
    return { name: "Estrella Michelin", icon: "⭐", color: "text-amber-500", next: 1000 };
  }, [savings]);
  
  const progress = Math.min(100, (savings / level.next) * 100);

  const greetings = [
    "¡Hoy huele a éxito, Chef! ✨", 
    "¡A por todas en la cocina! 🍳", 
    "La nevera te estaba esperando 🧊", 
    "¡Preparando varitas mágicas! 🪄", 
    "¡Día perfecto para una obra de arte! 🎨", 
    "Tu cocina manda, tú decides 👑"
  ];
  const randomGreeting = useMemo(() => greetings[Math.floor(Math.random() * greetings.length)], []);

  useEffect(() => {
    const hasSeenWelcome = localStorage.getItem('welcome_notification_sent');
    if (!hasSeenWelcome && isOneSignalInitialized) {
      OneSignal.User.addTag('user_level', level.name);
      OneSignal.Session.sendOutcome('dashboard_viewed').catch(console.error);
      localStorage.setItem('welcome_notification_sent', 'true');
    }
  }, [level.name]);

  return (
    <div className="p-6 pt-10 pb-32 animate-in fade-in duration-500 bg-[#FDFBF7] min-h-full">
      <CustomStyles/>
      
      {urgentFoods.length > 0 && (
        <div 
          onClick={onViewPantry}
          className="bg-gradient-to-r from-rose-700 to-rose-600 text-white p-5 rounded-[1.5rem] mb-6 shadow-[0_10px_30px_rgba(244,63,94,0.3)] flex items-center gap-4 cursor-pointer active:scale-95 transition-all hover:-translate-y-1 animate-in slide-in-from-top-4 duration-500"
        >
          <AlertCircle size={32} className="animate-pulse flex-shrink-0 text-white/90" />
          <div>
            <p className="font-black text-lg leading-tight mb-0.5">¡Alarma en la nevera! 🚨</p>
            <ul className="text-sm font-medium text-white">
              {urgentFoods.slice(0, 3).map(f => <li key={f.id}><span className="font-bold">{f.name}</span>{f.expiresOn && `: ${expiryLabel(f).toLowerCase()}`}</li>)}
              {urgentFoods.length > 3 && <li>y {urgentFoods.length - 3} más</li>}
            </ul>
          </div>
        </div>
      )}

      <div className="flex justify-between items-start mb-8">
        <div>
          <h1 className="text-3xl font-black text-stone-800 tracking-tight">¡Hola, Chef! 👋</h1>
          <p className="text-stone-500 text-sm font-bold mt-1">{randomGreeting}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
           <div onClick={onOpenSettings} className="bg-white w-12 h-12 rounded-[1rem] shadow-[0_5px_15px_rgba(0,0,0,0.05)] border border-stone-100 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
             <Settings2 className="text-teal-500" size={24} />
           </div>
           <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-100 shadow-sm ${streak > 0 ? 'bg-orange-50 text-orange-600' : 'bg-stone-50 text-stone-500'}`}>
              <Flame size={16} className={streak > 0 ? 'animate-pulse' : ''} />
              <span className="font-black text-sm">{streak} Días</span>
           </div>
        </div>
      </div>
      
      <div className="bg-white p-6 rounded-[2rem] border border-stone-100 shadow-[0_8px_30px_rgba(0,0,0,0.03)] mb-6 hover:shadow-[0_8px_30px_rgba(0,0,0,0.06)] transition-shadow">
        <div className="flex justify-between items-end mb-4">
          <div>
            <span className="text-[11px] font-black text-stone-300 uppercase tracking-widest block mb-1">Tu Nivel Culinario</span>
            <h3 className={`text-xl font-black ${level.color} flex items-center gap-2`}>{level.icon} {level.name}</h3>
          </div>
          <span className="text-xs font-black text-stone-500 bg-stone-50 px-3 py-1.5 rounded-xl border border-stone-100">{savings.toFixed(0)}€ / {level.next}€</span>
        </div>
        <div className="w-full bg-stone-50 h-3.5 rounded-full overflow-hidden border border-stone-100 p-0.5">
          <div className="bg-gradient-to-r from-teal-300 to-teal-500 h-full rounded-full transition-all duration-1000 relative overflow-hidden" style={{ width: `${progress}%` }}>
             <div className="absolute top-0 left-0 w-full h-full bg-white/20 animate-shimmer"></div>
          </div>
        </div>
      </div>

      <WeeklyPlants />

      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2 bg-stone-900 p-8 rounded-[2rem] text-white shadow-[0_15px_40px_rgba(0,0,0,0.15)] relative overflow-hidden group hover:-translate-y-1 transition-transform duration-300">
          <div className="absolute top-0 right-0 w-64 h-64 bg-orange-400/20 rounded-full blur-3xl -mr-20 -mt-20 group-hover:bg-orange-400/30 transition-colors duration-500"></div>
          <p className="text-stone-300 text-xs font-black uppercase tracking-widest mb-2 flex items-center gap-2 opacity-90"><PartyPopper size={14}/> Tu Hucha Feliz 🐷</p>
          <div className="flex items-baseline gap-1">
            <h2 className="text-6xl font-black tracking-tighter drop-shadow-md">{savings.toFixed(0)}</h2>
            <span className="text-2xl font-bold text-orange-400">€</span>
          </div>
          <p className="text-stone-300 text-[11px] font-bold mt-3 uppercase tracking-widest">*Estimado frente a comer fuera ({EATING_OUT_PRICE}€ por persona, {BREAKFAST_OUT_PRICE}€ el desayuno)</p>
        </div>
        
        <div className="bg-gradient-to-br from-teal-50 to-white p-5 rounded-[2rem] border border-teal-100 shadow-[0_5px_20px_rgba(20,184,166,0.05)] text-center flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <p className="text-teal-600/80 text-[11px] font-black uppercase tracking-widest mb-1.5 leading-tight">Magia Anti-Sobras</p>
          <h4 className="text-3xl font-black text-teal-800 drop-shadow-sm">{wasteSaved.toFixed(0)}€</h4>
          <p className="text-teal-600/50 text-[11px] font-bold mt-2 uppercase tracking-widest">*Estimación de la IA 🦸‍♂️</p>
        </div>
        
        <div className="bg-gradient-to-br from-orange-50 to-white p-5 rounded-[2rem] border border-orange-100 shadow-[0_5px_20px_rgba(249,115,22,0.05)] text-center flex flex-col justify-center hover:-translate-y-1 transition-transform duration-300">
          <p className="text-orange-600/80 text-[11px] font-black uppercase tracking-widest mb-1.5 leading-tight">Ingredientes</p>
          <h4 className="text-3xl font-black text-orange-800 drop-shadow-sm">{totalItems}</h4>
          <p className="text-orange-600/50 text-[11px] font-bold mt-2 uppercase tracking-widest">*Listos para el show 🎨</p>
        </div>
      </div>
    </div>
  );
};

interface PantryProps { ingredients: Ingredient[]; setIngredients: (i: Ingredient[]) => void; onAlert: (m: string) => void; }
const PantryView = ({ ingredients, setIngredients, onAlert }: PantryProps) => {
  const [name, setName] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanStartTime, setScanStartTime] = useState(0);
  
  const add = (n: string, cat: IngredientCat = 'pantry') => {
    if (!n.trim()) return;
    setIngredients([{ id: crypto.randomUUID(), name: n.trim(), quantity: '1', expiryStatus: 'fresh', category: cat, ...estimateExpiry(n, cat) }, ...ingredients]);
    setName('');
  };

  const [editingId, setEditingId] = useState('');
  const setExpiry = (id: string, expiresOn: string) => setIngredients(ingredients.map(i => i.id === id
    ? withCurrentStatus({ ...i, expiresOn: expiresOn || undefined, expiresEstimated: false, expiryStatus: 'fresh' as ExpiryStatus }) : i));
  const byDate = useMemo(() => [...ingredients].sort((a, b) => (a.expiresOn || (a.expiryStatus === 'fresh' ? '9999' : '0000')).localeCompare(b.expiresOn || (b.expiryStatus === 'fresh' ? '9999' : '0000'))), [ingredients]);

  const handleCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsScanning(true);
    setScanStartTime(Date.now());

    const items = await scanIngredientsFromImage(file);
      if (items && items.length > 0) {
         const newIngs = items.map(item => ({
           id: crypto.randomUUID(),
           name: item.name,
           quantity: '1',
           expiryStatus: 'fresh' as ExpiryStatus,
           category: (item.category || 'pantry') as IngredientCat,
           ...estimateExpiry(item.name || '', item.category || 'pantry')
         }));
         setIngredients([...newIngs, ...ingredients]);
         onAlert(`¡Magia visual! He añadido ${items.length} ingredientes a tu nevera. 🪄`);
      } else {
         onAlert("Mmm... La foto está un poco borrosa o no he reconocido comida. ¡Inténtalo de nuevo!");
      }
    setIsScanning(false);
  };

  const phrases = ["Tu lienzo en blanco culinario 🎨", "¡Vamos a darle vida a estos ingredientes! ✨", "Cero desperdicio, máximo sabor 🤤", "Aquí empieza la magia de hoy 🪄"];
  const randomPhrase = useMemo(() => phrases[Math.floor(Math.random() * phrases.length)], []);

  if (isScanning) {
    return (
      <div className="p-6 pt-10 h-full flex flex-col items-center justify-center">
        <PsychologicalLoader startTime={scanStartTime} mode="scanner" />
      </div>
    );
  }

  return (
    <div className="p-6 pt-10 pb-32 animate-in fade-in bg-[#FDFBF7] min-h-full">
      <h1 className="text-3xl font-black mb-2 text-stone-800">Tu Neverita 🧊</h1>
      <p className="text-stone-500 text-sm mb-6 font-medium italic">{randomPhrase}</p>
      
      <input 
        type="file" 
        accept="image/*" 
        capture="environment" 
        id="camera-input" 
        className="hidden" 
        onChange={handleCapture} 
      />
      <label 
        htmlFor="camera-input"
        className="w-full bg-gradient-to-r from-stone-800 to-stone-900 text-white p-5 rounded-[1.5rem] shadow-[0_10px_25px_rgba(0,0,0,0.15)] hover:shadow-[0_15px_35px_rgba(0,0,0,0.2)] active:scale-95 transition-all flex flex-col items-center justify-center cursor-pointer mb-6 group"
      >
        <div className="flex items-center gap-3 font-black text-lg">
           <Camera size={26} className="group-hover:animate-wiggle text-teal-400"/> Escanear Ticket o Comida
        </div>
        <span className="text-xs text-stone-300 font-medium mt-1 opacity-80 group-hover:opacity-100 transition-opacity">El Chef Mágico leerá los ingredientes por ti ✨</span>
      </label>
      
      <div className="flex gap-3 mb-6 relative z-10">
        <input 
          value={name} 
          onChange={e => setName(e.target.value)} 
          className="flex-1 min-w-0 p-4 rounded-[1.2rem] border-2 border-white bg-white shadow-[0_5px_15px_rgba(0,0,0,0.03)] outline-none font-bold text-stone-700 focus:border-teal-400 transition-all" 
          placeholder="O escríbelo aquí a mano..." 
          onKeyDown={e => e.key === 'Enter' && add(name)} 
        />
        <button onClick={() => add(name)} className="bg-teal-500 hover:bg-teal-400 text-white p-4 rounded-[1.2rem] transition-all active:scale-90 shadow-md">
          <Plus size={24}/>
        </button>
      </div>
      
      {ingredients.some(i => i.expiresEstimated) && (
         <div className="mb-6 bg-amber-50/50 p-3 rounded-[1.2rem] border border-amber-100 flex items-start gap-3">
           <div className="mt-0.5">💡</div>
           <p className="text-xs text-stone-500 font-medium leading-relaxed">
             Las fechas con "aprox." son una estimación. <b>Tócalas para poner la del envase</b>, que es la que manda.
           </p>
         </div>
      )}

      <div className="space-y-3">
        {ingredients.length === 0 && (
          <div className="text-center py-10 opacity-40 animate-pulse">
            <Utensils size={48} className="mx-auto mb-4 text-stone-500"/>
            <p className="font-bold text-lg text-stone-600">Todo vacío</p>
          </div>
        )}

        {byDate.map((i, index) => (
          <div key={i.id} className="bg-white p-4 rounded-[1.5rem] border border-stone-100 shadow-sm hover:shadow-md transition-all animate-fade-slide group" style={{ animationDelay: `${index * 40}ms` }}>
            <div className="flex justify-between items-center gap-3">
              <div className="flex items-center gap-4 min-w-0">
                <div className={`w-3 h-3 shrink-0 rounded-full shadow-sm ring-4 ${i.expiryStatus === 'urgent' ? 'bg-rose-400 ring-rose-100' : i.expiryStatus === 'soon' ? 'bg-amber-400 ring-amber-100' : 'bg-teal-400 ring-teal-100'}`}></div>
                <div className="min-w-0">
                  <p className="font-bold first-letter:uppercase text-stone-800 text-[17px] break-words">{i.name}</p>
                  <button onClick={() => setEditingId(editingId === i.id ? '' : i.id)} aria-expanded={editingId === i.id} className={`text-xs font-bold underline underline-offset-2 py-1 ${i.expiryStatus === 'urgent' ? 'text-rose-700' : i.expiryStatus === 'soon' ? 'text-amber-800' : 'text-stone-500'}`}>{expiryLabel(i)}</button>
                </div>
              </div>
              <button aria-label={`Quitar ${i.name}`} onClick={() => setIngredients(ingredients.filter(x => x.id !== i.id))} className="shrink-0 text-stone-500 hover:text-rose-500 p-2 bg-stone-50 rounded-xl active:scale-90">
                <Trash2 size={18}/>
              </button>
            </div>
            {editingId === i.id && (
              <label className="flex items-center gap-3 mt-3 pt-3 border-t border-stone-100 text-sm font-bold text-stone-600">
                Caduca el
                <input type="date" value={i.expiresOn || ''} onChange={e => setExpiry(i.id, e.target.value)} className="flex-1 min-w-0 p-3 rounded-xl border border-stone-200 bg-white"/>
              </label>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

interface Household { id: string; code: string; members: number; }

const SharedList = ({ household, onChange }: { household: Household | null; onChange: (action: 'crear' | 'unirse' | 'salir', code?: string) => Promise<void>; }) => {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const run = async (action: 'crear' | 'unirse' | 'salir') => { setBusy(true); await onChange(action, code); setBusy(false); setLeaving(false); setCode(''); };
  const invite = () => {
    const text = `Únete a nuestra lista de la compra en ${APP_NAME}: ${window.location.origin}\nEntra en Compra, pulsa "Compartir lista" y escribe este código: ${household?.code}`;
    if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text);
  };
  return (
    <section className="mb-6 bg-white border border-stone-100 rounded-[1.5rem] shadow-sm">
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="w-full p-4 flex items-center gap-3 text-left font-bold text-stone-700">
        <User size={20} className="text-teal-600 shrink-0"/>
        <span className="flex-1">{household ? (household.members > 1 ? `Lista compartida entre ${household.members}` : 'Lista compartida: falta invitar') : 'Compartir lista'}</span>
        <ChevronRight size={18} className={`text-stone-500 transition-transform ${open ? 'rotate-90' : ''}`}/>
      </button>
      {open && (household ? (
        <div className="px-4 pb-4 space-y-3">
          <p className="text-sm text-stone-600">Pasa este código a quien quieras que vea y cambie la lista:</p>
          <p className="text-center text-xl font-black tracking-widest bg-stone-50 rounded-xl p-3 select-all">{household.code}</p>
          <button onClick={invite} className="w-full py-3 bg-stone-900 text-white rounded-xl font-bold active:scale-95">Enviar invitación</button>
          {leaving
            ? <button disabled={busy} onClick={() => run('salir')} className="w-full py-3 bg-rose-700 text-white rounded-xl font-bold">Sí, dejar de compartir</button>
            : <button onClick={() => setLeaving(true)} className="w-full py-2 text-rose-700 font-bold text-sm underline">Dejar de compartir</button>}
        </div>
      ) : (
        <div className="px-4 pb-4 space-y-3">
          <p className="text-sm text-stone-600">Ver y tachar la misma lista en varios móviles. Lo que ya tienes apuntado también se compartirá.</p>
          <button disabled={busy} onClick={() => run('crear')} className="w-full py-3 bg-stone-900 text-white rounded-xl font-bold active:scale-95 disabled:opacity-50">Crear código para invitar</button>
          <div className="flex gap-2">
            <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} aria-label="Código de invitación" placeholder="Tengo un código" className="flex-1 min-w-0 p-3 rounded-xl border border-stone-200 font-bold"/>
            <button disabled={busy || !code.trim()} onClick={() => run('unirse')} className="px-5 bg-teal-700 text-white rounded-xl font-bold disabled:opacity-50">Unirme</button>
          </div>
        </div>
      ))}
    </section>
  );
};

interface ShoppingProps { sharing: React.ReactNode; list: ShoppingItem[]; allergies: string[]; diet: string; setList: (l: ShoppingItem[]) => void; onAlert: (m: string) => void; }
const ShoppingView = ({ sharing, list, allergies, diet, setList, onAlert }: ShoppingProps) => {
  const [n, setN] = useState('');
  
  const add = () => { 
    if (n.trim()) { 
      setList([{ id: crypto.randomUUID(), name: n.trim(), checked: false }, ...list]); 
      setN(''); 
    } 
  };
  
  const toggle = (id: string) => { 
    setList(list.map((x: any) => x.id === id ? { ...x, checked: !x.checked } : x)); 
  };
  
  const share = () => {
    const txt = `🛒 Lista ${APP_NAME}\n\n` + list.map((i: any) => `${i.checked ? '✅' : '⬜'} ${i.name}`).join('\n');
    if (navigator.share) {
      navigator.share({ title: 'Lista de Compra', text: txt }).catch(console.error);
    } else {
      const dummy = document.createElement("textarea");
      document.body.appendChild(dummy);
      dummy.value = txt;
      dummy.select();
      document.execCommand("copy");
      document.body.removeChild(dummy);
      onAlert("¡Copiado al portapapeles!");
    }
  };

  return (
    <div className="p-6 pt-10 pb-32 bg-[#FDFBF7] min-h-full animate-in fade-in">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-black text-stone-800">Lista de la compra 🛒</h1>
        {list.length > 0 && (
          <button onClick={share} className="p-3 bg-white border border-stone-100 rounded-xl text-stone-500 shadow-sm active:scale-90 transition-all hover:text-stone-800">
            <Share2 size={20}/>
          </button>
        )}
      </div>

      {sharing}
      
      <div className="flex gap-3 mb-8">
        <input 
          value={n} 
          onChange={e => setN(e.target.value)} 
          className="flex-1 min-w-0 p-4 rounded-[1.2rem] border-2 border-white bg-white shadow-sm font-bold text-stone-700 focus:border-orange-400 transition-all" 
          placeholder="¿Qué falta en casa?" 
          onKeyDown={e => e.key === 'Enter' && add()} 
        />
        <button onClick={add} className="bg-orange-400 hover:bg-orange-500 text-white p-4 rounded-[1.2rem] shadow-md active:scale-90">
          <Plus size={24}/>
        </button>
      </div>
      
      <div className="space-y-3">
        {list.length === 0 ? (
          <div className="text-center py-24 opacity-40">
            <ShoppingCart size={56} className="mx-auto mb-4 text-stone-500"/>
            <p className="font-bold text-lg text-stone-600">Todo comprado.</p>
          </div>
        ) : (
          list.map((i: any) => (
            <div key={i.id} onClick={() => toggle(i.id)} className={`p-5 rounded-[1.5rem] border flex items-center gap-4 cursor-pointer transition-all duration-300 animate-fade-slide active:scale-[0.98] ${i.checked ? 'opacity-50 bg-stone-50 border-transparent' : 'bg-white border-stone-100 shadow-sm hover:shadow-md'}`}>
              <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center ${i.checked ? 'bg-teal-500 border-teal-500' : 'border-stone-300 bg-stone-50'}`}>
                {i.checked && <Check size={16} className="text-white animate-pop-in" strokeWidth={3}/>}
              </div>
              <span className={`text-[17px] font-bold ${i.checked ? 'line-through text-stone-500' : 'text-stone-800'}`}>{i.name}
                {!i.checked && (isForbiddenFood(i.name, allergies, diet).length > 0
                  ? <span className="block mt-1 text-xs font-bold text-rose-700">🚫 No encaja con: {isForbiddenFood(i.name, allergies, diet).join(', ')}</span>
                  : needsLabelCheck(i.name, allergies) && <LabelCheck />)}
              </span>
            </div>
          ))
        )}
      </div>
      
      {list.some((i: any) => i.checked) && (
        <button onClick={() => setList(list.filter((x: any) => !x.checked))} className="w-full mt-10 py-5 bg-rose-50 text-rose-600 font-black rounded-[1.5rem] uppercase tracking-widest text-sm active:scale-95 shadow-sm">
          Barrer lo comprado 🧹
        </button>
      )}
    </div>
  );
};

interface HistoryProps { history: Recipe[]; onDeleteAll: () => void; onDeleteRecipe: (index: number) => void; onViewRecipe: (r: Recipe) => void; }
const HistoryView = ({ history, onDeleteAll, onDeleteRecipe, onViewRecipe }: HistoryProps) => {
  const [search, setSearch] = useState('');
  const filtered = history.filter((r: any) => (r.title || '').toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="p-6 pt-10 pb-32 bg-[#FDFBF7] min-h-full animate-in fade-in">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-black text-stone-800">Tu Recetario 📖</h1>
          <p className="text-stone-500 text-sm font-medium italic mt-1">El libro de hechizos del Chef.</p>
        </div>
        {history.length > 0 && (
          <button onClick={onDeleteAll} className="text-rose-400 p-3 bg-white rounded-xl shadow-sm border border-stone-100 hover:bg-rose-50 transition-colors active:scale-90">
            <Trash size={20}/>
          </button>
        )}
      </div>

      {history.length > 0 && (
        <div className="relative mb-8 shadow-sm group">
          <Search className="absolute left-5 top-5 text-stone-500 transition-colors group-focus-within:text-teal-500" size={20}/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar esa receta tan rica..." className="w-full p-4 pl-14 bg-white border-2 border-transparent shadow-sm rounded-[1.5rem] outline-none font-bold text-stone-700 focus:border-teal-400 transition-all" />
        </div>
      )}
      
      {filtered.length === 0 ? (
        <div className="text-center py-24 opacity-40">
          <Star size={56} className="mx-auto mb-4 text-stone-500"/>
          <p className="font-bold text-lg text-stone-600">Sin magia guardada.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.length > 0 && !search && (
             <div className="mb-6">
               <span className="text-[11px] font-black text-teal-600 uppercase tracking-widest mb-2 block ml-2">Tu última obra maestra ✨</span>
               <div onClick={() => onViewRecipe(filtered[0])} className="bg-gradient-to-br from-stone-900 to-stone-800 text-white p-6 rounded-[2rem] shadow-lg relative overflow-hidden group cursor-pointer active:scale-[0.98]">
                 <div className="absolute -right-4 -top-4 text-8xl opacity-20 group-hover:scale-110 transition-transform duration-500">
                   {getEmojiForRecipe(filtered[0].title)}
                 </div>
                 <div className="relative z-10">
                   <h3 className="text-2xl font-black mb-3 pr-10 leading-tight">{filtered[0].title}</h3>
                   <div className="flex gap-3">
                     <span className="bg-white/20 backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"><Clock size={14}/> {filtered[0].time}</span>
                     <span className="bg-orange-500/80 backdrop-blur-md px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1"><Flame size={14}/> {filtered[0].calories} kcal</span>
                   </div>
                 </div>
               </div>
             </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            {filtered.map((r: any, i: number) => {
              if (!search && i === 0) return null; 
              const realIndex = history.findIndex(h => h.id === r.id || (h.title === r.title && h.date === r.date));
              
              return (
                <div key={r.id || i} onClick={() => onViewRecipe(r)} className="bg-white p-4 rounded-[1.5rem] border border-stone-100 shadow-sm flex items-center gap-4 cursor-pointer active:scale-[0.98]">
                  <div className="w-16 h-16 shrink-0 bg-stone-50 rounded-[1.2rem] flex items-center justify-center text-3xl shadow-inner">
                    {getEmojiForRecipe(r.title)}
                  </div>
                  <div className="flex-1 pr-2 min-w-0">
                    <h3 className="text-base font-black text-stone-800 leading-tight mb-1 group-hover:text-teal-600 transition-colors">{r.title}</h3>
                    <p className="text-xs text-stone-500 font-bold flex items-center gap-1">
                      <Clock size={12}/> {r.time} • <Leaf size={12} className="text-teal-400 ml-1"/> +{r.wasteValue}€
                    </p>
                  </div>
                  <button onClick={(e) => { e.stopPropagation(); onDeleteRecipe(realIndex); }} className="bg-stone-50 p-2 rounded-xl text-stone-300 active:scale-90">
                    <Trash2 size={16}/>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface TribeSettingsProps { profile: UserProfile; setProfile: (p: UserProfile) => void; onClose: () => void; onLogout: () => void; onAlert: (m:string)=>void; onOpenPaywall: () => void; onDeleteAccount: () => void; hasHealthConsent: boolean; onAskConsent: () => void; onWithdrawConsent: () => void; }
const TribeSettings = ({ profile, setProfile, onClose, onLogout, onAlert, onOpenPaywall, onDeleteAccount, hasHealthConsent, onAskConsent, onWithdrawConsent }: TribeSettingsProps) => {
  const [l, setL] = useState(profile);
  const [customAllergy, setCustomAllergy] = useState('');
  const [pushGranted, setPushGranted] = useState(false);
  const [isScanningDiet, setIsScanningDiet] = useState(false);
  const [dietScanStartTime, setDietScanStartTime] = useState(0);

  useEffect(() => {
    setL(profile);
    if (typeof window !== 'undefined' && OneSignal && isOneSignalInitialized) {
      setPushGranted(Notification.permission === "granted");
    }
  }, [profile]);

  const toggleAllergy = (allergy: string) => {
    const current = Array.isArray(l.allergies) ? l.allergies : [];
    setL({ ...l, allergies: current.includes(allergy) ? current.filter((a: string) => a !== allergy) : [...current, allergy] });
  };
  
  const addCustomAllergy = () => {
    if (customAllergy.trim() && !(l.allergies || []).includes(customAllergy.trim())) { toggleAllergy(customAllergy.trim()); setCustomAllergy(''); }
  };

  const requestNotifications = async () => {
    try {
      if (typeof window !== 'undefined' && OneSignal && isOneSignalInitialized) {
        await OneSignal.Slidedown.promptPush();
        setPushGranted(Notification.permission === "granted");
      } else { onAlert("Las notificaciones están bloqueadas en tu navegador o dispositivo."); }
    } catch (error) { onAlert("Algo falló al pedir permisos."); }
  };

  // 🚀 LA MAGIA DE SUBIR EL PDF DE LA DIETA
  const handleDietUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > MAX_FILE_BYTES) return onAlert("Ese PDF pesa demasiado para el Chef. Prueba con uno de menos de 3 MB. 📄");

    setIsScanningDiet(true);
    setDietScanStartTime(Date.now());

    const dietSummary = await scanDietPDF(file);
      if (dietSummary) {
         setL({ ...l, dietContext: dietSummary, style: 'Dieta Médica/Nutricionista' });
         onAlert(`¡Dieta escaneada con éxito! El Chef ha memorizado tus calorías y platos recomendados. 🩺✨`);
      } else {
         onAlert("Mmm... No he podido leer bien ese PDF. ¿Estás seguro de que es un documento de texto claro?");
      }
    setIsScanningDiet(false);
  };

  if (isScanningDiet) {
    return (
      <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-md flex items-center justify-center p-4 z-[100] animate-in fade-in duration-300">
         <div className="w-full max-w-md">
            <PsychologicalLoader startTime={dietScanStartTime} mode="diet" />
         </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-md flex items-end justify-center p-4 z-[100] animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-[3rem] p-8 shadow-[0_-20px_60px_rgba(0,0,0,0.2)] animate-in slide-in-from-bottom-8 border-t border-white/50 relative overflow-hidden max-h-[90vh] overflow-y-auto no-scrollbar">
        <div className="w-16 h-1.5 bg-stone-300/50 rounded-full mx-auto mb-6"></div>
        <button onClick={onClose} className="absolute top-6 right-6 text-stone-500 hover:text-stone-800 bg-stone-50 p-2 rounded-full active:scale-90"><X size={20}/></button>
        <h2 className="text-2xl font-black text-stone-800 mb-6 flex items-center gap-2"><Settings2 className="text-teal-500"/> Ajustes Globales</h2>
        
        <button onClick={onOpenPaywall} className="w-full mb-8 py-5 bg-gradient-to-r from-amber-400 to-orange-500 text-white rounded-[1.5rem] font-black text-lg shadow-[0_10px_25px_rgba(245,158,11,0.4)] active:scale-95 transition-all flex justify-center items-center gap-2">
          <Crown size={22} className="animate-wiggle" /> Hacerse PRO
        </button>

        <div className="space-y-8">
          
          {/* 🚀 CAJA DE LA DIETA NUTRICIONAL */}
          <div className="bg-teal-50/50 rounded-[1.5rem] p-5 border border-teal-100 shadow-sm relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-teal-100 rounded-full blur-3xl -mr-10 -mt-10"></div>
            <h4 className="font-black text-teal-900 mb-2 flex items-center gap-2"><FileText size={18} className="text-teal-500"/> Tu Plan Nutricional</h4>
            
            {l.dietContext ? (
               <div className="relative z-10">
                 <p className="text-xs text-teal-800 font-medium mb-4 line-clamp-3 leading-relaxed border-l-2 border-teal-300 pl-3">
                   {l.dietContext}
                 </p>
                 <button onClick={() => setL({...l, dietContext: undefined})} className="text-[11px] font-black uppercase tracking-widest text-rose-500 bg-rose-50 px-3 py-1.5 rounded-lg active:scale-95">Borrar Dieta</button>
               </div>
            ) : (
               <div className="relative z-10">
                 <p className="text-xs text-teal-700/80 font-medium mb-4 leading-relaxed">
                   Sube el PDF de tu nutricionista. El Chef lo leerá y adaptará todo el Batch Cooking a tus calorías exactas.
                 </p>
                 <input type="file" accept=".pdf" id="diet-upload" className="hidden" onChange={handleDietUpload} />
                 <label htmlFor="diet-upload" onClick={e => { if (!hasHealthConsent) { e.preventDefault(); onAskConsent(); } }} className="bg-teal-500 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2 w-fit">
                   <Plus size={16} /> Subir Dieta PDF
                 </label>
               </div>
            )}
          </div>

          <div>
            <label className="text-[11px] font-black text-stone-500 uppercase tracking-widest mb-3 block">Comensales y Edades</label>
            <div className="flex gap-4 items-center mb-4 bg-stone-50 p-2 rounded-[1.5rem] w-fit border border-stone-100">
              <button onClick={() => setL({ ...l, people: Math.max(1, l.people - 1) })} className="w-12 h-12 rounded-[1rem] bg-white shadow-sm font-black text-xl text-stone-600 active:scale-90">-</button>
              <span className="text-2xl font-black text-stone-800 w-8 text-center">{l.people}</span>
              <button onClick={() => setL({ ...l, people: l.people + 1 })} className="w-12 h-12 rounded-[1rem] bg-teal-500 text-white shadow-md font-black text-xl active:scale-90">+</button>
            </div>
            <input value={l.ages} onChange={e => setL({ ...l, ages: e.target.value })} placeholder="Ej: 2 Adultos, 1 Niño (5 años)" className="w-full p-4 bg-white rounded-xl font-bold border border-stone-200 outline-none focus:border-teal-400 text-stone-700 text-sm shadow-sm" />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[11px] font-black text-stone-500 uppercase tracking-widest mb-2 block">Dieta</label>
              <select value={l.style} onChange={e => setL({ ...l, style: e.target.value })} className="w-full p-4 bg-white rounded-xl font-bold border border-stone-200 outline-none focus:border-teal-400 text-stone-700 text-sm shadow-sm">
                {DIET_OPTIONS.map(d => <option key={d.id} value={d.id}>{d.id}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-black text-stone-500 uppercase tracking-widest mb-2 block">Robot</label>
              <select value={l.robot} onChange={e => setL({ ...l, robot: e.target.value })} className="w-full p-4 bg-white rounded-xl font-bold border border-stone-200 outline-none focus:border-teal-400 text-stone-700 text-sm shadow-sm">
                {ROBOT_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-black text-stone-500 uppercase tracking-widest mb-3 flex justify-between">
              <span>Alergias / Odios</span>
              <span className="bg-orange-100 text-orange-600 px-2 py-0.5 rounded-md">{Array.isArray(l.allergies) ? l.allergies.length : 0} Activas</span>
            </label>
            <div className="flex gap-2 mb-4">
              <input value={customAllergy} onChange={e => setCustomAllergy(e.target.value)} placeholder="Ej: Canela..." className="flex-1 p-3 rounded-xl border border-stone-200 outline-none focus:border-orange-400 font-bold text-sm bg-white shadow-sm" onKeyDown={e => e.key === 'Enter' && addCustomAllergy()} />
              <button onClick={addCustomAllergy} className="bg-stone-800 text-white px-5 rounded-xl font-bold text-sm shadow-md active:scale-95">Añadir</button>
            </div>
            <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto no-scrollbar pb-4">
              {Array.from(new Set([...(l.allergies || []), ...ALLERGENS, ...DISLIKES_OPTIONS])).map(a => {
                const isSel = (l.allergies || []).includes(a as string);
                return (
                  <button key={a as string} onClick={() => toggleAllergy(a as string)} className={`px-4 py-2.5 rounded-xl font-bold text-xs transition-all active:scale-95 ${isSel ? 'bg-orange-400 text-white shadow-md' : 'bg-stone-50 text-stone-500 hover:bg-stone-100'}`}>
                    {a as string}
                  </button>
                );
              })}
            </div>
          </div>
          
          <div className="pt-4 border-t border-stone-100 space-y-3">
            {!pushGranted ? (
              <button onClick={requestNotifications} className="w-full py-4 bg-teal-50 text-teal-600 rounded-[1.2rem] font-bold text-sm flex justify-center items-center gap-2 active:scale-95"><Bell size={18}/> Activar avisos en este móvil</button>
            ) : (
              <div className="w-full py-4 bg-stone-50 text-stone-500 rounded-[1.2rem] font-bold text-sm flex justify-center items-center gap-2 border border-stone-100"><CheckCircle2 size={18} className="text-teal-500"/> Avisos activos</div>
            )}
            <button onClick={() => { setProfile(l); onClose(); }} className="w-full py-5 bg-stone-900 text-white rounded-[1.2rem] font-black text-lg shadow-lg active:scale-95 flex justify-center items-center gap-2"><Save size={20}/> Guardar Cambios</button>
            <button onClick={onLogout} className="w-full py-4 text-rose-500 bg-rose-50 rounded-[1.2rem] font-bold text-xs uppercase tracking-widest flex justify-center items-center gap-2 active:scale-95"><User size={16}/> Cerrar Sesión</button>
            {hasHealthConsent && <button onClick={onWithdrawConsent} className="w-full py-2 text-stone-500 font-bold text-xs underline">Retirar mi permiso para usar dieta y alergias</button>}
            <button onClick={onDeleteAccount} className="w-full py-2 text-rose-600 font-bold text-xs underline">Eliminar mi cuenta</button>
            <p className="text-center text-xs text-stone-500"><a href="/privacidad" className="underline">Privacidad</a> · <a href="/terminos" className="underline">Términos</a></p>
          </div>
        </div>
      </div>
    </div>
  );
};

interface PlannerProps { leftOut: Ingredient[]; mixes: { name: string; use?: boolean; onToggle: () => void }[]; gutFriendly: boolean; setGutFriendly: (on: boolean) => void; plan: MealPlan | null; onReset: () => void; loading: boolean; loadingStartTime: number; onGenerate: (request: MenuRequest) => void; fridge: Ingredient[]; planType: 'daily'|'batch'; setPlanType: (t: 'daily'|'batch') => void; mode: 'aprovechamiento'|'chef'; setMode: (m: 'aprovechamiento'|'chef') => void; profile: UserProfile; onViewRecipe: (r: Recipe) => void; batchConfig: BatchConfig; setBatchConfig: (c: BatchConfig) => void; onAddMissingToShoppingList: (i: string[]) => void; onMoreIdeas: (meal: Meal, hint: string) => void; onOpenSettings: () => void; }
const PlannerView = ({ fridge, leftOut, mixes, gutFriendly, setGutFriendly, plan, onReset, loading, loadingStartTime, onGenerate, planType, setPlanType, mode, setMode, profile, onViewRecipe, batchConfig, setBatchConfig, onAddMissingToShoppingList, onMoreIdeas, onOpenSettings }: PlannerProps) => {
  // Se recuerda lo elegido para no volver a empezar al salir de una receta
  const [saved] = useState(() => { try { return JSON.parse(localStorage.getItem('platoplan_plan_choice') || 'null') || {}; } catch { return {}; } });
  const phases = MEALS.map(m => m.id).filter(id => optionsFor(plan, id).length > 0);
  const [swipePhase, setSwipePhase] = useState<Meal | 'done'>(saved.phase === 'done' || phases.includes(saved.phase) ? saved.phase : phases[0] || 'done');
  // Plato que se está viendo de cada comida. Si iguala al número de opciones, ya se han visto todas.
  const [picked, setPicked] = useState<Partial<Record<Meal, number>>>(() => saved.picked || Object.fromEntries(MEALS.map(m => [m.id, saved.rejected?.[m.id] ? 1 : 0])));
  const [revisiting, setRevisiting] = useState(!!saved.revisiting);
  const [hint, setHint] = useState('');
  const [animationClass, setAnimationClass] = useState('');
  
  const [craving, setCraving] = useState('');
  const [skip, setSkip] = useState<string[]>([]);
  const [other, setOther] = useState('');
  const chosen = (meal: Meal): Recipe | undefined => { const options = optionsFor(plan, meal); return options[Math.min(picked[meal] || 0, options.length - 1)]; };
  const seenAll = swipePhase !== 'done' && (picked[swipePhase] || 0) >= optionsFor(plan, swipePhase).length;
  // Del menú del día solo cuentan los platos elegidos, no todas las opciones
  const missing = useMemo(() => {
    if (plan?.type !== 'daily') return plan?.shopping_list || [];
    const recipes = phases.map(chosen).filter((recipe): recipe is Recipe => !!recipe);
    // Si algún plato no trae su compra, se usa también la lista general para no dejarse nada
    const general = recipes.every(recipe => Array.isArray(recipe.to_buy)) ? [] : plan.shopping_list || [];
    return [...new Set([...recipes.flatMap(recipe => asArray(recipe.to_buy).map(getSafeString)), ...general])].filter(item => item && !plan.bought?.includes(item));
  }, [plan, picked]);
  const planConflicts = useMemo(() => {
    if (!plan) return '';
    const shown = plan.type === 'batch' ? plan : { type: plan.type, shopping_list: swipePhase === 'done' ? missing : [], ...Object.fromEntries((swipePhase === 'done' ? phases : [swipePhase]).map(meal => [meal, chosen(meal)])) } as MealPlan;
    return describeConflicts(shown, asAllergyList(profile.allergies), profile.style);
  }, [plan, profile, picked, swipePhase, missing]);

  useEffect(() => {
    if (plan?.type === 'daily') localStorage.setItem('platoplan_plan_choice', JSON.stringify({ phase: swipePhase, picked, revisiting }));
  }, [plan, swipePhase, picked, revisiting]);

  const pick = (meal: Meal, index: number) => setPicked(current => ({ ...current, [meal]: index }));

  const handleSwipe = (direction: 'left' | 'right') => {
    setAnimationClass(direction === 'left' ? 'animate-swipe-left' : 'animate-swipe-right');
    setTimeout(() => {
      if (swipePhase !== 'done') {
        if (direction === 'left') pick(swipePhase, (picked[swipePhase] || 0) + 1);
        else { setSwipePhase((!revisiting && phases[phases.indexOf(swipePhase) + 1]) || 'done'); setRevisiting(false); setHint(''); }
      }
      setAnimationClass('');
    }, 750); 
  };

  const renderTinderCard = (title: string, r: any) => {
    if (!r || !r.title) return null;
    return (
      <div className={`bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-[0_20px_50px_rgba(0,0,0,0.08)] relative overflow-hidden flex flex-col items-center text-center ${animationClass}`}>
        <div className="w-24 h-24 bg-stone-50 rounded-full flex items-center justify-center text-5xl mb-6 shadow-inner">{getEmojiForRecipe(r.title)}</div>
        <span className="text-[11px] font-black text-stone-300 uppercase tracking-[0.2em] mb-2">{title} Propuesta{swipePhase !== 'done' && ` · ${(picked[swipePhase] || 0) + 1} de ${optionsFor(plan, swipePhase).length}`}</span>
        <h3 className="text-3xl font-black text-stone-800 leading-tight mb-4">{r.title}</h3>
        
        <div className="flex gap-3 mb-4 justify-center w-full">
          <span className="text-xs font-bold text-stone-600 flex items-center gap-1 bg-stone-50 px-3 py-1.5 rounded-xl"><Clock size={14} className="text-teal-500"/> {r.time || 'Rápido'}</span>
          <span className="text-xs font-bold text-stone-600 flex items-center gap-1 bg-stone-50 px-3 py-1.5 rounded-xl"><Flame size={14} className="text-orange-500"/> {r.calories || 0} kcal</span>
        </div>

        {r.health_benefit && (
          <div className="mb-6 px-4 py-2 bg-teal-50/50 rounded-xl border border-teal-100">
            <p className="text-xs font-black text-teal-700">✨ {r.health_benefit}</p>
          </div>
        )}

        <p className="text-sm text-stone-500 font-medium italic leading-relaxed mb-8 px-4">"{r.description}"</p>
        
        <div className="flex gap-4 w-full mt-auto pt-4 border-t border-stone-50">
          <button onClick={() => handleSwipe('left')} className="flex-1 py-5 bg-stone-100 text-stone-500 rounded-2xl font-black text-sm uppercase tracking-widest flex flex-col items-center gap-1 active:scale-90"><XOctagon size={24}/> Paso</button>
          <button onClick={() => handleSwipe('right')} className="flex-1 py-5 bg-rose-500 text-white rounded-2xl font-black text-sm uppercase tracking-widest flex flex-col items-center gap-1 active:scale-90 shadow-lg"><Heart size={24}/> ¡Lo quiero!</button>
        </div>
        {swipePhase !== 'done' && (picked[swipePhase] || 0) > 0 && <button onClick={() => pick(swipePhase, picked[swipePhase]! - 1)} className="mt-4 p-3 text-sm font-black text-stone-600 underline flex items-center gap-1"><ChevronLeft size={16}/> Ver la anterior</button>}
      </div>
    );
  };

  const renderSeenAll = (meal: Meal) => {
    const name = MEALS.find(m => m.id === meal)!.name.toLowerCase();
    return (
      <div className="bg-white p-6 rounded-[2.5rem] border border-stone-100 shadow-[0_20px_50px_rgba(0,0,0,0.08)] animate-in fade-in">
        <h3 className="text-2xl font-black text-stone-800 leading-tight mb-2">¿Ninguna te convence? 🤔</h3>
        <p className="text-sm text-stone-600 font-medium mb-5">Pide otras ideas solo para {meal === 'breakfast' ? 'el' : 'la'} {name}. Lo demás del menú no cambia.</p>
        <input value={hint} onChange={e => setHint(e.target.value)} aria-label="Una pista para el Chef" placeholder="Una pista (opcional): más ligero..." className="w-full p-4 mb-3 bg-stone-50 border-2 border-stone-100 rounded-[1.5rem] outline-none font-bold text-stone-700 focus:border-teal-400"/>
        <button onClick={() => onMoreIdeas(meal, hint)} className="w-full py-5 bg-stone-900 text-white rounded-[1.5rem] font-black active:scale-95 flex items-center justify-center gap-2"><ChefHat size={20}/> Dame otras 2 ideas ✨</button>
        <p className="text-sm font-black text-stone-800 mt-8 mb-3">O vuelve a una de las que has visto:</p>
        <div className="space-y-3">
          {optionsFor(plan, meal).map((recipe, index) => (
            <button key={recipe.id || index} onClick={() => pick(meal, index)} className="w-full bg-stone-50 p-4 rounded-[1.5rem] flex items-center gap-4 text-left active:scale-[0.98]">
              <span className="text-2xl">{getEmojiForRecipe(recipe.title)}</span>
              <span className="flex-1 font-black text-stone-800 text-sm leading-tight">{recipe.title}</span>
              <ChevronRight size={18} className="text-stone-500 shrink-0"/>
            </button>
          ))}
        </div>
      </div>
    );
  };

  const daysToRender = plan?.type === 'batch' ? plan.days : [{ day: 1, breakfast: chosen('breakfast'), lunch: chosen('lunch'), dinner: chosen('dinner') }];

  return (
    <div className="p-6 pt-10 pb-32 animate-in fade-in bg-[#FDFBF7] min-h-full">
      <CustomStyles/>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-black text-stone-800 tracking-tight">Hacer Magia ✨</h1>
      </div>

      {!plan && !loading && (
        <div className="mb-8 bg-white p-5 rounded-[2rem] border border-stone-100 shadow-sm relative overflow-hidden">
          {profile.dietContext && <div className="absolute top-0 right-0 w-2 h-full bg-teal-400"></div>}
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs font-black text-teal-600 bg-teal-50 px-3 py-1 rounded-lg uppercase tracking-widest">Paso 1</span>
            <button onClick={onOpenSettings} className="text-xs font-bold text-stone-500 underline hover:text-stone-600">Editar Ajustes</button>
          </div>
          <h3 className="font-black text-stone-800 mb-1">¿Para quién cocinamos?</h3>
          <p className="text-sm text-stone-500 font-medium capitalize mb-2">{profile.people} personas • Dieta {profile.style}</p>
          
          {profile.dietContext && (
            <div className="mt-3 bg-teal-50/50 p-3 rounded-xl border border-teal-100 flex items-center gap-2">
              <FileText size={16} className="text-teal-500" />
              <span className="text-xs font-bold text-teal-800">Modo Clínico: El Chef adaptará todo a tu PDF.</span>
            </div>
          )}
        </div>
      )}

      {plan && !loading && (
        <button onClick={onReset} className="w-full mb-8 py-5 bg-rose-50 text-rose-600 font-black rounded-[1.5rem] flex items-center justify-center gap-2 active:scale-95 hover:bg-rose-100 transition-all"><Trash2 size={18}/> Empezar de cero</button>
      )}
      
      {!plan && !loading && (
        <div className="animate-in slide-in-from-bottom-8 duration-500">
          <div className="mb-2 flex items-center gap-2">
             <span className="text-xs font-black text-teal-600 bg-teal-50 px-3 py-1 rounded-lg uppercase tracking-widest">Paso 2</span>
             <h3 className="font-black text-stone-800">¿Qué menú te preparo?</h3>
          </div>
          <div className="bg-stone-100/80 p-1.5 rounded-[1.5rem] flex mb-8 shadow-inner">
            <button onClick={() => setPlanType('daily')} className={`flex-1 py-4 text-sm font-black rounded-[1.2rem] transition-all duration-300 ${planType === 'daily' ? 'bg-white text-stone-900 shadow-md' : 'text-stone-500 hover:text-stone-700'}`}>Menú del día</button>
            <button onClick={() => setPlanType('batch')} className={`flex-1 py-3 text-sm font-black rounded-[1.2rem] flex flex-col items-center justify-center transition-all duration-300 ${planType === 'batch' ? 'bg-white text-stone-900 shadow-md' : 'text-stone-500 hover:text-stone-700'}`}>
              <span className="flex items-center gap-2"><CalendarDays size={16}/> Batchcooking</span>
              <span className={`text-[11px] font-bold mt-0.5 ${planType === 'batch' ? 'opacity-50' : 'opacity-40'}`}>(Toda la semana)</span>
            </button>
          </div>

          {planType === 'batch' && (
            <div className="bg-white p-6 rounded-[2rem] border border-stone-100 mb-8 shadow-sm animate-in zoom-in-95 duration-300">
              <p className="font-black text-stone-800 mb-4 text-sm uppercase tracking-widest flex items-center gap-2"><CalendarDays size={16} className="text-orange-500"/> ¿Cuántos días te resuelvo?</p>
              <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 -mx-2 px-2">
                {[2, 3, 4, 5, 6, 7].map(d => (
                  <button key={d} onClick={() => setBatchConfig({ ...batchConfig, days: d })} className={`w-14 h-14 rounded-[1.2rem] font-black text-xl flex-shrink-0 transition-all duration-300 border-2 active:scale-90 ${batchConfig.days === d ? 'bg-teal-500 text-white border-teal-500 shadow-md transform scale-110' : 'bg-stone-50 border-transparent text-stone-500'}`}>{d}</button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white p-6 rounded-[2rem] border border-stone-100 mb-8 shadow-sm">
            <p className="font-black text-stone-800 mb-4 flex items-center gap-2"><Utensils size={16} className="text-teal-600"/> ¿Para qué comidas?</p>
            <div className="flex gap-2">
              {MEALS.map(({ id, name, plural }) => {
                const on = batchConfig.meals.includes(id);
                return (
                  <button key={id} aria-pressed={on} onClick={() => { const meals = on ? batchConfig.meals.filter(x => x !== id) : [...batchConfig.meals, id]; if (meals.length > 0) setBatchConfig({ ...batchConfig, meals }); }} className={`flex-1 py-4 rounded-[1.2rem] text-sm font-black transition-all border-2 active:scale-95 ${on ? 'border-orange-400 bg-orange-50 text-orange-700 shadow-sm' : 'border-transparent bg-stone-50 text-stone-500'}`}>
                    {planType === 'batch' ? plural : name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-2 flex items-center gap-2">
             <span className="text-xs font-black text-teal-600 bg-teal-50 px-3 py-1 rounded-lg uppercase tracking-widest">Paso 3</span>
             <h3 className="font-black text-stone-800">Elige la Magia</h3>
          </div>
          <div className="flex gap-3 mb-8">
            <button onClick={() => setMode('aprovechamiento')} className={`flex-1 py-4 text-xs font-black rounded-[1.5rem] border-2 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all duration-300 ${mode === 'aprovechamiento' ? 'bg-teal-50 border-teal-300 text-teal-800 shadow-sm' : 'bg-white border-stone-100 text-stone-500 hover:bg-stone-50'}`}>
              <span className="flex items-center gap-1.5 text-sm"><Leaf size={20} className={mode === 'aprovechamiento' ? 'animate-wiggle' : ''}/> CERO SOBRAS</span>
              <span className="text-[11px] font-bold opacity-60">Usa solo lo de tu nevera</span>
            </button>
            <button onClick={() => setMode('chef')} className={`flex-1 py-4 text-xs font-black rounded-[1.5rem] border-2 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all duration-300 ${mode === 'chef' ? 'bg-orange-50 border-orange-300 text-orange-800 shadow-sm' : 'bg-white border-stone-100 text-stone-500 hover:bg-stone-50'}`}>
              <span className="flex items-center gap-1.5 text-sm"><Sparkles size={20} className={mode === 'chef' ? 'animate-pulse' : ''}/> MODO CHEF</span>
              <span className="text-[11px] font-bold opacity-60">El Chef crea libremente</span>
            </button>
          </div>

          <div className="mb-8">
            <div className="mb-2 flex items-center gap-2">
               <span className="text-xs font-black text-teal-600 bg-teal-50 px-3 py-1 rounded-lg uppercase tracking-widest">Opcional</span>
               <h3 className="font-black text-stone-800">¿Tienes algún antojo? 🤤</h3>
            </div>
            <div className="relative group">
              <Search className="absolute left-5 top-5 text-stone-500 group-focus-within:text-teal-500 transition-colors" size={20}/>
              <input 
                value={craving} 
                onChange={e => setCraving(e.target.value)} 
                placeholder="Ej: Tostada con aguacate, pollo al horno..." 
                className="w-full p-5 pl-14 bg-white border-2 border-stone-100 shadow-sm rounded-[1.5rem] outline-none font-bold text-stone-700 focus:border-teal-400 transition-all" 
              />
            </div>
          </div>
          
          <div className="mb-8">
            <div className="mb-2 flex items-center gap-2">
               <span className="text-xs font-black text-teal-600 bg-teal-50 px-3 py-1 rounded-lg uppercase tracking-widest">Opcional</span>
               <h3 className="font-black text-stone-800">¿Hoy sin algo? 🙅</h3>
            </div>
            <p className="text-sm text-stone-500 font-medium mb-3">{fridge.length > 0 ? 'Toca lo que no quieras en este menú. Sigue en tu nevera para otro día.' : 'Solo para este menú.'}</p>
            {fridge.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-3">
                {fridge.map(i => {
                  const off = skip.includes(i.id);
                  return <button key={i.id} aria-pressed={off} onClick={() => setSkip(off ? skip.filter(id => id !== i.id) : [...skip, i.id])} className={`px-4 py-3 rounded-full text-sm font-bold border-2 active:scale-95 transition-all ${off ? 'bg-rose-50 border-rose-300 text-rose-700 line-through' : 'bg-white border-stone-100 text-stone-700'}`}>{i.name.trim()}</button>;
                })}
              </div>
            )}
            <input value={other} onChange={e => setOther(e.target.value)} aria-label="Otra cosa que hoy no quieres" placeholder="Otra cosa: cebolla, picante..." className="w-full p-5 bg-white border-2 border-stone-100 shadow-sm rounded-[1.5rem] outline-none font-bold text-stone-700 focus:border-teal-400 transition-all"/>
          </div>

          <label className="flex items-center gap-4 bg-white p-5 mb-8 rounded-[1.5rem] border-2 border-stone-100 shadow-sm">
            <input type="checkbox" checked={gutFriendly} onChange={e => setGutFriendly(e.target.checked)} className="w-6 h-6 shrink-0 accent-teal-600"/>
            <span>
              <span className="font-black text-stone-800 block">Cuidar mi microbiota 🌱</span>
              <span className="text-sm text-stone-500 font-medium">Más fibra variada y fermentados cuando encajen</span>
            </span>
          </label>

          {leftOut.length > 0 && (
            <p className="bg-rose-50 border border-rose-200 text-rose-800 text-sm font-medium p-4 mb-8 rounded-[1.5rem]">
              🚫 De tu nevera no usaré: <b>{leftOut.map(i => i.name.trim()).join(', ')}</b>. No encaja con: {[...new Set(leftOut.flatMap(i => isForbiddenFood(i.name, asAllergyList(profile.allergies), profile.style)))].join(', ')}.
            </p>
          )}

          {mixes.filter(m => m.use !== undefined && !fridge.some(i => skip.includes(i.id) && i.name.trim() === m.name)).map(m => (
            <div key={m.name} className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-200 text-amber-950 text-sm font-medium p-4 mb-8 rounded-[1.5rem]">
              <span>{m.use ? <>⚠️ Usaré <b>{m.name}</b>, porque has mirado la etiqueta.</> : <>No usaré <b>{m.name}</b>, por si lleva cacahuete.</>}</span>
              <button onClick={m.onToggle} className="shrink-0 font-black underline p-2">Cambiar</button>
            </div>
          ))}

          <button onClick={() => onGenerate({ craving, skip, other })} className="w-full bg-stone-900 text-white py-6 rounded-[2rem] font-black text-xl shadow-[0_15px_40px_rgba(0,0,0,0.25)] active:scale-95 flex items-center justify-center gap-3 overflow-hidden group hover:bg-black hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)] transition-all">
            <ChefHat size={24} className="group-hover:animate-wiggle"/> <span className="relative z-10">¡Que surja la Magia! ✨</span>
            <div className="animate-shimmer absolute inset-0 opacity-20"></div>
          </button>
        </div>
      )}

      {loading && <PsychologicalLoader startTime={loadingStartTime} mode={profile.dietContext && planType === 'batch' ? 'diet' : 'recipe'} />}

      {plan && !loading && (
        <div className="space-y-6 animate-in slide-in-from-bottom-8">
          {planConflicts && (
            <div role="alert" className="px-5 py-4 bg-rose-50 rounded-[1.5rem] border-2 border-rose-300 text-rose-900">
              <p className="font-black mb-1">🚫 {swipePhase === 'done' ? 'Este menú' : 'Este plato'} no encaja con lo que evitas</p>
              <p className="text-sm font-medium leading-relaxed">Lleva: {planConflicts}. No lo cocines sin cambiar esos ingredientes.</p>
            </div>
          )}
          {(plan.type === 'batch' || swipePhase === 'done') && missing.length > 0 && (
            <div className="bg-gradient-to-br from-orange-50 to-orange-100 p-6 rounded-[2rem] border border-orange-200 shadow-sm flex flex-col items-center text-center mb-6 animate-fade-slide">
              <ShoppingBag className="text-orange-500 mb-3 animate-bounce" size={32}/>
              <h3 className="font-black text-orange-900 text-lg mb-2">{missing.length === 1 ? 'Falta 1 cosita' : `Faltan ${missing.length} cositas`}</h3>
              <p className="text-sm text-orange-700 font-medium mb-4">El Asistente virtual dice que necesitarás pasar por el súper para estas recetas.</p>
              <button onClick={() => onAddMissingToShoppingList(missing)} className="w-full py-4 bg-orange-500 hover:bg-orange-600 text-white font-black rounded-[1.5rem] shadow-[0_8px_20px_rgba(249,115,22,0.3)] active:scale-95 flex items-center justify-center gap-2 transition-all">
                <Plus size={18}/> Añadir a la Compra 🛒
              </button>
            </div>
          )}

          {plan.type === 'daily' && swipePhase !== 'done' && (
             <div className="mt-4">
               {seenAll ? renderSeenAll(swipePhase) : renderTinderCard(MEALS.find(m => m.id === swipePhase)!.card, chosen(swipePhase))}
             </div>
          )}

          {(plan.type === 'batch' || swipePhase === 'done') && (
            <>
              <h3 className="text-2xl font-black text-stone-800 mb-6 px-2 flex items-center gap-2 animate-fade-slide">
                <Utensils className="text-teal-500"/> 
                {profile.dietContext ? "¡Tu Dieta en Tuppers! 🏆" : "¡Menú de Campeones! 🏆"}
              </h3>
              
              {plan.type === 'batch' && (plan.days?.length || 0) < (plan.askedDays || 0) && (
                <p role="alert" className="bg-amber-50 border border-amber-200 text-amber-950 text-sm font-medium p-4 mb-6 rounded-[1.5rem]">⚠️ Has pedido {plan.askedDays} días y el Chef solo ha preparado {plan.days?.length || 0}. Empieza de cero para pedirlo otra vez, o prueba con menos días.</p>
              )}

              <div className="space-y-6 mb-10">
                {(daysToRender || []).map((day: any, idx: number) => (
                  <div key={day.day || idx} className="bg-white p-6 rounded-[2rem] border border-stone-100 shadow-[0_5px_20px_rgba(0,0,0,0.04)] animate-fade-slide" style={{ animationDelay: `${(idx + 1) * 100}ms` }}>
                    {plan.type === 'batch' && (
                      <div className="flex items-center gap-2 mb-5">
                        <span className="bg-stone-900 text-white px-4 py-1.5 rounded-xl font-black text-sm shadow-md">Día {day.day}</span>
                        <span className={`text-xs font-bold px-3 py-1.5 rounded-xl ${day.day > FRIDGE_DAYS ? 'bg-sky-50 text-sky-800' : 'bg-teal-50 text-teal-800'}`}>{day.day > FRIDGE_DAYS ? '❄️ Lo cocinado, al congelador' : '🧊 Lo cocinado, a la nevera'}</span>
                      </div>
                    )}
                    <div className="space-y-3">
                      {MEALS.map(({ id, name }) => day[id]?.title && (
                        <div key={id} onClick={() => onViewRecipe(day[id])} className="bg-stone-50 p-4 rounded-[1.5rem] flex items-center gap-4 cursor-pointer hover:bg-white border border-transparent hover:border-stone-100 active:scale-[0.98] group transition-all">
                           <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center text-2xl shadow-sm">{getEmojiForRecipe(day[id].title)}</div>
                          <div className="flex-1 pr-2">
                            <span className="text-[11px] font-black text-stone-500 uppercase tracking-widest block mb-0.5">{name}</span>
                            <h4 className="font-black text-stone-800 text-base leading-tight group-hover:text-teal-600 transition-colors pr-2 pb-1">{day[id].title}</h4>
                            {plan.type === 'daily' && <button onClick={e => { e.stopPropagation(); setRevisiting(true); setSwipePhase(id); }} aria-label={`Cambiar ${name.toLowerCase()}`} className="py-2 pr-4 text-sm font-black text-teal-700 underline">Cambiar</button>}
                          </div>
                          <div className="bg-white p-2 rounded-full shadow-sm shrink-0 group-hover:bg-teal-50 transition-colors"><ChevronRight size={18} className="text-stone-500 group-hover:text-teal-600"/></div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {plan.type === 'batch' && (
                <div className="bg-white p-8 rounded-[2.5rem] border border-stone-100 shadow-[0_10px_40px_rgba(0,0,0,0.05)] mb-8 animate-fade-slide">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="bg-orange-100 p-3 rounded-2xl"><ListChecks className="text-orange-500" size={28}/></div>
                    <h2 className="text-2xl font-black text-stone-900">Plan de Ataque ⚔️</h2>
                  </div>
                  <p className="text-stone-600 font-medium mb-8 leading-relaxed italic border-l-4 border-orange-300 pl-4 bg-orange-50/50 py-2 rounded-r-xl">
                    {plan.batch_masterclass?.intro || "¡Vamos a cocinar todo de golpe para descansar el resto de la semana como reyes!"}
                  </p>
                  
                  <div className="space-y-6">
                    {asArray(plan.batch_masterclass?.step_by_step).map((phase: any, idx: number) => (
                      <div key={idx} className="bg-stone-50 p-6 rounded-2xl border border-stone-100 shadow-sm">
                        <h4 className="font-black text-stone-800 text-lg mb-4 flex items-center gap-2">
                          <ChefHat size={20} className="text-teal-500"/> {getSafeString(phase?.phase) || `Fase ${idx + 1}`}
                        </h4>
                        <ul className="space-y-3">
                          {asArray(phase?.tasks).map((t: any, i: number) => (
                            <li key={i} className="flex items-start gap-3 bg-white p-4 rounded-[1.2rem] shadow-sm">
                              <div className="mt-1.5 w-2 h-2 bg-stone-800 rounded-full shrink-0"></div>
                              <span className="text-sm font-medium text-stone-700 leading-snug">{getSafeString(t)}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>

                  <div className="mt-8 bg-teal-50/50 p-6 rounded-2xl border border-teal-100 shadow-sm">
                    <h4 className="font-black text-teal-900 text-lg mb-4 flex items-center gap-2">
                      <ThermometerSnowflake size={20} className="text-teal-500"/> Organización 🍱
                    </h4>
                    <p className="text-sm font-medium text-teal-950 leading-relaxed mb-4">Lo cocinado aguanta unos {FRIDGE_DAYS} días en la nevera. Guárdalo antes de una hora y congela el mismo día lo de los días siguientes. Descongela en la nevera y recalienta hasta que queme por dentro (70 °C), solo una vez.</p>
                    <ul className="space-y-3">
                      {asArray(plan.batch_masterclass?.storage_tips).map((tip: any, i: number) => (
                        <li key={i} className="flex items-start gap-3 bg-white p-4 rounded-[1.2rem] shadow-sm border border-teal-50">
                          <div className="mt-1.5 w-2 h-2 bg-teal-500 rounded-full shrink-0"></div>
                          <span className="text-sm font-bold text-teal-800 leading-snug">{getSafeString(tip)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};

const SubstituteModal = ({ ingredient, dietContext, allergies, diet, onClose }: { ingredient: string; dietContext?: string; allergies: string[]; diet: string; onClose: () => void; }) => {
  const [newFood, setNewFood] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);

  const calculate = async () => {
    if (!newFood.trim()) return;
    const forbidden = isForbiddenFood(newFood, allergies, diet);
    if (forbidden.length > 0) return setResult(`Cuidado: "${newFood.trim()}" choca con lo que evitas (${forbidden.join(', ')}). Elige otro ingrediente.`);
    setLoading(true);
    const res = await calculateSubstitute(ingredient, newFood, dietContext);
    setResult(res || "El Chef está liado calculando ahora mismo. Inténtalo de nuevo en un minuto.");
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-md flex items-end justify-center p-4 z-[200] animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-md rounded-[2.5rem] p-6 shadow-2xl relative overflow-hidden animate-in slide-in-from-bottom-8">
        <button onClick={onClose} className="absolute top-6 right-6 text-stone-500 bg-stone-50 p-2 rounded-full"><X size={20}/></button>
        <div className="w-16 h-16 bg-teal-50 rounded-full flex items-center justify-center mx-auto mb-4"><RefreshCw size={32} className="text-teal-500" /></div>
        <h2 className="text-2xl font-black text-stone-800 text-center mb-2">Sustituto Mágico</h2>
        <p className="text-center text-stone-500 text-sm mb-6">Vas a cambiar: <strong className="text-stone-800">{ingredient}</strong></p>

        {!result ? (
          <div className="space-y-4">
            <input value={newFood} onChange={e => setNewFood(e.target.value)} placeholder="¿Qué tienes en la nevera? (Ej: Pollo)" className="w-full p-5 bg-stone-50 rounded-xl font-bold border border-stone-200 focus:border-teal-400 outline-none" />
            <button onClick={calculate} disabled={loading} className="w-full py-5 bg-teal-500 text-white rounded-xl font-black text-lg active:scale-95 shadow-md flex justify-center">
              {loading ? <Loader2 className="animate-spin" /> : "Calcular Cantidad ⚖️"}
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="bg-teal-50 p-5 rounded-xl border border-teal-100">
              <p className="font-bold text-teal-800 leading-relaxed text-center">{result}</p>
            </div>
            <button onClick={onClose} className="w-full py-5 bg-stone-900 text-white rounded-xl font-black text-lg active:scale-95">¡Entendido, a cocinar!</button>
          </div>
        )}
      </div>
    </div>
  );
};

const LabelCheck = () => <span className="block mt-1 text-xs font-bold text-amber-800">⚠️ Mira la etiqueta: puede llevar trazas</span>;

// Nunca dice que un plato sea seguro: la app no puede leer los envases
const AllergyNotice = ({ recipe, ingredients, allergies, diet }: { recipe: Recipe; ingredients: string[]; allergies: string[]; diet: string }) => {
  const forbidden = findForbidden({ lunch: { ...recipe, ingredients } }, allergies, diet);
  const labelled = labelledAllergies(allergies);
  return (
    <>
      {forbidden.length > 0 && (
        <div role="alert" className="mb-6 px-5 py-4 bg-rose-50 rounded-[1.5rem] border-2 border-rose-300 text-rose-900">
          <p className="font-black mb-1">🚫 Esta receta no encaja con lo que evitas</p>
          <p className="text-sm font-medium leading-relaxed">Puede llevar: {forbidden.join(', ')}. No la cocines sin cambiar esos ingredientes.</p>
        </div>
      )}
      {labelled.length > 0 && (
        <div className="mb-10 px-5 py-4 bg-amber-50 rounded-[1.5rem] border border-amber-200 text-amber-950">
          <p className="font-black mb-1">⚠️ Alergia: {labelled.join(', ')}</p>
          <p className="text-sm font-medium leading-relaxed">Lee la etiqueta de todos los ingredientes, sobre todo de los marcados. Descarta los que digan "puede contener" o "trazas", y cocina con superficies y utensilios limpios. La app no puede comprobar los envases.</p>
        </div>
      )}
    </>
  );
};

const grams = (n: number) => `${n < 10 ? Number(n.toFixed(1)).toLocaleString('es-ES') : Math.round(n)} g`;

const NutritionCard = ({ recipe, ingredients }: { recipe: Recipe; ingredients: string[] }) => {
  const n = readNutrition(recipe);
  const plants = plantsIn(ingredients), prebiotics = prebioticsIn(ingredients), fermented = fermentedIn(ingredients);
  if (!n && plants.length === 0 && fermented.length === 0) return null;
  const extra: [string, number | null][] = n ? [['Fibra', n.fiber], ['Azúcares', n.sugar], ['Grasas saturadas', n.saturated], ['Sal', n.salt]] : [];
  return (
    <section className="mb-10 bg-white p-6 rounded-[2rem] shadow-[0_5px_20px_rgba(0,0,0,0.03)] border border-stone-100">
      <h3 className="font-black text-2xl mb-4">Nutrición</h3>
      {n && (
        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          {([['Proteínas', n.protein], ['Hidratos', n.carbs], ['Grasas', n.fat]] as const).map(([name, value]) => (
            <div key={name} className="bg-stone-50 rounded-xl py-3 px-1"><p className="font-black text-xl text-stone-900">{grams(value)}</p><p className="text-xs font-bold text-stone-500">{name}</p></div>
          ))}
        </div>
      )}
      <details>
        <summary className="py-2 font-bold text-sm text-teal-800 cursor-pointer">Ver más: {n ? 'fibra, vitaminas y microbiota' : 'microbiota'}</summary>
        <div className="pt-3 space-y-5 text-sm text-stone-600 leading-relaxed">
          {extra.some(([, v]) => v !== null) && (
            <dl className="divide-y divide-stone-100">
              {extra.filter(([, v]) => v !== null).map(([name, v]) => <div key={name} className="flex justify-between py-2"><dt>{name}</dt><dd className="font-bold text-stone-800">{grams(v!)}</dd></div>)}
            </dl>
          )}
          {n && n.micros.length > 0 && (
            <div><h4 className="font-black text-stone-800 mb-1">Vitaminas y minerales</h4><ul className="space-y-1">{n.micros.map(m => <li key={m.name}><b>{m.name}</b>{m.source && `: ${m.source}`}</li>)}</ul></div>
          )}
          <div>
            <h4 className="font-black text-stone-800 mb-1">Tu microbiota 🌱</h4>
            <ul className="space-y-1">
              <li><b>Plantas distintas:</b> {plants.length > 0 ? `${plants.length} (${plants.join(', ')})` : 'ninguna'}</li>
              {prebiotics.length > 0 && <li><b>Con fibra prebiótica:</b> {prebiotics.join(', ')}. Es alimento para tus bacterias intestinales.</li>}
              {fermented.length > 0 && <li><b>Fermentados:</b> {fermented.join(', ')}. Añádelos al final: el calor mata los microbios vivos.</li>}
            </ul>
            <p className="text-xs text-stone-500 mt-2">No todos los fermentados son probióticos. Si tienes el intestino sensible, algunos de estos alimentos pueden sentarte mal.</p>
          </div>
        </div>
      </details>
      {n && <p className="text-xs text-stone-500 mt-3">Por persona. Valores aproximados calculados por inteligencia artificial.</p>}
    </section>
  );
};

interface RecipeDetailProps { recipe: Recipe; dietContext?: string; allergies: string[]; diet: string; onBack: () => void; onCooked: () => void; onSave: () => void; isSaved: boolean; onAlert: (m: string) => void; }
const RecipeDetail = ({ recipe, dietContext, allergies, diet, onBack, onCooked, onSave, isSaved, onAlert }: RecipeDetailProps) => {
  const [ingredientToSwap, setIngredientToSwap] = useState('');

  // Mantiene la pantalla encendida mientras la receta está abierta
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let closed = false;
    const keepAwake = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      try { const got = await navigator.wakeLock.request('screen'); if (closed) got.release(); else lock = got; } catch { /* batería baja o no permitido */ }
    };
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => { closed = true; document.removeEventListener('visibilitychange', keepAwake); lock?.release().catch(() => {}); };
  }, []);

  if (!recipe || !recipe.title) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-8 bg-[#FDFBF7] animate-in fade-in z-50 relative">
        <div className="text-6xl mb-6 animate-wiggle">🌪️</div>
        <p className="font-black text-xl text-stone-800 mb-2 text-center">¡El Chef ha perdido el papel!</p>
        <p className="font-medium text-stone-500 mb-10 text-center">Parece que la magia falló esta vez. Vuelve atrás e intenta abrirlo de nuevo.</p>
        <button onClick={onBack} className="p-5 bg-stone-900 text-white rounded-[1.5rem] font-black w-full shadow-lg active:scale-95 transition-all">Volver al Panel</button>
      </div>
    );
  }

  let rawIng = recipe?.ingredients;
  let rawSteps = recipe?.steps || (recipe as any)?.instructions || [];
  
  let safeIngredients: any[] = [];
  if (Array.isArray(rawIng)) safeIngredients = rawIng;
  else if (typeof rawIng === 'object' && rawIng !== null) safeIngredients = Object.values(rawIng);
  else if (typeof rawIng === 'string') safeIngredients = [rawIng];

  let safeSteps: any[] = [];
  if (Array.isArray(rawSteps)) safeSteps = rawSteps;
  else if (typeof rawSteps === 'object' && rawSteps !== null) safeSteps = Object.values(rawSteps);
  else if (typeof rawSteps === 'string') safeSteps = [rawSteps];

  if (safeIngredients.length === 0) safeIngredients = ["Pizca de magia... (El Asistente no envió los ingredientes)"];
  if (safeSteps.length === 0) safeSteps = ["Usa tu instinto culinario para este plato... (El Asistente no envió los pasos)"];

  const shareRecipe = () => {
    const ingText = safeIngredients.map(i => `🔸 ${getSafeString(i)}`).join('\n');
    let stepText = '';
    safeSteps.forEach((s, i) => {
       stepText += `*${i+1}.* ${getSafeString(s)}\n\n`;
    });
    
    const txt = `✨ *${APP_NAME} presenta:* ✨\n\n🍽️ *${recipe.title}*\n⏱️ ${recipe.time || 'Rápido'} | 🔥 ${recipe.calories || 0} kcal | 💰 Ahorro: ${recipe.wasteValue || 0}€\n\n🛒 *INGREDIENTES:*\n${ingText}\n\n👨‍🍳 *ELABORACIÓN:*\n${stepText}\n👇 *¿Tú también quieres cocinar sin estrés y ahorrar dinero?*\nÚnete a ${APP_NAME} y haz magia con tu nevera: ${window.location.origin}`;
    
    if (navigator.share) {
      navigator.share({ title: `Receta ${APP_NAME}: ${recipe.title}`, text: txt }).catch(console.error);
    } else {
      const dummy = document.createElement("textarea"); document.body.appendChild(dummy); dummy.value = txt; dummy.select(); document.execCommand("copy"); document.body.removeChild(dummy);
      onAlert("¡Copiado! Listo para mandarlo por WhatsApp. 🚀");
    }
  };

  return (
    <div className="p-6 pt-10 pb-32 bg-[#FDFBF7] min-h-screen animate-in slide-in-from-right duration-300 relative z-50">
      <div className="flex justify-between items-center mb-8">
        <button onClick={onBack} className="bg-white p-4 rounded-full shadow-md active:scale-90 border border-stone-100 hover:bg-stone-50 transition-all hover:-translate-y-0.5"><ArrowLeft size={24} className="text-stone-600"/></button>
        <div className="flex gap-3">
          <button onClick={shareRecipe} className="bg-white p-4 rounded-full shadow-md active:scale-90 text-stone-600 border border-stone-100 hover:bg-stone-50 transition-all hover:-translate-y-0.5"><Share2 size={24}/></button>
          <button onClick={onSave} className={`p-4 rounded-full shadow-md active:scale-90 border border-stone-100 transition-all hover:-translate-y-0.5 ${isSaved ? 'bg-teal-50 border-teal-200 text-teal-600' : 'bg-white text-stone-600 hover:bg-stone-50'}`}>
            <Bookmark size={24} fill={isSaved ? "currentColor" : "none"}/>
          </button>
        </div>
      </div>
      
      <h1 className="text-4xl font-black mb-6 leading-tight text-stone-900 tracking-tighter drop-shadow-sm">{recipe.title}</h1>
      
      <div className="flex flex-wrap gap-3 mb-6">
        <span className="bg-white border border-stone-100 px-4 py-2.5 rounded-[1rem] font-bold text-sm flex items-center gap-2 shadow-sm"><Clock size={16} className="text-teal-500"/> {recipe.time || '30m'}</span>
        <span className="bg-white border border-stone-100 px-4 py-2.5 rounded-[1rem] font-bold text-sm flex items-center gap-2 shadow-sm"><Flame size={16} className="text-orange-500"/> {recipe.calories || 0} kcal</span>
      </div>

      {recipe.health_benefit && (
        <div className="mb-10 px-5 py-4 bg-teal-50 rounded-[1.5rem] border border-teal-100 shadow-sm animate-fade-slide">
          <p className="text-sm font-black text-teal-800 leading-snug flex items-center gap-2">✨ {recipe.health_benefit}</p>
        </div>
      )}
      
      <AllergyNotice recipe={recipe} ingredients={safeIngredients.map(getSafeString)} allergies={allergies} diet={diet} />

      <div className="mb-10 bg-white p-6 rounded-[2rem] shadow-[0_5px_20px_rgba(0,0,0,0.03)] border border-stone-100 animate-fade-slide">
        <h3 className="font-black text-2xl mb-6 flex items-center gap-2"><Scale className="text-orange-500"/> Ingredientes</h3>
        <div className="space-y-3">
          {safeIngredients.map((ing: any, i: number) => (
            <div key={i} className="p-4 bg-stone-50/50 rounded-xl font-bold text-sm border border-stone-100 flex items-start gap-3">
              <div className="w-2.5 h-2.5 mt-1 rounded-full bg-teal-500 shrink-0"></div>
              <span className="flex-1 text-stone-700 leading-snug"><FormattedText text={getSafeString(ing)} />{needsLabelCheck(getSafeString(ing), allergies) && <LabelCheck />}</span>
              <button onClick={() => setIngredientToSwap(getSafeString(ing))} className="shrink-0 flex items-center gap-1 text-[11px] uppercase font-black text-stone-500 active:scale-90 transition-all"><RefreshCw size={14}/> Cambiar</button>
            </div>
          ))}
        </div>
      </div>
      
      <NutritionCard recipe={recipe} ingredients={safeIngredients.map(getSafeString)} />

      <div className="mb-12 bg-white p-6 rounded-[2rem] shadow-[0_5px_20px_rgba(0,0,0,0.03)] border border-stone-100 animate-fade-slide" style={{ animationDelay: '100ms' }}>
        <h3 className="font-black text-2xl mb-6 flex items-center gap-2"><ChefHat className="text-teal-500"/> Elaboración</h3>
        <div className="space-y-8">
          {safeSteps.map((step: any, i: number) => (
            <div key={i} className="flex gap-5 relative group">
              {i < safeSteps.length - 1 && <div className="absolute left-[1.1rem] top-12 bottom-[-2rem] w-[3px] bg-stone-100 rounded-full group-hover:bg-teal-200 transition-colors duration-500"></div>}
              <div className="shrink-0 w-10 h-10 bg-teal-50 text-teal-600 border-2 border-teal-100 rounded-[1.2rem] flex items-center justify-center text-lg font-black z-10 shadow-sm group-hover:scale-110 group-hover:bg-teal-500 group-hover:text-white transition-all duration-300">{i + 1}</div>
              <p className="font-medium text-stone-600 pt-1.5 leading-relaxed text-[15px]"><FormattedText text={getSafeString(step)} /></p>
            </div>
          ))}
        </div>
      </div>
      
      <button onClick={onCooked} className="w-full py-6 bg-stone-900 text-white rounded-[2rem] font-black text-xl shadow-[0_15px_40px_rgba(0,0,0,0.2)] active:scale-95 flex justify-center gap-3 items-center hover:bg-black hover:shadow-[0_20px_50px_rgba(0,0,0,0.3)] transition-all animate-fade-slide" style={{ animationDelay: '200ms' }}>
        <CheckCircle2 size={28} className="animate-wiggle"/> ¡Plato terminado! 🤤
      </button>
      {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Problema con la receta: ${recipe.title}`)}`} className="block text-center text-stone-500 text-xs font-bold underline mt-4">Avisar de un problema con esta receta</a>}
      {ingredientToSwap && <SubstituteModal ingredient={ingredientToSwap} dietContext={dietContext} allergies={allergies} diet={diet} onClose={() => setIngredientToSwap('')} />}
    </div>
  );
};

interface ConsumptionModalProps { recipe: Recipe; ingredients: Ingredient[]; onConfirm: (consumed: string[]) => void; onClose: () => void; }
const ConsumptionModal = ({ recipe, ingredients, onConfirm, onClose }: ConsumptionModalProps) => {
  const safeRecIngs = Array.isArray(recipe?.ingredients) ? recipe.ingredients : [];
  const relevant = useMemo(() => {
    const match = ingredients.filter((ing: any) =>
      safeRecIngs.some((ri: any) => {
        const str = getSafeString(ri).toLowerCase();
        return str.includes(ing.name.toLowerCase());
      })
    );
    return match.length > 0 ? match : ingredients;
  }, [recipe, ingredients]);

  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) => setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);

  return (
    <div className="fixed inset-0 bg-stone-900/50 backdrop-blur-md flex items-end justify-center p-4 z-[100] animate-in fade-in duration-300">
      <div className="glass-modal w-full max-w-md rounded-[3rem] p-8 shadow-[0_-20px_60px_rgba(0,0,0,0.2)] animate-in slide-in-from-bottom-8 border-t border-white/50 relative overflow-hidden">
        <div className="w-16 h-1.5 bg-stone-300/50 rounded-full mx-auto mb-8"></div>
        <div className="flex justify-center mb-6"><PartyPopper size={48} className="text-orange-500 animate-wiggle"/></div>
        
        <h2 className="text-3xl font-black mb-2 text-center text-stone-900 tracking-tight">¡Eres un artista! 🧑‍🍳</h2>
        <p className="text-center text-stone-500 mb-8 font-medium text-base px-2">
          Has salvado <b className="text-teal-600">{recipe?.wasteValue || 0}€</b>. ¿Qué te has <b>terminado por completo</b>? Márcalos para borrarlos:
        </p>
        
        <div className="space-y-3 mb-10 max-h-64 overflow-y-auto no-scrollbar pb-4 px-2">
          {relevant.map((ing: any) => (
            <div key={ing.id} onClick={() => toggle(ing.id)} className={`flex items-center gap-4 p-5 rounded-[1.5rem] border cursor-pointer active:scale-[0.98] transition-all duration-300 ${selected.includes(ing.id) ? 'bg-white border-teal-400 shadow-[0_5px_15px_rgba(20,184,166,0.15)] transform scale-[1.02]' : 'bg-stone-50/80 border-stone-200 hover:bg-white hover:shadow-sm'}`}>
              <div className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-colors duration-300 ${selected.includes(ing.id) ? 'bg-teal-500 border-teal-500' : 'border-stone-300 bg-white'}`}>
                {selected.includes(ing.id) && <Check size={16} className="text-white animate-pop-in" strokeWidth={3}/>}
              </div>
              <span className={`font-black text-lg transition-colors ${selected.includes(ing.id) ? 'text-stone-800' : 'text-stone-500'}`}>{ing.name}</span>
            </div>
          ))}
        </div>
        
        <div className="flex gap-4">
          <button onClick={onClose} className="flex-1 py-5 bg-white border border-stone-200 rounded-[1.5rem] font-black text-stone-600 active:scale-95 text-sm uppercase tracking-widest shadow-sm transition-all hover:bg-stone-50">Atrás</button>
          <button onClick={() => onConfirm(selected)} className="flex-[2] py-5 bg-[#5CB82C] text-white rounded-[1.5rem] font-black active:scale-95 text-sm uppercase tracking-widest flex items-center justify-center gap-2 shadow-[0_10px_25px_rgba(92,184,44,0.4)] transition-all hover:bg-[#4a9c22]"><Save size={18}/> Guardar Éxito</button>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [alertMessage, setAlertMessage] = useState(''); 
  const [confirmAction, setConfirmAction] = useState<{ message: string, onConfirm: () => void } | null>(null);
  
  const [profile, setProfile] = useState<UserProfile>(() => {
    try { const s = localStorage.getItem('platoplan_profile'); if (s) { const p = JSON.parse(s); if (typeof p.allergies === 'string') p.allergies = [p.allergies]; if (!Array.isArray(p.allergies)) p.allergies = []; if (!p.style) p.style = "Clásica"; return p; } } catch (e) {}
    return { name: 'Chef', style: 'Clásica', allergies: [], people: 2, ages: '', robot: '' };
  });
  
  const [view, setView] = useState<ViewState>(() => { return (localStorage.getItem('platoplan_current_view') as ViewState) || 'auth'; });
  const [savings, setSavings] = useState(() => parseFloat(localStorage.getItem('platoplan_savings') || '0'));
  const [wasteSaved, setWasteSaved] = useState(() => parseFloat(localStorage.getItem('platoplan_waste') || '0'));
  const [streak, setStreak] = useState(() => parseInt(localStorage.getItem('platoplan_streak') || '0'));
  const [lastCookDate, setLastCookDate] = useState(() => localStorage.getItem('platoplan_last_cook') || '');

  const [storedIngredients, setIngredients] = useState<Ingredient[]>(() => { try { return JSON.parse(localStorage.getItem('platoplan_pantry') || '[]'); } catch (e) { return []; } });
  const [today, setToday] = useState(() => new Date().toDateString());
  const ingredients = useMemo(() => storedIngredients.map(i => withCurrentStatus(i)), [storedIngredients, today]);
  const [history, setHistory] = useState<Recipe[]>(() => { try { return JSON.parse(localStorage.getItem('platoplan_history') || '[]'); } catch (e) { return []; } });
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>(() => { try { return JSON.parse(localStorage.getItem('platoplan_list') || '[]'); } catch (e) { return []; } });
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(() => { try { return JSON.parse(localStorage.getItem('platoplan_selected_recipe') || 'null'); } catch(e) { return null; } });
  const [plan, setPlan] = useState<MealPlan | null>(() => { try { return JSON.parse(localStorage.getItem('platoplan_current_plan') || 'null'); } catch(e) { return null; } });
  
  const [loading, setLoading] = useState(false);
  const [loadingStartTime, setLoadingStartTime] = useState(0); 
  const [globalLoading, setGlobalLoading] = useState(true);
  const [mode, setMode] = useState<'aprovechamiento' | 'chef'>('aprovechamiento');
  const [planType, setPlanType] = useState<'daily' | 'batch'>('daily');
  const [gutFriendly, setGutFriendlyState] = useState(() => localStorage.getItem('platoplan_gut') === '1');
  const setGutFriendly = (on: boolean) => { setGutFriendlyState(on); localStorage.setItem('platoplan_gut', on ? '1' : '0'); };
  const [batchConfig, setBatchConfig] = useState<BatchConfig>(() => {
    let meals: Meal[] = [];
    try { meals = MEALS.map(m => m.id).filter(id => JSON.parse(localStorage.getItem('platoplan_meals') || '[]').includes(id)); } catch (e) {}
    return { days: 3, meals: meals.length > 0 ? meals : MEALS.map(m => m.id) };
  });
  useEffect(() => { localStorage.setItem('platoplan_meals', JSON.stringify(batchConfig.meals)); }, [batchConfig.meals]);
  const [showConfirm, setShowConfirm] = useState(false);
  
  const [showGlobalSettings, setShowGlobalSettings] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);

  const navigateTo = useCallback((newView: ViewState) => {
    localStorage.setItem('platoplan_current_view', newView);
    setView(newView);
    window.history.pushState({ view: newView }, '');
  }, []);

  const openRecipe = (r: Recipe, from: ViewState) => {
    setSelectedRecipe(r); localStorage.setItem('platoplan_selected_recipe', JSON.stringify(r));
    localStorage.setItem('platoplan_recipe_from', from);
    navigateTo('recipe-detail');
  };
  const recipeOrigin = (): ViewState => localStorage.getItem('platoplan_recipe_from') === 'history' ? 'history' : 'planner';

  useEffect(() => {
    window.history.replaceState({ view }, '');
    const handlePopState = (event: PopStateEvent) => {
      if (event.state && event.state.view) { setView(event.state.view); localStorage.setItem('platoplan_current_view', event.state.view); } 
      else { setView('dashboard'); localStorage.setItem('platoplan_current_view', 'dashboard'); }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Supabase vuelve a avisar de la sesión cada vez que se regresa a la app: solo se carga una vez por usuario
  const loadedFor = useRef('');
  const loadOnce = (uid: string) => { if (loadedFor.current !== uid) { loadedFor.current = uid; loadCloudData(uid); } };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => { if (session) { setUser(session.user); loadOnce(session.user.id); } else { setGlobalLoading(false); navigateTo('auth'); } });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => { setUser(session?.user ?? null); if (event === 'USER_UPDATED') return; if (session?.user) { loadOnce(session.user.id); } else { loadedFor.current = ''; navigateTo('auth'); } });
    return () => subscription.unsubscribe();
  }, []);

  const [recovering, setRecovering] = useState(CAME_FROM_RECOVERY);
  useEffect(() => {
    if (!LINK_ERROR) return;
    setAlertMessage(LINK_ERROR);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const [question, setQuestion] = useState<Question | null>(null);
  // Respuesta a "¿uso esta mezcla?" por alimento, para no preguntar cada vez
  const [mixChoice, setMixChoiceState] = useState<Record<string, boolean>>(() => { try { return JSON.parse(localStorage.getItem('platoplan_mix_choice') || 'null') || {}; } catch { return {}; } });
  const setMixChoice = (choice: Record<string, boolean>) => { setMixChoiceState(choice); localStorage.setItem('platoplan_mix_choice', JSON.stringify(choice)); };
  const [consentRequest, setConsentRequest] = useState<(() => void) | null>(null);
  const hasHealthConsent = !!user?.user_metadata?.health_consent_at;
  const setHealthConsent = async (accepted: boolean) => {
    const { data, error } = await supabase.auth.updateUser({ data: { health_consent_at: accepted ? new Date().toISOString() : null } });
    if (data?.user) setUser(data.user);
    if (error) setAlertMessage("No se ha podido guardar tu permiso. Prueba otra vez.");
    return !error;
  };

  const loadCloudData = async (uid: string) => {
    const localProfileStr = localStorage.getItem('platoplan_profile');
    if (localProfileStr) {
      setProfile(JSON.parse(localProfileStr));
      const currentStoredView = localStorage.getItem('platoplan_current_view') as ViewState;
      if (!currentStoredView || currentStoredView === 'auth') navigateTo('dashboard');
      else navigateTo(currentStoredView);
      setGlobalLoading(false); 
    } else setGlobalLoading(true);

    try {
      const { data: p } = await supabase.from('profiles').select('*').eq('id', uid).single();
      const { data: i } = await supabase.from('pantry').select('*').eq('user_id', uid);
      const { data: h } = await supabase.from('history').select('*').eq('user_id', uid);
      await refreshList(uid);
      
      if (p) {
        let safeAlg = Array.isArray(p.allergies) ? p.allergies : (typeof p.allergies === 'string' ? [p.allergies] : []);
        setProfile({ ...p, allergies: safeAlg, dietContext: localProfileStr ? JSON.parse(localProfileStr).dietContext : undefined });
        setSavings(p.savings || 0); setWasteSaved(p.waste_saved || 0);
        if (!localProfileStr) navigateTo('dashboard');
      } else if (localProfileStr) {
        const localP = JSON.parse(localProfileStr);
        await supabase.from('profiles').upsert({ id: uid, name: localP.name, style: localP.style, allergies: localP.allergies, people: localP.people, ages: localP.ages, robot: localP.robot });
      } else navigateTo('onboarding');

      if (i && i.length > 0) setIngredients(i.map((x: any) => ({ id: x.id, name: x.name, quantity: x.quantity, category: x.category, expiryStatus: x.expiry_status, expiresOn: x.expires_on || undefined, expiresEstimated: !!x.expires_estimated })));
      if (h && h.length > 0) setHistory(h.map((x: any) => ({ ...x.recipe_data, date: x.date, id: x.recipe_data.id || Date.now().toString() })));
      
      if (POSTHOG_KEY && typeof posthog !== 'undefined' && posthog.identify) posthog.identify(uid, { email: user?.email });
      if (isOneSignalInitialized && typeof OneSignal !== 'undefined') OneSignal.login(uid).catch(console.error);
    } catch (err) {}
    setGlobalLoading(false);
  };

  const saveProfileCloud = useCallback(async (p: UserProfile) => {
    setProfile(p); localStorage.setItem('platoplan_profile', JSON.stringify(p));
    if (user) await supabase.from('profiles').upsert({ id: user.id, name: p.name, style: p.style, allergies: p.allergies, people: p.people, ages: p.ages, robot: p.robot });
  }, [user]);

  // Los cambios se guardan de uno en uno y en orden, para que un guardado lento no pise a otro más nuevo
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = <T,>(job: () => Promise<T>) => {
    const result = saveQueue.current.then(job);
    saveQueue.current = result.catch(error => console.error('Guardado:', error));
    return result;
  };

  const pantryRef = useRef(storedIngredients);
  useEffect(() => { pantryRef.current = storedIngredients; }, [storedIngredients]);

  const updatePantry = useCallback(async (newIngs: Ingredient[]) => {
    setIngredients(newIngs); localStorage.setItem('platoplan_pantry', JSON.stringify(newIngs));
    const kept = new Set(newIngs.map(x => x.id));
    const removed = pantryRef.current.map(x => x.id).filter(id => !kept.has(id));
    pantryRef.current = newIngs;
    if (!user) return;
    await enqueue(async () => {
      if (newIngs.length > 0) {
        const basic = newIngs.map(x => ({ user_id: user.id, id: x.id, name: x.name, quantity: x.quantity, expiry_status: x.expiryStatus, category: x.category }));
        let { error } = await supabase.from('pantry').upsert(newIngs.map((x, n) => ({ ...basic[n], expires_on: x.expiresOn || null, expires_estimated: !!x.expiresEstimated })));
        // Si la base de datos aún no tiene las columnas de fecha, se guarda sin ellas
        if (error?.code === 'PGRST204') ({ error } = await supabase.from('pantry').upsert(basic));
        if (error) return console.error('Nevera:', error.message);
      }
      if (removed.length > 0) await supabase.from('pantry').delete().in('id', removed);
    }).catch(() => {});
  }, [user]);

  const [household, setHousehold] = useState<Household | null>(null);
  const householdRef = useRef<Household | null>(null);
  const listRef = useRef(shoppingList);

  const showList = (list: ShoppingItem[]) => { listRef.current = list; setShoppingList(list); localStorage.setItem('platoplan_list', JSON.stringify(list)); };

  const refreshList = useCallback((uid: string) => enqueue(async () => {
    const { data: members, error: noSharing } = await supabase.from('household_members').select('household_id, households(code)');
    // PGRST200 y PGRST205: la base de datos todavía no tiene listas compartidas. Con otro error se deja todo como estaba.
    if (noSharing && !['PGRST200', 'PGRST205'].includes(noSharing.code)) return;
    const mine: any = members?.[0];
    const home: Household | null = mine ? { id: mine.household_id, code: (Array.isArray(mine.households) ? mine.households[0] : mine.households)?.code || '', members: members!.length } : null;
    householdRef.current = home; setHousehold(home); setCanShare(!noSharing);
    // Las reglas de la base de datos solo dejan ver lo propio y lo del hogar
    const query = supabase.from('shopping_list').select('id, name, checked');
    const { data } = await (home ? query : query.eq('user_id', uid));
    if (data && (home || data.length > 0)) showList(data as ShoppingItem[]);
  }).catch(() => {}), []);

  const [canShare, setCanShare] = useState(false);

  // Se guardan solo las diferencias: la lista puede ser de varias personas a la vez
  const updateList = useCallback(async (newList: ShoppingItem[]) => {
    const before = new Map(listRef.current.map(x => [x.id, x]));
    const after = new Set(newList.map(x => x.id));
    const added = newList.filter(x => !before.has(x.id));
    const changed = newList.filter(x => { const old = before.get(x.id); return old && (old.name !== x.name || old.checked !== x.checked); });
    const removed = [...before.keys()].filter(id => !after.has(id));
    showList(newList);
    if (!user) return;
    await enqueue(async () => {
      const home = householdRef.current;
      const results = await Promise.all([
        added.length > 0 && supabase.from('shopping_list').insert(added.map(x => ({ user_id: user.id, id: x.id, name: x.name, checked: x.checked, ...(home ? { household_id: home.id } : {}) }))),
        ...changed.map(x => supabase.from('shopping_list').update({ name: x.name, checked: x.checked }).eq('id', x.id)),
        removed.length > 0 && supabase.from('shopping_list').delete().in('id', removed),
      ]);
      const failed = results.find(x => x && x.error);
      if (failed) setAlertMessage("No se ha podido guardar la lista. Revisa tu conexión y prueba otra vez.");
    }).catch(() => {});
  }, [user]);

  // Lista del hogar: los cambios de los demás llegan solos, y también se mira al volver a la app
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      setToday(new Date().toDateString());
      if (user && householdRef.current) refreshList(user.id);
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user, refreshList]);

  useEffect(() => {
    if (!user || !household?.id) return;
    let timer = 0;
    const channel = supabase.channel(`hogar-${household.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'shopping_list' }, () => { window.clearTimeout(timer); timer = window.setTimeout(() => refreshList(user.id), 400); })
      .subscribe();
    return () => { window.clearTimeout(timer); supabase.removeChannel(channel); };
  }, [user?.id, household?.id, refreshList]);

  const changeHousehold = async (action: 'crear' | 'unirse' | 'salir', code = '') => {
    if (!user) return;
    await saveQueue.current;
    const { data, error } = action === 'crear' ? await supabase.rpc('crear_hogar') : action === 'unirse' ? await supabase.rpc('unirse_hogar', { codigo: code }) : await supabase.rpc('salir_hogar');
    if (error) return setAlertMessage("No se ha podido cambiar la lista compartida. Prueba otra vez.");
    if (action === 'unirse' && !data) return setAlertMessage("Ese código no existe o el grupo está lleno. Revísalo y prueba otra vez.");
    await refreshList(user.id);
    if (action === 'unirse') setAlertMessage("¡Listo! Ya compartís la lista de la compra. 🛒");
    if (action === 'salir') setAlertMessage("Has salido. Conservas los productos que añadiste tú.");
  };

  const handleSaveRecipe = async (recipeToSave: Recipe) => {
    const safeId = recipeToSave.id || Date.now().toString();
    const isAlreadyInHistory = history.some(h => h.id === safeId || (h.title === recipeToSave.title && h.date === new Date().toLocaleDateString()));
    if (!isAlreadyInHistory) {
      const recipeWithId = { ...recipeToSave, id: safeId, date: new Date().toLocaleDateString() };
      const newHistory = [recipeWithId, ...history];
      setHistory(newHistory); localStorage.setItem('platoplan_history', JSON.stringify(newHistory));
      if (user) await supabase.from('history').insert({ user_id: user.id, title: recipeWithId.title, calories: recipeWithId.calories, waste_value: recipeWithId.wasteValue, date: recipeWithId.date, recipe_data: recipeWithId });
      setAlertMessage("¡Hechizo guardado en tu recetario para hacerlo cuando quieras! 📖✨");
    } else { setAlertMessage("¡Eh! Esta receta ya la tienes guardada a buen recaudo. 😉"); }
  };

  const handleDeleteRecipe = useCallback((indexToDelete: number) => {
    const recipe = history[indexToDelete];
    if (!recipe) return;
    setConfirmAction({
      message: `¿Quieres borrar "${recipe.title}" de tu recetario para siempre? 🥺`,
      onConfirm: async () => {
        const newHistory = history.filter((_, i) => i !== indexToDelete);
        setHistory(newHistory); localStorage.setItem('platoplan_history', JSON.stringify(newHistory));
        if (user) { if (recipe.id) await supabase.from('history').delete().eq('user_id', user.id).eq('recipe_data->>id', recipe.id); else await supabase.from('history').delete().eq('user_id', user.id).eq('title', recipe.title); }
        setConfirmAction(null);
      }
    });
  }, [history, user]);

  const handleClearHistory = useCallback(() => {
    setConfirmAction({
      message: "¿Seguro que quieres borrar TODAS tus obras de arte? Tu recetario quedará totalmente en blanco. 😱",
      onConfirm: async () => { setHistory([]); localStorage.setItem('platoplan_history', '[]'); if (user) await supabase.from('history').delete().eq('user_id', user.id); setConfirmAction(null); }
    });
  }, [user]);

  const leftOut = useMemo(() => ingredients.filter(i => !isExpired(i) && isForbiddenFood(i.name, asAllergyList(profile.allergies), profile.style).length > 0), [ingredients, profile]);

  const mixes = useMemo(() => ingredients.filter(i => !isExpired(i) && !leftOut.includes(i) && mayHidePeanut(i.name, asAllergyList(profile.allergies))), [ingredients, profile, leftOut]);

  const showPlan = (data: MealPlan) => {
    const planId = Date.now().toString();
    MEALS.forEach(({ id }) => ([id, `${id}_alt`] as const).forEach(key => { const recipe = data[key]; if (recipe) recipe.id = `${planId}-${key}`; }));
    data.days?.forEach(day => MEALS.forEach(({ id }) => { const recipe = day[id]; if (recipe) recipe.id = `${planId}-${day.day}-${id}`; }));
    localStorage.removeItem('platoplan_plan_choice');
    setPlan(data); localStorage.setItem('platoplan_current_plan', JSON.stringify(data));
  };

  const addIdeas = (meal: Meal, data: MealPlan) => {
    const known = optionsFor(plan, meal).map(recipe => recipe.title.trim().toLowerCase());
    const ideas = optionsFor(data, meal).filter(recipe => !known.includes(recipe.title.trim().toLowerCase())).map((recipe, i) => ({ ...recipe, id: `${Date.now()}-${meal}-${i}` }));
    if (!plan || ideas.length === 0) return setAlertMessage('El Chef ha repetido los mismos platos. Dale una pista, como "algo con huevo", y prueba otra vez. 👨‍🍳');
    const merged = { ...plan, extra: { ...plan.extra, [meal]: [...(plan.extra?.[meal] || []), ...ideas.map(recipe => ({ ...recipe, to_buy: Array.isArray(recipe.to_buy) ? recipe.to_buy : data.shopping_list || [] }))] } };
    setPlan(merged); localStorage.setItem('platoplan_current_plan', JSON.stringify(merged));
  };

  // Con `only` se piden ideas nuevas para una sola comida y el resto del menú no cambia
  const generate = async (request: MenuRequest, consentJustGiven = false, choice = mixChoice, only?: Meal) => {
    if (!hasHealthConsent && !consentJustGiven) return setConsentRequest(() => () => generate(request, true, choice, only));
    const unanswered = mixes.filter(i => !request.skip.includes(i.id) && choice[i.id] === undefined);
    if (unanswered.length > 0) {
      const names = unanswered.map(i => i.name.trim()).join(', ');
      const answer = (use: boolean) => () => {
        const next = { ...choice, ...Object.fromEntries(unanswered.map(i => [i.id, use])) };
        setMixChoice(next); generate(request, true, next, only);
      };
      return setQuestion({
        title: `En tu nevera hay: ${names}`,
        message: 'El cacahuete no es un fruto seco, pero muchas mezclas lo llevan o tienen trazas. Mira la etiqueta: ¿lo uso en el menú?',
        options: [{ label: 'Sí, úsalo: lo he mirado', onPick: answer(true) }, { label: 'No, sigue sin él', onPick: answer(false) }]
      });
    }
    const usable = ingredients.filter(i => !isExpired(i));
    const toUse = usable.filter(i => !leftOut.includes(i) && !request.skip.includes(i.id) && !(mixes.includes(i) && !choice[i.id]));
    if (mode === 'aprovechamiento' && usable.length > 0 && toUse.length === 0) return setAlertMessage(`Lo que hay en tu nevera no encaja con tus alergias o tu dieta, o has pedido no usarlo: ${usable.map(i => i.name.trim()).join(', ')}. Añade otros alimentos o usa el Modo Chef. 🛡️`);
    if (mode === 'aprovechamiento' && usable.length === 0) return setAlertMessage(ingredients.length === 0 ? "¡Tu nevera está vacía! Añade algo para hacer magia de aprovechamiento. 🧊" : "Todo lo de tu nevera ha pasado su fecha. Revísalo o cambia la fecha antes de cocinar. 🗓️");
    const unwanted = [...ingredients.filter(i => request.skip.includes(i.id)).map(i => i.name.trim()), ...request.other.split(/,|;|\n|\sy\s/).map(f => f.trim()).filter(Boolean)];
    setLoading(true); setLoadingStartTime(Date.now());
    const data = only
      ? await generateRealPlan(toUse, profile, mode, 'daily', { ...batchConfig, meals: [only] }, request.craving, gutFriendly, unwanted, optionsFor(plan, only).map(recipe => recipe.title))
      : await generateRealPlan(toUse, profile, mode, planType, batchConfig, request.craving, gutFriendly, unwanted);
    const show = (result: MealPlan) => only ? addIdeas(only, result) : showPlan({ ...result, request });
    if ('unsafe' in data) {
      setQuestion({
        title: only ? 'Estas ideas no encajan contigo' : 'Este menú no encaja contigo',
        message: `El Chef ha usado: ${data.unsafe}. ¿Qué hago?`,
        options: [{ label: only ? 'Prueba con otras ideas' : 'Prueba con otro menú', onPick: () => generate(request, true, choice, only) }, { label: 'Enséñamelo, yo cambio el ingrediente', onPick: () => show(data.plan) }]
      });
    } else if ('chefError' in data) {
      setAlertMessage(data.chefError);
    } else show(data);
    setLoading(false);
  };

  const handleCookDone = useCallback(async (consumed: string[]) => {
    if (selectedRecipe) {
      const today = new Date().toDateString();
      let newStreak = streak;
      if (lastCookDate !== today) {
        const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
        if (lastCookDate === yesterday.toDateString()) newStreak += 1; else newStreak = 1; 
        setStreak(newStreak); setLastCookDate(today); localStorage.setItem('platoplan_streak', newStreak.toString()); localStorage.setItem('platoplan_last_cook', today);
      }

      // Cocinar dos veces la misma receta el mismo día solo cuenta una vez
      let cookedToday: { date: string; titles: string[] } = { date: today, titles: [] };
      try { const c = JSON.parse(localStorage.getItem('platoplan_cooked_today') || 'null'); if (c?.date === today) cookedToday = c; } catch (e) {}
      const alreadyCounted = cookedToday.titles.includes(selectedRecipe.title);
      if (!alreadyCounted) localStorage.setItem('platoplan_cooked_today', JSON.stringify({ date: today, titles: [...cookedToday.titles, selectedRecipe.title] }));

      const newSavings = alreadyCounted ? savings : savings + Math.max(0, ((selectedRecipe.meal === 'breakfast' ? BREAKFAST_OUT_PRICE : EATING_OUT_PRICE) * profile.people) - (Number(selectedRecipe.priceEstimate) || 0));
      const newWaste = alreadyCounted ? wasteSaved : wasteSaved + (Number(selectedRecipe.wasteValue) || 0);
      const safeId = selectedRecipe.id || Date.now().toString();
      const isAlreadyInHistory = history.some(h => h.id === safeId || (h.title === selectedRecipe.title && h.date === new Date().toLocaleDateString()));
      
      if (!isAlreadyInHistory) {
        const recipeWithId = { ...selectedRecipe, id: safeId, date: new Date().toLocaleDateString() };
        const newHistory = [recipeWithId, ...history];
        setHistory(newHistory); localStorage.setItem('platoplan_history', JSON.stringify(newHistory));
        if (user) await supabase.from('history').insert({ user_id: user.id, title: recipeWithId.title, calories: recipeWithId.calories, waste_value: recipeWithId.wasteValue, date: recipeWithId.date, recipe_data: recipeWithId });
      }
      
      setSavings(newSavings); setWasteSaved(newWaste); localStorage.setItem('platoplan_savings', newSavings.toString()); localStorage.setItem('platoplan_waste', newWaste.toString());
      if (user) await supabase.from('profiles').update({ savings: newSavings, waste_saved: newWaste }).eq('id', user.id);
      updatePantry(ingredients.filter(i => !consumed.includes(i.id)));
      
      setShowConfirm(false); setSelectedRecipe(null); localStorage.removeItem('platoplan_selected_recipe');
      setAlertMessage(newStreak > 1 ? `¡BOOM! Sumas ahorro y tu racha sube a ${newStreak} días seguidos 🔥🐷` : "¡Receta completada! Hemos sumado tu ahorro a la Hucha Feliz. 🐷💸");
      if (!alreadyCounted) logPlants(Array.isArray(selectedRecipe.ingredients) ? selectedRecipe.ingredients.map(getSafeString) : []);
      // Vuelve al menú (o al recetario) para seguir con el siguiente plato
      navigateTo(recipeOrigin());
    }
  }, [selectedRecipe, savings, wasteSaved, history, ingredients, profile, user, updatePantry, navigateTo, streak, lastCookDate]);

  const handleAddMissingToShoppingList = useCallback((missingItems: string[]) => {
    if (!missingItems || missingItems.length === 0) return;
    let updatedList = [...shoppingList];
    const parseItem = (str: string) => {
        const match = str.trim().match(/^([\d.,]+)\s*([a-zA-Z]+)?\s+(de\s+)?(.*)$/i);
        if (match) return { amount: parseFloat(match[1].replace(',', '.')), unit: (match[2] || '').toLowerCase(), name: match[4].toLowerCase().trim(), originalName: match[4].trim() };
        return { amount: 0, unit: '', name: str.toLowerCase().trim(), originalName: str.trim() };
    };
    missingItems.forEach(newItemStr => {
        const newItem = parseItem(newItemStr);
        let foundIndex = updatedList.findIndex(i => parseItem(i.name).name === newItem.name || parseItem(i.name).name.includes(newItem.name) || newItem.name.includes(parseItem(i.name).name));
        if (foundIndex !== -1) {
            const existingItem = parseItem(updatedList[foundIndex].name);
            if (existingItem.amount > 0 && newItem.amount > 0 && existingItem.unit === newItem.unit) {
                updatedList[foundIndex] = { ...updatedList[foundIndex], name: `${existingItem.amount + newItem.amount} ${newItem.unit} ${newItem.originalName}`, checked: false };
            } else if (existingItem.amount === 0 && newItem.amount > 0) {
                 updatedList[foundIndex] = { ...updatedList[foundIndex], name: `${newItem.amount} ${newItem.unit} ${newItem.originalName}`, checked: false };
            } else updatedList.unshift({ id: crypto.randomUUID(), name: newItemStr, checked: false });
        } else updatedList.unshift({ id: crypto.randomUUID(), name: newItemStr, checked: false });
    });
    updateList(updatedList); setAlertMessage("¡Hecho! Añadido a tu carrito del súper. 🛒");
    if (plan) { const newPlan = { ...plan, shopping_list: [], bought: [...(plan.bought || []), ...missingItems] }; setPlan(newPlan); localStorage.setItem('platoplan_current_plan', JSON.stringify(newPlan)); }
  }, [shoppingList, updateList, plan]);

  const handleDeleteAccount = () => {
    setShowGlobalSettings(false);
    setConfirmAction({
      message: "Se borrarán tu cuenta, tu nevera, tu lista y tu recetario. No se puede deshacer. ¿Seguro?",
      onConfirm: async () => {
        setConfirmAction(null);
        const { error } = await supabase.rpc('borrar_mi_cuenta');
        if (error) return setAlertMessage("No se ha podido borrar la cuenta. Prueba otra vez en un rato.");
        await supabase.auth.signOut({ scope: 'local' });
        localStorage.clear();
        if (POSTHOG_KEY) posthog.reset();
        if (isOneSignalInitialized) await OneSignal.logout().catch(console.error);
        window.location.reload();
      }
    });
  };

  const handleLogout = useCallback(async () => {
    await supabase.auth.signOut();
    localStorage.clear();
    if (POSTHOG_KEY) posthog.reset();
    if (isOneSignalInitialized) await OneSignal.logout().catch(console.error);
    window.location.reload();
  }, []);

  if (globalLoading) return <div className="min-h-screen bg-[#FDFBF7] flex flex-col items-center justify-center"><Loader2 className="w-12 h-12 animate-spin text-teal-500 mb-4"/><p className="font-bold text-stone-500">Encendiendo los fogones...</p></div>;
  if (recovering && user) return <><CustomAlert message={alertMessage} onClose={() => setAlertMessage('')} /><NewPasswordView onAlert={setAlertMessage} onDone={() => setRecovering(false)} /></>;
  if (view === 'auth') return <><CustomAlert message={alertMessage} onClose={() => setAlertMessage('')} /><AuthView onAlert={setAlertMessage} /></>;
  if (view === 'onboarding') return <OnboardingView profile={profile} onComplete={(p, consent) => { saveProfileCloud(p); if (consent) setHealthConsent(true); navigateTo('dashboard'); }} />;

  const urgentFoods = ingredients.filter(i => i.expiryStatus === 'urgent').sort((a, b) => (a.expiresOn || '').localeCompare(b.expiresOn || ''));

  return (
    <div className="h-[100dvh] bg-[#FDFBF7] flex flex-col font-sans max-w-md mx-auto shadow-2xl relative overflow-hidden text-stone-800 selection:bg-teal-200">
      <CustomAlert message={alertMessage} onClose={() => setAlertMessage('')} />
      {consentRequest && <HealthConsentModal onClose={() => setConsentRequest(null)} onAccept={async () => { const next = consentRequest; setConsentRequest(null); if (await setHealthConsent(true)) next(); }} />}
      {question && <QuestionModal question={question} onClose={() => setQuestion(null)} />}
      {confirmAction && <CustomConfirm message={confirmAction.message} onConfirm={confirmAction.onConfirm} onCancel={() => setConfirmAction(null)} />}

      {/* 🚀 MODAL DE PAGO (PAYWALL VIP) */}
      {showPaywall && (
        <PaywallModal 
          onClose={() => setShowPaywall(false)} 
          onComingSoon={() => {
            setShowPaywall(false);
            setAlertMessage(`¡${APP_NAME} Premium llegará muy pronto! De momento lo tienes todo gratis. ✨`);
          }} 
        />
      )}

      {showGlobalSettings && (
        <TribeSettings 
          profile={profile} 
          setProfile={(p) => { saveProfileCloud(p); setShowGlobalSettings(false); }} 
          onClose={() => setShowGlobalSettings(false)} 
          onLogout={handleLogout} 
          onDeleteAccount={handleDeleteAccount}
          hasHealthConsent={hasHealthConsent}
          onAskConsent={() => setConsentRequest(() => () => setAlertMessage("Gracias. Ya puedes subir tu dieta. 🩺"))}
          onWithdrawConsent={async () => { if (await setHealthConsent(false)) setAlertMessage("Permiso retirado. No enviaré tu dieta ni tus alergias."); }}
          onAlert={setAlertMessage}
          onOpenPaywall={() => {
            setShowGlobalSettings(false);
            setShowPaywall(true);
          }}
        />
      )}

      <main className="flex-1 overflow-y-auto no-scrollbar pb-32 scroll-smooth">
        {view === 'dashboard' && <DashboardView savings={savings} wasteSaved={wasteSaved} totalItems={ingredients.length} profileName={profile.name} urgentFoods={urgentFoods} onViewPantry={() => navigateTo('pantry')} streak={streak} onOpenSettings={() => setShowGlobalSettings(true)} />}
        {view === 'pantry' && <PantryView ingredients={ingredients} setIngredients={updatePantry} onAlert={setAlertMessage} />}
        {view === 'shopping' && <ShoppingView sharing={canShare && <SharedList household={household} onChange={changeHousehold} />} list={shoppingList} allergies={profile.allergies} diet={profile.style} setList={updateList} onAlert={setAlertMessage} />}
        {view === 'history' && <HistoryView history={history} onDeleteAll={handleClearHistory} onDeleteRecipe={handleDeleteRecipe} onViewRecipe={(r: Recipe) => openRecipe(r, 'history')} />}
        {view === 'planner' && <PlannerView key={plan ? (plan.breakfast || plan.lunch || plan.dinner)?.id || 'tandas' : 'sin-menu'} fridge={ingredients.filter(i => !isExpired(i) && !leftOut.includes(i))} leftOut={leftOut} mixes={mixes.map(i => ({ name: i.name.trim(), use: mixChoice[i.id], onToggle: () => setMixChoice({ ...mixChoice, [i.id]: !mixChoice[i.id] }) }))} gutFriendly={gutFriendly} setGutFriendly={setGutFriendly} plan={plan} onReset={() => { localStorage.removeItem('platoplan_plan_choice'); setPlan(null); localStorage.removeItem('platoplan_current_plan'); }} loading={loading} loadingStartTime={loadingStartTime} onGenerate={generate} planType={planType} setPlanType={setPlanType} batchConfig={batchConfig} setBatchConfig={setBatchConfig} mode={mode} setMode={setMode} profile={profile} onViewRecipe={(r: Recipe) => openRecipe(r, 'planner')} onAddMissingToShoppingList={handleAddMissingToShoppingList} onMoreIdeas={(meal, hint) => generate({ ...(plan?.request || { skip: [], other: '' }), craving: hint }, false, mixChoice, meal)} onOpenSettings={() => setShowGlobalSettings(true)} />}
        
        {view === 'recipe-detail' && (
          <RecipeDetail 
            recipe={selectedRecipe as Recipe} 
            dietContext={profile.dietContext} 
            allergies={profile.allergies}
            diet={profile.style}
            onBack={() => { 
              localStorage.removeItem('platoplan_selected_recipe'); 
              navigateTo(recipeOrigin()); 
            }} 
            onCooked={() => setShowConfirm(true)} 
            onSave={() => { if(selectedRecipe) handleSaveRecipe(selectedRecipe); }} 
            isSaved={history.some(h => h.id === selectedRecipe?.id || h.title === selectedRecipe?.title)} 
            onAlert={setAlertMessage} 
          />
        )}
      </main>

      {showConfirm && selectedRecipe && <ConsumptionModal recipe={selectedRecipe} ingredients={ingredients} onConfirm={handleCookDone} onClose={() => setShowConfirm(false)} />}

      {view !== 'recipe-detail' && (
        <div className="bg-[#FDFBF7] border-t border-stone-200 px-4 py-3 flex justify-between items-center z-[50] fixed bottom-0 left-0 right-0 max-w-md mx-auto shadow-[0_-10px_30px_rgba(0,0,0,0.05)]" style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom))' }}>
          <button onClick={() => navigateTo('dashboard')} className={`flex flex-col items-center gap-1.5 transition-all duration-300 active:scale-90 ${view === 'dashboard' ? 'text-[#5CB82C] transform -translate-y-1' : 'text-stone-500 hover:text-stone-600'}`}><TrendingUp size={26} strokeWidth={view === 'dashboard' ? 3 : 2.5}/><span className="text-[11px] font-black uppercase tracking-wider">Panel</span></button>
          <button onClick={() => navigateTo('pantry')} className={`flex flex-col items-center gap-1.5 transition-all duration-300 active:scale-90 ${view === 'pantry' ? 'text-[#5CB82C] transform -translate-y-1' : 'text-stone-500 hover:text-stone-600'}`}><LayoutGrid size={26} strokeWidth={view === 'pantry' ? 3 : 2.5}/><span className="text-[11px] font-black uppercase tracking-wider">Nevera</span></button>
          <button onClick={() => navigateTo('planner')} className={`relative flex flex-col items-center justify-center w-14 h-14 rounded-full -mt-6 shadow-lg transition-all duration-300 active:scale-90 border-4 border-[#FDFBF7] ${view === 'planner' ? 'bg-[#5CB82C] text-white shadow-[0_10px_20px_rgba(92,184,44,0.4)]' : 'bg-stone-800 text-white hover:bg-black hover:shadow-xl'}`}><ChefHat size={26} strokeWidth={2.5} className={view === 'planner' ? 'animate-wiggle' : ''}/></button>
          <button onClick={() => navigateTo('shopping')} className={`flex flex-col items-center gap-1.5 transition-all duration-300 active:scale-90 ${view === 'shopping' ? 'text-[#5CB82C] transform -translate-y-1' : 'text-stone-500 hover:text-stone-600'}`}><ShoppingCart size={26} strokeWidth={view === 'shopping' ? 3 : 2.5}/><span className="text-[11px] font-black uppercase tracking-wider">Compra</span></button>
          <button onClick={() => navigateTo('history')} className={`flex flex-col items-center gap-1.5 transition-all duration-300 active:scale-90 ${view === 'history' ? 'text-[#5CB82C] transform -translate-y-1' : 'text-stone-500 hover:text-stone-600'}`}><BookOpen size={26} strokeWidth={view === 'history' ? 3 : 2.5}/><span className="text-[11px] font-black uppercase tracking-wider">Recetario</span></button>
        </div>
      )}
    </div>
  );
}
