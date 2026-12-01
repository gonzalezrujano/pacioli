import { defineEnvVars } from '@sveltejs/kit/env';

// Todas opcionales para poder trabajar en local sin configurar nada.
// En Vercel (producción) CONTA_CLAVE y las de Turso son obligatorias: la app avisa si faltan.
const opcional = (v) => (v ? v : undefined);

export const variables = defineEnvVars({
  CONTA_CLAVE: { schema: opcional, description: 'Contraseña para entrar a la app' },
  CONTA_SECRETO: { schema: opcional, description: 'Texto largo aleatorio para firmar la sesión' },
  TURSO_DATABASE_URL: { schema: opcional, description: 'URL de la base de datos en Turso (libsql://…)' },
  TURSO_AUTH_TOKEN: { schema: opcional, description: 'Token de acceso a la base de Turso (solo servidor)' },
  // Asistente (Gemini vía Vertex AI). Sin estas variables la app funciona igual, solo sin asistente.
  VERTEX_SERVICE_ACCOUNT: { schema: opcional, description: 'JSON completo del service account de Google Cloud (rol Vertex AI User)' },
  VERTEX_PROJECT_ID: { schema: opcional, description: 'ID del proyecto de Google Cloud' },
  VERTEX_LOCATION: { schema: opcional, description: 'Región de Vertex AI (ej. us-central1)' },
  GEMINI_MODELO: { schema: opcional, description: 'Modelo de Gemini para el asistente (por defecto gemini-3-flash-preview)' },
});
