from pathlib import Path
from datetime import datetime
import shutil
import json

p = Path("src/VoiceBooks.jsx")
s = p.read_text()

old = '''                ["Defensive Security", "Secure development", "Learn defensive security practices"]
              ].map(([category, subtitle, description]) => ('''

new = '''                ["Defensive Security", "Secure development", "Learn defensive security practices"],
                ["Arts & Humanities", "Arts and humanities", "Philosophy, art, culture and human thought"],
                ["Science", "Natural sciences", "Physics, chemistry, biology and astronomy"],
                ["Commerce & Business", "Commerce and business", "Accounting, economics, finance and management"],
                ["Mathematics", "Mathematical sciences", "Algebra, calculus, statistics and more"],
                ["Geography & Earth Science", "Earth and geography", "Physical geography, climate and Earth systems"],
                ["Psychology & Human Biology", "Mind and human body", "Psychology, anatomy and physiology"],
                ["History & Folklore", "History and folklore", "World history, mythology and cultural traditions"],
                ["Social Sciences & Politics", "Society and politics", "Sociology, government and political science"],
                ["Languages & Literature", "Languages and literature", "Literary classics, language and writing"]
              ].map(([category, subtitle, description]) => ('''

anchor = "\n]\n\nexport default function VoiceBooks"

if s.count(old) != 1:
    raise SystemExit("STOP: category block mismatch; file unchanged.")
if s.count(anchor) != 1:
    raise SystemExit("STOP: catalogue ending mismatch; file unchanged.")

resources = [
("OpenStax — College Textbook Catalogue","OpenStax","Science","Textbook catalogue","Free college textbooks across science, mathematics, business and social sciences.","Licences vary by title","https://openstax.org/subjects"),
("OpenStax — Anatomy and Physiology 2e","OpenStax","Psychology & Human Biology","Online textbook","Human anatomy, body systems and physiology.","See book page for licence","https://openstax.org/details/books/anatomy-and-physiology-2e"),
("OpenStax — Biology 2e","OpenStax","Science","Online textbook","Cells, genetics, evolution, ecology and organismal biology.","See book page for licence","https://openstax.org/details/books/biology-2e"),
("OpenStax — Chemistry 2e","OpenStax","Science","Online textbook","Atoms, bonding, reactions and quantitative chemistry.","See book page for licence","https://openstax.org/details/books/chemistry-2e"),
("OpenStax — Astronomy 2e","OpenStax","Science","Online textbook","The solar system, stars, galaxies and cosmology.","See book page for licence","https://openstax.org/details/books/astronomy-2e"),
("OpenStax — Psychology 2e","OpenStax","Psychology & Human Biology","Online textbook","Behaviour, cognition, learning, memory and psychological research.","See book page for licence","https://openstax.org/details/books/psychology-2e"),
("OpenStax — Sociology","OpenStax","Social Sciences & Politics","Textbook collection","Culture, socialisation, institutions and social change.","Licences vary by title","https://openstax.org/subjects/social-sciences"),
("OpenStax — Business","OpenStax","Commerce & Business","Textbook collection","Economics, accounting, finance, management and business.","Licences vary by title","https://openstax.org/subjects/business"),
("OpenStax — Mathematics","OpenStax","Mathematics","Textbook collection","Algebra, precalculus, calculus and statistics.","Licences vary by title","https://openstax.org/subjects/math"),
("MIT OpenCourseWare — Mathematics","MIT","Mathematics","University course materials","Calculus, linear algebra, differential equations and probability.","Licence varies by course","https://ocw.mit.edu/search/?d=Mathematics"),
("MIT OpenCourseWare — Science","MIT","Science","University course materials","University physics, chemistry and biology courses.","Licence varies by course","https://ocw.mit.edu/search/?d=Science"),
("MIT OpenCourseWare — Humanities","MIT","Arts & Humanities","University course materials","Philosophy, literature, history, languages and arts.","Licence varies by course","https://ocw.mit.edu/search/?d=Humanities"),
("MIT OpenCourseWare — Business","MIT","Commerce & Business","University course materials","Economics, finance, management and entrepreneurship.","Licence varies by course","https://ocw.mit.edu/search/?d=Business"),
("LibreTexts — Biology","LibreTexts","Science","Open textbook library","Biology learning materials from introductory to advanced topics.","Licence varies by resource","https://bio.libretexts.org/"),
("LibreTexts — Chemistry","LibreTexts","Science","Open textbook library","General, organic and physical chemistry resources.","Licence varies by resource","https://chem.libretexts.org/"),
("LibreTexts — Mathematics","LibreTexts","Mathematics","Open textbook library","Algebra, calculus, statistics and applied mathematics.","Licence varies by resource","https://math.libretexts.org/"),
("LibreTexts — Humanities","LibreTexts","Arts & Humanities","Open textbook library","Humanities and cultural studies resources.","Licence varies by resource","https://human.libretexts.org/"),
("LibreTexts — Geography and Earth Science","LibreTexts","Geography & Earth Science","Open textbook library","Earth systems, climate, landforms and physical geography.","Licence varies by resource","https://geo.libretexts.org/"),
("Project Gutenberg — History","Project Gutenberg","History & Folklore","Public-domain ebook catalogue","Historical texts and primary sources; consider their historical context.","Check item and local copyright rules","https://www.gutenberg.org/ebooks/categories"),
("Project Gutenberg — Mythology","Project Gutenberg","History & Folklore","Public-domain ebook catalogue","Mythology, legends and cultural traditions as historical literature.","Check item and local copyright rules","https://www.gutenberg.org/ebooks/subjects/search/?query=mythology"),
("Project Gutenberg — Philosophy","Project Gutenberg","Arts & Humanities","Public-domain ebook catalogue","Philosophy, ethics, logic and history of ideas.","Check item and local copyright rules","https://www.gutenberg.org/ebooks/subjects/search/?query=philosophy"),
("Project Gutenberg — Literature","Project Gutenberg","Languages & Literature","Public-domain ebook catalogue","Public-domain novels, poetry, drama and essays.","Check item and local copyright rules","https://www.gutenberg.org/ebooks/categories"),
("Project Gutenberg — Language","Project Gutenberg","Languages & Literature","Public-domain ebook catalogue","Language, grammar, rhetoric and literary study.","Check item and local copyright rules","https://www.gutenberg.org/ebooks/subjects/search/?query=language"),
("OpenStax — Social Sciences","OpenStax","Social Sciences & Politics","Textbook collection","Political science, government, sociology and social sciences.","Licences vary by title","https://openstax.org/subjects/social-sciences"),
]

backup = p.with_name(p.name + ".bak-" + datetime.now().strftime("%Y%m%d-%H%M%S"))
shutil.copy2(p, backup)

entries = []
for title, author, category, fmt, desc, licence, url in resources:
    obj = {
        "title": title,
        "author": author,
        "category": category,
        "format": fmt,
        "description": desc,
        "licence": licence,
        "url": url
    }
    entries.append("  " + json.dumps(obj, ensure_ascii=False))

s = s.replace(old, new, 1)
s = s.replace(anchor, ",\n" + ",\n".join(entries) + anchor, 1)
p.write_text(s)

print("SUCCESS:", len(resources), "new resources added.")
print("Total catalogue entries:", s.count('"title":'))
print("Backup:", backup)
