import pages from '../pages.json'
export const pagesBuild = import.meta.env.MODE === 'pages'
export const titles: Record<string, string> = pages
export const projectKey = 'prd.' + location.pathname
const requested = new URLSearchParams(location.search).get('page') || ''
export const page = Object.hasOwn(titles, requested) ? requested : Object.keys(titles)[0]
export function pageURL(id: string) {
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  url.searchParams.set('page', id)
  return url.href
}

// Share offline files side by side without exposing the local directory name.
export function exportURL(url: URL) {
  return url.protocol === 'file:' ? './' + url.pathname.split('/').pop() + url.search : url.href
}
