// Textos pegados desde LinkedIn suelen traer "negritas" hechas con símbolos matemáticos
// (𝗧𝗮𝗹𝗸𝘀 = U+1D5E7…). Parecen letras, pero buscadores, IA y lectores de pantalla no las
// leen como texto: una búsqueda de "Talks" no coincide con "𝗧𝗮𝗹𝗸𝘀".
// Aquí se cambian por letras normales. Solo se tocan esos símbolos: emojis, comillas,
// puntos suspensivos, ™, ² y demás se quedan como están.

// Bloque "Mathematical Alphanumeric Symbols" (negrita, cursiva, sans, monoespaciada...).
const BLOQUE = "\\u{1D400}-\\u{1D7FF}";
// Letras sueltas de ese mismo juego que Unicode dejó en otro bloque (cursiva h, ℝ, ℭ...).
const SUELTAS = "ℂℊℋℌℍℎℐℑℒℕℙℚℛℜℝℤℨℬℭℯℰℱℳℴ";

const HAY = new RegExp(`[${BLOQUE}${SUELTAS}]`, "u");
const CADA = new RegExp(`[${BLOQUE}${SUELTAS}]`, "gu");

/** "𝗟𝗼𝗴𝗶́𝘀𝘁𝗶𝗰𝗼" → "Logístico". Si no hay nada que cambiar, devuelve el mismo texto. */
export function sinLetrasDecorativas(texto: string): string {
  if (!HAY.test(texto)) return texto;
  // NFKC por carácter da la letra base; NFC une el acento combinado (o + ́ → ó).
  return texto.replace(CADA, (letra) => letra.normalize("NFKC")).normalize("NFC");
}

function esObjetoPlano(valor: object): valor is Record<string, unknown> {
  const proto = Object.getPrototypeOf(valor);
  return proto === Object.prototype || proto === null;
}

/**
 * Aplica sinLetrasDecorativas a todos los textos de un valor (objeto, lista o texto).
 * Fechas, archivos (Bytes) y demás objetos especiales se devuelven sin tocar.
 */
export function limpiarTextos<T>(valor: T): T {
  if (typeof valor === "string") return sinLetrasDecorativas(valor) as T;
  if (Array.isArray(valor)) return valor.map((item) => limpiarTextos(item)) as T;
  if (valor !== null && typeof valor === "object" && esObjetoPlano(valor)) {
    const copia: Record<string, unknown> = {};
    for (const [clave, item] of Object.entries(valor)) copia[clave] = limpiarTextos(item);
    return copia as T;
  }
  return valor;
}
