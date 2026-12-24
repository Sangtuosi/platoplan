# Fogonea

Menús con lo que hay en la nevera, adaptados a la dieta y las alergias. React + TypeScript + Vite, desplegado en Vercel.

## Variables de entorno (Vercel)

Márcalas para Production y Preview. Los cambios se aplican en el siguiente despliegue.

| Nombre | Para qué |
|---|---|
| `GEMINI_API_KEY` | Clave de Gemini. Solo la usa el servidor (`api/gemini.js`). **No le pongas `VITE_` delante**: la haría pública. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Cuentas y datos de los usuarios |
| `VITE_ONESIGNAL_APP_ID` | Avisos |
| `VITE_POSTHOG_KEY` | Estadísticas de uso |

`VITE_GEMINI_API_KEY` es el nombre antiguo; se borra cuando esta versión esté publicada.

## Desarrollo

```
npm ci
npm run dev
npm run build
```
