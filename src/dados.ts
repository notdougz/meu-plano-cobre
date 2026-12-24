import { readFileSync } from "node:fs";
import type { Rol } from "./tipos.ts";

const ler = <T>(arquivo: string): T => JSON.parse(readFileSync(new URL(`../dados/${arquivo}`, import.meta.url), "utf8")) as T;

export const rol = ler<Rol>("rol.json");
export const frequencia = ler<{ codigos: Record<string, number>; mes: string; estados: string[]; itens: number }>("frequencia.json");
