import { getRevueContent } from '@/features/revues/api/revue-content'
import { listRevues } from '@/features/revues/api/revues'

export async function getLatestRevue() {
  const revues = await listRevues()
  return revues[0] ? getRevueContent(revues[0].year) : null
}
