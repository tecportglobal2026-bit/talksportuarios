// Tras guardar contenido público (noticia, Voz, Talk, aliado o evento), espera unos segundos
// por si hay más cambios seguidos y luego avisa a los buscadores (services/buscadores.ts).
// Lo llama lib/prisma.ts en cada escritura de esos modelos. El import es diferido para no
// crear un ciclo prisma → buscadores → prisma.

const ESPERA_MS = 15_000;
let temporizador: ReturnType<typeof setTimeout> | undefined;

export function avisarCambioPublico() {
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PHASE === "phase-production-build") return;
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    import("@/services/buscadores")
      .then((modulo) => modulo.sincronizarBuscadores())
      .catch((error) => console.error("[IndexNow]", error));
  }, ESPERA_MS);
  temporizador.unref?.();
}
