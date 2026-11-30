# Manual de contabilidad para Sinda

Este manual tiene dos objetivos: que **entiendas** la contabilidad básica de una empresa SaaS, y que sepas **usar** este programa para tener todo en orden. No necesitas saber nada de antes. Léelo una vez completo (unos 30 minutos) y después úsalo como consulta.

> **Importante.** Este programa sirve para llevar la contabilidad de gestión: saber cuánto entra, cuánto sale, si ganas o pierdes, y cuánto puso o sacó cada socio. **No reemplaza a un contador** para las obligaciones legales (declaraciones de impuestos, libros legales, facturación fiscal). Lo que sí hace es que, cuando hables con un contador, tengas todos los números ordenados.

## La idea central: la ecuación contable

Toda la contabilidad del mundo se apoya en una sola igualdad:

```
ACTIVOS  =  PASIVOS  +  PATRIMONIO
```

Dicho en castellano:

- **Activos**: todo lo que la empresa **tiene**. El dinero en Zelle, en Binance, en el banco; lo que los clientes le deben.
- **Pasivos**: todo lo que la empresa **debe** a otros. Una tarjeta de crédito por pagar, un préstamo, el IVA cobrado que hay que entregar al fisco.
- **Patrimonio**: lo que **es de los socios**. Es lo que quedaría si vendieras todo lo que tienes y pagaras todo lo que debes.

¿Por qué siempre se cumple? Porque cada dólar que la empresa tiene vino de algún lado: o alguien se lo prestó (pasivo) o es de los dueños (patrimonio). No hay una tercera opción.

Ejemplo: tu socio pone $500 en la empresa. Ahora la empresa **tiene** $500 (activo) y esos $500 **son del socio** (patrimonio). 500 = 0 + 500. ✓

Después pagas $40 de Vercel. La empresa ahora tiene $460. ¿Qué pasó del otro lado? El patrimonio bajó a $460, porque un gasto es una pérdida para los dueños. 460 = 0 + 460. ✓

El patrimonio crece por dos caminos: los socios ponen dinero (**aportes**), o la empresa gana dinero (**ganancias**). Y baja por dos: los socios sacan dinero (**retiros**), o la empresa pierde dinero (**pérdidas**).

## Los seis tipos de cuenta

Una **cuenta** es un «cajón» donde se agrupan los movimientos de un mismo tipo. «Zelle» es una cuenta. «Hosting (Vercel)» es otra. En este programa hay seis tipos:

| Tipo | Qué es | Ejemplos en Sinda | Código |
|---|---|---|---|
| **Activo** | Lo que tienes | Zelle, Binance, Banco en bolívares | 1.x |
| **Pasivo** | Lo que debes | Tarjeta de crédito, IVA por pagar | 2.x |
| **Patrimonio** | Lo que es de los socios | Aportes y retiros de cada socio | 3.x |
| **Ingreso** | Lo que ganas por vender | Suscripciones mensuales y anuales | 4.x |
| **Costo del servicio** | Lo que cuesta *entregar* el producto | IA de Google, Vercel, Supabase, comisiones de cobro | 5.x |
| **Gasto operativo** | Lo que cuesta *mantener y hacer crecer* la empresa | Marketing, contador, herramientas | 6.x |

Los tres primeros forman el **Balance general** (la foto de lo que tienes). Los tres últimos forman el **Estado de resultados** (la película de si ganas o pierdes).

### ¿Costo o gasto? La pregunta clave

Para un SaaS esta distinción es la más importante del plan de cuentas. Pregúntate:

> **Si mañana Sinda tuviera el doble de clientes, ¿este pago aumentaría?**

- **Sí** → es **costo del servicio**. La IA de Google cobra por conversación: más clientes, más costo. Lo mismo Vercel, Supabase, WhatsApp/Meta y las comisiones que te cobra Binance o Mercado Pago al recibir un pago.
- **No necesariamente** → es **gasto operativo**. El contador, el dominio, la publicidad, Figma o Canva no se duplican porque tengas más clientes.

Separarlos te da el número más importante de un SaaS: el **margen bruto** (ver más abajo).

## Debe y Haber: la partida doble

Aquí está el truco que asusta a todos y que en realidad es simple.

Cada movimiento afecta **al menos dos cuentas**, porque el dinero siempre sale de un lado y va a otro. Esto se llama **partida doble**. Cada movimiento se anota como un **asiento**, con dos columnas:

- **Debe** (columna izquierda)
- **Haber** (columna derecha)

**La única regla:** en cada asiento, el total del Debe es igual al total del Haber. Siempre.

¿Qué va en cada columna? Olvida el significado de las palabras (no tienen nada que ver con «deber» dinero). Memoriza esta tabla:

| Tipo de cuenta | **Aumenta** con | **Disminuye** con |
|---|---|---|
| Activo | Debe | Haber |
| Costo y Gasto | Debe | Haber |
| Retiros de socios | Debe | Haber |
| Pasivo | Haber | Debe |
| Patrimonio (aportes) | Haber | Debe |
| Ingreso | Haber | Debe |

Un atajo para recordarla: **el dinero que entra a una cuenta tuya va al Debe; el dinero que sale va al Haber.** Y la «razón» del movimiento va del lado contrario.

### Ejemplo: un cliente paga $29 por Zelle

- Entra dinero a Zelle (activo que aumenta) → **Debe** Zelle $29
- La razón: vendiste una suscripción (ingreso que aumenta) → **Haber** Suscripciones mensuales $29

```
                                  Debe      Haber
Zelle                            29,00
    Suscripciones mensuales                 29,00
```

Debe 29 = Haber 29. ✓

### Ejemplo: pagas $40 de Vercel con Zelle

- Sale dinero de Zelle (activo que disminuye) → **Haber** Zelle $40
- La razón: un costo (costo que aumenta) → **Debe** Hosting (Vercel) $40

```
                                  Debe      Haber
Hosting (Vercel)                 40,00
    Zelle                                   40,00
```

**No tienes que hacer esto a mano.** Cuando registras un cobro o un pago, el programa arma el asiento y te lo muestra en «Así quedará en la contabilidad». Pero mirar esa vista previa es la mejor forma de aprender. En pocas semanas lo vas a entender sin pensar.

### ¿Por qué tanto lío con dos columnas?

Porque es un sistema que **se autocontrola**. Si cada asiento cuadra, el balance siempre cuadra, y si algo no cuadra sabes que hay un error. El programa no te deja guardar un asiento descuadrado, y en el Balance general te muestra «✓ Cuadra».

## Base de caja vs. devengado

Hay dos formas de decidir **cuándo** registrar un ingreso o un gasto:

- **Base de caja** (la que usa este programa): registras cuando el dinero **se mueve**. El cliente pagó hoy → ingreso de hoy. Pagaste la factura hoy → gasto de hoy.
- **Base devengada** (la que usan las empresas grandes y la ley en muchos casos): registras cuando **se gana o se consume**, aunque el dinero se mueva en otro momento.

La base de caja es más simple y para una empresa que empieza es suficiente para gestionar. Su principal efecto en un SaaS son los **planes anuales**:

> Un cliente paga $290 por el plan Growth anual en marzo. En base de caja, marzo muestra $290 de ingreso y los otros 11 meses, $0 de ese cliente. Marzo se ve «inflado».

Para que esto no te confunda, el programa registra los anuales en su propia cuenta («Suscripciones anuales») y calcula el **MRR**, que reparte cada anual en 12 meses (ver «Los reportes»). Si algún día necesitas pasar a base devengada (por ejemplo, porque el contador lo pide), el concepto clave es el **ingreso diferido**: cobras $290, pero lo registras como una deuda con el cliente (pasivo) y cada mes pasas $24,17 a ingresos. Se puede hacer con asientos manuales.

## Ingresos, costo del servicio y margen bruto

El Estado de resultados de Sinda se lee de arriba hacia abajo:

```
  Ingresos                         (lo que pagaron los clientes)
− Costo del servicio               (IA, hosting, base de datos, comisiones de cobro)
= MARGEN BRUTO                     (lo que deja cada venta)
− Gastos operativos                (marketing, contador, herramientas…)
= RESULTADO                        (ganancia o pérdida)
```

**Margen bruto %** = margen bruto ÷ ingresos. Te dice qué parte de cada dólar que entra te queda después de pagar lo que cuesta dar el servicio. En SaaS un buen margen bruto está entre 70 % y 85 %. El informe de costos de Sinda proyecta alrededor de 85 % con uso real. **Compara mes a mes el margen bruto real con esa proyección**: si baja, algo en los costos de IA o infraestructura se está saliendo de control.

**Resultado** es la ganancia o pérdida del mes. Ojo: **resultado ≠ dinero en el banco**. Puedes tener resultado positivo y poco dinero (porque los socios retiraron), o mucho dinero y resultado negativo (porque un socio aportó capital).

## Socios: aportes y retiros

Esta es la confusión número uno en empresas pequeñas.

- **Aporte**: un socio pone dinero en la empresa (por ejemplo, para pagar los servidores antes de tener clientes). **No es un ingreso.** La empresa no vendió nada; el socio invirtió. Sube el patrimonio, no el resultado.
- **Retiro**: un socio saca dinero para él. **No es un gasto.** La empresa no consumió nada para operar; simplemente le devolvió al dueño parte de lo que es suyo. Baja el patrimonio, no el resultado.

¿Por qué importa? Si registraras los retiros como gastos, la empresa parecería perder dinero cuando en realidad gana, y no sabrías si el negocio funciona. Si registraras los aportes como ingresos, parecería rentable cuando no lo es.

> **¿Y si un socio trabaja en la empresa y se paga un sueldo?** Si es un pago acordado por su trabajo, como se le pagaría a un tercero, regístralo como gasto en «Sueldos y honorarios». Si es «saco plata porque hay», es retiro. Decídanlo entre socios y sean consistentes.

> **¿Y si un socio paga algo de la empresa con su tarjeta personal?** Son dos cosas a la vez: un gasto de la empresa y un aporte del socio. Lo más simple es un **asiento manual**: Debe la cuenta del gasto, Haber «Aportes de [socio]». Si el socio espera que se lo devuelvan, en vez de aporte usa «Préstamos por pagar».

La página **Socios** muestra cuánto puso y cuánto sacó cada uno. Útil para que todo sea transparente entre ustedes.

## Monedas y tasas de cambio

Sinda cobra en dólares, USDT y bolívares, y paga sus costos en dólares. Para poder sumar todo, el programa usa una **moneda base: el dólar (USD)**. Todos los reportes están en USD.

- **USDT** (Binance) se trata como dólar, 1 a 1.
- **Bolívares**: cada vez que registras algo en una cuenta en bolívares, el programa te pide la **tasa** (cuántos Bs por 1 USD) y guarda las dos cifras: los bolívares reales y su valor en dólares a esa tasa.

¿Qué tasa usar? **La que realmente se usó en la operación.** Si el cliente te pagó en Bs con la tasa BCV del día, usa esa. Si cambiaste Bs a USDT en Binance a 260, usa 260. Anota cuál fue en la «Nota» para recordarlo. Sé consistente.

### La pérdida por tener bolívares

Si tienes Bs 10.000 que registraste a 250 (valían $40) y un mes después la tasa es 275, esos mismos Bs 10.000 valen $36,36. Perdiste $3,64 aunque no hiciste nada: es la **pérdida en cambio**.

Para reflejarlo usa la operación **Ajuste por tasa**: eliges la cuenta en bolívares, pones la tasa de hoy, y el programa calcula la diferencia y la registra como «Pérdida en cambio de moneda» (o ganancia, si la tasa bajó). Hazlo **una vez al mes**, en el cierre.

> **Consejo de gestión:** en una economía con inflación, no conviene acumular bolívares. Cámbialos a dólares/USDT pronto. La cuenta «Pérdida en cambio» te va a mostrar cuánto cuesta no hacerlo.

### Transferencias y cambios entre cuentas

Mover dinero entre tus propias cuentas **no es ingreso ni gasto**: el dinero sigue siendo tuyo. Pero casi siempre se pierde algo en el camino (comisiones, diferencias de tasa). Con **Transferencia / cambio** indicas cuánto salió y cuánto llegó, y el programa registra la diferencia como «Comisiones bancarias y de cambio».

## Impuestos

> **Esta sección es orientativa. Confirma todo con un contador venezolano**, porque las obligaciones dependen de cómo esté registrada la empresa (o los socios), y las reglas cambian.

Conceptos que conviene conocer:

- **IVA**: un impuesto que se cobra al cliente encima del precio y que **no es tuyo**: lo recaudas por cuenta del fisco y lo entregas periódicamente. Por eso, si cobras IVA, ese dinero no es ingreso: va a la cuenta de pasivo «IVA por pagar». El programa lo separa automáticamente si activas el IVA en Configuración. Cuando lo pagues al fisco, usa **Pago de gasto** con la categoría «IVA por pagar» (en el grupo «Pagar una deuda»).
- **Impuesto sobre la renta (ISLR)**: se calcula sobre la ganancia anual. Por eso el Estado de resultados ordenado vale oro el día de la declaración.
- **Impuestos a las transacciones** (como el IGTF sobre pagos en divisas): si te los cobran al pagar o recibir, regístralos como «Impuestos y tasas» o dentro de la comisión.
- **Retenciones**: si un cliente grande te retiene parte del pago por ley, eso es un crédito a tu favor. Pregúntale al contador cómo quiere que lo registres (asiento manual a una cuenta de activo nueva).

Los pagos de impuestos que no sean IVA van como gasto en «Impuestos y tasas».

## Los reportes y cómo leerlos

**Inicio**: el resumen del mes. Ingresos, costo, margen bruto, gastos y resultado (con la variación contra el mes anterior); el MRR; una gráfica de ingresos contra costos + gastos de los últimos 12 meses (toca una barra para ver ese mes); dónde está el dinero hoy; y en qué se fue el dinero del mes.

**Pista** (*runway*): cuántos meses alcanza el dinero disponible si la empresa sigue perdiendo lo mismo que en promedio perdió en los últimos 3 meses completos. Si la empresa gana dinero, la pista es infinita (∞). Menos de 6 meses es una señal para actuar: subir ingresos, bajar gastos o planear un aporte.

**Estado de resultados**: el mismo resumen pero mes por mes durante todo el año, cuenta por cuenta. Aquí ves tendencias: ¿crecen los ingresos? ¿el costo de IA crece más rápido que los ingresos?

**Balance general**: la foto a una fecha. Activos = Pasivos + Patrimonio. Fíjate en:
- Los **activos** deben coincidir con lo que hay de verdad en cada cuenta (ver «Cierre de mes»).
- Los **resultados acumulados** son toda la ganancia (o pérdida) desde el inicio.

**MRR** (*Monthly Recurring Revenue*, ingreso recurrente mensual): la métrica estrella de un SaaS. Es lo que facturas cada mes de forma recurrente. El programa lo aproxima como: suscripciones mensuales cobradas ese mes + suscripciones anuales de los últimos 12 meses ÷ 12. El **punto de equilibrio** de Sinda está en unos $89 de costo fijo al mes (unos 6 clientes pagos, según el informe a socios): cuando el MRR lo supera con holgura, la operación se sostiene sola.

**Libro diario**: todos los asientos agrupados por día, con filtros por mes, tipo, cuenta y texto. Cada movimiento se puede **editar**, **duplicar** o borrar. Se puede exportar a CSV para abrir en Excel o mandarlo al contador.

**Libro mayor**: la historia de una sola cuenta (por ejemplo Zelle), con el saldo después de cada movimiento. Es la herramienta para conciliar: pon al lado el estado de cuenta real y compara línea por línea. Se llega también tocando el nombre de una cuenta en Inicio, el Balance, el Estado de resultados o el Plan de cuentas.

**Clientes y proveedores**: cuánto pagó cada cliente y cuánto se le pagó a cada proveedor, cuántas veces y cuándo fue la última. Marca a los clientes que llevan más de 45 días sin pagar: son los primeros a los que conviene escribirles. Para que sumen bien, escribe el nombre del cliente o proveedor siempre igual (las mayúsculas no importan).

## Cómo registrar cada caso (ejemplos reales)

Ve a **+ Registrar** y elige la operación. Todos los ejemplos muestran el asiento que resulta.

### Un cliente paga el plan Growth ($29) por Zelle

Cobro a cliente → Cliente: «Panadería Luna» → Tipo: Suscripciones mensuales → Cuenta: Zelle → Monto: 29 → Comisión: 0.

```
Zelle                            29,00
    Suscripciones mensuales                 29,00
```

### Un cliente paga $12 por Mercado Pago y la plataforma se queda $0,90

Cobro a cliente → Cuenta: Mercado Pago → Monto: **12** (lo que pagó el cliente) → Comisión: **0,90**.

```
Mercado Pago                     11,10
Comisiones de cobro               0,90
    Suscripciones mensuales                 12,00
```

El ingreso es $12 (lo que vendiste) y la comisión es un costo del servicio. Así ves cuánto te cuestan los medios de cobro.

### Un cliente paga en bolívares

Bs 3.000 a tasa 250 al Banco en bolívares. Cobro a cliente → Cuenta: Banco en bolívares → Monto: 3000 → Tasa: 250.

```
Banco en bolívares (Bs 3.000)    12,00
    Suscripciones mensuales                 12,00
```

### Un cliente paga el plan anual ($290) por Binance

Cobro a cliente → Tipo: **Suscripciones anuales** → Cuenta: Binance (USDT) → Monto: 290.

### Llega la factura de Google Cloud (Vertex/Gemini) por $41,37

Pago de gasto → Proveedor: Google → ¿En qué se gastó?: IA (Google Vertex / Gemini) → Cuenta: la que usaste para pagar → Monto: 41,37.

```
IA (Google Vertex / Gemini)      41,37
    Zelle                                   41,37
```

Si la pagas con una tarjeta de crédito, elige la cuenta «Tarjeta de crédito / cuentas por pagar»: el gasto queda registrado y aparece como deuda. Cuando pagues la tarjeta, usa **Pago de gasto** con la categoría «Tarjeta de crédito / cuentas por pagar» (grupo «Pagar una deuda»).

### Un socio aporta $300 para cubrir los primeros meses

Aporte de socio → Socio → Cuenta: Zelle → Monto: 300.

```
Zelle                           300,00
    Aportes de Ana                         300,00
```

### Un socio retira $200

Retiro de socio → Socio → Cuenta: Binance → Monto: 200.

```
Retiros de Ana                  200,00
    Binance (USDT)                         200,00
```

### Pasas $100 de Zelle a Binance y llegan 98,50 USDT

Transferencia / cambio → Sale de: Zelle, 100 → Llega a: Binance, 98,50.

```
Binance (USDT)                   98,50
Comisiones bancarias y de cambio  1,50
    Zelle                                  100,00
```

### Cambias Bs 5.000 a USDT a tasa 260 y recibes 19,10 USDT

Transferencia / cambio → Sale de: Banco en bolívares, 5000 → Llega a: Binance, 19,10 → Tasa: 260. A esa tasa, los Bs 5.000 valían $19,23; llegaron $19,10, así que $0,13 van a comisiones.

### Ajuste de fin de mes por los bolívares

Ajuste por tasa → Cuenta: Banco en bolívares → Tasa de hoy. El programa muestra cuántos Bs tienes, cuánto valían en los libros y cuánto valen hoy, y registra la diferencia.

### Me equivoqué al registrar algo

Ve al **Libro diario**, busca el movimiento y toca **Editar** (el lápiz). Verás las líneas del asiento: corrige la fecha, los montos, las cuentas o la nota y guarda. El movimiento conserva su tipo (cobro, pago…), su cliente o proveedor y la tasa original. Si el error es grande (por ejemplo, registraste un cobro como aporte), es más simple **borrarlo** y registrarlo de nuevo. (En contabilidad formal se hace un asiento inverso en vez de borrar o editar; para gestión interna está bien. Igual, descarga una copia de seguridad cada mes.)

### Un gasto que se repite cada mes (Vercel, Supabase…)

En el **Libro diario**, toca **Duplicar** en el pago del mes pasado. Se abre igual pero con la fecha de hoy: ajusta el monto si cambió y guarda.

## El asistente (con Gemini)

En **Asistente** puedes hablar con una IA que conoce todos los números de la contabilidad y el contexto del negocio. Sirve para tres cosas:

1. **Preguntar**: «¿cómo vamos este mes?», «¿qué es el margen bruto?», «¿por qué bajó el resultado en octubre?», «¿estamos sobre el punto de equilibrio?». Consulta los datos reales antes de responder.
2. **Pedir reportes**: «hazme el estado de resultados del trimestre», «¿quiénes son mis mejores clientes?», «muéstrame los movimientos de Binance de noviembre». Responde con tablas y te explica qué significan.
3. **Registrar en lenguaje natural**: «hoy pagué Vercel 20 y Supabase 25 con la tarjeta, y Óptica Norte me pagó 29 por Mercado Pago con 1,20 de comisión». El asistente separa cada operación, la clasifica (costo, gasto, ingreso, aporte…) y te muestra una **tarjeta por movimiento** con el asiento. Nada se guarda hasta que tocas **Confirmar** (o «Confirmar las 3»). También puede **corregir** («el pago de Vercel del 6 eran 22») y **borrar** movimientos, crear cuentas y socios, siempre con tu confirmación.

Consejos:

- Si no dices la fecha, usa la de hoy. Si hay bolívares, te pedirá la tasa: nunca la inventa.
- Si te propone algo mal clasificado, toca **Descartar** y dile cómo es; lo corrige.
- La casilla **Guardar sin confirmar** hace que todo lo que proponga se guarde solo. Úsala solo si ya confías en cómo registra.
- Lo que sabe del negocio (planes, precios, proveedores, otros proyectos) se edita en **Configuración → Contexto para el asistente**. Mientras más completo, mejores respuestas.
- La conversación queda guardada en este navegador. **Nueva** empieza otra (no borra nada de la contabilidad).
- Puede equivocarse: revisa cada tarjeta antes de confirmar, igual que revisarías el trabajo de un asistente nuevo.

**Configuración técnica**: usa Gemini en Google Vertex AI con un *service account* (las variables `VERTEX_SERVICE_ACCOUNT`, `VERTEX_PROJECT_ID`, `VERTEX_LOCATION` y opcionalmente `GEMINI_MODELO`; ver `.env.example`). El modelo por defecto es `gemini-3-flash-preview`; si Google lo retira, la app pasa sola a `gemini-2.5-flash`.

## La rutina: qué hacer y cuándo

### Cada vez que se mueve dinero (o una vez por semana)

Registra cada cobro y cada pago. Lo ideal es hacerlo el mismo día; desde el celular toma un minuto. Si se te acumulan, siéntate un rato una vez por semana con los movimientos de Zelle, Binance y el banco a la vista.

### Cierre de mes (unos 30 minutos, los primeros días del mes)

1. **Revisa que esté todo**: abre los movimientos de cada cuenta real (Zelle, Binance, Mercado Pago, banco) del mes y confirma que cada uno está registrado.
2. **Concilia los saldos**: en **Inicio** → «¿Dónde está el dinero?», compara el saldo de cada cuenta con el saldo real en la app del banco/Binance. **Deben ser iguales.** Si no, abre esa cuenta en el **Libro mayor** y compárala línea por línea con el estado de cuenta: ahí aparece lo que falta o sobra (ver «Errores comunes»).
3. **Ajuste por tasa** en las cuentas en bolívares, con la tasa del último día del mes.
4. **Revisa las facturas de servicios** (Google Cloud, Vercel, Supabase…): ¿están todas?
5. **Mira el Estado de resultados**: ¿cómo quedó el margen bruto? ¿el resultado? Compara con el mes anterior.
6. **Descarga una copia de seguridad** (Configuración → Descargar copia) y guárdala en un lugar seguro.
7. **Comparte con los socios** el resumen: ingresos, margen bruto, resultado, MRR, y movimientos de socios.

## Errores comunes

**El saldo del programa no coincide con el banco.**
- Si el programa tiene **más** dinero que el banco: falta registrar un pago o una comisión. Revisa los cargos del banco: las comisiones pequeñas son las que más se olvidan.
- Si tiene **menos**: falta registrar un cobro, o registraste algo dos veces.
- Si la diferencia es exactamente el doble de un monto, seguramente registraste algo al revés (cobro como pago).

**Registré un retiro de socio como gasto.** Bórralo del Libro diario y regístralo con «Retiro de socio». Si no, el resultado del mes se ve peor de lo que fue.

**Registré un aporte como cobro.** Lo mismo: bórralo y regístralo con «Aporte de socio».

**Puse la comisión restada en el monto.** En un cobro, «Monto» es lo que **pagó el cliente**, y «Comisión» lo que se quedó la plataforma. El programa calcula lo que te llegó.

**No sé si algo es costo o gasto.** Usa la pregunta clave: «¿aumentaría si tuviéramos el doble de clientes?». Si sigue sin estar claro, ponlo como gasto operativo y anótalo.

## Instalación: probar en local y publicar en Vercel

### Probar en tu computadora (SQLite)

Sin configurar nada, el programa guarda los datos en un archivo SQLite local: `datos/contabilidad.db`. Necesitas Node 22.5 o más nuevo.

```
cd Sinda/contabilidad
npx pnpm@10 install --ignore-workspace
npx pnpm@10 dev
```

Abre `http://localhost:5173`. En local no pide contraseña (a menos que la configures en un archivo `.env`).

### Publicarlo en internet (Vercel + Supabase)

En Vercel no hay disco para guardar archivos, así que en producción los datos van a **Supabase**.

1. **Crea un proyecto en Supabase** (te recomendamos uno nuevo y separado del de Sinda, para que los datos contables no estén junto a los de producción). En el panel: SQL Editor → pega el contenido de `supabase/esquema.sql` → Run.
2. En Supabase → Project Settings → API, copia la **Project URL** y la **llave secreta** (según la versión del panel se llama *secret* o *service_role*; nunca la pongas en el navegador ni la compartas).
3. **Sube el proyecto a Vercel**: desde la carpeta `contabilidad`, `npx vercel` (o súbelo a un repo de GitHub e impórtalo en vercel.com).
4. En Vercel → Settings → Environment Variables agrega:
   - `CONTA_CLAVE`: la contraseña para entrar (larga, que no uses en otro lado).
   - `CONTA_SECRETO`: un texto largo aleatorio (sirve para firmar la sesión).
   - `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY`: la URL y la llave secreta del paso 2.
5. Vuelve a desplegar. Entra desde el celular, pon la contraseña y guárdala en «Agregar a pantalla de inicio» para tenerla como app.
6. **Pasar los datos de la prueba local**: en la versión local, Configuración → Descargar copia; en la versión de internet, Configuración → Restaurar copia.

Sin `CONTA_CLAVE` o sin Supabase, la versión publicada se niega a funcionar: así nunca queda expuesta por accidente.

## Glosario

- **Activo**: lo que la empresa tiene (dinero, lo que le deben).
- **Aporte**: dinero que un socio pone en la empresa. No es ingreso.
- **Asiento**: el registro de un movimiento, con sus líneas de Debe y Haber.
- **Balance general**: foto de activos, pasivos y patrimonio a una fecha.
- **Base de caja**: registrar cuando el dinero se mueve.
- **Base devengada**: registrar cuando se gana o se consume, aunque se cobre o pague en otro momento.
- **Conciliar**: comparar el saldo del programa con el saldo real del banco y explicar cualquier diferencia.
- **Costo del servicio** (COGS): lo que cuesta entregar el producto; crece con los clientes.
- **Debe**: columna izquierda del asiento. Aumentan activos, costos, gastos y retiros.
- **Estado de resultados**: ingresos − costos − gastos en un periodo. Dice si ganas o pierdes.
- **Gasto operativo**: lo que cuesta mantener la empresa; no crece directamente con los clientes.
- **Haber**: columna derecha del asiento. Aumentan pasivos, patrimonio e ingresos.
- **Ingreso diferido**: dinero cobrado por un servicio que todavía no se prestó (por ejemplo, un plan anual). Solo en base devengada.
- **IVA**: impuesto que se cobra al cliente por cuenta del fisco. No es ingreso de la empresa.
- **Margen bruto**: ingresos − costo del servicio.
- **MRR**: ingreso recurrente mensual.
- **Pasivo**: lo que la empresa debe.
- **Partida doble**: cada movimiento afecta al menos dos cuentas y el Debe es igual al Haber.
- **Patrimonio**: lo que es de los socios: aportes − retiros + ganancias acumuladas.
- **Pérdida/ganancia en cambio**: lo que cambia el valor en dólares de los bolívares que tienes cuando cambia la tasa.
- **Punto de equilibrio**: el nivel de ventas donde los ingresos cubren todos los costos y gastos.
- **Resultado**: ganancia (si es positivo) o pérdida (si es negativo) de un periodo.
- **Retiro**: dinero que un socio saca de la empresa. No es gasto.
- **Tasa de cambio**: cuántos bolívares se pagan por 1 dólar.
