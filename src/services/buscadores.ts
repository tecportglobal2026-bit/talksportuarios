import "server-only";
import { prisma } from "@/lib/prisma";
import { SITIO } from "@/lib/sitio";
import { publicado as aliadoPublicado } from "@/services/aliados";

// IndexNow: avisa a Bing (y por él a Yandex, Seznam, Naver y Yep) qué direcciones del sitio
// son nuevas, cambiaron o se quitaron. Google no usa IndexNow: lo descubre por el sitemap.
//
// Cómo decide qué avisar: arma la lista de direcciones públicas con su fecha de cambio
// (updatedAt) y la compara con UrlAvisada, lo ya avisado. Solo envía lo distinto, así que
// nunca avisa dos veces lo mismo ni avisa borradores. Si el envío falla, UrlAvisada no se
// toca y se reintenta más tarde; publicar en el panel nunca depende de esto.
//
// Se dispara solo tras guardar contenido (ver lib/aviso-buscadores.ts) y con el botón de
// Configuración > Buscadores. Solo funciona en el servidor de producción.

/** Clave pública de IndexNow. Debe coincidir con public/<clave>.txt (es pública por diseño). */
export const CLAVE_INDEXNOW = "305c455d2168e7f55423987f411c9b95";
const ENDPOINT = "https://api.indexnow.org/indexnow";
const MAX_POR_ENVIO = 10_000;
// Fecha fija de las páginas sin contenido propio en la BD: se avisan una vez.
const FECHA_PAGINAS_FIJAS = new Date("2026-12-28T00:00:00.000Z");
const PAGINAS_FIJAS = ["/formacion", "/contacto", "/terminos", "/politica-de-seguridad"];
// Reintentos tras un fallo: 15 min, 1 h y 6 h. Después, en el siguiente guardado o con el botón.
const ESPERAS_REINTENTO_MS = [15 * 60_000, 60 * 60_000, 6 * 60 * 60_000];

export type ResultadoAviso =
  | { estado: "desactivado" }
  | { estado: "al-dia" }
  | { estado: "enviado"; cantidad: number }
  | { estado: "error"; cantidad: number; codigo: number | null };

export function indexNowActivo() {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.INDEXNOW_DESACTIVADO !== "1"
  );
}

function urlDe(ruta: string) {
  return `${SITIO.url}${ruta}`;
}

function masReciente(fechas: Date[]): Date | undefined {
  let max: Date | undefined;
  for (const fecha of fechas) if (!max || fecha > max) max = fecha;
  return max;
}

/** Cada dirección pública (español e inglés) con la fecha en que cambió por última vez. */
async function direccionesPublicas(): Promise<Map<string, Date>> {
  const conSlug = { select: { slug: true, updatedAt: true } } as const;
  const [noticias, voces, talks, aliados, eventos] = await Promise.all([
    prisma.noticia.findMany({ where: { estado: "PUBLICADO" }, ...conSlug }),
    prisma.articulo.findMany({ where: { estado: "PUBLICADO" }, ...conSlug }),
    prisma.talk.findMany({ where: { estado: "PUBLICADO" }, ...conSlug }),
    prisma.partner.findMany({ where: aliadoPublicado, ...conSlug }),
    prisma.evento.findMany({ where: { estado: "PUBLICADO" }, select: { updatedAt: true } }),
  ]);

  const mapa = new Map<string, Date>();
  const poner = (path: string, fecha: Date | undefined) => {
    if (!fecha) return;
    mapa.set(path, fecha);
    mapa.set(path === "/" ? "/en" : `/en${path}`, fecha);
  };
  const fechas = (filas: { updatedAt: Date }[]) => filas.map((fila) => fila.updatedAt);

  poner("/", masReciente([...fechas(noticias), ...fechas(voces), ...fechas(talks), ...fechas(aliados), ...fechas(eventos)]));
  poner("/noticias", masReciente(fechas(noticias)));
  poner("/voces", masReciente(fechas(voces)));
  poner("/talks", masReciente(fechas(talks)));
  poner("/aliados", masReciente(fechas(aliados)));
  poner("/eventos", masReciente(fechas(eventos)));
  for (const path of PAGINAS_FIJAS) poner(path, FECHA_PAGINAS_FIJAS);
  for (const n of noticias) poner(`/noticias/${n.slug}`, n.updatedAt);
  for (const v of voces) poner(`/voces/${v.slug}`, v.updatedAt);
  for (const t of talks) poner(`/talks/${t.slug}`, t.updatedAt);
  for (const a of aliados) if (a.slug) poner(`/aliados/${a.slug}`, a.updatedAt);
  return mapa;
}

async function enviar(urls: string[]): Promise<{ ok: boolean; codigo: number | null; error: string }> {
  try {
    const respuesta = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        host: new URL(SITIO.url).host,
        key: CLAVE_INDEXNOW,
        keyLocation: `${SITIO.url}/${CLAVE_INDEXNOW}.txt`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    // 200 = recibido; 202 = recibido, la clave se está validando.
    const ok = respuesta.status === 200 || respuesta.status === 202;
    const error = ok ? "" : (await respuesta.text().catch(() => "")).slice(0, 500);
    return { ok, codigo: respuesta.status, error };
  } catch (error) {
    return { ok: false, codigo: null, error: error instanceof Error ? error.message : String(error) };
  }
}

function detalleDe(urls: string[], error?: string) {
  const muestra = urls.slice(0, error ? 20 : 50).join("\n");
  const resto = urls.length > (error ? 20 : 50) ? `\n… y ${urls.length - (error ? 20 : 50)} más` : "";
  return error ? `${error || "Sin respuesta"}\n\n${muestra}${resto}` : `${muestra}${resto}`;
}

let reintentos = 0;
let temporizadorReintento: ReturnType<typeof setTimeout> | undefined;

function programarReintento() {
  clearTimeout(temporizadorReintento);
  const espera = ESPERAS_REINTENTO_MS[reintentos];
  if (espera === undefined) return;
  reintentos += 1;
  temporizadorReintento = setTimeout(() => {
    void sincronizarBuscadores().catch((error) => console.error("[IndexNow]", error));
  }, espera);
  temporizadorReintento.unref?.();
}

async function sincronizar(): Promise<ResultadoAviso> {
  const [actuales, avisadas] = await Promise.all([direccionesPublicas(), prisma.urlAvisada.findMany()]);
  const previas = new Map(avisadas.map((fila) => [fila.ruta, fila.actualizado.getTime()]));
  const cambiadas = [...actuales].filter(([ruta, fecha]) => previas.get(ruta) !== fecha.getTime());
  const quitadas = [...previas.keys()].filter((ruta) => !actuales.has(ruta));
  const rutas = [...cambiadas.map(([ruta]) => ruta), ...quitadas];
  if (rutas.length === 0) return { estado: "al-dia" };

  const fechaDe = new Map(cambiadas);
  for (let i = 0; i < rutas.length; i += MAX_POR_ENVIO) {
    const tanda = rutas.slice(i, i + MAX_POR_ENVIO);
    const urls = tanda.map(urlDe);
    const { ok, codigo, error } = await enviar(urls);
    await prisma.avisoBuscador.create({
      data: { ok, codigo, cantidad: urls.length, detalle: ok ? detalleDe(urls) : detalleDe(urls, error) },
    });
    if (!ok) {
      programarReintento();
      return { estado: "error", cantidad: urls.length, codigo };
    }
    // Dos consultas para toda la tanda (no una por dirección): se borran las filas de estas
    // rutas y se vuelven a crear las que siguen publicadas, con su fecha actual.
    const vigentes = tanda.filter((ruta) => fechaDe.has(ruta));
    await prisma.$transaction([
      prisma.urlAvisada.deleteMany({ where: { ruta: { in: tanda } } }),
      prisma.urlAvisada.createMany({
        data: vigentes.map((ruta) => ({ ruta, actualizado: fechaDe.get(ruta)! })),
      }),
    ]);
  }
  reintentos = 0;
  clearTimeout(temporizadorReintento);
  return { estado: "enviado", cantidad: rutas.length };
}

let enCurso: Promise<ResultadoAviso> | null = null;

/** Avisa a los buscadores lo que cambió desde el último aviso. Nunca lanza dos envíos a la vez. */
export function sincronizarBuscadores(): Promise<ResultadoAviso> {
  if (!indexNowActivo()) return Promise.resolve({ estado: "desactivado" });
  if (!enCurso) enCurso = sincronizar().finally(() => (enCurso = null));
  return enCurso;
}

/** Datos para Configuración > Buscadores. */
export async function resumenBuscadores() {
  const [avisadas, ultimos] = await Promise.all([
    prisma.urlAvisada.count(),
    prisma.avisoBuscador.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
  ]);
  return { activo: indexNowActivo(), avisadas, ultimos };
}
