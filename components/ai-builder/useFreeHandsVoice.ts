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

function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/gi, 'el enlace')
    .replace(/[*_`#•·→←↺✓]/g, ' ')
    .replace(/\bv(\d+)\b/gi, 'versión $1')
    .replace(/S\/\.\s*/gi, 'soles ')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickBestSpanishVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null
  const voices = window.speechSynthesis.getVoices() || []
  const spanish = voices.filter((v) => v.lang.toLowerCase().startsWith('es'))
  if (spanish.length === 0) return null

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase()
    const lang = v.lang.toLowerCase()
    let score = 0
    if (/natural|online|neural|google/.test(name)) score += 30
    if (/dalia|paloma|camila|sabina|salome|paulina|elena|helena/.test(name)) score += 15
    if (lang.includes('es-pe') || lang.includes('es-419') || lang.includes('es-mx')) score += 10
    if (lang.includes('es-es')) score += 5
    return score
  }

  return [...spanish].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null
}

interface UseFreeHandsVoiceOptions {
  isBusy: boolean
  silenceTimeoutMs?: number
  onFinalTranscript: (text: string) => void | Promise<void>
}

export function useFreeHandsVoice({
  isBusy,
  silenceTimeoutMs = 3000,
  onFinalTranscript
}: UseFreeHandsVoiceOptions) {
  const [isSupported, setIsSupported] = useState(false)
  const [isActive, setIsActive] = useState(false)
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [liveTranscript, setLiveTranscript] = useState('')
  const [silenceCountdownSec, setSilenceCountdownSec] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  // AI spoken replies default ON so merchants hear answers without reading small text
  const [speakFeedback, setSpeakFeedback] = useState(true)

  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null)
  const isActiveRef = useRef(false)
  const isBusyRef = useRef(isBusy)
  const isSpeakingRef = useRef(false)
  const speakFeedbackRef = useRef(true)
  const onCommandRef = useRef(onFinalTranscript)
  const restartTimerRef = useRef<number | null>(null)
  const ttsSafetyTimerRef = useRef<number | null>(null)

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
    speakFeedbackRef.current = speakFeedback
    if (!speakFeedback && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
  }, [speakFeedback])

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    // Warm up voice list asynchronously on Chromium/Edge
    window.speechSynthesis.getVoices()
  }, [])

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

  const clearTtsSafetyTimer = useCallback(() => {
    if (ttsSafetyTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearTimeout(ttsSafetyTimerRef.current)
      ttsSafetyTimerRef.current = null
    }
  }, [])

  const stopSpeaking = useCallback(() => {
    clearTtsSafetyTimer()
    isSpeakingRef.current = false
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    if (isActiveRef.current) {
      setStatus(isBusyRef.current ? 'processing' : 'listening')
    } else {
      setStatus('idle')
    }
  }, [clearTtsSafetyTimer])

  const speakShortConfirmation = useCallback(
    (rawText: string, options?: { force?: boolean }) => {
      if (
        typeof window === 'undefined' ||
        !('speechSynthesis' in window) ||
        (!options?.force && !speakFeedbackRef.current)
      ) {
        return
      }
      const clean = cleanTextForSpeech(rawText)
      if (!clean) return

      clearTtsSafetyTimer()
      window.speechSynthesis.cancel()
      isSpeakingRef.current = true
      setStatus('speaking')
      stopRecognitionInstance()

      const finishSpeech = () => {
        if (!isSpeakingRef.current) return
        clearTtsSafetyTimer()
        isSpeakingRef.current = false
        if (isActiveRef.current) {
          setStatus(isBusyRef.current ? 'processing' : 'listening')
          startRecognitionLoop()
        } else {
          setStatus('idle')
        }
      }

      const utterance = new SpeechSynthesisUtterance(clean)
      const bestVoice = pickBestSpanishVoice()
      if (bestVoice) {
        utterance.voice = bestVoice
        utterance.lang = bestVoice.lang
      } else {
        utterance.lang = 'es-PE'
      }
      utterance.rate = 1.03
      utterance.pitch = 1.0
      utterance.onend = finishSpeech
      utterance.onerror = finishSpeech

      // Safety watchdog in case Chromium speechSynthesis skips firing onend
      ttsSafetyTimerRef.current = window.setTimeout(
        finishSpeech,
        Math.min(28_000, Math.max(4500, clean.length * 105))
      )

      try {
        if (typeof window.speechSynthesis.resume === 'function') {
          window.speechSynthesis.resume()
        }
        window.speechSynthesis.speak(utterance)
      } catch {
        finishSpeech()
      }
    },
    [clearTtsSafetyTimer, startRecognitionLoop, stopRecognitionInstance]
  )

  const startFreeHands = useCallback(() => {
    setErrorMessage(null)
    resetBufferedSpeech()
    isActiveRef.current = true
    setIsActive(true)
    if (speakFeedbackRef.current && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Speaking on direct click unlocks browser audio autoplay and lets user hear AI immediately
      speakShortConfirmation('Modo manos libres activado. Te escucho.', { force: true })
    } else {
      setStatus('listening')
      startRecognitionLoop()
    }
  }, [resetBufferedSpeech, speakShortConfirmation, startRecognitionLoop])

  const stopFreeHands = useCallback(() => {
    isActiveRef.current = false
    setIsActive(false)
    clearTtsSafetyTimer()
    isSpeakingRef.current = false
    setStatus('idle')
    resetBufferedSpeech()
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    stopRecognitionInstance()
  }, [clearTtsSafetyTimer, resetBufferedSpeech, stopRecognitionInstance])

  const toggleFreeHands = useCallback(() => {
    if (isActiveRef.current) {
      stopFreeHands()
    } else {
      startFreeHands()
    }
  }, [startFreeHands, stopFreeHands])

  useEffect(() => {
    return () => {
      isActiveRef.current = false
      clearTtsSafetyTimer()
      resetBufferedSpeech()
      stopRecognitionInstance()
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [clearTtsSafetyTimer, resetBufferedSpeech, stopRecognitionInstance])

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
    stopSpeaking,
    speakShortConfirmation
  }
}
