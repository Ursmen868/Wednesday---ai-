import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity, ArrowUpRight, BookOpen, Bot, Camera, CameraOff, RotateCcw, ChevronRight,
  Check, ChevronDown, CircleHelp, Command, Hand, Home, LogOut, Menu, Settings,
  ShieldCheck,
  Terminal, X, Zap, RefreshCw, ScanEye
} from 'lucide-react'
import './App.css'
import MatrixGate from './components/MatrixGate.jsx'
import HellBotPresence from './components/HellBotPresence.jsx'
const SceneTracking = lazy(() => import('./components/SceneTracking.jsx'))
const OSSStudio = lazy(() => import('./oss-studio/OSSStudio.jsx'))
const VoiceBooks = lazy(() => import('./VoiceBooks.jsx'))
const PythonCodeEditor = lazy(() => import('./components/PythonCodeEditor.jsx'))

const modules = [
  { id: 'palmistry', name: 'Palmistry AI', description: 'Local hand detection and experimental image analysis', icon: Hand, status: 'BETA' },
  { id: 'scene', name: 'Scene Tracking', description: 'Local object detection and tracking', icon: ScanEye, status: 'LOCAL AI' },
  { id: 'books', name: 'Voice Books', description: 'AI audiobook reader and explainer', icon: BookOpen, status: 'BETA' },
  { id: 'ai', name: 'WEDNESDAY CHAT', description: 'Main conversational assistant', icon: Bot, status: 'FOUNDATION' },
  { id: 'oss', name: 'OSS Code Studio', description: 'Full-screen local VS Code workspace', icon: Terminal, status: 'LOCAL IDE' },
]

const accentOptions = [
  { name: 'Crimson', value: '#d52b50' },
  { name: 'Purple', value: '#9747ff' },
  { name: 'Blue', value: '#3288ff' },
  { name: 'Cyan', value: '#13b9ce' },
  { name: 'Green', value: '#20ad73' },
  { name: 'Orange', value: '#ed8737' },
  { name: 'Gold', value: '#d5aa36' },
  { name: 'Rose', value: '#e65d9b' },
]

const interfaceStyles = [
  { name: 'Glass Morphic', value: 'glass' },
  { name: 'Dark', value: 'dark' },
  { name: 'Midnight', value: 'midnight' },
  { name: 'Light', value: 'light' },
]

function App() {
  const [active, setActive] = useState('home')
  const [menuOpen, setMenuOpen] = useState(false)
  const [orientationStatus, setOrientationStatus] = useState('LANDSCAPE')
  const [clock, setClock] = useState(new Date())
  const palmVideoRef = useRef(null)
  const palmStreamRef = useRef(null)
  const palmCanvasRef = useRef(null)
  const palmDetectorRef = useRef(null)
  const palmConnectionsRef = useRef([])
  const palmAnimationRef = useRef(null)
  const palmLastDetectRef = useRef(0)
  const palmLastLandmarksRef = useRef(null)
  const palmStartTokenRef = useRef(0)
  const [palmAnalysisImage, setPalmAnalysisImage] = useState('')
  const [palmCropImage, setPalmCropImage] = useState('')
  const [palmAnalysisStatus, setPalmAnalysisStatus] = useState('NOT PROCESSED')
  const [palmCameraActive, setPalmCameraActive] = useState(false)
  const [palmImage, setPalmImage] = useState('')
  const [palmCameraError, setPalmCameraError] = useState('')
  const [palmCameraBusy, setPalmCameraBusy] = useState(false)
  const [palmDetectionStatus, setPalmDetectionStatus] = useState('NOT INITIALIZED')
  const [palmHandCount, setPalmHandCount] = useState(0)
  const [backend, setBackend] = useState('checking')
  const [aiStatus, setAiStatus] = useState('checking')
  const [messages, setMessages] = useState([])
  const [conversations, setConversations] = useState([])
  const [activeConversationId, setActiveConversationId] = useState(null)
  const [conversationLoading, setConversationLoading] = useState(false)
  const [conversationError, setConversationError] = useState('')
  const [authStatus, setAuthStatus] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [authBusy, setAuthBusy] = useState(false)
  const [authPassword, setAuthPassword] = useState('')
  const [authLogin, setAuthLogin] = useState('')
  const [authUsername, setAuthUsername] = useState('')
  const [authEmail, setAuthEmail] = useState('')
  const [authInviteCode, setAuthInviteCode] = useState('')
  const [authError, setAuthError] = useState('')
  const [authSuccess, setAuthSuccess] = useState(false)
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false)
  const [accountUsername, setAccountUsername] = useState('')
  const [accountCurrentPassword, setAccountCurrentPassword] = useState('')
  const [accountNewPassword, setAccountNewPassword] = useState('')
  const [accountConfirmPassword, setAccountConfirmPassword] = useState('')
  const [accountBusy, setAccountBusy] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [accountNotice, setAccountNotice] = useState('')

  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [, setChatError] = useState('')
  const [memories, setMemories] = useState([])
  const [memoryInput, setMemoryInput] = useState('')
  const [memoryLoading, setMemoryLoading] = useState(false)
  const [memorySaving, setMemorySaving] = useState(false)
  const [memoryError, setMemoryError] = useState('')
  const [memoryNotice, setMemoryNotice] = useState('')
  const [aiView, setAiView] = useState('home')
  const [toolInput, setToolInput] = useState('')
  const [toolTask, setToolTask] = useState('summarize')
  const [toolLanguage, setToolLanguage] = useState('English')
  const [toolBusy, setToolBusy] = useState(false)
  const [toolResult, setToolResult] = useState('')
  const [toolError, setToolError] = useState('')
  const chatEnd = useRef(null)
  const appearanceRef = useRef(null)
  const [appearanceOpen, setAppearanceOpen] = useState(false)
  const [taskMenuOpen, setTaskMenuOpen] = useState(false)
  const [themeAccent, setThemeAccent] = useState(
    () => localStorage.getItem('hellbot-accent') || '#d52b50'
  )
  const [themeStyle, setThemeStyle] = useState(
    () => localStorage.getItem('hellbot-style') || 'glass'
  )

  async function enableLandscape() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen()
      }
      if (screen.orientation?.lock) {
        await screen.orientation.lock('landscape')
        setOrientationStatus('LANDSCAPE ON')
      } else {
        setOrientationStatus('ROTATE DEVICE')
      }
    } catch {
      setOrientationStatus('USE ROTATION')
    }
  }

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--red', themeAccent)
    root.style.setProperty('--red-bright', themeAccent)
    root.style.setProperty('--accent', themeAccent)
    root.style.setProperty('--accent-soft', `${themeAccent}26`)
    root.setAttribute('data-interface-style', themeStyle)
    localStorage.setItem('hellbot-accent', themeAccent)
    localStorage.setItem('hellbot-style', themeStyle)
  }, [themeAccent, themeStyle])

  useEffect(() => {
    function closeAppearance(event) {
      if (appearanceRef.current && !appearanceRef.current.contains(event.target)) {
        setAppearanceOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeAppearance)
    return () => document.removeEventListener('pointerdown', closeAppearance)
  }, [])

  const selected = modules.find((item) => item.id === active)
  const SelectedIcon = selected?.icon

  const checkAuth = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/status', { credentials: 'same-origin' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Authentication unavailable')
      setAuthStatus(data)
      setAuthError('')
    } catch (error) {
      setAuthStatus(null)
      setAuthError(error.message || 'Could not connect to HELL GATE')
    } finally {
      setAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void checkAuth()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [checkAuth])

  const apiFetch = useCallback(async (url, options = {}) => {
    const response = await fetch(url, { credentials: 'same-origin', ...options })
    if (response.status === 401) {
      setAuthStatus((current) => current
        ? { ...current, authenticated: false }
        : current)
    }
    return response
  }, [])

  async function handleAuthSubmit(event, mode = 'login') {
    event.preventDefault()
    if (authBusy) return

    setAuthBusy(true)
    setAuthError('')
    setAuthSuccess(false)

    try {
      const registering = mode === 'register'
      const endpoint = registering ? '/api/auth/register' : '/api/auth/login'

      const payload = registering
        ? {
            username: authUsername.trim(),
            email: authEmail.trim(),
            password: authPassword,
            invite_code: authInviteCode,
          }
        : {
            login: authLogin.trim(),
            password: authPassword,
          }

      const response = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        const detail = data.detail
        throw new Error(
          typeof detail === 'string'
            ? detail
            : detail?.[0]?.msg || 'Authentication failed'
        )
      }

      // Confirm that the server accepted the newly issued session cookie.
      const verifyResponse = await fetch('/api/auth/verify', {
        method: 'GET',
        credentials: 'same-origin',
      })

      if (!verifyResponse.ok) {
        throw new Error('Session verification failed. Please sign in again.')
      }

      setAuthPassword('')
      setAuthInviteCode('')
      setAuthSuccess(true)
      setAuthError('')

      // Keep the existing MatrixGate initialization animation.
      window.setTimeout(() => {
        void checkAuth()
        setAuthSuccess(false)
      }, 11500)
    } catch (error) {
      setAuthSuccess(false)
      setAuthError(error.message || 'Authentication failed')
    } finally {
      setAuthBusy(false)
    }
  }

  async function logout() {
    setAuthError('')
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Logout failed')

      setAuthPassword('')
      setAuthLogin('')
      setAuthInviteCode('')
      setAuthSuccess(false)
      setMessages([])
      setMemories([])
      setConversations([])
      setActiveConversationId(null)
      setAuthStatus({ setup_required: false, authenticated: false })
    } catch (error) {
      setAuthError(error.message || 'Logout failed')
    }
  }


  async function handleAccountUpdate(event) {
    event.preventDefault()
    if (accountBusy) return

    const currentUsername = authStatus?.user?.username || ''
    const nextUsername = accountUsername.trim().toLowerCase()
    const usernameChanged =
      nextUsername !== currentUsername.toLowerCase()
    const passwordChanged = accountNewPassword.length > 0

    setAccountError('')
    setAccountNotice('')

    if (!usernameChanged && !passwordChanged) {
      setAccountError('Enter a different username or a new password.')
      return
    }

    if (passwordChanged &&
        accountNewPassword !== accountConfirmPassword) {
      setAccountError('The new passwords do not match.')
      return
    }

    if (passwordChanged &&
        (accountNewPassword.length < 12 ||
         accountNewPassword.length > 128)) {
      setAccountError('The new password must be 12–128 characters.')
      return
    }

    setAccountBusy(true)

    try {
      const response = await fetch('/api/auth/account', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          current_password: accountCurrentPassword,
          username: usernameChanged ? nextUsername : null,
          new_password: passwordChanged ? accountNewPassword : null,
        }),
      })

      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        const detail = data.detail
        throw new Error(
          typeof detail === 'string'
            ? detail
            : detail?.[0]?.msg || 'Account update failed'
        )
      }

      setAuthStatus(current => current
        ? { ...current, authenticated: true, user: data.user }
        : current)

      setAccountUsername(data.user.username)
      setAccountCurrentPassword('')
      setAccountNewPassword('')
      setAccountConfirmPassword('')
      setAccountNotice(
        'Account updated. This browser is still signed in.'
      )

    } catch (error) {
      setAccountError(error.message || 'Account update failed')
    } finally {
      setAccountBusy(false)
    }
  }

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  async function checkBackend() {
    try {
      const response = await fetch('/api/health')
      if (!response.ok) throw new Error('Backend unavailable')
      const data = await response.json()
      setBackend('online')
      setAiStatus(data.ai_status || 'not_configured')
    } catch {
      setBackend('offline')
      setAiStatus('unknown')
    }
  }

  useEffect(() => {
    const initialTimer = setTimeout(() => {
      checkBackend()
    }, 0)

    const timer = setInterval(checkBackend, 15000)

    return () => {
      clearTimeout(initialTimer)
      clearInterval(timer)
    }
  }, [])

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending])

  function clearPalmOverlay() {
    const canvas = palmCanvasRef.current
    if (!canvas) return
    const context = canvas.getContext('2d')
    if (context) context.clearRect(0, 0, canvas.width, canvas.height)
  }

  function stopPalmCamera({ preserveLandmarks = false } = {}) {
    // Invalidate any camera/model initialization still in progress.
    palmStartTokenRef.current += 1

    if (palmAnimationRef.current !== null) {
      cancelAnimationFrame(palmAnimationRef.current)
      palmAnimationRef.current = null
    }

    if (palmDetectorRef.current) {
      palmDetectorRef.current.close()
      palmDetectorRef.current = null
    }

    palmConnectionsRef.current = []
    palmLastDetectRef.current = 0

    if (!preserveLandmarks) {
      palmLastLandmarksRef.current = null
    }

    if (palmStreamRef.current) {
      palmStreamRef.current.getTracks().forEach((track) => track.stop())
      palmStreamRef.current = null
    }

    if (palmVideoRef.current) {
      palmVideoRef.current.pause()
      palmVideoRef.current.srcObject = null
    }

    clearPalmOverlay()
    setPalmHandCount(0)
    setPalmCameraActive(false)
    setPalmCameraBusy(false)
    setPalmDetectionStatus('STOPPED')
  }

  function drawPalmLandmarks(result, video) {
    const canvas = palmCanvasRef.current
    if (!canvas || !video.videoWidth || !video.videoHeight) return

    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
    }

    const context = canvas.getContext('2d')
    if (!context) return

    context.clearRect(0, 0, canvas.width, canvas.height)

    const hands = result.landmarks || []
    palmLastLandmarksRef.current = hands[0] || null
    const connections = palmConnectionsRef.current

    for (const landmarks of hands) {
      context.lineWidth = Math.max(2, canvas.width / 320)
      context.strokeStyle = '#35e0b0'
      context.fillStyle = '#ffffff'

      for (const connection of connections) {
        const from = landmarks[connection.start]
        const to = landmarks[connection.end]
        if (!from || !to) continue

        context.beginPath()
        context.moveTo(from.x * canvas.width, from.y * canvas.height)
        context.lineTo(to.x * canvas.width, to.y * canvas.height)
        context.stroke()
      }

      for (const point of landmarks) {
        context.beginPath()
        context.arc(
          point.x * canvas.width,
          point.y * canvas.height,
          Math.max(2.5, canvas.width / 180),
          0,
          Math.PI * 2
        )
        context.fill()
      }
    }

    setPalmHandCount(hands.length)
    setPalmDetectionStatus(hands.length ? 'HAND DETECTED' : 'SEARCHING FOR HAND')
  }

  function detectPalmFrame() {
    const video = palmVideoRef.current
    const detector = palmDetectorRef.current

    if (!video || !detector || !palmStreamRef.current) return

    const now = performance.now()

    // Limit inference to approximately 10 frames per second.
    if (
      video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
      now - palmLastDetectRef.current >= 100
    ) {
      palmLastDetectRef.current = now

      try {
        const result = detector.detectForVideo(video, now)
        drawPalmLandmarks(result, video)
      } catch (error) {
        setPalmDetectionStatus('DETECTION ERROR')
        setPalmCameraError(error.message || 'Hand detection failed.')
        return
      }
    }

    palmAnimationRef.current = requestAnimationFrame(detectPalmFrame)
  }

  async function startPalmCamera() {
    const startToken = ++palmStartTokenRef.current
    palmLastLandmarksRef.current = null
    setPalmCameraError('')
    setPalmCameraBusy(true)
    setPalmDetectionStatus('STARTING')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is unavailable. Use a supported secure browser context.')
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 }
        }
      })

      if (startToken !== palmStartTokenRef.current) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      palmStreamRef.current = stream
      const cameraSettings = stream.getVideoTracks()[0]?.getSettings()
      console.info('[WEDNESDAY] Actual palm camera settings:', cameraSettings)
      const video = palmVideoRef.current

      if (!video) throw new Error('Camera preview element is unavailable.')

      video.srcObject = stream
      await video.play()

      if (startToken !== palmStartTokenRef.current) return

      setPalmDetectionStatus('LOADING LOCAL MODEL')

      const { FilesetResolver, HandLandmarker } =
        await import('@mediapipe/tasks-vision')

      const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm')

      const detector = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: '/models/hand_landmarker.task',
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.55,
        minHandPresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      })

      if (startToken !== palmStartTokenRef.current) {
        detector.close()
        return
      }

      palmDetectorRef.current = detector
      palmConnectionsRef.current = HandLandmarker.HAND_CONNECTIONS

      setPalmCameraActive(true)
      setPalmDetectionStatus('SEARCHING FOR HAND')
      palmAnimationRef.current = requestAnimationFrame(detectPalmFrame)
    } catch (error) {
      if (startToken !== palmStartTokenRef.current) return

      if (palmDetectorRef.current) {
        palmDetectorRef.current.close()
        palmDetectorRef.current = null
      }

      if (palmStreamRef.current) {
        palmStreamRef.current.getTracks().forEach((track) => track.stop())
        palmStreamRef.current = null
      }

      if (palmVideoRef.current) palmVideoRef.current.srcObject = null

      setPalmCameraActive(false)
      setPalmDetectionStatus('INITIALIZATION FAILED')
      setPalmCameraError(error.name === 'NotAllowedError'
        ? 'Camera permission was denied. Allow camera access in browser settings and try again.'
        : error.message || 'Could not initialize local hand detection.')
    } finally {
      if (startToken === palmStartTokenRef.current) {
        setPalmCameraBusy(false)
      }
    }
  }

  function capturePalmImage() {
    const video = palmVideoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setPalmCameraError('Camera is not ready yet. Please wait and try again.')
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')

    if (!context) {
      setPalmCameraError('Image capture is unavailable in this browser.')
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    const capturedLandmarks = palmLastLandmarksRef.current
    setPalmImage(canvas.toDataURL('image/jpeg', 0.9))
    // Keep the matching landmarks available for analysis of this capture.
    palmLastLandmarksRef.current = capturedLandmarks
    stopPalmCamera({ preserveLandmarks: true })
    setPalmCameraError('')
  }

  function analyzePalmImage() {
    const landmarks = palmLastLandmarksRef.current
    if (!palmImage || !landmarks) {
      setPalmAnalysisStatus('NEEDS A DETECTED HAND')
      setPalmCameraError('Retake after the hand is detected.')
      return
    }

    setPalmAnalysisStatus('PROCESSING LOCALLY')
    setPalmCameraError('')
    const image = new Image()

    image.onload = () => {
      try {
        const wrist = landmarks[0]
        const bases = [5, 9, 13, 17].map(i => landmarks[i]).filter(Boolean)
        if (!wrist || bases.length < 4) {
          throw new Error('Insufficient palm landmarks.')
        }

        const px = p => p.x * image.naturalWidth
        const py = p => p.y * image.naturalHeight
        const baseXs = bases.map(px)
        const baseYs = bases.map(py)
        const minBaseX = Math.min(...baseXs)
        const maxBaseX = Math.max(...baseXs)
        const baseY = baseYs.reduce((a, b) => a + b, 0) / baseYs.length
        const wristY = py(wrist)

        // Approximate palm region between wrist and finger bases.
        const palmWidth = Math.max(12, maxBaseX - minBaseX)
        const centerX = (minBaseX + maxBaseX) / 2
        const verticalDistance = Math.abs(baseY - wristY)
        const palmHeight = Math.max(12, verticalDistance)
        const left = Math.max(0, centerX - palmWidth * 0.62)
        const right = Math.min(image.naturalWidth, centerX + palmWidth * 0.62)
        const top = Math.max(0, Math.min(baseY, wristY) - palmHeight * 0.08)
        const bottom = Math.min(image.naturalHeight,
          Math.max(baseY, wristY) + palmHeight * 0.08)
        const w = Math.max(1, right - left)
        const h = Math.max(1, bottom - top)
        const scale = Math.min(1, 480 / Math.max(w, h))

        const outputWidth = Math.max(1, Math.round(w * scale))
        const outputHeight = Math.max(1, Math.round(h * scale))

        // Create an approximate palm mask from MediaPipe landmarks.
        const cropCanvas = document.createElement('canvas')
        cropCanvas.width = outputWidth
        cropCanvas.height = outputHeight
        const cropContext = cropCanvas.getContext('2d')
        if (!cropContext) throw new Error('Palm mask canvas unavailable.')

        cropContext.fillStyle = '#000000'
        cropContext.fillRect(0, 0, outputWidth, outputHeight)

        const maskLandmarks = [0, 1, 2, 5, 9, 13, 17]
          .map(index => landmarks[index])
        if (maskLandmarks.some(point => !point)) {
          throw new Error('Insufficient landmarks for palm masking.')
        }

        cropContext.beginPath()
        maskLandmarks.forEach((point, index) => {
          const x = (px(point) - left) * scale
          const y = (py(point) - top) * scale
          if (index === 0) cropContext.moveTo(x, y)
          else cropContext.lineTo(x, y)
        })
        cropContext.closePath()
        cropContext.clip()

        cropContext.drawImage(
          image, left, top, w, h,
          0, 0, outputWidth, outputHeight
        )

        setPalmCropImage(cropCanvas.toDataURL('image/png'))

        const canvas = document.createElement('canvas')
        canvas.width = outputWidth
        canvas.height = outputHeight
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Canvas processing unavailable.')
        ctx.drawImage(cropCanvas, 0, 0)
        const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
        const { data, width, height } = frame
        const gray = new Float32Array(width * height)
        const edge = new Uint8Array(width * height)

        for (let i = 0; i < gray.length; i++) {
          const p = i * 4
          gray[i] = .299 * data[p] + .587 * data[p + 1] + .114 * data[p + 2]
        }

        const hist = new Uint32Array(1024)
        let total = 0
        for (let y = 1; y < height - 1; y++) {
          for (let x = 1; x < width - 1; x++) {
            const i = y * width + x
            const gx = -gray[i-width-1] + gray[i-width+1]
              - 2*gray[i-1] + 2*gray[i+1]
              - gray[i+width-1] + gray[i+width+1]
            const gy = -gray[i-width-1] - 2*gray[i-width] - gray[i-width+1]
              + gray[i+width-1] + 2*gray[i+width] + gray[i+width+1]
            const v = Math.min(1023, Math.round(Math.hypot(gx, gy)))
            edge[i] = v
            hist[v]++
            total++
          }
        }

        let sum = 0, threshold = 45
        for (let i = 0; i < hist.length; i++) {
          sum += hist[i]
          if (sum >= total * .90) {
            threshold = Math.max(45, i)
            break
          }
        }

        // Stage 10: group neighbouring edge candidates into connected segments.
        const out = ctx.createImageData(width, height)
        out.data.set(data)

        const polygon = maskLandmarks.map(point => ({
          x: (px(point) - left) * scale,
          y: (py(point) - top) * scale
        }))

        function distanceToSegment(x, y, a, b) {
          const dx = b.x - a.x
          const dy = b.y - a.y
          const length2 = dx * dx + dy * dy
          const t = length2
            ? Math.max(0, Math.min(1,
                ((x - a.x) * dx + (y - a.y) * dy) / length2))
            : 0
          return Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy))
        }

        function insidePalm(x, y) {
          let inside = false
          let boundaryDistance = Infinity

          for (let j = 0; j < polygon.length; j++) {
            const a = polygon[j]
            const b = polygon[(j + 1) % polygon.length]

            boundaryDistance = Math.min(
              boundaryDistance,
              distanceToSegment(x, y, a, b)
            )

            if ((a.y > y) !== (b.y > y) &&
                x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) {
              inside = !inside
            }
          }

          return inside && boundaryDistance > 4
        }

        const candidateMask = new Uint8Array(width * height)

        // Keep strong local edge peaks inside the palm region.
        for (let y = 2; y < height - 2; y++) {
          for (let x = 2; x < width - 2; x++) {
            const i = y * width + x
            const strength = edge[i]

            if (strength < threshold || !insidePalm(x, y)) continue

            let localMaximum = true
            for (let dy = -1; dy <= 1 && localMaximum; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue
                if (edge[(y + dy) * width + x + dx] > strength) {
                  localMaximum = false
                  break
                }
              }
            }

            if (localMaximum) candidateMask[i] = 1
          }
        }

        // Stage 11: colour-coded groups and bounding-box measurements.
        const queue = new Int32Array(candidateMask.length)
        let candidateCount = 0
        let segmentCount = 0
        const measurements = []
        const groupBoxes = []
        const palette = [
          [255, 55, 90],
          [40, 210, 255],
          [255, 190, 45],
          [180, 100, 255],
          [60, 230, 150],
          [255, 120, 45]
        ]

        for (let seed = 0; seed < candidateMask.length; seed++) {
          if (candidateMask[seed] !== 1) continue

          let head = 0
          let tail = 0
          queue[tail++] = seed
          candidateMask[seed] = 2

          let minX = width
          let minY = height
          let maxX = 0
          let maxY = 0

          while (head < tail) {
            const current = queue[head++]
            const x = current % width
            const y = Math.floor(current / width)

            minX = Math.min(minX, x)
            minY = Math.min(minY, y)
            maxX = Math.max(maxX, x)
            maxY = Math.max(maxY, y)

            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue

                const nx = x + dx
                const ny = y + dy
                if (nx < 0 || nx >= width || ny < 0 || ny >= height) continue

                const next = ny * width + nx
                if (candidateMask[next] !== 1) continue

                candidateMask[next] = 2
                queue[tail++] = next
              }
            }
          }

          if (tail < 3) continue

          segmentCount++
          const color = palette[(segmentCount - 1) % palette.length]
          const boxWidth = maxX - minX + 1
          const boxHeight = maxY - minY + 1

          measurements.push(
            `G${segmentCount}: ${tail} px · ${boxWidth}×${boxHeight} px`
          )
          groupBoxes.push({ minX, minY, boxWidth, boxHeight, color, label: `G${segmentCount}` })

          for (let k = 0; k < tail; k++) {
            const i = queue[k]
            const pixel = i * 4

            out.data[pixel] = color[0]
            out.data[pixel + 1] = color[1]
            out.data[pixel + 2] = color[2]
            out.data[pixel + 3] = 255
            candidateCount++
          }

        }

        // Write pixels first, then draw vector boxes and labels above them.
        ctx.putImageData(out, 0, 0)

        for (const group of groupBoxes) {
          const color = group.color
          ctx.strokeStyle = `rgb(${color.join(',')})`
          ctx.lineWidth = 1
          ctx.strokeRect(
            group.minX, group.minY, group.boxWidth, group.boxHeight
          )
          ctx.font = '10px sans-serif'
          ctx.fillStyle = `rgb(${color.join(',')})`
          ctx.fillText(group.label, group.minX, Math.max(10, group.minY - 3))
        }

        setPalmAnalysisImage(canvas.toDataURL('image/png'))
        setPalmAnalysisStatus(
          candidateCount
            ? `LINE GROUPS READY · ${segmentCount} GROUPS · ${measurements.slice(0, 4).join(' | ')}`
            : 'NO MEASURABLE EDGE GROUPS FOUND'
        )
      } catch (e) {
        setPalmAnalysisStatus('PROCESSING FAILED')
        setPalmCameraError(e.message || 'Image processing failed.')
      }
    }

    image.onerror = () => {
      setPalmAnalysisStatus('IMAGE LOAD FAILED')
      setPalmCameraError('Could not load captured image.')
    }
    image.src = palmImage
  }


  useEffect(() => {
    const videoElement = palmVideoRef.current

    return () => {
      palmStartTokenRef.current += 1
      palmLastLandmarksRef.current = null

      if (palmAnimationRef.current !== null) {
        cancelAnimationFrame(palmAnimationRef.current)
        palmAnimationRef.current = null
      }

      if (palmDetectorRef.current) {
        palmDetectorRef.current.close()
        palmDetectorRef.current = null
      }

      if (palmStreamRef.current) {
        palmStreamRef.current.getTracks().forEach((track) => track.stop())
        palmStreamRef.current = null
      }

      if (videoElement) {
        videoElement.pause()
        videoElement.srcObject = null
      }

      palmConnectionsRef.current = []
      palmLastDetectRef.current = 0
    }
  }, [active])

  const go = (id) => {
    if (id === 'oss') {
      window.open('/oss/', '_blank', 'noopener,noreferrer')
      setMenuOpen(false)
      return
    }

    if (active === 'palmistry' && id !== 'palmistry') {
      stopPalmCamera()
    }
    if (id === 'ai') {
      setAiView('chat')
    }
    setActive(id)
    setMenuOpen(false)
  }

  const loadMemories = useCallback(async () => {
    setMemoryLoading(true)
    setMemoryError('')

    try {
      const response = await apiFetch('/api/memory')
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not load memories')
      }

      setMemories(data.memories || [])
    } catch (error) {
      setMemoryError(error.message || 'Memory service unavailable')
    } finally {
      setMemoryLoading(false)
    }
  }, [apiFetch])

  const loadConversations = useCallback(async () => {
    setConversationLoading(true)
    setConversationError('')
    try {
      const response = await apiFetch('/api/conversations')
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not load conversations')
      setConversations(data.conversations || [])
    } catch (error) {
      setConversationError(error.message || 'Conversation service unavailable')
    } finally {
      setConversationLoading(false)
    }
  }, [apiFetch])

  function startNewConversation() {
    setActiveConversationId(null)
    setMessages([])
    setChatError('')
    setConversationError('')
  }

  async function openConversation(conversationId) {
    setConversationLoading(true)
    setConversationError('')
    setChatError('')
    try {
      const response = await apiFetch(`/api/conversations/${conversationId}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not open conversation')
      const conversation = data.conversation
      setActiveConversationId(conversation.id)
      setMessages((conversation.messages || []).map((message) => ({
        role: message.role,
        content: message.content,
        provider: message.provider,
      })))
    } catch (error) {
      setConversationError(error.message || 'Could not open conversation')
    } finally {
      setConversationLoading(false)
    }
  }

  async function removeConversation(conversationId) {
    setConversationError('')
    try {
      const response = await apiFetch(`/api/conversations/${conversationId}`, {
        method: 'DELETE',
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not delete conversation')
      if (activeConversationId === conversationId) startNewConversation()
      await loadConversations()
    } catch (error) {
      setConversationError(error.message || 'Could not delete conversation')
    }
  }

  async function saveMemory(event) {
    event.preventDefault()
    const content = memoryInput.trim()

    if (!content || memorySaving) return

    setMemorySaving(true)
    setMemoryError('')
    setMemoryNotice('')

    try {
      const response = await apiFetch('/api/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not save memory')
      }

      setMemoryInput('')
      setMemoryNotice(
        data.status === 'already_exists'
          ? 'This memory already exists.'
          : 'Memory saved successfully.'
      )
      await loadMemories()
    } catch (error) {
      setMemoryError(error.message || 'Could not save memory')
    } finally {
      setMemorySaving(false)
    }
  }

  async function removeMemory(memoryId) {
    setMemoryError('')
    setMemoryNotice('')

    try {
      const response = await apiFetch(`/api/memory/${memoryId}`, {
        method: 'DELETE',
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Could not delete memory')
      }

      setMemoryNotice('Memory deleted successfully.')
      await loadMemories()
    } catch (error) {
      setMemoryError(error.message || 'Could not delete memory')
    }
  }

  useEffect(() => {
    if (active !== 'ai') return

    const timer = window.setTimeout(() => {
      void loadMemories()
      void loadConversations()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [active, loadMemories, loadConversations])

  async function sendMessage(eventOrContent) {
    if (eventOrContent && typeof eventOrContent.preventDefault === 'function') {
      eventOrContent.preventDefault()
    }

    const content = typeof eventOrContent === 'string'
      ? eventOrContent.trim()
      : input.trim()

    if (!content || sending) return

    const updated = [...messages, { role: 'user', content }]
    setMessages(updated)
    setInput('')
    setSending(true)
    setChatError('')

    try {
      let conversationId = activeConversationId

      if (conversationId === null) {
        const createResponse = await apiFetch('/api/conversations', {
          method: 'POST',
        })
        const createData = await createResponse.json()

        if (!createResponse.ok) {
          throw new Error(createData.detail || 'Could not create conversation')
        }

        conversationId = createData.conversation.id
        setActiveConversationId(conversationId)
      }

      const response = await apiFetch('/api/ai/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          conversation_id: conversationId,
          messages: updated,
        }),
      })

      if (!response.ok) {
        let errorData = {}
        try {
          errorData = await response.json()
        } catch (parseError) {
          console.warn('[WEDNESDAY] Could not parse AI error response:', parseError)
        }
        throw new Error(errorData.detail || 'AI request failed')
      }

      if (!response.body) {
        throw new Error('Streaming is not supported by this connection')
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()

      let buffer = ''
      let assistantText = ''
      let provider = 'unknown'
      let completed = false

      const processEvent = block => {
        let eventName = 'message'
        const dataLines = []

        for (const line of block.split('\n')) {
          if (line.startsWith('event:')) {
            eventName = line.slice(6).trim()
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trimStart())
          }
        }

        if (!dataLines.length) return

        const data = JSON.parse(dataLines.join('\n'))

        if (eventName === 'meta') {
          provider = data.provider || provider
          return
        }

        if (eventName === 'delta') {
          assistantText += data.text || ''
          setMessages([
            ...updated,
            {
              role: 'assistant',
              content: assistantText,
              provider,
              streaming: true,
            },
          ])
          return
        }

        if (eventName === 'error') {
          throw new Error(data.detail || 'The AI response was interrupted')
        }

        if (eventName === 'done') {
          assistantText = data.reply || assistantText
          provider = data.provider || provider
          completed = true

          setMessages([
            ...updated,
            {
              role: 'assistant',
              content: assistantText,
              provider,
            },
          ])

          window.dispatchEvent(new CustomEvent('hellbot:announce', {
            detail: { text: assistantText },
          }))
        }
      }

      while (!completed) {
        const { value, done } = await reader.read()

        if (done) break

        buffer += decoder.decode(value, { stream: true })
        buffer = buffer.replace(/\r\n/g, '\n')

        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() || ''

        for (const block of blocks) {
          if (block.trim()) processEvent(block)
          if (completed) break
        }
      }

      if (!completed) {
        buffer += decoder.decode()
        if (buffer.trim()) processEvent(buffer)
      }

      if (!completed) {
        throw new Error('The AI connection ended before the response completed')
      }

      await loadConversations()
      return true

    } catch (error) {
      // Never leave an interrupted partial answer looking like a completed one.
      setMessages(updated)
      setChatError(error.message || 'Could not connect to AI')
      return false

    } finally {
      setSending(false)
      checkBackend()
    }
  }

  function openAiView(view) {
    setAiView(view)
    setToolInput('')
    setToolResult('')
    setToolError('')
    setToolTask(
      view === 'analyzer' ? 'summarize' :
      view === 'code' ? 'review' :
      view === 'writing' ? 'draft' : 'explain'
    )
  }

  async function runAiTool(event) {
    event.preventDefault()
    const content = toolInput.trim()
    if (!content || toolBusy) return

    setToolBusy(true)
    setToolError('')
    setToolResult('')

    const tool = aiView
    const payload = { tool, text: content }

    if (tool !== 'translator') payload.task = toolTask
    if (tool === 'translator') payload.target_language = toolLanguage.trim()

    try {
      const response = await apiFetch('/api/ai/tools', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'AI tool request failed')
      setToolResult(data.reply || 'The local AI returned an empty response.')
    } catch (error) {
      setToolError(error.message || 'Could not complete the request')
    } finally {
      setToolBusy(false)
    }
  }

  if (authLoading) {
    return (
      <main className="gate-shell">
        <video
          className="gate-matrix-video"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
        >
          <source src="/wednesday-welcome.mp4" type="video/mp4" />
        </video>
        <section className="gate-card">
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

          <div className="gate-mark">HB</div>
          <div className="gate-kicker">PRIVATE ACCESS SYSTEM</div>
          <h1>HELL <span>GATE</span></h1>
          <p>Verifying your private session...</p>
          <div className="gate-loader" />
        </section>
      </main>
    )
  }

  if (!authStatus?.authenticated) {
    return (
      <MatrixGate
        authStatus={authStatus}
        authPassword={authPassword}
        authLogin={authLogin}
        setAuthLogin={setAuthLogin}
        authUsername={authUsername}
        setAuthUsername={setAuthUsername}
        authEmail={authEmail}
        setAuthEmail={setAuthEmail}
        authInviteCode={authInviteCode}
        setAuthInviteCode={setAuthInviteCode}
        setAuthPassword={setAuthPassword}
        authError={authError}
        authBusy={authBusy}
        authSuccess={authSuccess}
        onSubmit={handleAuthSubmit}
        onRetry={checkAuth}
      />
    )
  }

  return (
    <main className="shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <div className="website-video-border" aria-hidden="true">
        <video autoPlay muted loop playsInline preload="auto" onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
          <source src="/wednesday-border.mp4" type="video/mp4" />
        </video>
      </div>

      <div className="backdrop" />

      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <img
              src="/wednesday-logo.png"
              alt="WEDNESDAY logo"
              onError={(event) => { event.currentTarget.style.display = 'none' }}
            />
            
          </div>
          <div>
            <div className="brand-name">WEDNESDAY</div>
            <div className="brand-caption">PRIVATE AI SYSTEM</div>
          </div>
          <button className="icon-button close-menu" onClick={() => setMenuOpen(false)} aria-label="Close menu">
            <X size={20} />
          </button>
        </div>

        <div className="nav-label">MAIN INTERFACE</div>
        <button className={`nav-link ${active === 'home' ? 'active' : ''}`} onClick={() => go('home')}>
          <Home size={18} /><span>Command Centre</span><ChevronRight size={15} className="nav-arrow" />
        </button>

        <div className="nav-label module-label">MODULES</div>
        {modules.map((item) => {
          const Icon = item.icon
          return (
            <button key={item.id} className={`nav-link ${active === item.id ? 'active' : ''}`} onClick={() => go(item.id)}>
              <Icon size={18} /><span>{item.name}</span>
              <ChevronRight size={15} className="nav-arrow" />
            </button>
          )
        })}

        <div className="sidebar-bottom">
          <div className="privacy-card">
            <ShieldCheck size={18} />
            <div>
              <strong>PRIVATE ENVIRONMENT</strong>
              <span>Master session protected</span>
            </div>
          </div>
          <button className="gate-logout" onClick={logout}>
            <LogOut size={15} />
            <span>LOCK / LOG OUT</span>
          </button>
          <div className="sidebar-version">WEDNESDAY <span>·</span> BUILD 02</div>
        </div>
      </aside>

      {menuOpen && (
        <button className="mobile-scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />
      )}

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button menu-toggle" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={21} />
            </button>
            <div className="breadcrumb">
              <Command size={15} />
              <span>WEDNESDAY</span>
              <b>/</b>
              <strong>{selected?.name || 'COMMAND CENTRE'}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <button
              className="account-settings-trigger"
              type="button"
              onClick={() => {
                setAccountUsername(authStatus?.user?.username || "")
                setAccountError("")
                setAccountNotice("")
                setAccountCurrentPassword("")
                setAccountNewPassword("")
                setAccountConfirmPassword("")
                setAccountSettingsOpen(true)
              }}
            >ACCOUNT</button>
            <button
              className="landscape-toggle"
              type="button"
              onClick={enableLandscape}
              title="Enter fullscreen and request landscape orientation"
            >
              {orientationStatus}
            </button>
            <div className="system-indicator">
              <span className="pulse-dot" />
              {backend === 'online' ? 'BACKEND ONLINE' : backend === 'offline' ? 'BACKEND OFFLINE' : 'CONNECTING'}
            </div>
            <div className="clock">
              {clock.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </header>

        <HellBotPresence state={sending ? 'thinking' : 'idle'} onSendMessage={sendMessage} />
        <div className="content">
          {active === 'home' ? (
            <>
              <section className="hero">
                <div className="hero-eyebrow"><span className="eyebrow-line" /> PERSONAL AI ENVIRONMENT</div>
                <h1 className="welcome-plain-heading">WELCOME</h1>
                <p className="hero-description">
                  One private environment. Independent tools. Your own command interface.
                </p>
                <div className="hero-actions">
                  <button className="primary-button" onClick={() => go('ai')}>
                    <Bot size={17} /> OPEN WEDNESDAY <ArrowUpRight size={16} />
                  </button>
                  <div className="build-label"><span /> SYSTEM INTERFACE / 02</div>
                </div>
                
              </section>

              <section className="module-section">
                <div className="section-heading">
                  <div>
                    <div className="section-kicker">SYSTEM DIRECTORY</div>
                    <h2>Available modules<span>.</span></h2>
                  </div>
                  <div className="module-count">{String(modules.length).padStart(2, "0")} <span>MODULES</span></div>
                </div>

                <div className="module-grid">
                  {modules.map((item, index) => {
                    const Icon = item.icon
                    return (
                      <button className="module-card" key={item.id} onClick={() => go(item.id)}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <div className="card-top">
                          <div className="module-icon"><Icon size={21} /></div>
                          <span className="card-index">0{index + 1}</span>
                        </div>
                        <h3>{item.name}</h3>
                        <p>{item.description}</p>
                        <div className="card-bottom">
                          <span className="module-status">{item.status}</span>
                          <span className="card-open">OPEN <ArrowUpRight size={14} /></span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </section>

              <section className="status-strip">
                <div className="status-icon"><Activity size={19} /></div>
                <div>
                  <strong>BACKEND {backend.toUpperCase()}</strong>
                  <span>
                    AI provider: {aiStatus === 'configured' ? 'Configured' : 'Not configured'}.
                    Website API connection is monitored automatically.
                  </span>
                </div>
                <button className="status-refresh" onClick={checkBackend} aria-label="Refresh backend status">
                  <RefreshCw size={16} />
                </button>
              </section>
            </>
          ) : active === 'palmistry' ? (
            <section className="workspace palm-workspace">
              <div className="workspace-kicker">WEDNESDAY / PRIVATE CAMERA MODULE</div>
              <div className="workspace-icon"><Camera size={29} /></div>
              <div className="workspace-status">
                <span /> LOCAL CAMERA INTERFACE
              </div>
              <h1>Palmistry AI</h1>
              <p>Capture a clear palm image for the future local analysis stage.</p>

              <div className="palm-privacy-note">
                <ShieldCheck size={18} />
                <span>Camera access starts only when requested. Captured images remain in this page's memory and are not uploaded.</span>
              </div>

              <div className="palm-camera-panel">
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                <div className="palm-camera-heading">
                  <strong>CAMERA VIEW</strong>
                  <span>{palmCameraActive ? 'CAMERA ACTIVE' : palmImage ? 'IMAGE CAPTURED' : 'STANDBY'}</span>
                </div>

                <div className={`palm-camera-stage ${palmImage ? "has-captured-image" : ""}`}>
                  {palmImage ? (
                    <div className="palm-image-results">
                      <div>
                        <span>ORIGINAL PALM IMAGE</span>
                        <img className="palm-captured-image" src={palmImage} alt="Captured palm preview" />
                      </div>
                      {palmAnalysisImage && (
                        <div>
                          <span>ISOLATED PALM REGION · APPROXIMATE</span>
                          <img className="palm-captured-image palm-analysis-image"
                            src={palmAnalysisImage} alt="Approximate palm-region edge map" />
                        </div>
                      )}
                      {palmCropImage && (
                        <div>
                          <span>PALM REGION MASK · APPROXIMATE</span>
                          <img
                            className="palm-captured-image palm-analysis-image"
                            src={palmCropImage}
                            alt="Approximate palm region with background suppressed"
                          />
                        </div>
                      )}
                    </div>
                  ) : (
                    <video
                      ref={palmVideoRef}
                      className={`palm-live-video ${palmCameraActive ? 'visible' : ''}`}
                      autoPlay muted playsInline
                    />
                  )}
                  {!palmImage && (
                    <canvas
                      ref={palmCanvasRef}
                      className={`palm-landmark-overlay ${palmCameraActive ? 'visible' : ''}`}
                      aria-hidden="true"
                    />
                  )}
                  {!palmCameraActive && !palmImage && (
                    <div className="palm-camera-placeholder">
                      <Camera size={36} />
                      <strong>CAMERA STANDBY</strong>
                      <span>Start the camera to preview your palm.</span>
                    </div>
                  )}
                </div>

                {palmCameraError && (
                  <div className="palm-camera-error" role="alert">{palmCameraError}</div>
                )}

                <div className="palm-camera-actions">
                  {!palmCameraActive && !palmImage && (
                    <button className="primary-button" onClick={startPalmCamera} disabled={palmCameraBusy}>
                      <Camera size={16} /> {palmCameraBusy ? 'STARTING CAMERA...' : 'START CAMERA'}
                    </button>
                  )}
                  {palmCameraActive && (
                    <>
                      <button className="primary-button" onClick={capturePalmImage}>
                        <Camera size={16} /> CAPTURE IMAGE
                      </button>
                      <button className="secondary-button" onClick={stopPalmCamera}>
                        <CameraOff size={16} /> STOP CAMERA
                      </button>
                    </>
                  )}
                  {palmImage && (
                    <>
                      {!palmAnalysisImage && (
                        <button className="primary-button" onClick={analyzePalmImage}>
                          <Activity size={16} /> PROCESS PALM IMAGE
                        </button>
                      )}
                      <button className="secondary-button" onClick={() => {
                        setPalmImage('')
                        setPalmCropImage('')
                        setPalmAnalysisImage('')
                        setPalmAnalysisStatus('NOT PROCESSED')
                        palmLastLandmarksRef.current = null
                        setPalmCameraError('')
                      }}>
                        <RotateCcw size={16} /> RETAKE IMAGE
                      </button>
                    </>
                  )}
                </div>
              </div>

              <div className="palm-stage-note">
                <strong>LOCAL PALM IMAGE PROCESSING</strong>
                <span>{palmDetectionStatus} · {palmHandCount} HAND{palmHandCount === 1 ? '' : 'S'}</span>
                <span>IMAGE ANALYSIS: {palmAnalysisStatus}</span>
                <span>Approximate palm-region isolation and experimental image edges only. Not verified crease recognition or scientific predictions. Processing stays in this browser.</span>
              </div>

              <button className="secondary-button" onClick={() => go('home')}>
                <ChevronRight size={16} className="back-chevron" /> RETURN TO COMMAND CENTRE
              </button>
            </section>
          ) : active === 'books' ? (
            <Suspense fallback={<div className="scene-loading">LOADING VOICE BOOKS...</div>}>
              <VoiceBooks apiFetch={apiFetch} />
            </Suspense>
          ) : active === 'ai' ? (
            <section className="workspace ai-workspace">
              <div className="workspace-kicker">WEDNESDAY / PRIVATE AI ENVIRONMENT</div>
              <div className="workspace-icon"><Bot size={29} /></div>
              <div className="workspace-status">
                <span />
                {backend === 'online' ? 'BACKEND CONNECTED' : 'BACKEND DISCONNECTED'}
              </div>
              <h1>{aiView === 'chat' ? 'WEDNESDAY LOCAL AI' : 'AI Tools'}</h1>
              <p>{aiView === 'chat'
                ? 'Dedicated local intelligence workspace powered by your Qwen model.'
                : 'Independent local AI utilities and conversation workspace.'}</p>

              <div className="ai-info">
                <div><span>BACKEND</span><strong>{backend.toUpperCase()}</strong></div>
                <div><span>AI MODE</span><strong>LOCAL</strong></div>
                <div><span>AI PROVIDER</span><strong>{aiStatus === 'configured' ? 'CONFIGURED' : 'CHECK STATUS'}</strong></div>
              </div>

              <div className="ai-view-shell">
                {aiView === 'home' ? (
                  <div className="ai-dashboard">
                    <div className="ai-section-heading">
                      <span>WORKSPACE</span>
                      <small>SELECT A TOOL</small>
                    </div>
                    <div className="ai-tool-grid">
                      <button className="ai-tool-card" onClick={() => openAiView('analyzer')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <Activity size={22} />
                        <strong>TEXT ANALYZER</strong>
                        <span>Summarize, explain, and extract key points.</span>
                        <small>OPEN TOOL →</small>
                      </button>
                      <button className="ai-tool-card" onClick={() => openAiView('translator')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <BookOpen size={22} />
                        <strong>TRANSLATOR</strong>
                        <span>Translate text into another language.</span>
                        <small>OPEN TOOL →</small>
                      </button>
                      <button className="ai-tool-card" onClick={() => openAiView('code')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <Terminal size={22} />
                        <strong>CODE ASSISTANT</strong>
                        <span>Explain code and review likely issues.</span>
                        <small>OPEN TOOL →</small>
                      </button>
                      <button className="ai-tool-card" onClick={() => openAiView('writing')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <Zap size={22} />
                        <strong>WRITING ASSISTANT</strong>
                        <span>Draft or improve written content.</span>
                        <small>OPEN TOOL →</small>
                      </button>
                      <button className="ai-tool-card" onClick={() => openAiView('memory')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <ShieldCheck size={22} />
                        <strong>MEMORY MANAGER</strong>
                        <span>Manage information saved on this device.</span>
                        <small>OPEN MANAGER →</small>
                      </button>
                      <button className="ai-tool-card" onClick={() => openAiView('history')}>
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                        <RefreshCw size={22} />
                        <strong>CONVERSATION HISTORY</strong>
                        <span>Review and manage saved chats.</span>
                        <small>OPEN HISTORY →</small>
                      </button>
                    </div>
                    <div className="ai-local-note">
                      <ShieldCheck size={17} />
                      <span>UTILITY REQUESTS USE THE CONFIGURED LOCAL AI PROVIDER. NO CLOUD FALLBACK.</span>
                    </div>
                  </div>
                ) : (
                  <div className="ai-subview">
                    <button
                      type="button"
                      className="ai-back-button"
                      onClick={() => aiView === 'chat' ? go('home') : openAiView('home')}
                    >
                      {aiView === 'chat' ? '← BACK TO WEDNESDAY' : '← BACK TO AI TOOLS'}
                    </button>

                    {aiView === 'chat' ? (
                      <div className="ai-local-app">
                        <iframe
                          title="WEDNESDAY Local AI"
                          src="http://127.0.0.1:8080/"
                          allow="clipboard-read; clipboard-write"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    ) : aiView === 'memory' ? (
                      <div className="ai-panel-wrap">
                        <div className="ai-subview-heading">
                          <strong>MEMORY MANAGER</strong>
                          <span>LOCAL SAVED CONTEXT</span>
                        </div>
                        <section className="memory-panel">
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                <div className="memory-heading">
                  <div>
                    <strong>MEMORY MANAGER</strong>
                    <span>Saved information used as context in future chats.</span>
                  </div>
                  <button
                    type="button"
                    className="memory-refresh"
                    onClick={loadMemories}
                    disabled={memoryLoading}
                  >
                    <RefreshCw size={15} />
                    REFRESH
                  </button>
                </div>

                <form className="memory-form" onSubmit={saveMemory}>
                  <textarea
                    value={memoryInput}
                    onChange={(event) => setMemoryInput(event.target.value)}
                    placeholder="Enter information for WEDNESDAY to remember..."
                    rows={2}
                    maxLength={2000}
                    disabled={memorySaving}
                  />
                  <button
                    type="submit"
                    disabled={memorySaving || !memoryInput.trim()}
                  >
                    {memorySaving ? 'SAVING...' : 'SAVE MEMORY'}
                  </button>
                </form>

                {memoryNotice && (
                  <div className="memory-notice">{memoryNotice}</div>
                )}
                {memoryError && (
                  <div className="memory-error">{memoryError}</div>
                )}

                <div className="memory-list-heading">
                  SAVED MEMORIES
                  <span>{memories.length}</span>
                </div>

                {memoryLoading ? (
                  <div className="memory-empty">Loading memories...</div>
                ) : memories.length === 0 ? (
                  <div className="memory-empty">No saved memories yet.</div>
                ) : (
                  <div className="memory-list">
                    {memories.map((memory) => (
                      <div className="memory-item" key={memory.id}>
                        <div>
                          <p>{memory.content}</p>
                          <span>MEMORY #{memory.id}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeMemory(memory.id)}
                          aria-label={`Delete memory ${memory.id}`}
                        >
                          DELETE
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
                      </div>
                    ) : aiView === 'history' ? (
                      <div className="ai-panel-wrap">
                        <div className="ai-subview-heading">
                          <strong>CONVERSATION HISTORY</strong>
                          <span>SAVED CHATS</span>
                        </div>
                        <section className="conversation-panel">
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                <div className="conversation-heading">
                  <div>
                    <strong>CONVERSATION HISTORY</strong>
                    <span>Your saved chats on this device.</span>
                  </div>
                  <button
                    type="button"
                    className="conversation-new"
                    onClick={startNewConversation}
                    disabled={sending}
                  >
                    + NEW CHAT
                  </button>
                </div>

                {conversationError && (
                  <div className="memory-error">{conversationError}</div>
                )}

                {conversationLoading ? (
                  <div className="memory-empty">Loading conversations...</div>
                ) : conversations.length === 0 ? (
                  <div className="memory-empty">No saved conversations yet.</div>
                ) : (
                  <div className="conversation-list">
                    {conversations.map((conversation) => (
                      <div
                        className={`conversation-item ${
                          activeConversationId === conversation.id ? 'active' : ''
                        }`}
                        key={conversation.id}
                      >
                        <button
                          type="button"
                          className="conversation-select"
                          onClick={() => openConversation(conversation.id)}
                          disabled={sending || conversationLoading}
                        >
                          <strong>{conversation.title}</strong>
                          <span>
                            {conversation.message_count} messages · CHAT #{conversation.id}
                          </span>
                        </button>
                        <button
                          type="button"
                          className="conversation-delete"
                          onClick={() => removeConversation(conversation.id)}
                          disabled={sending || conversationLoading}
                          aria-label={`Delete conversation ${conversation.id}`}
                        >
                          DELETE
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
                      </div>
                    ) : (
                      <div className="ai-tool-workspace">
                        <div className="ai-subview-heading">
                          <strong>
                            {aiView === 'analyzer' ? 'TEXT ANALYZER' :
                             aiView === 'translator' ? 'TRANSLATOR' :
                             aiView === 'code' ? 'CODE ASSISTANT' : 'WRITING ASSISTANT'}
                          </strong>
                          <span>LOCAL AI TOOL</span>
                        </div>

                        <form className="ai-tool-form" onSubmit={runAiTool}>
                          {aiView !== 'translator' && (
                            <label>
                              TASK
                              <div className="task-picker">
                                <button
                                  type="button"
                                  className="task-picker-trigger"
                                  aria-expanded={taskMenuOpen}
                                  onClick={() => setTaskMenuOpen((open) => !open)}
                                >
                                  <span>
                                    {aiView === 'code'
                                      ? (toolTask === 'review' ? 'Review code' : 'Explain code')
                                      : aiView === 'analyzer'
                                        ? ({ summarize: 'Summarize', explain: 'Explain', extract: 'Extract key points' }[toolTask] || 'Summarize')
                                        : ({ draft: 'Draft', improve: 'Improve writing' }[toolTask] || 'Draft')}
                                  </span>
                                  <ChevronDown size={17} />
                                </button>
                                {taskMenuOpen && (
                                  <div className="task-picker-menu">
                                    {(aiView === 'analyzer'
                                      ? [
                                          ['summarize', 'Summarize'],
                                          ['explain', 'Explain'],
                                          ['extract', 'Extract key points'],
                                        ]
                                      : aiView === 'code'
                                        ? [
                                            ['review', 'Review code'],
                                            ['explain', 'Explain code'],
                                          ]
                                        : [
                                            ['draft', 'Draft'],
                                            ['improve', 'Improve writing'],
                                          ]
                                    ).map(([value, label]) => (
                                      <button
                                        type="button"
                                        key={value}
                                        className={`task-picker-option ${toolTask === value ? 'selected' : ''}`}
                                        onClick={() => {
                                          setToolTask(value)
                                          setTaskMenuOpen(false)
                                        }}
                                      >
                                        <span>{label}</span>
                                        {toolTask === value && <Check size={16} />}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </label>
                          )}

                          {aiView === 'translator' && (
                            <label>
                              TARGET LANGUAGE
                              <input
                                value={toolLanguage}
                                onChange={(event) => setToolLanguage(event.target.value)}
                                placeholder="e.g. Hindi, English, Marathi"
                                minLength={2}
                                maxLength={60}
                                required
                              />
                            </label>
                          )}

                          <label>
                            {aiView === 'code' ? 'CODE OR QUESTION' : 'INPUT TEXT'}
                            {aiView === 'code' ? (
                              <div className="code-editor-shell">
                                <div className="code-editor-toolbar">
                                  <span>PYTHON EDITOR</span>
                                  <span>LOCAL WORKSPACE</span>
                                </div>
                                <Suspense fallback={<div className="scene-loading">LOADING PYTHON EDITOR...</div>}>
                                  <PythonCodeEditor
                                    value={toolInput}
                                    editable={!toolBusy}
                                    onChange={(value) => setToolInput(value.slice(0, 3000))}
                                  />
                                </Suspense>
                              </div>
                            ) : (
                              <textarea
                                value={toolInput}
                                onChange={(event) => setToolInput(event.target.value)}
                                placeholder={
                                  aiView === 'writing' ? 'Enter your draft or writing instructions...' :
                                  aiView === 'translator' ? 'Enter the text to translate...' :
                                  'Paste the text you want the AI to analyze...'
                                }
                                rows={8}
                                maxLength={3000}
                                required
                                disabled={toolBusy}
                              />
                            )}
                          </label>

                          <div className="ai-tool-actions">
                            <span>{toolInput.length}/3000 CHARACTERS</span>
                            <button type="submit" disabled={toolBusy || !toolInput.trim() || backend !== 'online' || (aiView === 'translator' && !toolLanguage.trim())}>
                              {toolBusy ? 'PROCESSING...' : 'RUN LOCAL AI'}
                            </button>
                          </div>
                        </form>

                        {toolError && <div className="ai-tool-error">{toolError}</div>}
                        {toolBusy && <div className="ai-tool-loading">LOCAL MODEL IS PROCESSING YOUR REQUEST...</div>}
                        {toolResult && (
                          <section className="ai-tool-result">
                            <div className="ai-result-heading">
                              <strong>RESULT</strong>
                              <button type="button" onClick={() => {
                                if (navigator.clipboard?.writeText) {
                                  navigator.clipboard.writeText(toolResult).catch(() => {
                                    setToolError('Clipboard access was unavailable.')
                                  })
                                } else {
                                  setToolError('Clipboard access is unavailable in this browser.')
                                }
                              }}>COPY RESULT</button>
                            </div>
                            <div className="ai-result-content">{toolResult}</div>
                          </section>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>
          ) : active === 'oss' ? (
            <section className="oss-studio">
              <div className="oss-studio-heading">
                <div>
                  <div className="workspace-kicker">WEDNESDAY / DEVELOPMENT ENVIRONMENT</div>
                  <h1>OSS CODE STUDIO</h1>
                  <p>Private VS Code workspace running locally.</p>
                </div>
                <div className="workspace-status"><span /> LOCAL SERVICE</div>
              </div>
              <Suspense fallback={<div className="scene-loading">LOADING CODE STUDIO...</div>}>
                <OSSStudio />
              </Suspense>
            </section>
          ) : active === 'scene' ? (
            <Suspense fallback={<div className="scene-loading">LOADING SCENE TRACKING...</div>}>
              <SceneTracking />
            </Suspense>
          ) : (
            <section className="workspace">
              <div className="workspace-kicker">WEDNESDAY / MODULE WORKSPACE</div>
              <div className="workspace-icon">{SelectedIcon && <SelectedIcon size={29} />}</div>
              <div className="workspace-status"><span /> MODULE SETUP REQUIRED</div>
              <h1>{selected?.name}</h1>
              <p>{selected?.description}</p>
              <div className="workspace-panel">
  <div className="panel-video-border" aria-hidden="true">
    <video autoPlay muted loop playsInline preload="none"
      onLoadedMetadata={e => { e.currentTarget.playbackRate = 0.5 }}>
      <source src="/wednesday-border.mp4" type="video/mp4" />
    </video>
  </div>

                <div className="panel-heading"><Terminal size={17} /> MODULE INFORMATION</div>
                <div className="panel-row"><span>Module ID</span><strong>{selected?.id}</strong></div>
                <div className="panel-row"><span>Interface</span><strong>READY</strong></div>
                <div className="panel-row"><span>Service connection</span><strong className="muted-value">NOT CONFIGURED</strong></div>
                <div className="panel-row"><span>Functionality</span><strong className="muted-value">PENDING IMPLEMENTATION</strong></div>
              </div>
              <div className="workspace-note">
                <CircleHelp size={17} />
                This workspace will be connected and tested independently.
              </div>
              <button className="secondary-button" onClick={() => go('home')}>
                <ChevronRight size={16} className="back-chevron" /> RETURN TO COMMAND CENTRE
              </button>
            </section>
          )}

          <footer className="footer">
            <span>WEDNESDAY © 2026</span>
            <span>PRIVATE AI ENVIRONMENT <i /> CRIMSON INTERFACE</span>
          </footer>
        </div>

        
      {accountSettingsOpen && (
        <div
          className="account-settings-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setAccountSettingsOpen(false)
            }
          }}
        >
          <section
            className="account-settings-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-settings-title"
          >
            <div className="account-settings-heading">
              <div>
                <span className="account-settings-kicker">
                  PROFILE & SECURITY
                </span>
                <h2 id="account-settings-title">Account settings</h2>
              </div>

              <button
                type="button"
                className="account-settings-close"
                onClick={() => setAccountSettingsOpen(false)}
                aria-label="Close account settings"
              >×</button>
            </div>

            <p className="account-settings-email">
              Signed in as {authStatus?.user?.email || '—'}
            </p>

            <form
              className="account-settings-form"
              onSubmit={handleAccountUpdate}
            >
              <label>
                Username
                <input
                  autoComplete="username"
                  value={accountUsername}
                  onChange={event =>
                    setAccountUsername(event.target.value)}
                  minLength={3}
                  maxLength={32}
                  required
                />
              </label>

              <label>
                Current password
                <input
                  type="password"
                  autoComplete="current-password"
                  value={accountCurrentPassword}
                  onChange={event =>
                    setAccountCurrentPassword(event.target.value)}
                  maxLength={128}
                  required
                />
              </label>

              <label>
                New password
                <span>(leave blank to keep current)</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={accountNewPassword}
                  onChange={event =>
                    setAccountNewPassword(event.target.value)}
                  minLength={12}
                  maxLength={128}
                />
              </label>

              <label>
                Confirm new password
                <input
                  type="password"
                  autoComplete="new-password"
                  value={accountConfirmPassword}
                  onChange={event =>
                    setAccountConfirmPassword(event.target.value)}
                  maxLength={128}
                />
              </label>

              {accountError && (
                <p className="account-settings-message error">
                  {accountError}
                </p>
              )}

              {accountNotice && (
                <p className="account-settings-message success">
                  {accountNotice}
                </p>
              )}

              <div className="account-settings-actions">
                <button
                  type="button"
                  className="account-settings-cancel"
                  onClick={() => setAccountSettingsOpen(false)}
                  disabled={accountBusy}
                >CANCEL</button>

                <button
                  type="submit"
                  className="account-settings-save"
                  disabled={accountBusy}
                >
                  {accountBusy ? 'SAVING…' : 'SAVE CHANGES'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

<div className="appearance-dock" ref={appearanceRef}>
          {appearanceOpen && (
            <section className="appearance-popover" aria-label="Appearance settings">
              <div className="appearance-heading">
                <div>
                  <strong>APPEARANCE</strong>
                  <span>PERSONALIZE WEDNESDAY</span>
                </div>
                <button
                  type="button"
                  className="appearance-close"
                  onClick={() => setAppearanceOpen(false)}
                  aria-label="Close appearance settings"
                >
                  <X size={17} />
                </button>
              </div>

              <div className="appearance-section-label">ACCENT COLOUR</div>
              <div className="accent-grid">
                {accentOptions.map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    className={`accent-choice ${themeAccent === option.value ? 'selected' : ''}`}
                    onClick={() => setThemeAccent(option.value)}
                    aria-label={`${option.name} accent colour`}
                    title={option.name}
                    style={{ '--swatch': option.value }}
                  >
                    {themeAccent === option.value && <Check size={15} />}
                  </button>
                ))}
              </div>

              <div className="appearance-section-label">INTERFACE STYLE</div>
              <div className="style-choice-list">
                {interfaceStyles.map((option) => (
                  <button
                    type="button"
                    key={option.value}
                    className={`style-choice ${themeStyle === option.value ? 'selected' : ''}`}
                    onClick={() => setThemeStyle(option.value)}
                  >
                    <span>{option.name}</span>
                    {themeStyle === option.value && <Check size={15} />}
                  </button>
                ))}
              </div>
            </section>
          )}

          <button
            type="button"
            className={`appearance-gear ${appearanceOpen ? 'active' : ''}`}
            onClick={() => setAppearanceOpen((open) => !open)}
            aria-label="Open appearance settings"
            aria-expanded={appearanceOpen}
          >
            <Settings size={21} />
          </button>
        </div>
      </section>
    </main>
  )
}

export default App
