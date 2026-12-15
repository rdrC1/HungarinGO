import { useEffect, useState } from 'react'
import { loadIndex } from '../data'
import type { DataIndex } from '../types'

export function useIndex() {
  const [index, setIndex] = useState<DataIndex | null>(null)
  const [error, setError] = useState<Error | null>(null)
  useEffect(() => {
    loadIndex().then(setIndex, setError)
  }, [])
  return { index, error }
}
