import type { Metadata } from "next";
import { Suspense } from "react";
import { avisarBuscadoresAhora } from "@/app/admin/acciones/buscadores";
import { EsqueletoLista } from "@/components/admin/EsqueletoAdmin";
import { TablaPaginada } from "@/components/admin/TablaPaginada";
import { SECCIONES_CONFIGURACION } from "@/components/admin/secciones-configuracion";
import { exigirAdmin } from "@/lib/sesion";
import { resumenBuscadores } from "@/services/buscadores";

export const metadata: Metadata = { title: "Buscadores" };

const seccion = SECCIONES_CONFIGURACION.find((s) => s.id === "buscadores")!;

const MENSAJES: Record<string, string> = {
  enviado: "Listo. Bing ya recibió las direcciones que cambiaron.",
  "al-dia": "No había nada nuevo que avisar: Bing ya tiene todo lo publicado.",
  error: "Bing no respondió bien. La web lo volverá a intentar sola más tarde.",
  desactivado: "El aviso solo funciona en la web publicada (talksportuarios.com), no en una copia de prueba.",
};

const fecha = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" });

export default function PaginaBuscadores({ searchParams }: PageProps<"/admin/configuracion/buscadores">) {
  return (
    <Suspense fallback={<EsqueletoLista />}>
      <Contenido searchParams={searchParams} />
    </Suspense>
  );
}

async function Contenido({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ r }, , resumen] = await Promise.all([searchParams, exigirAdmin(), resumenBuscadores()]);
  const mensaje = typeof r === "string" ? MENSAJES[r] : undefined;

  return (
    <section>
      <p className="max-w-prose text-texto/80">{seccion.descripcion}</p>
      {mensaje && (
        <p
          role="status"
          className="alerta-admin mt-4"
          style={{ color: "var(--titulo)", borderColor: r === "error" ? "var(--color-magenta)" : "var(--color-marino)" }}
        >
          {mensaje}
        </p>
      )}

      <section className="mt-8 border border-borde bg-superficie p-5 sm:p-6">
        <h3 className="text-sm font-semibold uppercase tracking-wide text-titulo">Estado</h3>
        <p className="mt-3 text-texto/85">
          {resumen.activo
            ? `Activado. Direcciones avisadas a Bing: ${resumen.avisadas}.`
            : "Desactivado en esta copia. Solo avisa la web publicada en talksportuarios.com."}
        </p>
        <p className="mt-2 max-w-prose text-sm text-texto/70">
          Normalmente no hace falta usar este botón: el aviso sale solo unos segundos después de guardar. Úsalo si
          quieres reintentar un aviso que falló.
        </p>
        <form action={avisarBuscadoresAhora} className="mt-5">
          <button type="submit" className="boton">
            Avisar ahora
          </button>
        </form>
      </section>

      <h3 className="mt-12 text-base font-medium text-titulo">Últimos avisos</h3>
      {resumen.ultimos.length === 0 ? (
        <p className="mt-4 text-texto/70">Todavía no se envió ningún aviso.</p>
      ) : (
        <TablaPaginada
          encabezado={
            <tr>
              <th>Fecha</th>
              <th>Resultado</th>
              <th className="num">Direcciones</th>
            </tr>
          }
          filas={resumen.ultimos.map((aviso) => (
            <tr key={aviso.id}>
              <td>{fecha.format(aviso.createdAt)}</td>
              <td>
                <details>
                  <summary>
                    {aviso.ok ? "Recibido por Bing" : "Falló"}
                    {aviso.codigo ? ` (código ${aviso.codigo})` : ""}
                  </summary>
                  <pre className="mt-2 max-w-[40rem] overflow-x-auto whitespace-pre-wrap text-xs text-texto/70">
                    {aviso.detalle}
                  </pre>
                </details>
              </td>
              <td className="num">{aviso.cantidad}</td>
            </tr>
          ))}
        />
      )}
    </section>
  );
}
