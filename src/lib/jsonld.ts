// Piezas comunes de datos estructurados (schema.org) para las fichas públicas.
import { ruta, type Idioma } from "@/lib/idioma";
import { SITIO } from "@/lib/sitio";

/** Logo oficial de fondo claro, en URL absoluta (lo piden Google y las IA para identificar al editor). */
export const LOGO_SITIO = `${SITIO.url}/marca/logo-positivo.png`;

/** Talks Portuarios como editor (publisher) de noticias, artículos y videos. */
export function editorSitio() {
  return {
    "@type": "Organization",
    name: SITIO.nombre,
    url: SITIO.url,
    logo: { "@type": "ImageObject", url: LOGO_SITIO },
  };
}

/**
 * Autor de una nota o artículo. Solo se enlaza a talksportuarios.com cuando el autor es
 * Talks Portuarios: a otra organización no se le atribuye una web que no es suya.
 */
export function autorOrganizacion(nombre: string) {
  const limpio = nombre.trim() || SITIO.nombre;
  return limpio === SITIO.nombre
    ? { "@type": "Organization", name: limpio, url: SITIO.url }
    : { "@type": "Organization", name: limpio };
}

/** Ruta de migas: Inicio › Sección › Página. El último elemento es la página actual. */
export function migas(idioma: Idioma, pasos: { nombre: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: pasos.map((paso, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: paso.nombre,
      item: `${SITIO.url}${ruta(idioma, paso.path)}`,
    })),
  };
}
