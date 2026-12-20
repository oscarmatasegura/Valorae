import { cookies } from "next/headers";

export async function getLanguage() {
  return (await cookies()).get("valorae-lang")?.value === "en" ? "en" : "es";
}
