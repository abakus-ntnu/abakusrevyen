import { getSupabaseClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/supabase/database.types'

export type SettingValue = Database['public']['Tables']['site_settings']['Row']['value']
export type Settings<Key extends string = string> = Partial<Record<Key, SettingValue>>

/**
 * Returns requested, RLS-visible settings without a shared cache.
 * Missing/hidden keys are omitted; stored JSON null remains null.
 * Consumers must validate JSON values before treating them as specific content.
 */
export async function getSettings<Key extends string>(
  keys: readonly Key[],
): Promise<Settings<Key>> {
  if (!Array.isArray(keys)) throw new TypeError('Settings keys must be an array.')
  for (const key of keys) {
    if (typeof key !== 'string' || !/^[a-z0-9_.]+$/.test(key)) {
      throw new TypeError('Settings keys must contain only lowercase letters, digits, underscores and dots.')
    }
  }
  const requestedKeys = new Set<string>(keys)
  if (requestedKeys.size === 0) return {}

  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('site_settings')
    .select('key, value')
    .in('key', [...requestedKeys])
  if (error) throw error
  if (!data) throw new Error('Settings response is missing row data.')

  return Object.fromEntries(
    data.filter((setting) => requestedKeys.has(setting.key))
      .map(({ key, value }) => [key, value]),
  ) as Settings<Key>
}
