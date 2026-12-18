// Prepara a pasta data/ (fora do git) com cópias dos exemplos. Nunca sobrescreve o que já existe.
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const copiar = (de, para) => {
  const destino = path.join(raiz, para);
  if (fs.existsSync(destino)) return console.log(`= ${para} já existe (mantido)`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.cpSync(path.join(raiz, de), destino, { recursive: true });
  console.log(`+ ${para} criado a partir de ${de}`);
};

copiar("exemplos/perfil.json", "data/perfil.json");
copiar("scripts/curriculos/exemplo", "data/curriculos");
copiar(".env.example", ".env.local");
console.log("\nPronto. Edite data/perfil.json com os seus dados e rode `npm run dev`.");
