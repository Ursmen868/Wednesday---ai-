import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Mic, MicOff, Activity, Volume2, VolumeX } from 'lucide-react'
import { Murmur } from '../vendor/murmur/src/index.ts'
const JarvisOrb = lazy(() =>
  import('../vendor/jarvis-orb/JarvisOrb.tsx').then((module) => ({
    default: module.JarvisOrb,
  }))
)
import './HellBotPresence.css'

const clamp01 = (value) => Math.max(0, Math.min(1, value))

// Crimson palette tuned to the existing WEDNESDAY identity.
const HELL_BOT_JARVIS_PALETTE = {
  core: 0xffe9ee,
  primary: 0xff244d,
  secondary: 0xc4002b,
  tertiary: 0xff7894,
  deep: 0x26000d,
  fallback: 'radial-gradient(circle at 50% 50%, rgba(255,233,238,.98) 0%, rgba(255,36,77,.82) 18%, rgba(196,0,43,.48) 46%, rgba(38,0,13,.22) 72%, transparent 84%)',
}

const JARVIS_STATE_TARGETS = {
  idle: { energy: 0.92, rotationSpeed: 0.78, particleSpeed: 0.86, shellRadius: 1.02, ringSpread: 0.98, filamentOpacity: 0.44, coreScale: 0.98, bloom: 0.82 },
  listening: { energy: 1.02, rotationSpeed: 0.92, particleSpeed: 1.12, shellRadius: 1.03, ringSpread: 1.0, filamentOpacity: 0.46, coreScale: 1.02, bloom: 0.78 },
  responding: { energy: 1.18, rotationSpeed: 1.12, particleSpeed: 1.18, shellRadius: 1.07, ringSpread: 1.08, filamentOpacity: 0.56, coreScale: 1.12, bloom: 0.92 },
}

export default function HellBotPresence({ state = 'idle', onSendMessage }) {
  const orbCanvasRef = useRef(null)
  const spectrumCanvasRef = useRef(null)
  const orbRef = useRef(null)
  const audioRef = useRef(null)
  const recognitionRef = useRef(null)
  const [micActive, setMicActive] = useState(false)
  const [micBusy, setMicBusy] = useState(false)
  const [micError, setMicError] = useState('')
  const [level, setLevel] = useState(0)
  const [visualState, setVisualState] = useState(state)
  const [speechEnabled, setSpeechEnabled] = useState(false)
  const [speechVolume, setSpeechVolume] = useState(75)
  const [speechStatus, setSpeechStatus] = useState('VOICE DISABLED')
  const speechGuardRef = useRef({ lastAt: 0, lastText: '', lastTextAt: 0 })
  const scenePulseRef = useRef({ value: 0, until: 0, state: 'idle' })
  const speechPulseRef = useRef({ value: 0, until: 0, active: false })

  useEffect(() => {
    const canvas = orbCanvasRef.current
    if (!canvas) return undefined

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let orb
    let raf = 0

    try {
      orb = new Murmur(canvas, {
        style: 'aura',
        state: 'idle',
        ink: '#090909',
        tone: '#d52b50',
        resolution: 0.58,
        maxPixelRatio: 1.25,
        fps: reducedMotion ? 1 : 24,
        animated: !reducedMotion,
      })
      orbRef.current = orb
    } catch (error) {
      console.error('WEDNESDAY orb initialisation failed:', error)
      return undefined
    }

    const animateTone = () => {
      const audio = audioRef.current
      let micPeak = 0
      let micActivity = 0

      if (audio) {
        const bins = audio.data
        audio.analyser.getByteFrequencyData(bins)
        let sum = 0
        let peakValue = 0
        for (let i = 0; i < bins.length; i += 1) {
          sum += bins[i]
          if (bins[i] > peakValue) peakValue = bins[i]
        }
        const average = bins.length ? sum / bins.length / 255 : 0
        micPeak = peakValue / 255
        micActivity = clamp01(average * 1.8)
      }

      const nowMs = Date.now()
      const scene = scenePulseRef.current
      const speech = speechPulseRef.current
      if (scene.until < nowMs) scene.value *= 0.88
      if (speech.until < nowMs) speech.value *= 0.88

      if (orbRef.current) {
        const pulse = Math.max(micPeak, scene.value, speech.value)
        const activity = Math.max(micActivity, scene.value * 0.8, speech.value * 0.85)
        orbRef.current.signals(clamp01(pulse), clamp01(activity))
      }
      raf = window.requestAnimationFrame(animateTone)
    }

    raf = window.requestAnimationFrame(animateTone)
    return () => {
      window.cancelAnimationFrame(raf)
      orbRef.current = null
      orb.destroy()
    }
  }, [])

  useEffect(() => {
    const next = micActive ? 'listening' : state
    // Keep this state sync: it mirrors external orb state into the visual layer.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVisualState(next)
    if (orbRef.current) orbRef.current.state = next
  }, [state, micActive])

  useEffect(() => {
    const onBookVoiceState = (event) => {
      const speaking = event.detail?.state === 'speaking'
      speechPulseRef.current.active = speaking
      speechPulseRef.current.value = speaking ? 0.85 : 0
      speechPulseRef.current.until = Date.now() + (speaking ? 450 : 180)
      if (!micActive) {
        const mood = speaking ? 'responding' : state
        if (orbRef.current) orbRef.current.state = mood
        setVisualState(mood)
      }
    }
    window.addEventListener('hellbot:book-voice-state', onBookVoiceState)
    return () => window.removeEventListener('hellbot:book-voice-state', onBookVoiceState)
  }, [micActive, state])

  useEffect(() => {
    const onSceneState = (event) => {
      const next = event.detail?.state || 'idle'
      const pulse = scenePulseRef.current
      pulse.state = next
      pulse.value = next === 'detected' ? 1 : next === 'scanning' ? 0.28 : 0
      pulse.until = Date.now() + (next === 'detected' ? 650 : 300)
      if (!micActive) {
        const mood = next === 'detected' ? 'success' : next === 'scanning' ? 'listening' : state
        setVisualState(mood)
        if (orbRef.current) orbRef.current.state = mood
      }
    }

    const onSceneEvent = () => {
      scenePulseRef.current.value = 1
      scenePulseRef.current.until = Date.now() + 700
    }

    window.addEventListener('hellbot:scene-state', onSceneState)
    window.addEventListener('hellbot:scene-event', onSceneEvent)
    return () => {
      window.removeEventListener('hellbot:scene-state', onSceneState)
      window.removeEventListener('hellbot:scene-event', onSceneEvent)
    }
  }, [micActive, state])

  useEffect(() => {
    const canvas = spectrumCanvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    let raf = 0
    let lastLevelUpdate = 0

    const draw = (now) => {
      const width = canvas.clientWidth || 320
      const height = canvas.clientHeight || 56
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const pixelWidth = Math.max(1, Math.floor(width * dpr))
      const pixelHeight = Math.max(1, Math.floor(height * dpr))
      if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
        canvas.width = pixelWidth
        canvas.height = pixelHeight
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)

      const audio = audioRef.current
      if (audio) {
        const bins = audio.data
        audio.analyser.getByteFrequencyData(bins)

        if (now - lastLevelUpdate >= 150) {
          let total = 0
          for (let i = 0; i < bins.length; i += 1) total += bins[i]
          const average = bins.length ? total / bins.length / 255 : 0
          setLevel(Math.round(average * 100))
          lastLevelUpdate = now
        }

        const count = Math.min(64, bins.length)
        const gap = 3
        const barWidth = Math.max(1, (width - gap * (count - 1)) / count)
        for (let i = 0; i < count; i += 1) {
          const index = Math.floor((i / count) * bins.length)
          const value = bins[index] / 255
          const barHeight = Math.max(2, value * (height - 4))
          ctx.fillStyle = `rgba(235,235,235,${0.24 + value * 0.72})`
          ctx.fillRect(i * (barWidth + gap), height - barHeight, barWidth, barHeight)
        }
      } else {
        ctx.strokeStyle = 'rgba(220,220,220,.20)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(0, height / 2)
        ctx.lineTo(width, height / 2)
        ctx.stroke()
      }
      raf = window.requestAnimationFrame(draw)
    }
    raf = window.requestAnimationFrame(draw)
    return () => window.cancelAnimationFrame(raf)
  }, [])


  async function startMicrophone() {
    if (micBusy || micActive) return
    setMicBusy(true)
    setMicError('')

    let stream
    let audioContext
    let recognition

    try {
      const SpeechRecognitionClass =
        window.SpeechRecognition || window.webkitSpeechRecognition

      if (!SpeechRecognitionClass) {
        throw new Error(
          'Speech recognition is not supported in this browser. Try a browser that supports Web Speech recognition.'
        )
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Microphone access is unavailable in this browser context.')
      }

      if (typeof onSendMessage !== 'function') {
        throw new Error('The AI chat connection is unavailable.')
      }

      stream = await navigator.mediaDevices.getUserMedia({ audio: true })

      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) {
        throw new Error('Web Audio is not supported by this browser.')
      }

      audioContext = new AudioContextClass()
      const source = audioContext.createMediaStreamSource(stream)
      const analyser = audioContext.createAnalyser()
      analyser.fftSize = 512
      analyser.smoothingTimeConstant = 0.78
      source.connect(analyser)
      await audioContext.resume()

      audioRef.current = {
        stream,
        audioContext,
        source,
        analyser,
        data: new Uint8Array(analyser.frequencyBinCount),
      }

      recognition = new SpeechRecognitionClass()
      recognition.lang = 'en-IN'
      recognition.continuous = false
      recognition.interimResults = true
      recognition.maxAlternatives = 1
      recognitionRef.current = recognition

      recognition.onresult = async (event) => {
        let transcript = ''

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i]
          if (result.isFinal) transcript += result[0].transcript
        }

        transcript = transcript.trim()
        if (!transcript) return

        setMicError('')
        const sent = await onSendMessage(transcript)

        if (!sent) {
          setMicError('The message could not be sent. Check the AI chat status.')
        }
      }

      recognition.onerror = (event) => {
        if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setMicError(`Speech recognition error: ${event.error}`)
        }
      }

      recognition.onend = () => {
        if (recognitionRef.current === recognition) {
          recognitionRef.current = null
          void stopMicrophone()
        }
      }

      if (orbRef.current) orbRef.current.state = 'listening'
      setVisualState('listening')
      setMicActive(true)
      recognition.start()
    } catch (error) {
      if (recognition && recognitionRef.current === recognition) {
        recognitionRef.current = null
        try { recognition.abort() } catch (abortError) { console.debug('Speech recognition cleanup:', abortError) }
      }

      stream?.getTracks().forEach((track) => track.stop())
      await audioContext?.close().catch(() => {})
      audioRef.current = null
      setMicActive(false)
      setMicError(error?.message || 'Voice input could not be started.')
    } finally {
      setMicBusy(false)
    }
  }

  async function stopMicrophone() {
    const recognition = recognitionRef.current
    recognitionRef.current = null
    if (recognition) {
      try { recognition.abort() } catch (abortError) { console.debug('Speech recognition cleanup:', abortError) }
    }

    const audio = audioRef.current
    audioRef.current = null
    if (audio) {
      audio.stream.getTracks().forEach((track) => track.stop())
      await audio.audioContext.close().catch(() => {})
    }
    setMicActive(false)
    setLevel(0)
    if (orbRef.current) orbRef.current.state = state
    setVisualState(state)
  }

  useEffect(() => () => {
    const audio = audioRef.current
    if (audio) {
      audio.stream.getTracks().forEach((track) => track.stop())
      audio.audioContext.close().catch(() => {})
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    const handleAnnouncement = (event) => {
      const text = typeof event.detail?.text === 'string'
        ? event.detail.text.trim().slice(0, 220)
        : ''

      if (!speechEnabled || !text) return

      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        setSpeechStatus('SPEECH NOT SUPPORTED')
        return
      }

      const now = Date.now()
      const guard = speechGuardRef.current

      // Suppress repeated events and prevent an announcement backlog.
      if (text === guard.lastText && now - guard.lastTextAt < 10000) return
      if (now - guard.lastAt < 2600) return

      guard.lastAt = now
      guard.lastText = text
      guard.lastTextAt = now

      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = 'en-IN'
      utterance.rate = 0.98
      utterance.pitch = 1
      utterance.volume = Math.max(0, Math.min(1, speechVolume / 100))
      utterance.onstart = () => {
        window.dispatchEvent(new CustomEvent('hellbot:speech-state', {
          detail: { state: 'speaking' },
        }))
        speechPulseRef.current.active = true
        speechPulseRef.current.value = 0.7
        speechPulseRef.current.until = Date.now() + 350
        if (!micActive) {
          if (orbRef.current) orbRef.current.state = 'responding'
          setVisualState('responding')
        }
        setSpeechStatus('SPEAKING')
      }
      utterance.onboundary = () => {
        speechPulseRef.current.value = 1
        speechPulseRef.current.until = Date.now() + 260
      }
      utterance.onend = () => {
        window.dispatchEvent(new CustomEvent('hellbot:speech-state', {
          detail: { state: 'idle' },
        }))
        speechPulseRef.current.active = false
        speechPulseRef.current.value = 0
        if (!micActive) {
          if (orbRef.current) orbRef.current.state = state
          setVisualState(state)
        }
        setSpeechStatus('VOICE READY')
      }
      utterance.onerror = () => {
        window.dispatchEvent(new CustomEvent('hellbot:speech-state', {
          detail: { state: 'idle' },
        }))
        speechPulseRef.current.active = false
        speechPulseRef.current.value = 0
        if (!micActive) {
          if (orbRef.current) orbRef.current.state = state
          setVisualState(state)
        }
        setSpeechStatus('SPEECH ERROR')
      }

      window.speechSynthesis.speak(utterance)
    }

    window.addEventListener('hellbot:announce', handleAnnouncement)
    return () => window.removeEventListener('hellbot:announce', handleAnnouncement)
  }, [speechEnabled, speechVolume, micActive, state])

  return (
    <section className="hellbot-presence" aria-label="WEDNESDAY AI presence">
      <div className="hellbot-presence-heading">
        <span className="hellbot-presence-kicker">WEDNESDAY / CORE PRESENCE</span>
        <span className="hellbot-presence-state"><i /> {micActive ? 'LISTENING' : state.toUpperCase()}</span>
      </div>
      <div className="hellbot-orb-stage">
        <div className="hellbot-jarvis-shell" aria-hidden="true">
          <Suspense fallback={null}>
            <JarvisOrb
              size="panel"
              quality="balanced"
              state={visualState === 'idle' || visualState === 'listening' || visualState === 'responding'
                ? JARVIS_STATE_TARGETS[visualState]
                : visualState === 'error' ? 'alert' : visualState}
              palette={HELL_BOT_JARVIS_PALETTE}
              intensity={micActive ? 0.82 + (level / 100) * 0.7 : visualState === 'thinking' ? 1.08 : 0.9}
              interactive={false}
              shellOnly
              breathing
              breathingIntensity={0.9}
              ariaLabel="WEDNESDAY outer energy orb"
            />
          </Suspense>
        </div>
        <div className="hellbot-inner-orb">
          <canvas ref={orbCanvasRef} className="hellbot-orb-canvas" aria-label="Original WEDNESDAY AI core orb" />
        </div>
      </div>
      <div className="hellbot-spectrum-panel">
        <div className="hellbot-spectrum-label"><Activity size={14} /> AUDIO SPECTRUM <span>{micActive ? `${level}% INPUT` : 'STANDBY'}</span></div>
        <canvas ref={spectrumCanvasRef} className="hellbot-spectrum-canvas" aria-label="Live audio spectrum" />
        <div className="hellbot-audio-controls">
          <button type="button" className="hellbot-mic-button" onClick={micActive ? stopMicrophone : startMicrophone} disabled={micBusy}>
            {micActive ? <MicOff size={15} /> : <Mic size={15} />}
            {micBusy ? 'STARTING…' : micActive ? 'STOP MICROPHONE' : 'ENABLE MICROPHONE'}
          </button>
          <span className="hellbot-audio-privacy">Waveform analysis is local. Browser speech recognition may use device or browser speech services; recognized text is sent to WEDNESDAY.</span>
        </div>

        <div className="hellbot-voice-controls">
          <div className="hellbot-voice-heading">
            <strong>VOICE ANNOUNCEMENTS</strong>
            <span>{speechStatus}</span>
          </div>
          <div className="hellbot-voice-actions">
            <button
              type="button"
              className="hellbot-mic-button"
              onClick={() => {
                const nextEnabled = !speechEnabled
                setSpeechEnabled(nextEnabled)
                if (!nextEnabled && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel()
                }
                setSpeechStatus(nextEnabled ? 'VOICE READY' : 'VOICE DISABLED')
              }}
            >
              {speechEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              {speechEnabled ? 'DISABLE SPEECH' : 'ENABLE SPEECH'}
            </button>
            <button
              type="button"
              className="hellbot-mic-button"
              disabled={!speechEnabled}
              onClick={() => window.dispatchEvent(new CustomEvent('hellbot:announce', {
                detail: { text: 'WEDNESDAY voice system is ready.' }
              }))}
            >
              TEST VOICE
            </button>
          </div>
          <label className="hellbot-volume-control">
            <span>VOLUME</span>
            <input
              type="range"
              min="0"
              max="100"
              value={speechVolume}
              onChange={(event) => setSpeechVolume(Number(event.target.value))}
              disabled={!speechEnabled}
            />
            <output>{speechVolume}%</output>
          </label>
          <p className="hellbot-audio-privacy">
            Announcements are event-triggered, not spoken continuously.
          </p>
        </div>

        {micError && <p className="hellbot-mic-error" role="alert">{micError}</p>}
      </div>
    </section>
  )
}
