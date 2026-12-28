"use server";

import { redirect } from "next/navigation";
import { exigirAdmin } from "@/lib/sesion";
import { sincronizarBuscadores } from "@/services/buscadores";

/** Botón "Avisar ahora": envía a los buscadores lo que cambió desde el último aviso. */
export async function avisarBuscadoresAhora() {
  await exigirAdmin();
  const resultado = await sincronizarBuscadores();
  redirect(`/admin/configuracion/buscadores?r=${resultado.estado}`);
}
