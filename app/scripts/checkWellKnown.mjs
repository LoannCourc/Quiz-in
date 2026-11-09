// Vérifie les fichiers qui font ouvrir l'app par un lien de partie (/join/CODE) : App Links Android
// (assetlinks.json) et liens universels iOS (apple-app-site-association), dans public/.well-known.
//   node scripts/checkWellKnown.mjs dist                         → présents dans l'export, complets
//   node scripts/checkWellKnown.mjs https://quizin-play.web.app  → servis en 200, type application/json
// Lancé après chaque export web (npm run export:web) : une empreinte ou un Team ID à compléter fait échouer
// le déploiement du site des joueurs.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const PACKAGE = 'com.herocorp.quizin';
const SHA256 = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const APP_ID = new RegExp(`^[A-Z0-9]{10}\\.${PACKAGE.replaceAll('.', '\\.')}$`);
const target = process.argv[2] ?? 'dist';
const isRemote = /^https?:\/\//.test(target);

async function readWellKnown(name) {
  const path = `/.well-known/${name}`;
  if (!isRemote) return { text: await readFile(join(target, path), 'utf8'), problems: [] };
  const response = await fetch(new URL(path, target), { redirect: 'manual' });
  const type = response.headers.get('content-type') ?? '';
  const problems = [];
  if (response.status !== 200) problems.push(`statut ${response.status} (ni redirection ni erreur acceptées)`);
  if (!type.startsWith('application/json')) problems.push(`type « ${type} » au lieu de application/json`);
  return { text: await response.text(), problems };
}

function assetLinksProblems(json) {
  const entry = Array.isArray(json) ? json.find((item) => item?.target?.package_name === PACKAGE) : undefined;
  if (!entry) return [`aucune entrée pour ${PACKAGE}`];
  const problems = [];
  if (!entry.relation?.includes('delegate_permission/common.handle_all_urls')) problems.push('relation handle_all_urls absente');
  const fingerprints = entry.target.sha256_cert_fingerprints ?? [];
  if (fingerprints.length < 2) problems.push('il faut deux empreintes : clé EAS et clé de signature Google Play');
  for (const value of fingerprints) {
    if (!SHA256.test(value)) problems.push(`empreinte invalide ou à compléter : « ${value} »`);
  }
  return problems;
}

function appleProblems(json) {
  const details = json?.applinks?.details ?? [];
  const appIds = details.flatMap((detail) => detail.appIDs ?? []);
  const problems = appIds.length === 0 ? ['aucun appIDs'] : [];
  for (const value of appIds) {
    if (!APP_ID.test(value)) problems.push(`appID invalide ou Team ID à compléter : « ${value} »`);
  }
  const paths = details.flatMap((detail) => (detail.components ?? []).map((component) => component['/']));
  if (!paths.includes('/join/*')) problems.push('chemin /join/* absent');
  return problems;
}

const checks = [
  ['assetlinks.json', assetLinksProblems],
  ['apple-app-site-association', appleProblems],
];
let failed = false;
for (const [name, check] of checks) {
  let problems;
  try {
    const { text, problems: served } = await readWellKnown(name);
    problems = [...served, ...check(JSON.parse(text))];
  } catch (error) {
    problems = [`illisible : ${error instanceof Error ? error.message : String(error)}`];
  }
  if (problems.length > 0) failed = true;
  console[problems.length > 0 ? 'error' : 'log'](`${problems.length > 0 ? 'ÉCHEC' : 'ok '} /.well-known/${name}${problems.map((p) => `\n     - ${p}`).join('')}`);
}
if (failed) {
  console.error(`Liens vers l'app : à corriger avant de déployer le site des joueurs (${isRemote ? 'site en ligne' : 'export local'}).`);
  process.exit(1);
}
console.log(`Liens vers l'app : 2 fichiers vérifiés (${isRemote ? 'site en ligne' : 'export local'})`);
