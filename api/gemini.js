// Llama a Gemini desde el servidor para que la clave nunca llegue al navegador.
// Solo responde a usuarios con la sesión iniciada en Supabase.

const MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];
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
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      ...(json ? { generationConfig: { responseMimeType: 'application/json' } } : {}),
    }),
  });
  if (!response.ok) {
    const details = await response.text();
    const error = new Error(`${model}: HTTP ${response.status} ${details.slice(0, 300)}`);
    if (response.status === 429) error.code = 'limite';
    else if ([401, 403].includes(response.status) || details.includes('API_KEY_INVALID') || /api key expired/i.test(details)) error.code = 'clave_rechazada';
    throw error;
  }
  const data = await response.json();
  const text = (data.candidates?.[0]?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('');
  if (!text) throw new Error(`${model}: respuesta vacía`);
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

  let code = 'no_disponible';
  for (const model of MODELS) {
    try {
      return res.status(200).json({ text: await askModel(model, key, prompt, file, Boolean(json)) });
    } catch (error) {
      console.error('Gemini:', error.message);
      if (error.code) code = error.code;
    }
  }
  return res.status(502).json({ error: 'El Chef no está disponible ahora mismo', code });
}
