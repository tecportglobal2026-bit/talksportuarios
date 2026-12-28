import type { MetadataRoute } from "next";
import { SITIO } from "@/lib/sitio";
import { listarFechasAliados } from "@/services/aliados";
import { listarFechasArticulos } from "@/services/articulos";
import { listarFechasNoticias } from "@/services/noticias";
import { listarFechasTalks } from "@/services/talks";

type Entrada = { path: string; actualizado?: Date };
type ConFecha = { slug: string; actualizado: Date };

/** La fecha más reciente de una lista; sin elementos, no hay fecha. */
function masReciente(...listas: ConFecha[][]): Date | undefined {
  let max: Date | undefined;
  for (const lista of listas) {
    for (const item of lista) {
      const fecha = new Date(item.actualizado);
      if (!max || fecha > max) max = fecha;
    }
  }
  return max;
}

function fichas(base: string, lista: ConFecha[]): Entrada[] {
  return lista.map((item) => ({ path: `${base}/${item.slug}`, actualizado: new Date(item.actualizado) }));
}

// Todo sale de la BD: publicar, editar o despublicar desde el panel actualiza este archivo
// (las funciones de servicios llevan cacheTag y el panel llama a updateTag).
// lastModified es la fecha real de cambio (updatedAt). Las páginas fijas sin dato propio
// van sin fecha, para no anunciar cambios que no hubo.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [talks, aliados, noticias, voces] = await Promise.all([
    listarFechasTalks(),
    listarFechasAliados(),
    listarFechasNoticias(),
    listarFechasArticulos(),
  ]);

  const entradas: Entrada[] = [
    { path: "", actualizado: masReciente(talks, noticias, voces, aliados) },
    { path: "/talks", actualizado: masReciente(talks) },
    { path: "/noticias", actualizado: masReciente(noticias) },
    { path: "/voces", actualizado: masReciente(voces) },
    { path: "/eventos" },
    { path: "/formacion" },
    { path: "/aliados", actualizado: masReciente(aliados) },
    { path: "/contacto" },
    { path: "/terminos" },
    { path: "/politica-de-seguridad" },
    ...fichas("/talks", talks),
    ...fichas("/noticias", noticias),
    ...fichas("/voces", voces),
    ...fichas("/aliados", aliados),
  ];

  return entradas.flatMap(({ path, actualizado }) => {
    const es = `${SITIO.url}${path}`;
    const en = `${SITIO.url}${path === "" ? "/en" : `/en${path}`}`;
    const comun = {
      ...(actualizado && { lastModified: actualizado }),
      changeFrequency: (path === "" || path.split("/").length === 2 ? "weekly" : "monthly") as "weekly" | "monthly",
      priority: path === "" ? 1 : 0.7,
      alternates: { languages: { "es-PE": es, en } },
    };
    return [
      { url: es, ...comun },
      { url: en, ...comun },
    ];
  });
}
