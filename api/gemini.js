// Llama a Gemini desde el servidor para que la clave nunca llegue al navegador.
// Solo responde a usuarios con la sesión iniciada en Supabase.

// Google ya no da gemini-2.5-flash a proyectos nuevos (responde 404). Si un modelo está saturado se prueba el siguiente.
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.6-flash', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
const MODEL_TIMEOUT_MS = 90000;
const LAST_START_MS = 120000; // Pasado este tiempo no se empieza otro intento
// Si fallan todos, se cuenta el motivo más útil para la persona
const REASONS = ['clave_rechazada', 'ocupado', 'limite', 'incompleto', 'no_disponible'];
const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const MAX_PROMPT = 60000;

const isLoggedIn = async (authorization) => {
  const url = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !anonKey || !authorization?.startsWith('Bearer ')) return false;
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anonKey, Authorization: authorization } });
  return response.ok;
};

const askModel = async (model, key, prompt, file, json) => {
  const parts = [{ text: prompt }];
  if (file) parts.push({ inlineData: { data: file.data, mimeType: file.mimeType } });
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    signal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
    }),
  });
  if (!response.ok) {
    const details = await response.text();
    const error = new Error(`${model}: HTTP ${response.status} ${details.slice(0, 300)}`);
    error.status = response.status;
    if (response.status === 429) error.code = 'limite';
    else if (response.status >= 500) error.code = 'ocupado';
    else if ([401, 403].includes(response.status) || details.includes('API_KEY_INVALID') || /api key expired/i.test(details)) error.code = 'clave_rechazada';
    throw error;
  }
  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (!text) throw Object.assign(new Error(`${model}: respuesta vacía (${data.candidates?.[0]?.finishReason || data.promptFeedback?.blockReason || 'sin motivo'})`), { code: 'incompleto', status: 'vacia' });
  if (json) {
    try { JSON.parse(text.replace(/```json|```/g, '').trim()); }
    catch { throw Object.assign(new Error(`${model}: JSON cortado o mal formado (${data.candidates?.[0]?.finishReason})`), { code: 'incompleto', status: 'json' }); }
  }
  return text;
};

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método no permitido' });

  // VITE_GEMINI_API_KEY es el nombre antiguo; conviene usar GEMINI_API_KEY.
  const key = (process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '').trim();
  if (!key) return res.status(500).json({ error: 'Falta la clave de Gemini en el servidor', code: 'falta_clave' });

  try {
    if (!(await isLoggedIn(req.headers.authorization))) return res.status(401).json({ error: 'Inicia sesión', code: 'sesion' });
  } catch (error) {
    console.error('No se pudo comprobar la sesión:', error.message);
    return res.status(503).json({ error: 'No se pudo comprobar la sesión' });
  }

  const { prompt, file, json } = req.body || {};
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > MAX_PROMPT) {
    return res.status(400).json({ error: 'Petición no válida' });
  }
  if (file && (typeof file.data !== 'string' || !FILE_TYPES.includes(file.mimeType))) {
    return res.status(400).json({ error: 'Archivo no válido' });
  }

  const start = Date.now();
  const failures = [];
  // Segunda vuelta solo para los modelos saturados, que suelen recuperarse en segundos
  for (const model of [...MODELS, ...MODELS]) {
    const previous = failures.find(f => f.model === model);
    if (Date.now() - start > LAST_START_MS || (previous && previous.code !== 'ocupado')) continue;
    if (previous) await new Promise(resolve => setTimeout(resolve, 1500));
    try {
      return res.status(200).json({ text: await askModel(model, key, prompt, file, Boolean(json)) });
    } catch (error) {
      console.error('Gemini:', error.message);
      const timedOut = error.name === 'TimeoutError' || error.name === 'AbortError';
      failures.push({ model, code: error.code || (timedOut ? 'ocupado' : 'no_disponible'), status: error.status || (timedOut ? 'tiempo' : 'red') });
      if (error.code === 'clave_rechazada') break;
    }
  }
  const code = REASONS.find(reason => failures.some(f => f.code === reason)) || 'no_disponible';
  return res.status(502).json({ error: 'El Chef no está disponible ahora mismo', code, detail: failures.map(f => f.status).join('-') });
}
