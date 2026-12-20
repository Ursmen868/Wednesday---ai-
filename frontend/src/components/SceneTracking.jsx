import { useCallback, useEffect, useRef, useState } from 'react'
import './SceneTracking.css'
import SceneMap3D from './SceneMap3D.jsx'

const W = 80
const H = 50
const COUNT = 40

export default function SceneTracking() {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const streamRef = useRef(null)
  const previousRef = useRef(null)
  const frameRef = useRef(0)
  const lastUpdateRef = useRef(0)
  const humanRef = useRef(null)
  const detectionFrameRef = useRef(0)
  const lastDetectionRef = useRef(0)
  const detectionCanvasRef = useRef(null)
  const detectionRunRef = useRef(0)

  const [active, setActive] = useState(false)
  const [status, setStatus] = useState('CAMERA OFF')
  const [error, setError] = useState('')
  const [motion, setMotion] = useState(0)
  const [cells, setCells] = useState(Array(COUNT).fill(0))
  const [detectionStatus, setDetectionStatus] = useState('DETECTION OFF')
  const [detectionCount, setDetectionCount] = useState(0)
  const [detectedObjects, setDetectedObjects] = useState([])

  const stopCamera = useCallback(() => {
    detectionRunRef.current++
    cancelAnimationFrame(frameRef.current)
    cancelAnimationFrame(detectionFrameRef.current)
    streamRef.current?.getTracks().forEach(track => track.stop())
    streamRef.current = null

    if (videoRef.current) {
      videoRef.current.pause()
      videoRef.current.srcObject = null
    }

    previousRef.current = null
    setActive(false)
    setStatus('CAMERA OFF')
    setMotion(0)
    setCells(Array(COUNT).fill(0))
    setDetectionStatus('DETECTION OFF')
    setDetectionCount(0)
    setDetectedObjects([])
  }, [])

  const startCamera = async () => {
    setError('')

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access requires HTTPS or localhost.')
      }

      setStatus('REQUESTING CAMERA')

      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 640 },
          height: { ideal: 480 }
        },
        audio: false
      })

      streamRef.current = stream

      if (!videoRef.current) {
        throw new Error('Camera preview is unavailable.')
      }

      videoRef.current.srcObject = stream
      await videoRef.current.play()

      setActive(true)
      setStatus('LIVE CAMERA')
    } catch (err) {
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      setStatus('CAMERA ERROR')
      setError(err?.message || 'Unable to start camera.')
    }
  }


  const enableObjectDetection = async () => {
    if (!active || !videoRef.current) {
      setError('Start the camera before enabling object detection.')
      return
    }

    setError('')
    setDetectionStatus('LOADING HUMAN MODEL')
    const runToken = ++detectionRunRef.current

    try {
      if (!humanRef.current) {
        const module = await import('../../node_modules/@vladmandic/human/dist/human.esm.js')
        const Human = module.default

        const human = new Human({
          modelBasePath: '/models/human/',
          cacheModels: false,
          warmup: 'none',
          face: { enabled: false },
          body: { enabled: false },
          hand: { enabled: false },
          gesture: { enabled: false },
          segmentation: { enabled: false },
          object: {
            enabled: true,
            modelPath: 'centernet.json',
            minConfidence: 0.25,
            maxDetected: 10,
            skipFrames: 1,
            skipTime: 300
          }
        })

        await human.load()

        if (runToken !== detectionRunRef.current || !streamRef.current) return
        humanRef.current = human
      }

      if (runToken !== detectionRunRef.current || !streamRef.current) return

      setDetectionStatus('DETECTION ACTIVE')
      lastDetectionRef.current = 0

      const detectFrame = async (now) => {
        if (runToken !== detectionRunRef.current) return

        const video = videoRef.current
        const canvas = detectionCanvasRef.current
        const human = humanRef.current

        if (!streamRef.current || !video || !canvas || !human) return

        if (video.readyState >= 2 && now - lastDetectionRef.current >= 300) {
          lastDetectionRef.current = now

          try {
            const result = await human.detect(video)
            if (runToken !== detectionRunRef.current || !streamRef.current) return

            const width = video.videoWidth || W
            const height = video.videoHeight || H

            if (canvas.width !== width) canvas.width = width
            if (canvas.height !== height) canvas.height = height

            const ctx = canvas.getContext('2d')
            ctx.clearRect(0, 0, width, height)

            const objects = result?.objects || []
            const mapObjects = []

            ctx.lineWidth = Math.max(2, width / 320)
            ctx.strokeStyle = '#ff456b'
            ctx.fillStyle = '#ff456b'
            ctx.font = `${Math.max(14, width / 35)}px monospace`

            for (const object of objects) {
              const box = object.box
              if (!Array.isArray(box) || box.length < 4) continue

              const [x, y, boxWidth, boxHeight] = box
              ctx.strokeRect(x, y, boxWidth, boxHeight)

              const label = `${object.label || 'OBJECT'} ${Math.round((object.score || 0) * 100)}%`
              ctx.fillText(label, x, Math.max(18, y - 6))

              mapObjects.push({
                x: Math.max(0, Math.min(1, x / width)),
                y: Math.max(0, Math.min(1, y / height)),
                w: Math.max(0, Math.min(1, boxWidth / width)),
                h: Math.max(0, Math.min(1, boxHeight / height)),
                label: object.label || 'OBJECT',
                score: object.score || 0
              })
            }

            setDetectionCount(objects.length)
            setDetectedObjects(mapObjects)
          } catch (err) {
            if (runToken !== detectionRunRef.current) return
            cancelAnimationFrame(detectionFrameRef.current)
            setDetectionStatus('DETECTION ERROR')
            setError(`Object detection failed: ${err?.message || 'Unknown error'}`)
            return
          }
        }

        if (runToken === detectionRunRef.current) {
          detectionFrameRef.current = requestAnimationFrame(detectFrame)
        }
      }

      detectionFrameRef.current = requestAnimationFrame(detectFrame)

    } catch (err) {
      if (runToken !== detectionRunRef.current) return
      setDetectionStatus('MODEL LOAD FAILED')
      setError(`Human model could not load: ${err?.message || 'Check model files.'}`)
    }
  }

  useEffect(() => {
    if (!active) return

    const scan = (now) => {
      const video = videoRef.current
      const canvas = canvasRef.current
      const ctx = canvas?.getContext('2d', { willReadFrequently: true })

      if (video && ctx && video.readyState >= 2 && now - lastUpdateRef.current >= 200) {
        lastUpdateRef.current = now
        ctx.drawImage(video, 0, 0, W, H)

        try {
          const pixels = ctx.getImageData(0, 0, W, H).data
          const previous = previousRef.current

          if (previous) {
            const nextCells = []

            for (let cy = 0; cy < 5; cy++) {
              for (let cx = 0; cx < 8; cx++) {
                let difference = 0
                let samples = 0

                for (let y = cy * 10; y < cy * 10 + 10; y += 2) {
                  for (let x = cx * 10; x < cx * 10 + 10; x += 2) {
                    const i = (y * W + x) * 4
                    difference += Math.abs(pixels[i] - previous[i])
                    difference += Math.abs(pixels[i + 1] - previous[i + 1])
                    difference += Math.abs(pixels[i + 2] - previous[i + 2])
                    samples++
                  }
                }

                nextCells.push(Math.min(1, difference / (samples * 3 * 35)))
              }
            }

            setCells(nextCells)
            setMotion(Math.round(nextCells.reduce((a, b) => a + b, 0) / COUNT * 100))
          }

          previousRef.current = new Uint8ClampedArray(pixels)
        } catch {
          setError('Unable to analyse camera frames.')
        }
      }

      frameRef.current = requestAnimationFrame(scan)
    }

    frameRef.current = requestAnimationFrame(scan)
    return () => cancelAnimationFrame(frameRef.current)
  }, [active])

  useEffect(() => {
    const detectionRun = detectionRunRef
    const video = videoRef.current

    return () => {
      detectionRun.current++
      cancelAnimationFrame(frameRef.current)
      cancelAnimationFrame(detectionFrameRef.current)
      streamRef.current?.getTracks().forEach(track => track.stop())
      streamRef.current = null
      if (video) {
        video.pause()
        video.srcObject = null
      }
    }
  }, [])

  return (
    <main className="scene-v2">
      <div className="scene-v2-kicker">WEDNESDAY / LOCAL VISION SYSTEM</div>

      <header className="scene-v2-header">
        <div>
          <h1>Scene Tracking</h1>
          <p>Live visual movement analysis</p>
        </div>
        <div className={`scene-v2-status ${active ? 'is-active' : ''}`}>
          <span />
          {status}
        </div>
      </header>

      <section className="scene-v2-stats">
        <article className="scene-v2-stat scene-v2-stat-primary">
          <span>MOTION LEVEL</span>
          <strong>{motion}<small>%</small></strong>
          <div className="scene-v2-meter"><i style={{ width: `${motion}%` }} /></div>
        </article>
        <article className="scene-v2-stat">
          <span>CAMERA</span>
          <strong>{active ? 'ACTIVE' : 'OFFLINE'}</strong>
          <small>{active ? 'Live input detected' : 'Waiting for permission'}</small>
        </article>
        <article className="scene-v2-stat">
          <span>PROCESSING</span>
          <strong>LOCAL</strong>
          <small>Browser-side analysis</small>
        </article>
      </section>

      <section className="scene-v2-panel scene-v2-camera-panel">
        <div className="scene-v2-panel-heading">
          <div>
            <span className="scene-v2-eyebrow">01 / VISUAL INPUT</span>
            <h2>Live camera</h2>
          </div>
          <span className={`scene-v2-live ${active ? 'is-active' : ''}`}>
            <i /> {active ? 'LIVE' : 'STANDBY'}
          </span>
        </div>

        <div className="scene-v2-camera-frame">
          <video
            ref={videoRef}
            muted
            playsInline
            autoPlay
            className={active ? 'is-visible' : ''}
          />
          <canvas
            ref={detectionCanvasRef}
            className={detectionStatus === 'DETECTION ACTIVE' ? 'is-visible' : ''}
          />
          {!active && (
            <div className="scene-v2-camera-placeholder">
              <div className="scene-v2-camera-symbol">＋</div>
              <strong>CAMERA INACTIVE</strong>
              <span>Start the camera to begin local analysis</span>
            </div>
          )}
          {active && <div className="scene-v2-camera-corner">INPUT CONNECTED</div>}
        </div>

        <canvas ref={canvasRef} width={W} height={H} className="scene-v2-hidden-canvas" />

        <div className="scene-v2-actions">
          <button
            className="scene-v2-button scene-v2-button-primary"
            onClick={active ? stopCamera : startCamera}
          >
            {active ? 'STOP CAMERA' : 'START CAMERA'}
          </button>
          <button
            className="scene-v2-button scene-v2-button-secondary"
            onClick={enableObjectDetection}
            disabled={!active || detectionStatus === 'LOADING HUMAN MODEL' || detectionStatus === 'DETECTION ACTIVE'}
          >
            {detectionStatus === 'DETECTION ACTIVE'
              ? 'OBJECT DETECTION ACTIVE'
              : detectionStatus === 'LOADING HUMAN MODEL'
                ? 'LOADING HUMAN MODEL...'
                : 'ENABLE OBJECT DETECTION'}
          </button>
        </div>

        <div className="scene-v2-detection-status">
          <span>{detectionStatus}</span>
          <span>OBJECTS DETECTED: <strong>{detectionCount}</strong></span>
        </div>

        {error && <p className="scene-v2-error" role="alert">{error}</p>}
      </section>

      <section className="scene-v2-panel scene-v2-map-panel">
        <div className="scene-v2-panel-heading">
          <div>
            <span className="scene-v2-eyebrow">02 / SPATIAL VIEW</span>
            <h2>Detected object map</h2>
          </div>
          <strong className="scene-v2-heading-value">{detectedObjects.length} TRACKED</strong>
        </div>
        <div className="scene-v2-map-frame">
          <SceneMap3D objects={detectedObjects} />
        </div>
        <p className="scene-v2-note">
          Approximate object positions mapped from the current camera frame.
          Markers represent detections, not persistent identity tracking.
        </p>
      </section>

      <section className="scene-v2-panel scene-v2-heatmap-panel">
        <div className="scene-v2-panel-heading">
          <div>
            <span className="scene-v2-eyebrow">02 / MOTION ANALYSIS</span>
            <h2>Movement intensity</h2>
          </div>
          <strong className="scene-v2-heading-value">{motion}%</strong>
        </div>

        <div className="scene-v2-heatmap">
          {cells.map((value, index) => (
            <span
              key={index}
              style={{ opacity: 0.12 + value * 0.88 }}
              title={`Cell ${index + 1}: ${Math.round(value * 100)}% activity`}
            />
          ))}
        </div>
        <p className="scene-v2-note">
          Movement intensity across the camera frame. This heatmap represents visual movement, not temperature.
        </p>
      </section>

      <section className="scene-v2-panel scene-v2-privacy-panel">
        <div className="scene-v2-panel-heading">
          <div>
            <span className="scene-v2-eyebrow">03 / SYSTEM STATUS</span>
            <h2>Privacy and processing</h2>
          </div>
          <span className="scene-v2-local-tag">LOCAL</span>
        </div>
        <div className="scene-v2-privacy-grid">
          <div><strong>FRAME ANALYSIS</strong><span>Processed in this browser session</span></div>
          <div><strong>OBJECT DETECTION</strong><span>Optional local model, enabled on request</span></div>
          <div><strong>DATA HANDLING</strong><span>No camera recording or frame uploads</span></div>
        </div>
      </section>
    </main>
  )
}
