# Pacioli

> Contabilidad clara para emprendimientos SaaS. Se llama así por Luca Pacioli, que en 1494 publicó la partida doble: partida doble sin dolor, reportes al día y un asistente con IA que registra lo que le cuentas.

Programa de contabilidad de gestión. Primer cliente: Sinda (SvelteKit, se despliega en Vercel).
Todo lo que hay que saber, teoría incluida, está en **[MANUAL.md](MANUAL.md)** (también dentro de la app, en «Manual»).

## Probar en local (SQLite)

```bash
npx pnpm@10 install --ignore-workspace
npx pnpm@10 dev            # http://localhost:5173 · datos en datos/contabilidad.db
npx pnpm@10 test           # pruebas de la lógica contable
```

## Publicar

1. Supabase: correr `supabase/esquema.sql` en el SQL Editor.
2. Vercel: variables `CONTA_CLAVE`, `CONTA_SECRETO`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` y, para el asistente, `VERTEX_SERVICE_ACCOUNT`, `VERTEX_PROJECT_ID`, `VERTEX_LOCATION` (ver `.env.example`).
3. `npx vercel --prod` desde esta carpeta.

## Sistema visual

Identidad «tinta y oro» (definida con el plugin UI UX Pro Max, perfil *Banking/Traditional Finance* + estilo *Financial Dashboard*):

- **Azul tinta** `#1e3a6e` para botones, enlaces y foco (confianza). **Oro** `#d4a017` solo para la marca y el llamado principal (Registrar).
- **Verde y rojo** reservados para ganancia y pérdida, nunca como decoración.
- Tipografía **IBM Plex Sans** (texto y cifras tabulares) + **IBM Plex Serif** (títulos).
- Modo oscuro completo con los mismos tokens (`src/app.css`), colores de gráficos validados para daltonismo, botones de al menos 44 px en pantallas táctiles, sin emoji como íconos.

## Estructura

- `src/lib/nucleo.js`: reglas contables (partida doble, armado de asientos, reportes). Sin dependencias.
- `src/lib/server/almacen.js`: guarda en SQLite (local) o Supabase (producción).
- `src/hooks.server.js` + `src/lib/server/sesion.js`: contraseña única y cookie firmada.
- `src/lib/asistente.js`: herramientas del asistente (consultas y propuestas de escritura, sin red) e instrucciones para Gemini. `src/lib/server/gemini.js`: cliente de Vertex AI. `src/routes/api/asistente`: el bucle de conversación.
- `src/lib/componentes/*`: piezas de pantalla (íconos, gráfica mensual, líneas de asiento). Estilos globales y modo oscuro en `src/app.css`.
- `src/routes/(app)/*`: pantallas. `src/routes/api/*`: endpoints (el servidor revalida que cada asiento cuadre).

Nota: usa SvelteKit 3 (`#lib` en vez de `$lib`, configuración en `vite.config.js`, variables en `src/env.js`).
