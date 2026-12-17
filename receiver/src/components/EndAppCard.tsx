import { APP_LINK_SOURCES, appLinkUrl } from '@shared/appDownload'
import { QRCodeSVG } from 'qrcode.react'

import { strings } from '../strings'
import './EndAppCard.css'

const APP_LINK = appLinkUrl(APP_LINK_SOURCES.tvEndCard)

// Écran de fin : petite carte en bas à droite, QR code vers la page /app du site des joueurs (chaque téléphone
// part vers son store). Affichée par EndScreen seulement, après le podium (jamais pendant le Suspense).
export function EndAppCard() {
  return (
    <aside className="end-app-card">
      <span className="end-app-card-qr">
        <QRCodeSVG value={APP_LINK} size={256} level="M" marginSize={1} />
      </span>
      <span className="end-app-card-text">
        <span className="end-app-card-title">{strings.end.appCard.title}</span>
        <span className="end-app-card-stores">{strings.end.appCard.stores}</span>
      </span>
    </aside>
  )
}
