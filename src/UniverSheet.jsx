import { useEffect, useRef } from 'react'
import { initUniver } from './univer-init'

export function UniverSheet({ onReady }) {
  const containerRef = useRef(null)
  const univerRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || univerRef.current) return

    let cancelled = false

    async function boot() {
      const univerAPI = await initUniver(containerRef.current)

      if (cancelled) {
        univerAPI.dispose()
        return
      }

      univerRef.current = univerAPI
      onReady?.(univerAPI)
    }

    boot()

    return () => {
      cancelled = true
      if (univerRef.current) {
        univerRef.current.dispose()
        univerRef.current = null
      }
    }
  }, [onReady])

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
      }}
    />
  )
}
