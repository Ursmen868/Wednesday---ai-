from pathlib import Path
from datetime import datetime
import shutil

app = Path("frontend/src/App.jsx")
source = app.read_text()

old = """        // Preserve a raw crop preview before applying edge processing.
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
"""

new = """        // Create an approximate palm mask from MediaPipe landmarks.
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
"""

replacements = [
    (old, new, "palm mask processing"),
    (
        "PALM CROP PREVIEW · RAW",
        "PALM REGION MASK · APPROXIMATE",
        "mask panel label"
    ),
    (
        "Raw approximate palm crop before edge processing",
        "Approximate palm region with background suppressed",
        "mask image description"
    ),
    (
        "setPalmAnalysisStatus('PALM REGION MAP READY')",
        "setPalmAnalysisStatus('PALM REGION MASK READY')",
        "analysis status"
    ),
]

for before, after, label in replacements:
    count = source.count(before)
    if count != 1:
        raise SystemExit(
            f"STOP: {label}: expected exactly 1 match, found {count}. "
            "No source changes made."
        )
    source = source.replace(before, after, 1)

stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
backup = Path(f"backups/palm-stage7-{stamp}")
backup.mkdir(parents=True, exist_ok=False)
shutil.copy2(app, backup / "App.jsx")

app.write_text(source)

print("STAGE 7 PATCH APPLIED")
print("Backup:", backup)
