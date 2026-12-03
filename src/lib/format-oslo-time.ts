// The database stores UTC; visitors should always see Norwegian time.
export function formatOsloTime(iso: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('nb-NO', { ...options, timeZone: 'Europe/Oslo' }).format(new Date(iso))
}
