import { writeFileSync } from "node:fs";
import { catalogDocument } from "../src/index.ts";

const target = new URL("../catalog.json", import.meta.url);
writeFileSync(target, `${JSON.stringify(catalogDocument, null, 2)}\n`);
