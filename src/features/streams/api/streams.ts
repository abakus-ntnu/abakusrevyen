import type { SupabaseClient } from '@supabase/supabase-js'
import { getMediaUrl } from '@/features/media/media-url'
import { getSupabaseClient } from '@/lib/supabase/client'
import type { Database } from '@/lib/supabase/database.types'

type StreamRow = Database['public']['Tables']['streams']['Row']
type PriceRow = Database['public']['Tables']['revue_prices']['Row']
export type StreamStatus = StreamRow['status']
export type StreamPrice = { userType: PriceRow['user_type']; amount: number; currency: string }
export type Stream = {
  id: string
  revueId: string
  slug: string
  title: string
  description: string | null
  thumbnailUrl: string | null
  status: StreamStatus
  startsAt: string
  endsAt: string | null
  visibleFrom: string | null
  visibleUntil: string | null
  prices: StreamPrice[]
}

const columns = 'id, revue_id, slug, title, description, thumbnail_path, status, starts_at, ends_at, visible_from, visible_until, revues(revue_prices(user_type, amount, currency))'
type SelectedStream = Pick<StreamRow, 'id' | 'revue_id' | 'slug' | 'title' | 'description' | 'thumbnail_path' | 'status' | 'starts_at' | 'ends_at' | 'visible_from' | 'visible_until'> & {
  revues: { revue_prices: Pick<PriceRow, 'user_type' | 'amount' | 'currency'>[] } | null
}

function toStream(row: SelectedStream): Stream {
  return {
    id: row.id,
    revueId: row.revue_id,
    slug: row.slug,
    title: row.title,
    description: row.description,
    thumbnailUrl: row.thumbnail_path ? getMediaUrl(row.thumbnail_path) : null,
    status: row.status,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    visibleFrom: row.visible_from,
    visibleUntil: row.visible_until,
    prices: (row.revues?.revue_prices ?? []).map((price) => ({
      userType: price.user_type,
      amount: price.amount,
      currency: price.currency,
    })),
  }
}

let channelSequence = 0

export class StreamConfigurationError extends Error {
  constructor() {
    super('Supabase er ikke konfigurert.')
  }
}

export function createStreamsApi(client: SupabaseClient<Database> | null) {
  async function listStreams(): Promise<Stream[]> {
    if (!client) throw new StreamConfigurationError()
    const { data, error } = await client.from('streams').select(columns).order('starts_at')
    if (error) throw new Error('Kunne ikke hente sendinger.', { cause: error })
    return data.map(toStream)
  }

  async function getStream(slug: string): Promise<Stream | null> {
    if (!client) throw new StreamConfigurationError()
    const { data, error } = await client.from('streams').select(columns).eq('slug', slug).maybeSingle()
    if (error) throw new Error('Kunne ikke hente sendingen.', { cause: error })
    return data ? toStream(data) : null
  }

  function subscribeStreamStatus(
    streamId: string,
    onChange: (status: StreamStatus) => void,
    onError?: (error: Error) => void,
    onSubscribed?: () => void,
  ): () => void {
    if (!client) throw new StreamConfigurationError()
    if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(streamId)) {
      throw new Error('Ugyldig sending-ID.')
    }
    let active = true
    const reportError = (error: Error) => {
      if (!onError) {
        console.error(error.message)
        return
      }
      try {
        onError(error)
      } catch {
        console.error('Kunne ikke rapportere feil i sendestatus.')
      }
    }
    const channel = client.channel(`stream-status:${streamId}:${++channelSequence}`)
    const stop = () => {
      if (!active) return
      active = false
      const reportCleanupError = (cause?: unknown) => reportError(
        new Error('Kunne ikke avslutte abonnementet på sendestatus.', { cause }),
      )
      try {
        void client.removeChannel(channel).then(
          (result) => { if (result !== 'ok') reportCleanupError(result) },
          reportCleanupError,
        )
      } catch (error) {
        reportCleanupError(error)
      }
    }
    try {
      channel
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'streams', filter: `id=eq.${streamId}` }, (payload) => {
          const status = payload.new.status
          if (active && payload.new.id === streamId && (status === 'scheduled' || status === 'live' || status === 'ended' || status === 'cancelled')) onChange(status)
        })
        .subscribe((status) => {
          if (!active) return
          if (status === 'SUBSCRIBED') onSubscribed?.()
          if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            reportError(new Error('Kunne ikke oppdatere sendestatus automatisk.'))
          }
        })
    } catch (error) {
      stop()
      throw error
    }
    return stop
  }

  return { listStreams, getStream, subscribeStreamStatus }
}

export const listStreams = async () => createStreamsApi(getSupabaseClient()).listStreams()
export const getStream = async (slug: string) => createStreamsApi(getSupabaseClient()).getStream(slug)
export const subscribeStreamStatus: ReturnType<typeof createStreamsApi>['subscribeStreamStatus'] =
  (...args) => createStreamsApi(getSupabaseClient()).subscribeStreamStatus(...args)
