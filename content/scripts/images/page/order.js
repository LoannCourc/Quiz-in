// Page de contrôle : état de chaque image, ordre de la liste, filtres. Lecture seule : rien ici ne change une fiche.
// Commun au navigateur et au test tests/unit/imageReviewOrder.test.ts.

export const STATUSES = {
  todo: 'À contrôler',
  changed: 'À re-valider',
  started: 'À terminer',
  approved: 'Approuvée',
  rejected: 'Refusée',
}
// Les deux premiers états passent ensemble, en tête.
const RANKS = { todo: 0, changed: 0, started: 1, approved: 2, rejected: 3 }
// La case « licence » ne compte pas : elle reste cochée quand Loann change une image déjà contrôlée.
const CONTENT_CHECKS = ['people', 'marks', 'answers', 'difficulty']

export function statusOf({ fiche, isApproved }) {
  if (fiche.decision === 'rejected') return 'rejected'
  // Approuvée, puis image ou question changée hors de la page : l'approbation ne vaut plus.
  if (fiche.decision === 'approved') return isApproved ? 'approved' : 'changed'
  if (CONTENT_CHECKS.some((name) => fiche.checks[name])) return 'started'
  return fiche.checks.license ? 'changed' : 'todo'
}

export const isWaiting = (view) => RANKS[statusOf(view)] < RANKS.approved

// themes : ordre des thèmes du jeu. À état égal : thème, puis identifiant.
export function sortViews(views, themes) {
  const key = ({ fiche }) => [themes.indexOf(fiche.theme), fiche.id]
  return [...views].sort((a, b) => {
    const [themeA, idA] = key(a)
    const [themeB, idB] = key(b)
    return RANKS[statusOf(a)] - RANKS[statusOf(b)] || themeA - themeB || (idA < idB ? -1 : 1)
  })
}

// theme, status : '' pour tout. « waiting » : tout ce qui attend Loann.
export function filterViews(views, { theme, status }) {
  return views.filter((view) => (!theme || view.fiche.theme === theme) && (!status || (status === 'waiting' ? isWaiting(view) : statusOf(view) === status)))
}

export function summaryText(views) {
  const count = (test) => views.filter(test).length
  const rejected = count((view) => statusOf(view) === 'rejected')
  const approved = count((view) => statusOf(view) === 'approved')
  return [`${count(isWaiting)} à contrôler`, `${approved} approuvée${approved > 1 ? 's' : ''}`, ...(rejected > 0 ? [`${rejected} refusée${rejected > 1 ? 's' : ''}`] : []), `${views.length} en tout`].join(' / ')
}

// Image à ouvrir ensuite : la prochaine qui attend Loann, sinon la suivante. order : liste telle qu'elle était à l'ouverture
// de l'image en cours, car celle-ci change de place quand on la contrôle.
export function nextImage(order, currentId, views) {
  const start = order.indexOf(currentId)
  const following = [...order.slice(start + 1), ...order.slice(0, Math.max(start, 0))]
  const waiting = new Set(views.filter(isWaiting).map(({ fiche }) => fiche.id))
  return following.find((id) => waiting.has(id)) ?? following[0] ?? currentId
}
