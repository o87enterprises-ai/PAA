/** The video id from a YouTube watch, share, shorts, live or embed address; null for anything else. */
export function youtubeId(url: string): string | null {
  let u: URL
  try {
    u = new URL(url)
  } catch {
    return null
  }
  const host = u.hostname.replace(/^(www|m)\./, '')
  const id =
    host === 'youtu.be'
      ? u.pathname.slice(1)
      : host === 'youtube.com' || host === 'youtube-nocookie.com'
        ? (u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1])
        : null
  return id && /^[\w-]{6,20}$/.test(id) ? id : null
}
