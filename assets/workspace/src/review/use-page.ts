import { useEffect } from 'react'
export function usePage(page: string) {
  useEffect(() => {
    if (page) window.dispatchEvent(new CustomEvent('review-page', { detail: page }))
  }, [page])
}
