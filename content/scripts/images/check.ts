// Relit en ligne la source de chaque image : elle existe toujours et sa licence n'a pas changé. N'écrit rien.
// Usage (dans content/) : npm run images:check
import { readSource } from './sources'
import { readFiches } from './store'

let problems = 0
for (const fiche of readFiches().filter(({ decision }) => decision !== 'rejected')) {
  const { source } = fiche
  try {
    const record = await readSource(source.pageUrl)
    const changes: string[] = []
    if (!record.license.ok) changes.push(record.license.reason)
    else if (record.license.licenseUrl !== source.licenseUrl) changes.push(`licence ${source.license} devenue ${record.license.license}`)
    if (record.author !== (source.pageAuthor ?? source.author)) changes.push(`auteur devenu « ${record.author} »`)
    if (record.imageUrl !== source.imageUrl) changes.push(`image remplacée (${record.imageUrl})`)
    problems += changes.length
    console.log(changes.length > 0 ? `✗ ${fiche.id} : ${changes.join(' ; ')}` : `✓ ${fiche.id} : ${source.license}`)
  } catch (error) {
    problems++
    console.log(`✗ ${fiche.id} : ${(error as Error).message}`)
  }
}
if (problems > 0) process.exitCode = 1
