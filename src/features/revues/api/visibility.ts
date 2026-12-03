export function isRevuePreview(visibleFrom: string | null, nameRevealAt: string | null, hasDetails: boolean) {
  const now = Date.now()
  return !visibleFrom || Date.parse(visibleFrom) > now
    || (hasDetails && (!nameRevealAt || Date.parse(nameRevealAt) > now))
}
