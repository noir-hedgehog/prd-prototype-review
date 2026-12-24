export type Note = {
  id: string
  page: string
  title: string
  text: string
  selector: string
  x: number
  y: number
  manual?: boolean
  archivedAt?: string
  section?: string
  anchor?: string
  resolution?: string
}
