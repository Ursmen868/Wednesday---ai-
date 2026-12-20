from pathlib import Path
import shutil, time

app = Path("frontend/src/App.jsx")
css = Path("frontend/src/App.css")
s, c = app.read_text(), css.read_text()

backup = Path("backups") / ("palm-crease-" + time.strftime("%Y%m%d-%H%M%S"))
backup.mkdir(parents=True)
shutil.copy2(app, backup / "App.jsx")
shutil.copy2(css, backup / "App.css")

def sub(old, new, label):
    global s
    n = s.count(old)
    if n != 1:
        raise SystemExit(f"STOP: {label}: expected one match, found {n}")
    s = s.replace(old, new, 1)

sub(
"  const palmLastDetectRef = useRef(0)\n",
"  const palmLastDetectRef = useRef(0)\n"
"  const palmLastLandmarksRef = useRef(null)\n"
"  const [palmAnalysisImage, setPalmAnalysisImage] = useState('')\n"
"  const [palmAnalysisStatus, setPalmAnalysisStatus] = useState('NOT PROCESSED')\n",
"state"
)

sub(
"    const hands = result.landmarks || []\n",
"    const hands = result.landmarks || []\n"
"    palmLastLandmarksRef.current = hands[0] || null\n",
"landmark retention"
)

capture = """  function capturePalmImage() {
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
    setPalmImage(canvas.toDataURL('image/jpeg', 0.9))
    stopPalmCamera()
    setPalmCameraError('')
  }
"""

analysis = """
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
        const pts = [0, 1, 2, 5, 9, 13, 17]
          .map(i => landmarks[i]).filter(Boolean)
        if (pts.length < 5) throw new Error('Insufficient hand landmarks.')

        const xs = pts.map(p => p.x * image.naturalWidth)
        const ys = pts.map(p => p.y * image.naturalHeight)
        const minX = Math.min(...xs), maxX = Math.max(...xs)
        const minY = Math.min(...ys), maxY = Math.max(...ys)
        const padX = (maxX - minX) * 0.3
        const padY = (maxY - minY) * 0.3
        const left = Math.max(0, minX - padX)
        const top = Math.max(0, minY - padY)
        const w = Math.max(1, Math.min(image.naturalWidth, maxX + padX) - left)
        const h = Math.max(1, Math.min(image.naturalHeight, maxY + padY) - top)
        const scale = Math.min(1, 480 / Math.max(w, h))

        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(w * scale))
        canvas.height = Math.max(1, Math.round(h * scale))
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Canvas processing unavailable.')

        ctx.drawImage(image, left, top, w, h, 0, 0, canvas.width, canvas.height)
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

        const out = ctx.createImageData(width, height)
        for (let i = 0; i < edge.length; i++) {
          const v = edge[i] >= threshold ? Math.min(255, edge[i] * .8) : 5
          const p = i * 4
          out.data[p] = out.data[p+1] = out.data[p+2] = v
          out.data[p+3] = 255
        }
        ctx.putImageData(out, 0, 0)
        setPalmAnalysisImage(canvas.toDataURL('image/png'))
        setPalmAnalysisStatus('CANDIDATE MAP READY')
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

"""

sub(capture, capture + analysis, "capture function")

sub(
"""                  {palmImage ? (
                    <img className="palm-captured-image" src={palmImage} alt="Captured palm preview" />
                  ) : (
""",
"""                  {palmImage ? (
                    <div className="palm-image-results">
                      <div>
                        <span>ORIGINAL PALM</span>
                        <img className="palm-captured-image" src={palmImage} alt="Captured palm preview" />
                      </div>
                      {palmAnalysisImage && (
                        <div>
                          <span>CREASE EDGE CANDIDATES</span>
                          <img className="palm-captured-image palm-analysis-image" src={palmAnalysisImage} alt="Experimental edge enhancement" />
                        </div>
                      )}
                    </div>
                  ) : (
""",
"image preview"
)

sub(
"""                  {palmImage && (
                    <button className="primary-button" onClick={() => {
                      setPalmImage('')
                      setPalmCameraError('')
                    }}>
                      <RotateCcw size={16} /> RETAKE IMAGE
                    </button>
                  )}
""",
"""                  {palmImage && (
                    <>
                      {!palmAnalysisImage && (
                        <button className="primary-button" onClick={analyzePalmImage}>
                          <Activity size={16} /> PROCESS PALM IMAGE
                        </button>
                      )}
                      <button className="secondary-button" onClick={() => {
                        setPalmImage('')
                        setPalmAnalysisImage('')
                        setPalmAnalysisStatus('NOT PROCESSED')
                        palmLastLandmarksRef.current = null
                        setPalmCameraError('')
                      }}>
                        <RotateCcw size={16} /> RETAKE IMAGE
                      </button>
                    </>
                  )}
""",
"buttons"
)

sub(
"""                <strong>LOCAL HAND DETECTION</strong>
                <span>{palmDetectionStatus} · {palmHandCount} HAND{palmHandCount === 1 ? '' : 'S'}</span>
                <span>MediaPipe runs locally in this browser. Hand landmarks are not palm-line analysis.</span>
""",
"""                <strong>LOCAL PALM IMAGE PROCESSING</strong>
                <span>{palmDetectionStatus} · {palmHandCount} HAND{palmHandCount === 1 ? '' : 'S'}</span>
                <span>IMAGE ANALYSIS: {palmAnalysisStatus}</span>
                <span>Experimental edge features only; not verified palm creases or scientific predictions. Processing stays in this browser.</span>
""",
"status"
)

c += """

/* Palmistry - experimental local edge preview */
.palm-image-results {
  display: grid;
  grid-template-columns: 1fr;
  gap: 12px;
  width: 100%;
  min-width: 0;
}
.palm-image-results > div {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.palm-image-results > div > span {
  color: var(--red-bright);
  font: 10px var(--mono);
  letter-spacing: .7px;
}
.palm-image-results .palm-captured-image {
  width: 100%;
  max-height: 420px;
  object-fit: contain;
}
.palm-analysis-image {
  background: #08090b;
  border: 1px solid rgba(255,255,255,.12);
  border-radius: 6px;
}
"""

app.write_text(s)
css.write_text(c)
print("PATCH APPLIED")
print("Backup:", backup)
