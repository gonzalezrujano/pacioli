// Cliente mínimo de Gemini en Vertex AI, autenticado con un service account (sin librerías).
// Mismo método que usa Sinda: JWT firmado con la llave privada → token OAuth de 1 hora.
import { createSign } from 'node:crypto';
import { VERTEX_SERVICE_ACCOUNT, VERTEX_PROJECT_ID, VERTEX_LOCATION, GEMINI_MODELO } from '$app/env/private';

export const MODELO_POR_DEFECTO = 'gemini-3-flash-preview';
const MODELO_RESPALDO = 'gemini-2.5-flash'; // si Google retira el modelo en vista previa
export const modelo = () => GEMINI_MODELO || MODELO_POR_DEFECTO;
export const geminiConfigurado = () => !!(VERTEX_SERVICE_ACCOUNT && VERTEX_PROJECT_ID);

let _cuenta;
function cuentaServicio() {
  if (_cuenta) return _cuenta;
  let texto = String(VERTEX_SERVICE_ACCOUNT || '').trim();
  if (/^['"]/.test(texto)) texto = texto.slice(1, -1);
  let j;
  try {
    j = JSON.parse(texto);
  } catch {
    // Si el .env convirtió los "\n" de la llave en saltos reales, se vuelven a escapar
    try { j = JSON.parse(texto.replace(/\r?\n/g, '\\n')); } catch { throw new Error('VERTEX_SERVICE_ACCOUNT no es un JSON válido.'); }
  }
  if (!j.client_email || !j.private_key) throw new Error('El service account no tiene client_email o private_key.');
  return (_cuenta = j);
}

let _token = null;
async function token() {
  if (_token && _token.vence > Date.now() + 60_000) return _token.valor;
  const sa = cuentaServicio();
  const ahora = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const entrada = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email, scope: 'https://www.googleapis.com/auth/cloud-platform', aud, iat: ahora, exp: ahora + 3600,
  })}`;
  const firma = createSign('RSA-SHA256').update(entrada).sign(sa.private_key).toString('base64url');
  const r = await fetch(aud, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${entrada}.${firma}` }),
  });
  if (!r.ok) {
    console.error('Vertex token', r.status, await r.text());
    throw new Error('No se pudo autenticar con Google (revisa el service account).');
  }
  const j = await r.json();
  _token = { valor: j.access_token, vence: Date.now() + j.expires_in * 1000 };
  return _token.valor;
}

// Los modelos en vista previa (gemini-3…) solo están en la ubicación "global".
function endpoint(m) {
  const loc = m.includes('preview') || m.startsWith('gemini-3') ? 'global' : VERTEX_LOCATION || 'us-central1';
  const host = loc === 'global' ? 'aiplatform.googleapis.com' : `${loc}-aiplatform.googleapis.com`;
  return `https://${host}/v1/projects/${VERTEX_PROJECT_ID}/locations/${loc}/publishers/google/models/${m}:generateContent`;
}

/**
 * Una llamada a generateContent. Devuelve el `content` del primer candidato tal cual
 * (con sus thoughtSignature, que hay que reenviar en el siguiente turno).
 */
export async function generar({ sistema, contenidos, herramientas, m = modelo() }) {
  const cuerpo = {
    systemInstruction: { parts: [{ text: sistema }] },
    contents: contenidos,
    ...(herramientas ? { tools: [{ functionDeclarations: herramientas }] } : {}),
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 8192,
      ...(m.startsWith('gemini-2.5') ? { thinkingConfig: { thinkingBudget: m.includes('pro') ? 2048 : 1024 } } : {}),
    },
  };
  let ultimo;
  for (let intento = 0; intento < 3; intento++) {
    const r = await fetch(endpoint(m), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await token()}` },
      body: JSON.stringify(cuerpo),
    });
    if (r.ok) {
      const j = await r.json();
      const c = j.candidates?.[0];
      if (!c?.content?.parts?.length) {
        if (c?.finishReason === 'SAFETY') throw new Error('Gemini no quiso responder ese mensaje.');
        return { role: 'model', parts: [{ text: 'No obtuve respuesta. ¿Puedes repetirlo con otras palabras?' }] };
      }
      return { role: 'model', parts: c.content.parts };
    }
    ultimo = r.status;
    console.error('Vertex generateContent', m, r.status, (await r.text()).slice(0, 500));
    if (r.status === 404 && m !== MODELO_RESPALDO) return generar({ sistema, contenidos, herramientas, m: MODELO_RESPALDO });
    if (r.status !== 429 && r.status < 500) break;
    await new Promise((res) => setTimeout(res, 1200 * (intento + 1)));
  }
  throw new Error(ultimo === 429 ? 'Gemini está saturado en este momento. Intenta en un minuto.' : `Gemini respondió con error ${ultimo}.`);
}
