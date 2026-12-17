'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type VoiceStatus = 'idle' | 'listening' | 'processing' | 'speaking' | 'error'

interface SpeechRecognitionAlternativeLike {
  transcript: string
  confidence: number
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionResultListLike {
  length: number
  [index: number]: SpeechRecognitionResultLike
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number
  results: SpeechRecognitionResultListLike
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string
}

interface SpeechRecognitionInstanceLike extends EventTarget {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  start: () => void
  stop: () => void
  abort: () => void
  onstart: (() => void) | null
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return win.SpeechRecognition || win.webkitSpeechRecognition || null
}

interface UseFreeHandsVoiceOptions {
  isBusy: boolean
  onFinalTranscript: (text: string) => void | Promise<void>
}

export function useFreeHandsVoice({
  isBusy,
  onFinalTranscript
}: UseFreeHandsVoiceOptions) {
  const [isSupported, setIsSupported] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [liveTranscript, setLiveTranscript] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [speakFeedback, setSpeakFeedback] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null)
  const isActiveRef = useRef(false)
  const isBusyRef = useRef(isBusy)
  const isSpeakingRef = useRef(false)
  const onCommandRef = useRef(onFinalTranscript)
  const restartTimerRef = useRef<number | null>(null)

  useEffect(() => {
    setIsSupported(Boolean(getSpeechRecognitionCtor()))
  }, [])

  useEffect(() => {
    isActiveRef.current = isActive
  }, [isActive])

  useEffect(() => {
    isBusyRef.current = isBusy
    if (isActiveRef.current) {
      setStatus(isBusy ? 'processing' : isSpeakingRef.current ? 'speaking' : 'listening')
    }
  }, [isBusy])

  useEffect(() => {
    onCommandRef.current = onFinalTranscript
  }, [onFinalTranscript])

  const clearRestartTimer = () => {
    if (restartTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(restartTimerRef.current)
      restartTimerRef.current = null
    }
  }

  const stopRecognitionInstance = useCallback(() => {
    clearRestartTimer()
    const rec = recognitionRef.current
    if (rec) {
      try {
        rec.onresult = null
        rec.onerror = null
        rec.onend = null
        rec.stop()
      } catch {
        // ignore stop failures
      }
      recognitionRef.current = null
    }
  }, [])

  const startRecognitionLoop = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) {
      setErrorMessage('Tu navegador no admite reconocimiento de voz.')
      setStatus('error')
      setIsActive(false)
      return
    }

    stopRecognitionInstance()

    const rec = new Ctor()
    rec.lang = 'es-PE'
    rec.continuous = true
    rec.interimResults = true
    rec.maxAlternatives = 1

    rec.onstart = () => {
      if (!isActiveRef.current) return
      setErrorMessage(null)
      setStatus(isBusyRef.current ? 'processing' : 'listening')
    }

    rec.onresult = (event: SpeechRecognitionEventLike) => {
      if (isSpeakingRef.current) return

      let interim = ''
      let finalChunk = ''

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i]
        const transcript = result[0]?.transcript || ''
        if (result.isFinal) {
          finalChunk += ` ${transcript}`
        } else {
          interim += ` ${transcript}`
        }
      }

      if (interim.trim()) {
        setLiveTranscript(interim.trim())
      }

      const cleaned = finalChunk.trim()
      if (cleaned.length >= 2 && !isBusyRef.current) {
        setLiveTranscript(cleaned)
        setStatus('processing')
        void Promise.resolve(onCommandRef.current(cleaned)).finally(() => {
          window.setTimeout(() => {
            setLiveTranscript('')
          }, 1200)
        })
      }
    }

    rec.onerror = (event: SpeechRecognitionErrorEventLike) => {
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return
      }
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        isActiveRef.current = false
        setIsActive(false)
        setStatus('error')
        setErrorMessage('Permite el acceso al micrófono en tu navegador para usar Manos Libres.')
        stopRecognitionInstance()
        return
      }
      setErrorMessage('Audio pausado momentáneamente. Intentando reconectar...')
    }

    rec.onend = () => {
      recognitionRef.current = null
      if (!isActiveRef.current || isSpeakingRef.current) {
        if (!isActiveRef.current) {
          setStatus('idle')
          setLiveTranscript('')
        }
        return
      }
      // Automatically keep Manos Libres listening between utterances
      clearRestartTimer()
      restartTimerRef.current = window.setTimeout(() => {
        if (isActiveRef.current && !isSpeakingRef.current) {
          startRecognitionLoop()
        }
      }, 280)
    }

    recognitionRef.current = rec
    try {
      rec.start()
    } catch {
      setErrorMessage('No se pudo iniciar el micrófono. Intenta nuevamente.')
      setStatus('error')
    }
  }, [stopRecognitionInstance])

  const startFreeHands = useCallback(() => {
    setErrorMessage(null)
    isActiveRef.current = true
    setIsActive(true)
    setStatus('listening')
    startRecognitionLoop()
  }, [startRecognitionLoop])

  const stopFreeHands = useCallback(() => {
    isActiveRef.current = false
    setIsActive(false)
    setStatus('idle')
    setLiveTranscript('')
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    stopRecognitionInstance()
  }, [stopRecognitionInstance])

  const toggleFreeHands = useCallback(() => {
    if (isActiveRef.current) {
      stopFreeHands()
    } else {
      startFreeHands()
    }
  }, [startFreeHands, stopFreeHands])

  /**
   * Speaks short confirmation if spoken feedback is toggled on, pausing recognition
   * during playback so the microphone never picks up its own voice output.
   */
  const speakShortConfirmation = useCallback(
    (text: string) => {
      if (!speakFeedback || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        return
      }
      const clean = text.trim()
      if (!clean) return

      window.speechSynthesis.cancel()
      isSpeakingRef.current = true
      setStatus('speaking')
      stopRecognitionInstance()

      const utterance = new SpeechSynthesisUtterance(clean)
      utterance.lang = 'es-PE'
      utterance.rate = 1.05
      utterance.onend = () => {
        isSpeakingRef.current = false
        if (isActiveRef.current) {
          setStatus(isBusyRef.current ? 'processing' : 'listening')
          startRecognitionLoop()
        } else {
          setStatus('idle')
        }
      }
      utterance.onerror = () => {
        isSpeakingRef.current = false
        if (isActiveRef.current) {
          startRecognitionLoop()
        }
      }
      window.speechSynthesis.speak(utterance)
    },
    [speakFeedback, startRecognitionLoop, stopRecognitionInstance]
  )

  useEffect(() => {
    return () => {
      isActiveRef.current = false
      stopRecognitionInstance()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [stopRecognitionInstance])

  return {
    isSupported,
    isActive,
    status,
    liveTranscript,
    errorMessage,
    speakFeedback,
    setSpeakFeedback,
    startFreeHands,
    stopFreeHands,
    toggleFreeHands,
    speakShortConfirmation
  }
}
