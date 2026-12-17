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
  silenceTimeoutMs?: number
  onFinalTranscript: (text: string) => void | Promise<void>
}

export function useFreeHandsVoice({
  isBusy,
  silenceTimeoutMs = 7000,
  onFinalTranscript
}: UseFreeHandsVoiceOptions) {
  const [isSupported, setIsSupported] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [liveTranscript, setLiveTranscript] = useState('')
  const [silenceCountdownSec, setSilenceCountdownSec] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [speakFeedback, setSpeakFeedback] = useState(false)

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null)
  const isActiveRef = useRef(false)
  const isBusyRef = useRef(isBusy)
  const isSpeakingRef = useRef(false)
  const onCommandRef = useRef(onFinalTranscript)
  const restartTimerRef = useRef<number | null>(null)

  // Multi-clause speech buffer so natural human pauses (<7s) don't fragment commands
  const pendingFinalChunksRef = useRef<string[]>([])
  const latestInterimRef = useRef<string>('')
  const silenceTimerRef = useRef<number | null>(null)
  const countdownIntervalRef = useRef<number | null>(null)
  const flushDeadlineRef = useRef<number>(0)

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

  const clearSilenceTimers = useCallback(() => {
    if (typeof window === 'undefined') return
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current)
      silenceTimerRef.current = null
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current)
      countdownIntervalRef.current = null
    }
    setSilenceCountdownSec(null)
  }, [])

  const resetBufferedSpeech = useCallback(() => {
    clearSilenceTimers()
    pendingFinalChunksRef.current = []
    latestInterimRef.current = ''
    setLiveTranscript('')
  }, [clearSilenceTimers])

  const flushBufferedTranscript = useCallback(() => {
    clearSilenceTimers()
    const combined = [
      ...pendingFinalChunksRef.current,
      latestInterimRef.current
    ]
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    pendingFinalChunksRef.current = []
    latestInterimRef.current = ''

    if (combined.length < 2 || isBusyRef.current) {
      if (!isBusyRef.current) {
        setLiveTranscript('')
      }
      return
    }

    setLiveTranscript(combined)
    setStatus('processing')
    void Promise.resolve(onCommandRef.current(combined)).finally(() => {
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          if (pendingFinalChunksRef.current.length === 0 && !latestInterimRef.current) {
            setLiveTranscript('')
          }
        }, 1200)
      }
    })
  }, [clearSilenceTimers])

  const scheduleSilenceFlush = useCallback(() => {
    if (typeof window === 'undefined') return
    clearSilenceTimers()
    flushDeadlineRef.current = Date.now() + silenceTimeoutMs
    setSilenceCountdownSec(Math.ceil(silenceTimeoutMs / 1000))

    countdownIntervalRef.current = window.setInterval(() => {
      const remaining = flushDeadlineRef.current - Date.now()
      if (remaining <= 0) {
        setSilenceCountdownSec(null)
      } else {
        setSilenceCountdownSec(Math.ceil(remaining / 1000))
      }
    }, 450)

    silenceTimerRef.current = window.setTimeout(() => {
      flushBufferedTranscript()
    }, silenceTimeoutMs)
  }, [clearSilenceTimers, flushBufferedTranscript, silenceTimeoutMs])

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
      if (isSpeakingRef.current || isBusyRef.current) return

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

      const cleanedFinal = finalChunk.trim()
      const cleanedInterim = interim.trim()

      if (cleanedFinal) {
        pendingFinalChunksRef.current.push(cleanedFinal)
      }
      latestInterimRef.current = cleanedInterim

      const fullPreview = [
        ...pendingFinalChunksRef.current,
        cleanedInterim
      ]
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()

      if (fullPreview) {
        setLiveTranscript(fullPreview)
        // Reset the 7-second pause countdown every time the speaker continues
        scheduleSilenceFlush()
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
        resetBufferedSpeech()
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
          resetBufferedSpeech()
        }
        return
      }
      // Reconnect smoothly between browser utterances while keeping the 7s buffer intact
      clearRestartTimer()
      restartTimerRef.current = window.setTimeout(() => {
        if (isActiveRef.current && !isSpeakingRef.current) {
          startRecognitionLoop()
        }
      }, 250)
    }

    recognitionRef.current = rec
    try {
      rec.start()
    } catch {
      setErrorMessage('No se pudo iniciar el micrófono. Intenta nuevamente.')
      setStatus('error')
    }
  }, [resetBufferedSpeech, scheduleSilenceFlush, stopRecognitionInstance])

  const startFreeHands = useCallback(() => {
    setErrorMessage(null)
    resetBufferedSpeech()
    isActiveRef.current = true
    setIsActive(true)
    setStatus('listening')
    startRecognitionLoop()
  }, [resetBufferedSpeech, startRecognitionLoop])

  const stopFreeHands = useCallback(() => {
    isActiveRef.current = false
    setIsActive(false)
    setStatus('idle')
    resetBufferedSpeech()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    stopRecognitionInstance()
  }, [resetBufferedSpeech, stopRecognitionInstance])

  const toggleFreeHands = useCallback(() => {
    if (isActiveRef.current) {
      stopFreeHands()
    } else {
      startFreeHands()
    }
  }, [startFreeHands, stopFreeHands])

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
      resetBufferedSpeech()
      stopRecognitionInstance()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [resetBufferedSpeech, stopRecognitionInstance])

  return {
    isSupported,
    isActive,
    status,
    liveTranscript,
    silenceCountdownSec,
    errorMessage,
    speakFeedback,
    setSpeakFeedback,
    startFreeHands,
    stopFreeHands,
    toggleFreeHands,
    flushNow: flushBufferedTranscript,
    clearBuffer: resetBufferedSpeech,
    speakShortConfirmation
  }
}
