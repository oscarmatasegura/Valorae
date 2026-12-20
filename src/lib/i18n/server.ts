import { cookies } from "next/headers";

export async function getLanguage() {
  return (await cookies()).get("vericap-lang")?.value === "en" ? "en" : "es";
}
