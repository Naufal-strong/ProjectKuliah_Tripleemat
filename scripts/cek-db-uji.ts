import fs from "node:fs";
import process from "node:process";

if (!fs.existsSync(".env.test")) {
  console.error(".env.test tidak ada");
  process.exit(1);
}
const url = process.env.DATABASE_URL ?? "";
if (!url) {
  console.error("DATABASE_URL tidak ada");
  process.exit(1);
}
try {
  const name = new URL(url).pathname.split("/").pop() ?? "";
  if (!name.includes("_uji")) {
    console.error("DATABASE_URL harus menunjuk database dengan nama _uji");
    process.exit(1);
  }
} catch {
  console.error("DATABASE_URL tidak valid");
  process.exit(1);
}
