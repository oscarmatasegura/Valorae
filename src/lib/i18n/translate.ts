import english from "./en.json";

const messages: Record<string, string> = english;

function translate<T>(value: T): T {
  if (typeof value !== "string") return value;
  const key = value.trim().replace(/\s+/g, " ");
  if (Object.hasOwn(messages, key)) return messages[key] as T;
  const [business, financials] = key.split(" Factura ");
  if (financials) {
    return ((messages[business] ?? business) + " Revenue: " + financials
      .replace(" con margen operativo del ", ", operating margin: ")
      .replace("CAGR de ingresos ", "revenue CAGR: ")
      .replace(/(\d+)A\)/g, "$1Y)")) as T;
  }
  return value
    .replace(/^Su mediana de 5 años es (.+) sobre capital invertido medio \((.+) de años >15%\).$/, "Five-year median ROIC was $1. It exceeded 15% in $2 of those years.")
    .replace(/^Los ingresos crecen a un ritmo anualizado de (.+) en los últimos (.+) años\.$/, "Revenue grew $1 annually over the past $2 years.")
    .replace(/^El margen operativo se ha expandido (.+) pp frente a hace (.+) años\.$/, "Operating margin expanded by $1 pp over $2 years.")
    .replace(/^El Reverse DCF \(WACC 10%\) (?:implica|descuenta) un (.+) anual en FCF frente a (.+) histórico\.$/, "At a 10% WACC, implied annual FCF growth is $1 versus $2 historically.")
    .replace(/^Las acciones diluidas crecen un (.+) anual, restando retorno por acción\.$/, "Diluted shares increased $1 annually, reducing per-share returns.")
    .replace(/^CAGR (\d+)A$/, "$1Y CAGR")
    .replace(/^Margen FCF:/, "FCF margin:")
    .replace(/ impuesto est\.$/, " est. tax")
    .replace(/ pp de margen$/, " pp spread")
    .replace(/ pp exigente$/, " pp shortfall")
    .replace(/^Supera tu /, "Above target: ")
    .replace(/^Indexar filings SEC /, "Index SEC filings ")
    .replace(/^(\d+) años$/, "$1 years")
    .replace(/^(\d+) días$/, "$1 days") as T;
}

function identity<T>(value: T): T { return value; }

export function translator(language: "es" | "en") {
  return language === "en" ? translate : identity;
}
