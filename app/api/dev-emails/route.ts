import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";

export async function GET() {
  const path = join(process.cwd(), ".artifacts", "dev-emails.jsonl");
  const content = await readFile(path, "utf8").catch(() => "");
  const emails = content
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line));
  return NextResponse.json({ emails });
}

