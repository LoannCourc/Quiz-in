// Contrôle de ce qui a été construit pour l'essai (site ou APK) : la base de test y est, celle de production n'y est pas.
// Logique pure, testée dans tests/unit/testBuild.test.ts.
import { inflateRawSync } from 'node:zlib'

import { PRODUCTION_PROJECT, TEST_PROJECT } from './blurTrial.mjs'

export const DEV_APP_ID = 'com.herocorp.quizin.dev'
const APP_CODE = 'assets/index.android.bundle'
// Réglages Firebase seulement : l'adresse publique quiz-in-7dbd6.web.app reste écrite dans le code commun, sans servir.
const settingsOf = (project) => [`${project}-default-rtdb`, `${project}.firebaseapp.com`, `${project}.firebasestorage.app`, `${project}.appspot.com`]

// Le code d'une appli Android peut ranger un texte sur un ou deux octets par caractère.
const contains = (data, text) => data.includes(Buffer.from(text, 'latin1')) || data.includes(Buffer.from(text, 'utf16le'))

// files : [{ name, data }]. Raisons du refus ; liste vide : tout est bon.
export function settingsProblems(files) {
  const problems = settingsOf(PRODUCTION_PROJECT).flatMap((text) =>
    files.filter(({ data }) => contains(data, text)).map(({ name }) => `réglage de production « ${text} » trouvé dans ${name}`),
  )
  if (!files.some(({ data }) => contains(data, `${TEST_PROJECT}-default-rtdb`))) problems.push('la base du projet de test est introuvable')
  return problems
}

export function apkProblems(files, appId) {
  const problems = appId === DEV_APP_ID ? [] : [`identifiant « ${appId} » au lieu de « ${DEV_APP_ID} »`]
  const hasCode = files.some(({ name }) => name === APP_CODE)
  if (!hasCode) problems.push('le code de l’appli n’est pas dans l’APK : il aurait encore besoin du PC')
  return [...problems, ...settingsProblems(files)]
}

// Fichiers d'un APK (archive zip), décompressés. Lecture par le sommaire, à la fin de l'archive.
export function readZip(archive) {
  const end = archive.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  if (end < 0) throw new Error('archive illisible')
  const count = archive.readUInt16LE(end + 10)
  let entry = archive.readUInt32LE(end + 16)
  return Array.from({ length: count }, () => {
    if (archive.readUInt32LE(entry) !== 0x02014b50) throw new Error('archive illisible')
    const method = archive.readUInt16LE(entry + 10)
    const size = archive.readUInt32LE(entry + 20)
    const nameLength = archive.readUInt16LE(entry + 28)
    const header = archive.readUInt32LE(entry + 42)
    const name = archive.toString('utf8', entry + 46, entry + 46 + nameLength)
    const start = header + 30 + archive.readUInt16LE(header + 26) + archive.readUInt16LE(header + 28)
    const content = archive.subarray(start, start + size)
    entry += 46 + nameLength + archive.readUInt16LE(entry + 30) + archive.readUInt16LE(entry + 32)
    if (method !== 0 && method !== 8) throw new Error(`compression inconnue : ${name}`)
    return { name, data: method === 8 ? inflateRawSync(content) : content }
  })
}
