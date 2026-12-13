import { getMediaUrl } from '@/features/media/media-url'

type Poster = { background: string; foreground: string; groupPhoto?: string }

const ink = '#1d1d1b'

// Each background is chosen so that revue's own logo stays readable on it.
// shortcut: colors and group photos live in code by slug, move them to revue_details when editors need to change them.
const posters: Record<string, Poster> = {
  'skal-skal-ikke': { background: '#a9d8f0', foreground: ink, groupPhoto: 'skal_skal_ikke.webp' },
  'objektivt-sett': { background: '#17454b', foreground: '#fff', groupPhoto: 'objektivt_sett.webp' },
  'best-for': { background: '#f5a9c0', foreground: ink, groupPhoto: 'best_foer.webp' },
  'grevens-tid': { background: '#18204a', foreground: '#fff', groupPhoto: 'grevens_tid.webp' },
  'svin-pa-skogen': { background: '#f4cb4f', foreground: ink },
  marionett: { background: '#2b1420', foreground: '#fff' },
  'satte-spor': { background: '#86cbbd', foreground: ink },
  kult: { background: '#d3c0ea', foreground: ink, groupPhoto: 'kult.webp' },
  solidarisk: { background: '#000', foreground: '#fff', groupPhoto: 'solidarisk.webp' },
  'push-pop-baluba': { background: '#2d222a', foreground: '#fff' },
}

export function getPoster(slug: string) {
  const { groupPhoto, ...colors } = posters[slug] ?? { background: '#d01314', foreground: '#fff' }
  return { colors, groupPhotoUrl: groupPhoto ? getMediaUrl(`images/gruppebilder/${groupPhoto}`) : null }
}
