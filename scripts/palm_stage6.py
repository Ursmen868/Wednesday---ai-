from pathlib import Path
from datetime import datetime
import shutil

app = Path("frontend/src/App.jsx")
css = Path("frontend/src/App.css")
source = app.read_text()
styles = css.read_text()

stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
backup = Path(f"backups/palm-stage6-{stamp}")
backup.mkdir(parents=True, exist_ok=False)
shutil.copy2(app, backup / "App.jsx")
shutil.copy2(css, backup / "App.css")

def replace_once(old, new, label):
    global source
    count = source.count(old)
    if count != 1:
        raise SystemExit(f"STOP: {label}: expected 1 match, found {count}")
    source = source.replace(old, new, 1)

replace_once(
    "  const [palmAnalysisImage, setPalmAnalysisImage] = useState('')",
    "  const [palmAnalysisImage, setPalmAnalysisImage] = useState('')\n"
    "  const [palmCropImage, setPalmCropImage] = useState('')",
    "crop state"
)

replace_once(
    """        const canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(w * scale))
        canvas.height = Math.max(1, Math.round(h * scale))
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        if (!ctx) throw new Error('Canvas processing unavailable.')

        ctx.drawImage(image, left, top, w, h, 0, 0, canvas.width, canvas.height)
""",
    """        const outputWidth = Math.max(1, Math.round(w * scale))
        const outputHeight = Math.max(1, Math.round(h * scale))

        // Preserve a raw crop preview before applying edge processing.
        const cropCanvas = document.createElement('canvas')
        cropCanvas.width = outputWidth
        cropCanvas.height = outputHeight
        const cropContext = cropCanvas.getContext('2d')
        if (!cropContext) throw new Error('Crop preview unavailable.')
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
""",
    "raw crop preview"
)

replace_once(
    """                        </div>
                      )}
                    </div>
""",
    """                        </div>
                      )}
                      {palmCropImage && (
                        <div>
                          <span>PALM CROP PREVIEW · RAW</span>
                          <img
                            className="palm-captured-image palm-analysis-image"
                            src={palmCropImage}
                            alt="Raw approximate palm crop before edge processing"
                          />
                        </div>
                      )}
                    </div>
""",
    "crop preview panel"
)

replace_once(
    """                        setPalmImage('')
                        setPalmAnalysisImage('')
                        setPalmAnalysisStatus('NOT PROCESSED')
""",
    """                        setPalmImage('')
                        setPalmCropImage('')
                        setPalmAnalysisImage('')
                        setPalmAnalysisStatus('NOT PROCESSED')
""",
    "retake reset"
)

app.write_text(source)
print("STAGE 6 PATCH APPLIED")
print("Backup:", backup)
