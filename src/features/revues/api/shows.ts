import { getSupabaseClient } from '@/lib/supabase/client'

export type Show = {
  id: string
  title: string
  description: string | null
  startsAt: string
  doorsOpenAt: string | null
  endsAt: string | null
  venue: { name: string | null; address: string | null; mapUrl: string | null }
  isSoldOut: boolean
}

export type TicketLink = {
  id: string
  label: string
  description: string | null
  url: string
}

export type TicketLinks = {
  /** Links that are not tied to one show, for example a season ticket. */
  forRevue: TicketLink[]
  byShowId: Record<string, TicketLink[]>
}

// Visible shows in time order. RLS hides shows before their visible_from.
export async function listShows(revueId: string): Promise<Show[]> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('shows')
    .select('id, title, description, starts_at, doors_open_at, ends_at, venue_name, venue_address, venue_map_url, is_sold_out')
    .eq('revue_id', revueId)
    .order('starts_at')
  if (error) throw error

  return data.map((show) => ({
    id: show.id,
    title: show.title,
    description: show.description,
    startsAt: show.starts_at,
    doorsOpenAt: show.doors_open_at,
    endsAt: show.ends_at,
    venue: { name: show.venue_name, address: show.venue_address, mapUrl: show.venue_map_url },
    isSoldOut: show.is_sold_out,
  }))
}

// Ticket links inside their visibility window, grouped per show. RLS applies the window.
export async function listTicketLinks(revueId: string): Promise<TicketLinks> {
  const links: TicketLinks = { forRevue: [], byShowId: {} }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error('Supabase is not configured.')

  const { data, error } = await supabase
    .from('ticket_links')
    .select('id, show_id, label, description, url')
    .eq('revue_id', revueId)
    .order('sort_order')
  if (error) throw error

  for (const { show_id: showId, ...link } of data) {
    if (showId) (links.byShowId[showId] ??= []).push(link)
    else links.forRevue.push(link)
  }
  return links
}
