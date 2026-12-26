// Writes the starting menu (src/content/menu.json) into supabase/installation.sql: npm run sql
import { readFileSync, writeFileSync } from 'node:fs';

const site = new URL('..', import.meta.url);
const file = new URL('supabase/installation.sql', site);
const { collections, dishes } = JSON.parse(readFileSync(new URL('src/content/menu.json', site), 'utf8'));
const rows = (list) => list.map((x) => `  ${JSON.stringify(x)}`).join(',\n');
const menu = `$menu${'$'}{"collections": [\n${rows(collections)}\n], "dishes": [\n${rows(dishes)}\n]}$menu${'$'}`;
writeFileSync(file, readFileSync(file, 'utf8').replace(/\$menu\$[\s\S]*?\$menu\$/, () => menu));
console.log(`${collections.length} collections, ${dishes.length} produits`);
