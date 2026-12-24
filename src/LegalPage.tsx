import type { ReactNode } from 'react';
import { APP_NAME, OWNER_NAME, SUPPORT_EMAIL } from './brand';

const owner = OWNER_NAME || '[pendiente: responsable]';
const contact = SUPPORT_EMAIL ? <a className="text-teal-700 underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> : '[pendiente: correo de contacto]';

const H = ({ children }: { children: ReactNode }) => <h2 className="text-lg font-black text-stone-800 mt-8 mb-2">{children}</h2>;

const PAGES: Record<string, { title: string; body: ReactNode }> = {
  '/privacidad': {
    title: 'Política de privacidad',
    body: <>
      <p>El responsable de tus datos en {APP_NAME} es {owner}. Contacto: {contact}.</p>
      <H>Qué datos usamos</H>
      <ul className="list-disc pl-5 space-y-2">
        <li>Tu correo y tu contraseña (cifrada), para que entres en tu cuenta. Si entras con Google, Google nos da tu correo, tu nombre y tu foto de perfil, y nunca tu contraseña.</li>
        <li>Tu perfil: comensales, edades, tipo de dieta y alimentos que evitas.</li>
        <li>Tu nevera, tu lista de la compra, tus recetas y tu ahorro estimado. Si compartes la lista, las personas con tu código la ven y pueden cambiarla.</li>
        <li>Las fotos y los PDF que subes. Nosotros no los guardamos: se envían a Google para leerlos. El resumen de tu dieta se queda en tu dispositivo.</li>
        <li>Datos de uso de la app y, si aceptas los avisos, un identificador para enviártelos.</li>
      </ul>
      <H>Dieta y alergias</H>
      <p>Pueden ser datos de salud. Solo se envían a la inteligencia artificial para crear tus menús si nos das tu permiso, y puedes retirarlo en Ajustes.</p>
      <H>Quién nos ayuda a dar el servicio</H>
      <ul className="list-disc pl-5 space-y-2">
        <li>Supabase: cuentas y base de datos.</li>
        <li>Vercel: alojamiento de la web.</li>
        <li>Google: el acceso con tu cuenta de Google, si lo eliges.</li>
        <li>Google Gemini: crea los menús y lee las fotos y los PDF.</li>
        <li>PostHog: estadísticas de uso.</li>
        <li>OneSignal: avisos en el móvil.</li>
      </ul>
      <H>Cuánto tiempo y qué derechos tienes</H>
      <p>Guardamos tus datos mientras tengas cuenta. Puedes pedir verlos, corregirlos, llevártelos, limitar su uso o borrarlos escribiendo al contacto de arriba, y <a className="text-teal-700 underline" href="/eliminar-cuenta">borrar tu cuenta</a> cuando quieras. También puedes reclamar ante la Agencia Española de Protección de Datos.</p>
    </>
  },
  '/terminos': {
    title: 'Términos de uso',
    body: <>
      <p>{APP_NAME} te ayuda a decidir qué cocinar. Lo ofrece {owner}. Contacto: {contact}.</p>
      <H>Recetas creadas con inteligencia artificial</H>
      <p>Pueden contener errores. Revisa siempre los ingredientes, las etiquetas y los tiempos de cocción, sobre todo si tienes alergias. Las calorías, los precios y el ahorro son estimaciones.</p>
      <H>No es consejo médico</H>
      <p>{APP_NAME} no sustituye a tu médico ni a tu nutricionista. Consúltales antes de cambiar tu dieta.</p>
      <H>Tu cuenta</H>
      <p>Cuida tu contraseña y no uses la app para nada ilegal ni para dañar el servicio. Puedes borrar tu cuenta cuando quieras.</p>
      <H>Precio</H>
      <p>Ahora mismo la app es gratis. Si algún día hay un plan de pago, verás el precio y las condiciones antes de aceptarlo.</p>
    </>
  },
  '/eliminar-cuenta': {
    title: `Eliminar tu cuenta de ${APP_NAME}`,
    body: <>
      <H>Desde la app</H>
      <ol className="list-decimal pl-5 space-y-2">
        <li>Entra en <a className="text-teal-700 underline" href="/">{APP_NAME}</a> con tu cuenta.</li>
        <li>Abre Ajustes con el icono del Panel.</li>
        <li>Pulsa "Eliminar mi cuenta" y confirma.</li>
      </ol>
      <H>Sin entrar en la app</H>
      <p>Escribe a {contact} desde el correo de tu cuenta y pide que la borremos.</p>
      <H>Qué se borra</H>
      <p>Tu cuenta, tu perfil, tu nevera, tu lista de la compra y tu recetario. No se puede deshacer.</p>
    </>
  }
};

export const isLegalPath = (path: string) => path.replace(/\/$/, '') in PAGES;

export const LegalPage = ({ path }: { path: string }) => {
  const page = PAGES[path.replace(/\/$/, '')];
  return (
    <main className="max-w-2xl mx-auto p-6 pb-16 text-stone-600 leading-relaxed">
      <a href="/" className="text-sm font-bold text-teal-700">← Volver a {APP_NAME}</a>
      <h1 className="text-3xl font-black text-stone-800 mt-6 mb-6">{page.title}</h1>
      {page.body}
    </main>
  );
};
