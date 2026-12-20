from pathlib import Path
import shutil, time

app = Path("frontend/src/App.jsx")
css = Path("frontend/src/App.css")
s = app.read_text()
c = css.read_text()

backup = Path("backups") / ("palm-stage5-" + time.strftime("%Y%m%d-%H%M%S"))
backup.mkdir(parents=True)
shutil.copy2(app, backup / "App.jsx")
shutil.copy2(css, backup / "App.css")

old = """        const pts = [0, 1, 2, 5, 9, 13, 17]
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
"""

new = """        const wrist = landmarks[0]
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
        const wristX = px(wrist)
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
"""

if s.count(old) != 1:
    raise SystemExit("STOP: expected palm crop block exactly once; no source changes made.")

s = s.replace(old, new, 1)

old_ui = """                    <div className="palm-image-results">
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
"""

new_ui = """                    <div className="palm-image-results">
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
                    </div>
"""

if s.count(old_ui) != 1:
    raise SystemExit("STOP: expected image preview block exactly once; no source changes made.")

s = s.replace(old_ui, new_ui, 1)

old_status = "        setPalmAnalysisStatus('CANDIDATE MAP READY')"
new_status = "        setPalmAnalysisStatus('PALM REGION MAP READY')"
if s.count(old_status) != 1:
    raise SystemExit("STOP: expected status exactly once; no source changes made.")
s = s.replace(old_status, new_status, 1)

old_note = "Experimental edge features only; not verified palm creases or scientific predictions. Processing stays in this browser."
new_note = "Approximate palm-region isolation and experimental image edges only. Not verified crease recognition or scientific predictions. Processing stays in this browser."
if s.count(old_note) != 1:
    raise SystemExit("STOP: expected privacy/status note exactly once; no source changes made.")
s = s.replace(old_note, new_note, 1)

app.write_text(s)
css.write_text(c)

print("STAGE 5 PATCH APPLIED")
print("Backup:", backup)
