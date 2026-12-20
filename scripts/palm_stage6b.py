from pathlib import Path
from datetime import datetime
import shutil

app = Path("frontend/src/App.jsx")
css = Path("frontend/src/App.css")

source = app.read_text()
styles = css.read_text()

old_jsx = '<div className="palm-camera-stage">'
new_jsx = '<div className={`palm-camera-stage ${palmImage ? "has-captured-image" : ""}`}>'

old_css = """.palm-camera-stage {
  position: relative; display: grid; place-items: center;
  width: 100%; min-height: 260px; overflow: hidden;
  border: 1px solid rgba(255,255,255,.09);
  border-radius: 8px; background: #09090c;
  aspect-ratio: 4 / 3;
}"""

new_css = """.palm-camera-stage {
  position: relative; display: grid; place-items: center;
  width: 100%; min-height: 260px; overflow: hidden;
  border: 1px solid rgba(255,255,255,.09);
  border-radius: 8px; background: #09090c;
  aspect-ratio: 4 / 3;
}

/* Captured results need natural height for all three image panels. */
.palm-camera-stage.has-captured-image {
  display: block;
  min-height: 0;
  height: auto;
  aspect-ratio: auto;
  overflow: visible;
}"""

if source.count(old_jsx) != 1:
    raise SystemExit("STOP: camera stage JSX did not match exactly once.")

if styles.count(old_css) != 1:
    raise SystemExit("STOP: camera stage CSS did not match exactly once.")

old_image_css = """.palm-image-results .palm-captured-image {
  width: 100%;
  max-height: 420px;
  object-fit: contain;
}"""

new_image_css = """.palm-image-results .palm-captured-image {
  display: block;
  width: 100%;
  height: auto;
  max-height: 420px;
  object-fit: contain;
}"""

if styles.count(old_image_css) != 1:
    raise SystemExit("STOP: image CSS did not match exactly once.")

stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
backup = Path(f"backups/palm-stage6b-{stamp}")
backup.mkdir(parents=True, exist_ok=False)

shutil.copy2(app, backup / "App.jsx")
shutil.copy2(css, backup / "App.css")

source = source.replace(old_jsx, new_jsx, 1)
styles = styles.replace(old_css, new_css, 1)
styles = styles.replace(old_image_css, new_image_css, 1)

app.write_text(source)
css.write_text(styles)

print("STAGE 6B PATCH APPLIED")
print("Backup:", backup)
