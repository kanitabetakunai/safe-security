import { useState, useRef, useCallback, useEffect } from 'react'
import './App.css'

const CARDS = [
  { id: 1, title: 'ゲーム1', backgroundColor: '#1a1a2e' },
  { id: 2, title: 'ゲーム2', backgroundColor: '#16213e' },
  { id: 3, title: 'ゲーム3', backgroundColor: '#0f3460' },
  { id: 4, title: 'ゲーム4', backgroundColor: '#e94560' },
  { id: 5, title: 'ゲーム5', backgroundColor: '#533483' },
]

const THRESHOLD_RATIO = 1 / 3
const TRANSITION_MS = 300

function App() {
  const [currentIndex, setCurrentIndex] = useState(0)
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window !== 'undefined' ? window.innerHeight : 600
  )
  const startYRef = useRef(0)

  const updateViewportHeight = useCallback(() => {
    setViewportHeight(window.innerHeight)
  }, [])

  useEffect(() => {
    updateViewportHeight()
    window.addEventListener('resize', updateViewportHeight)
    return () => window.removeEventListener('resize', updateViewportHeight)
  }, [updateViewportHeight])

  const threshold = viewportHeight * THRESHOLD_RATIO
  const maxIndex = CARDS.length - 1

  const translateY = -currentIndex * viewportHeight + dragOffset

  const clampDragOffset = useCallback(
    (raw) => {
      if (currentIndex <= 0 && raw > 0) return Math.min(raw, 0)
      if (currentIndex >= maxIndex && raw < 0) return Math.max(raw, 0)
      return raw
    },
    [currentIndex, maxIndex]
  )

  const handlePointerStart = useCallback(
    (clientY) => {
      setIsDragging(true)
      startYRef.current = clientY
      setDragOffset(0)
    },
    []
  )

  const handlePointerMove = useCallback(
    (clientY) => {
      if (!isDragging) return
      const raw = clientY - startYRef.current
      setDragOffset(clampDragOffset(raw))
    },
    [isDragging, clampDragOffset]
  )

  const handlePointerEnd = useCallback(() => {
    if (!isDragging) return
    setIsDragging(false)

    if (dragOffset < -threshold && currentIndex < maxIndex) {
      setCurrentIndex((i) => i + 1)
    } else if (dragOffset > threshold && currentIndex > 0) {
      setCurrentIndex((i) => i - 1)
    }
    setDragOffset(0)
  }, [isDragging, dragOffset, threshold, currentIndex, maxIndex])

  useEffect(() => {
    if (!isDragging) return
    const onMouseMove = (e) => handlePointerMove(e.clientY)
    const onMouseUp = () => handlePointerEnd()
    window.addEventListener('mousemove', onMouseMove, { passive: true })
    window.addEventListener('mouseup', onMouseUp)
    return () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }
  }, [isDragging, handlePointerMove, handlePointerEnd])

  return (
    <div
      className={`swipe-viewport ${isDragging ? 'is-dragging' : ''}`}
      style={{ height: viewportHeight }}
      onTouchStart={(e) => {
        e.preventDefault()
        handlePointerStart(e.touches[0].clientY)
      }}
      onTouchMove={(e) => {
        handlePointerMove(e.touches[0].clientY)
      }}
      onTouchEnd={(e) => {
        e.preventDefault()
        handlePointerEnd()
      }}
      onTouchCancel={(e) => {
        e.preventDefault()
        handlePointerEnd()
      }}
      onMouseDown={(e) => handlePointerStart(e.clientY)}
    >
      <div
        className="swipe-track"
        style={{
          height: CARDS.length * viewportHeight,
          transform: `translateY(${translateY}px)`,
          transition: isDragging ? 'none' : `transform ${TRANSITION_MS}ms ease-out`,
        }}
      >
        {CARDS.map((card) => (
          <div
            key={card.id}
            className="swipe-card"
            style={{
              height: viewportHeight,
              backgroundColor: card.backgroundColor,
            }}
          >
            <h2 className="swipe-card-title">{card.title}</h2>
            <div className="game-slot">
              ここにゲームが入ります
              {/* 将来: {card.gameComponent} や children でゲームを差し込み */}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default App
