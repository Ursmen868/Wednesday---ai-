from pathlib import Path
from datetime import datetime
import shutil

app = Path("frontend/src/App.jsx")
source = app.read_text()

old = """          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 15, max: 20 }"""

new = """          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30, max: 30 }"""

if source.count(old) != 1:
    raise SystemExit("STOP: Camera constraints did not match exactly once.")

stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
backup = Path(f"backups/palm-camera-1080p-{stamp}")
backup.mkdir(parents=True)
shutil.copy2(app, backup / "App.jsx")

app.write_text(source.replace(old, new, 1))

print("1080p/30 FPS camera request applied.")
print("Backup:", backup)
