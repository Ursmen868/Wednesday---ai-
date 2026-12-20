import { useCallback, useEffect, useRef, useState } from 'react'
import { BookOpen, Upload, Play, Pause, Square, ChevronLeft, ChevronRight, Sparkles, Trash2, FileText, Volume2, RefreshCw, Search, Download, Bookmark } from 'lucide-react'
import './VoiceBooks.css'

function shuffleIds(ids) {
  const shuffled = [...ids]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  return shuffled
}

function splitForSpeech(text, max = 240) {
  const sentences = text.replace(/\s+/g, ' ').match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text]
  const chunks = []
  let current = ''
  for (const sentence of sentences) {
    const part = sentence.trim()
    if (!part) continue
    if ((current + ' ' + part).trim().length <= max) {
      current = (current + ' ' + part).trim()
    } else {
      if (current) chunks.push(current)
      if (part.length <= max) current = part
      else {
        for (let i = 0; i < part.length; i += max) chunks.push(part.slice(i, i + max))
        current = ''
      }
    }
  }
  if (current) chunks.push(current)
  return chunks
}

const OPEN_TECH_RESOURCES = [
  {
    title: "Think Python — Third Edition",
    author: "Allen B. Downey",
    category: "Python",
    format: "Online book",
    description: "A beginner-friendly introduction to programming, problem solving, functions, data structures, and object-oriented programming.",
    licence: "CC BY-NC-SA 4.0",
    url: "https://greenteapress.com/wp/think-python-3rd-edition/",
  },
  {
    title: "Think Python — Second Edition",
    author: "Allen B. Downey",
    category: "Python",
    format: "PDF · Downloadable",
    description: "A practical introduction to programming and computational thinking using Python.",
    licence: "CC BY-NC 3.0",
    url: "https://greenteapress.com/wp/think-python-2e/",
    downloadId: "think-python-2e",
  },
  {
    title: "The Python Tutorial",
    author: "Python Software Foundation",
    category: "Python",
    format: "Official documentation",
    description: "Learn Python syntax, data structures, modules, errors, classes, and the standard library.",
    licence: "PSF documentation licence",
    url: "https://docs.python.org/3/tutorial/",
  },
  {
    title: "Python Documentation — Version 3.15",
    author: "Python Software Foundation",
    category: "Python",
    format: "EPUB · Downloadable",
    description: "The complete official Python documentation, including the language reference, standard library, tutorials, and setup guides.",
    licence: "PSF License Version 2",
    url: "https://docs.python.org/3/download.html",
    downloadId: "python-docs-3.15",
  },
  {
    title: "Eloquent JavaScript — Fourth Edition",
    author: "Marijn Haverbeke",
    category: "JavaScript",
    format: "Online book",
    description: "A structured guide to JavaScript, programming fundamentals, browser development, and Node.js.",
    licence: "CC BY-NC; code may be used under MIT",
    url: "https://eloquentjavascript.net/",
  },
  {
    title: "Pro Git — Second Edition",
    author: "Scott Chacon and Ben Straub",
    category: "Git & Tools",
    format: "PDF · Downloadable",
    description: "Learn version control, repositories, branches, collaboration, and practical Git workflows.",
    licence: "CC BY-NC-SA 3.0",
    url: "https://git-scm.com/book/en/v2",
    downloadId: "pro-git-2e",
  },
  {
    title: "OWASP Cheat Sheet Series",
    author: "OWASP Foundation",
    category: "Defensive Security",
    format: "Online security guides",
    description: "Practical guidance for secure application development, authentication, input handling, and protecting data.",
    licence: "CC BY-SA 4.0",
    url: "https://cheatsheetseries.owasp.org/",
  },
  {"title": "Automate the Boring Stuff with Python", "author": "Al Sweigart", "category": "Python", "format": "Online book", "description": "Practical Python programming, automation, files, spreadsheets, and everyday coding tasks.", "licence": "CC BY-NC-SA 4.0 · Online access", "url": "https://automatetheboringstuff.com/"},
  {"title": "MDN JavaScript Guide", "author": "MDN Contributors", "category": "JavaScript", "format": "Official documentation", "description": "JavaScript fundamentals, functions, objects, classes, promises, and advanced language features.", "licence": "MDN content licensing · Online access", "url": "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"},
  {"title": "Git Documentation", "author": "Git Project", "category": "Git & Tools", "format": "Official documentation", "description": "Learn Git concepts, commands, branching, repositories, and version control workflows.", "licence": "Official project documentation", "url": "https://git-scm.com/doc"},
  {"title": "Linux Journey", "author": "Linux Journey", "category": "Linux", "format": "Online learning course", "description": "Learn Linux fundamentals, command line usage, permissions, processes, and system administration.", "licence": "Online learning resource", "url": "https://linuxjourney.com/"},
  {"title": "OWASP Web Security Testing Guide", "author": "OWASP Foundation", "category": "Defensive Security", "format": "Online security guide", "description": "Learn authorized web application security testing concepts and defensive assessment practices.", "licence": "CC BY-SA 4.0", "url": "https://owasp.org/www-project-web-security-testing-guide/stable/"},
  {"title": "OpenStax — College Textbook Catalogue", "author": "OpenStax", "category": "Science", "format": "Textbook catalogue", "description": "Free college textbooks across science, mathematics, business and social sciences.", "licence": "Licences vary by title", "url": "https://openstax.org/subjects"},
  {"title": "OpenStax — Anatomy and Physiology 2e", "author": "OpenStax", "category": "Psychology & Human Biology", "format": "Online textbook", "description": "Human anatomy, body systems and physiology.", "licence": "See book page for licence", "url": "https://openstax.org/details/books/anatomy-and-physiology-2e"},
  {"title": "OpenStax — Biology 2e", "author": "OpenStax", "category": "Science", "format": "Online textbook", "description": "Cells, genetics, evolution, ecology and organismal biology.", "licence": "See book page for licence", "url": "https://openstax.org/details/books/biology-2e"},
  {"title": "OpenStax — Chemistry 2e", "author": "OpenStax", "category": "Science", "format": "Online textbook", "description": "Atoms, bonding, reactions and quantitative chemistry.", "licence": "See book page for licence", "url": "https://openstax.org/details/books/chemistry-2e"},
  {"title": "OpenStax — Astronomy 2e", "author": "OpenStax", "category": "Science", "format": "Online textbook", "description": "The solar system, stars, galaxies and cosmology.", "licence": "See book page for licence", "url": "https://openstax.org/details/books/astronomy-2e"},
  {"title": "OpenStax — Psychology 2e", "author": "OpenStax", "category": "Psychology & Human Biology", "format": "Online textbook", "description": "Behaviour, cognition, learning, memory and psychological research.", "licence": "See book page for licence", "url": "https://openstax.org/details/books/psychology-2e"},
  {"title": "OpenStax — Sociology", "author": "OpenStax", "category": "Social Sciences & Politics", "format": "Textbook collection", "description": "Culture, socialisation, institutions and social change.", "licence": "Licences vary by title", "url": "https://openstax.org/subjects/social-sciences"},
  {"title": "OpenStax — Business", "author": "OpenStax", "category": "Commerce & Business", "format": "Textbook collection", "description": "Economics, accounting, finance, management and business.", "licence": "Licences vary by title", "url": "https://openstax.org/subjects/business"},
  {"title": "OpenStax — Mathematics", "author": "OpenStax", "category": "Mathematics", "format": "Textbook collection", "description": "Algebra, precalculus, calculus and statistics.", "licence": "Licences vary by title", "url": "https://openstax.org/subjects/math"},
  {"title": "MIT OpenCourseWare — Mathematics", "author": "MIT", "category": "Mathematics", "format": "University course materials", "description": "Calculus, linear algebra, differential equations and probability.", "licence": "Licence varies by course", "url": "https://ocw.mit.edu/search/?d=Mathematics"},
  {"title": "MIT OpenCourseWare — Science", "author": "MIT", "category": "Science", "format": "University course materials", "description": "University physics, chemistry and biology courses.", "licence": "Licence varies by course", "url": "https://ocw.mit.edu/search/?d=Science"},
  {"title": "MIT OpenCourseWare — Humanities", "author": "MIT", "category": "Arts & Humanities", "format": "University course materials", "description": "Philosophy, literature, history, languages and arts.", "licence": "Licence varies by course", "url": "https://ocw.mit.edu/search/?d=Humanities"},
  {"title": "MIT OpenCourseWare — Business", "author": "MIT", "category": "Commerce & Business", "format": "University course materials", "description": "Economics, finance, management and entrepreneurship.", "licence": "Licence varies by course", "url": "https://ocw.mit.edu/search/?d=Business"},
  {"title": "LibreTexts — Biology", "author": "LibreTexts", "category": "Science", "format": "Open textbook library", "description": "Biology learning materials from introductory to advanced topics.", "licence": "Licence varies by resource", "url": "https://bio.libretexts.org/"},
  {"title": "LibreTexts — Chemistry", "author": "LibreTexts", "category": "Science", "format": "Open textbook library", "description": "General, organic and physical chemistry resources.", "licence": "Licence varies by resource", "url": "https://chem.libretexts.org/"},
  {"title": "LibreTexts — Mathematics", "author": "LibreTexts", "category": "Mathematics", "format": "Open textbook library", "description": "Algebra, calculus, statistics and applied mathematics.", "licence": "Licence varies by resource", "url": "https://math.libretexts.org/"},
  {"title": "LibreTexts — Humanities", "author": "LibreTexts", "category": "Arts & Humanities", "format": "Open textbook library", "description": "Humanities and cultural studies resources.", "licence": "Licence varies by resource", "url": "https://human.libretexts.org/"},
  {"title": "LibreTexts — Geography and Earth Science", "author": "LibreTexts", "category": "Geography & Earth Science", "format": "Open textbook library", "description": "Earth systems, climate, landforms and physical geography.", "licence": "Licence varies by resource", "url": "https://geo.libretexts.org/"},
  {"title": "Project Gutenberg — History", "author": "Project Gutenberg", "category": "History & Folklore", "format": "Public-domain ebook catalogue", "description": "Historical texts and primary sources; consider their historical context.", "licence": "Check item and local copyright rules", "url": "https://www.gutenberg.org/ebooks/categories"},
  {"title": "Project Gutenberg — Mythology", "author": "Project Gutenberg", "category": "History & Folklore", "format": "Public-domain ebook catalogue", "description": "Mythology, legends and cultural traditions as historical literature.", "licence": "Check item and local copyright rules", "url": "https://www.gutenberg.org/ebooks/subjects/search/?query=mythology"},
  {"title": "Project Gutenberg — Philosophy", "author": "Project Gutenberg", "category": "Arts & Humanities", "format": "Public-domain ebook catalogue", "description": "Philosophy, ethics, logic and history of ideas.", "licence": "Check item and local copyright rules", "url": "https://www.gutenberg.org/ebooks/subjects/search/?query=philosophy"},
  {"title": "Project Gutenberg — Literature", "author": "Project Gutenberg", "category": "Languages & Literature", "format": "Public-domain ebook catalogue", "description": "Public-domain novels, poetry, drama and essays.", "licence": "Check item and local copyright rules", "url": "https://www.gutenberg.org/ebooks/categories"},
  {"title": "Project Gutenberg — Language", "author": "Project Gutenberg", "category": "Languages & Literature", "format": "Public-domain ebook catalogue", "description": "Language, grammar, rhetoric and literary study.", "licence": "Check item and local copyright rules", "url": "https://www.gutenberg.org/ebooks/subjects/search/?query=language"},
  {"title": "OpenStax — Social Sciences", "author": "OpenStax", "category": "Social Sciences & Politics", "format": "Textbook collection", "description": "Political science, government, sociology and social sciences.", "licence": "Licences vary by title", "url": "https://openstax.org/subjects/social-sciences"},
  {
    title: 'Calculus Made Easy',
    author: 'Silvanus P. Thompson',
    category: 'Mathematics',
    format: "EPUB · Downloadable",
    description: 'A historical introductory guide to differential and integral calculus. Check modern notation and conventions as you study.',
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/33283",
    downloadId: "calculus-made-easy",
  },
  {
    title: 'A First Book in Algebra',
    author: 'Wallace C. Boyden',
    category: 'Mathematics',
    format: "PDF · Downloadable",
    description: 'A historical introductory algebra textbook with foundational explanations and exercises.',
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/13309",
    downloadId: "first-book-algebra",
  },
  {
    title: 'The First Six Books of the Elements of Euclid',
    author: 'Euclid and John Casey',
    category: 'Mathematics',
    format: "EPUB · Downloadable",
    description: 'Classical geometry covering the first six books of Euclid, with propositions and proofs.',
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/21076",
    downloadId: "elements-euclid",
  },
  {
    title: 'On the Origin of Species',
    author: 'Charles Darwin',
    category: 'Science',
    format: "TXT · Downloadable",
    description: "Darwin's landmark historical work on evolution and natural selection; pair it with modern biology textbooks.",
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/1228",
    downloadId: "origin-of-species",
  },
  {
    title: 'The Wealth of Nations',
    author: 'Adam Smith',
    category: 'Commerce & Business',
    format: "TXT · Downloadable",
    description: "Adam Smith's influential historical work on economics, markets, labour and national wealth.",
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/3300",
    downloadId: "wealth-of-nations",
  },
  {
    title: 'India Through the Ages',
    author: 'Flora Annie Webster Steel',
    category: 'History & Folklore',
    format: "TXT · Downloadable",
    description: 'An older account of Indian history. Read critically and compare its colonial-era perspective with modern scholarship.',
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/39848",
    downloadId: "india-through-ages",
  },
  {
    title: 'A Forgotten Empire (Vijayanagar)',
    author: 'Robert Sewell',
    category: 'History & Folklore',
    format: "TXT · Downloadable",
    description: 'A historical account of the Vijayanagar Empire, drawing on translated historical narratives.',
    licence: "Public domain in the USA; check local copyright rules",
    url: "https://www.gutenberg.org/ebooks/3310",
    downloadId: "forgotten-empire",
  },

]

export default function VoiceBooks({ apiFetch }) {
  const [books, setBooks] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [section, setSection] = useState(null)
  const [explanation, setExplanation] = useState('')
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [explaining, setExplaining] = useState(false)
  const [generatingFlashcards, setGeneratingFlashcards] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [voiceState, setVoiceState] = useState('VOICE READY')
  const [activeTab, setActiveTab] = useState('library')
  const [discoverQuery, setDiscoverQuery] = useState('')
  const [discoverBooks, setDiscoverBooks] = useState([])
  const [discoverPage, setDiscoverPage] = useState(1)
  const [discoverLoading, setDiscoverLoading] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const [discoverNotice, setDiscoverNotice] = useState('')
  const [openTechCategory, setOpenTechCategory] = useState('All')
  const [openTechDownloadingId, setOpenTechDownloadingId] = useState(null)
  const [learningStatusFilter, setLearningStatusFilter] = useState('All')
  const [learningProgress, setLearningProgress] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hellbot-learning-progress') || '{}')
    } catch {
      return {}
    }
  })
  const [libraryQuery, setLibraryQuery] = useState('')
  const [libraryFormat, setLibraryFormat] = useState('all')
  const [librarySort, setLibrarySort] = useState('recent')
  const [readerSettings, setReaderSettings] = useState(() => {
    try {
      return {
        fontSize: 14,
        theme: 'dark',
        lineSpacing: 'normal',
        width: 'comfortable',
        ...JSON.parse(localStorage.getItem('hellbot-reader-settings') || '{}')
      }
    } catch {
      return { fontSize: 14, theme: 'dark', lineSpacing: 'normal', width: 'comfortable' }
    }
  })
  const updateReaderSettings = (key, value) => {
    setReaderSettings(previous => {
      const next = { ...previous, [key]: value }
      localStorage.setItem('hellbot-reader-settings', JSON.stringify(next))
      return next
    })
  }
  const updateLearningProgress = (resource, patch) => {
    setLearningProgress(previous => {
      const current = previous[resource.title] || { status: 'Not started', percent: 0 }
      const next = {
        ...previous,
        [resource.title]: { ...current, ...patch, updatedAt: new Date().toISOString() }
      }
      localStorage.setItem('hellbot-learning-progress', JSON.stringify(next))
      return next
    })
  }
  const [learningNotes, setLearningNotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hellbot-learning-notes') || '{}')
    } catch {
      return {}
    }
  })
  const [activeNoteResource, setActiveNoteResource] = useState('')
  const [noteTitle, setNoteTitle] = useState('')
  const [noteContent, setNoteContent] = useState('')
  const [noteCode, setNoteCode] = useState('')
  const [noteEditingId, setNoteEditingId] = useState(null)
  const [noteSearch, setNoteSearch] = useState('')
  const [examQuestionCount, setExamQuestionCount] = useState(5)
  const [examDurationMinutes, setExamDurationMinutes] = useState(10)
  const [examTimeLeft, setExamTimeLeft] = useState(null)
  const [examTimedOut, setExamTimedOut] = useState(false)
  const [examSource, setExamSource] = useState(null)
  const [pendingExamSource, setPendingExamSource] = useState(null)

  const [examQuestions, setExamQuestions] = useState([])
  const [examAnswers, setExamAnswers] = useState({})
  const [examSubmitted, setExamSubmitted] = useState(false)
  const [examLoading, setExamLoading] = useState(false)
  const [examHistory, setExamHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('hellbot-exam-history') || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [revisionClockNow, setRevisionClockNow] = useState(
    () => new Date().getTime()
  )

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRevisionClockNow(new Date().getTime())
    }, 60000)
    return () => window.clearInterval(timer)
  }, [])

  const [revisionRatings, setRevisionRatings] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hellbot-revision-ratings') || '{}')
    } catch {
      return {}
    }
  })
  const [revisionBookFilter, setRevisionBookFilter] = useState('All')
  const [revisionMode, setRevisionMode] = useState('All')
  const [revisionIndex, setRevisionIndex] = useState(0)
  const [revisionRevealed, setRevisionRevealed] = useState(false)
  const [revisionOrder, setRevisionOrder] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hellbot-revision-session-order') || '[]')
    } catch {
      return []
    }
  })
  const [sessionReviewed, setSessionReviewed] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('hellbot-revision-session-reviewed') || '[]')
    } catch {
      return []
    }
  })
  const [revisionHistory, setRevisionHistory] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('hellbot-revision-history') || '[]')
      return Array.isArray(saved) ? saved : []
    } catch {
      return []
    }
  })

  const [revisionSchedule, setRevisionSchedule] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('hellbot-revision-schedule') || '{}')
      return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
    } catch {
      return {}
    }
  })
  const [revisionDailyTarget, setRevisionDailyTarget] = useState(() => {
    try {
      const value = Number(localStorage.getItem('hellbot-revision-daily-target') || 20)
      return Number.isFinite(value) ? Math.max(5, Math.min(100, value)) : 20
    } catch {
      return 20
    }
  })


  const startRevisionSession = (shuffle = false) => {
    const ids = filteredRevisionCards.map(card => card.cardId)
    const nextOrder = shuffle ? shuffleIds(ids) : []
    setRevisionOrder(nextOrder)
    setSessionReviewed([])
    localStorage.setItem('hellbot-revision-session-order', JSON.stringify(nextOrder))
    localStorage.setItem('hellbot-revision-session-reviewed', '[]')
    setRevisionIndex(0)
    setRevisionRevealed(false)
  }

  const startSmartRevisionSession = () => {
    const priority = { practice: 0, unrated: 1, known: 2 }
    const ordered = [...filteredRevisionCards].sort((a, b) => {
      const aRating = revisionRatings[a.cardId] || 'unrated'
      const bRating = revisionRatings[b.cardId] || 'unrated'
      return priority[aRating] - priority[bRating]
    })
    const ids = ordered.map(card => card.cardId)
    setRevisionOrder(ids)
    setSessionReviewed([])
    localStorage.setItem('hellbot-revision-session-order', JSON.stringify(ids))
    localStorage.setItem('hellbot-revision-session-reviewed', '[]')
    setRevisionIndex(0)
    setRevisionRevealed(false)
  }

  const rateRevisionCard = (cardId, rating) => {
    const card = revisionCards.find(item => item.cardId === cardId)
    if (!card || !['again', 'hard', 'good', 'easy'].includes(rating)) return

    const now = new Date()
    const previous = revisionSchedule[cardId] || {
      intervalDays: 0,
      repetitions: 0,
      ease: 2.5,
      lapses: 0
    }

    let intervalDays = Number(previous.intervalDays) || 0
    let repetitions = Number(previous.repetitions) || 0
    let ease = Number(previous.ease) || 2.5
    let lapses = Number(previous.lapses) || 0

    if (rating === 'again') {
      intervalDays = 15 / 1440
      repetitions = 0
      lapses += 1
      ease = Math.max(1.3, ease - 0.2)
    } else if (rating === 'hard') {
      intervalDays = Math.max(1, intervalDays * 1.2)
      repetitions += 1
      ease = Math.max(1.3, ease - 0.15)
    } else if (rating === 'good') {
      intervalDays = repetitions === 0 ? 1 : Math.max(1, intervalDays * ease)
      repetitions += 1
    } else {
      intervalDays = repetitions === 0 ? 4 : Math.max(2, intervalDays * (ease + 0.5))
      repetitions += 1
      ease = Math.min(3.2, ease + 0.15)
    }

    intervalDays = Math.min(365, intervalDays)
    const dueAt = new Date(now.getTime() + intervalDays * 86400000).toISOString()

    const schedule = {
      intervalDays,
      repetitions,
      ease,
      lapses,
      dueAt,
      lastReviewedAt: now.toISOString(),
      lastRating: rating
    }

    setRevisionSchedule(previousSchedules => {
      const next = { ...previousSchedules, [cardId]: schedule }
      localStorage.setItem('hellbot-revision-schedule', JSON.stringify(next))
      return next
    })

    const legacyRating = rating === 'again' || rating === 'hard' ? 'practice' : 'known'
    const event = {
      cardId,
      bookTitle: card.bookTitle,
      rating: legacyRating,
      detailedRating: rating,
      reviewedAt: now.toISOString(),
      nextDueAt: dueAt
    }

    setRevisionHistory(previousHistory => {
      const next = [...previousHistory, event].slice(-5000)
      localStorage.setItem('hellbot-revision-history', JSON.stringify(next))
      return next
    })

    setSessionReviewed(previousReviewed => {
      const next = previousReviewed.includes(cardId)
        ? previousReviewed
        : [...previousReviewed, cardId]
      localStorage.setItem('hellbot-revision-session-reviewed', JSON.stringify(next))
      return next
    })

    setRevisionRatings(previousRatings => {
      const next = { ...previousRatings, [cardId]: legacyRating }
      localStorage.setItem('hellbot-revision-ratings', JSON.stringify(next))
      return next
    })

    setRevisionRevealed(false)
  }


  const saveLearningNote = (resource) => {
    if (!noteTitle.trim() || !noteContent.trim()) return

    setLearningNotes(previous => {
      const notes = previous[resource.title] || []
      const note = {
        id: noteEditingId || String(Date.now()),
        title: noteTitle.trim(),
        content: noteContent.trim(),
        code: noteCode,
        updatedAt: new Date().toISOString()
      }
      const updated = noteEditingId
        ? notes.map(item => item.id === noteEditingId ? note : item)
        : [...notes, note]
      const next = { ...previous, [resource.title]: updated }
      localStorage.setItem('hellbot-learning-notes', JSON.stringify(next))
      return next
    })

    setNoteTitle('')
    setNoteContent('')
    setNoteCode('')
    setNoteEditingId(null)
    setActiveNoteResource('')
  }

  const editLearningNote = (resource, note) => {
    setActiveNoteResource(resource.title)
    setNoteEditingId(note.id)
    setNoteTitle(note.title)
    setNoteContent(note.content)
    setNoteCode(note.code || '')
  }

  const deleteLearningNote = (resource, noteId) => {
    setLearningNotes(previous => {
      const next = {
        ...previous,
        [resource.title]: (previous[resource.title] || []).filter(note => note.id !== noteId)
      }
      localStorage.setItem('hellbot-learning-notes', JSON.stringify(next))
      return next
    })
  }

  const [bookmarks, setBookmarks] = useState([])

  const [savingBookmark, setSavingBookmark] = useState(false)
  const fileRef = useRef(null)
  const utterancesRef = useRef([])
  const currentBook = books.find((book) => book.id === selectedId)

  const visibleBooks = books
    .filter((book) => {
      const query = libraryQuery.trim().toLowerCase()
      const searchable = `${book.title || ''} ${book.author || ''}`.toLowerCase()
      const format = `${book.format || ''} ${book.filename || ''}`.toLowerCase()
      return (!query || searchable.includes(query)) &&
        (libraryFormat === 'all' || format.includes(libraryFormat))
    })
    .sort((a, b) => {
      if (librarySort === 'title')
        return String(a.title || '').localeCompare(String(b.title || ''))
      if (librarySort === 'author')
        return String(a.author || '').localeCompare(String(b.author || ''))
      if (librarySort === 'progress')
        return Number(b.progress_percent || 0) - Number(a.progress_percent || 0)
      return new Date(b.added_at || 0) - new Date(a.added_at || 0)
    })

  const loadBooks = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await apiFetch('/api/books')
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not load your library')
      setBooks(data.books || [])
      setSelectedId((current) => current || data.books?.[0]?.id || '')
    } catch (err) {
      setError(err.message || 'Book library unavailable')
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadBooks()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [loadBooks])

  const loadSection = useCallback(async (bookId, offset = 0) => {
    if (!bookId) return
    setLoading(true)
    setError('')
    setExplanation('')
    try {
      const response = await apiFetch(`/api/books/${bookId}/section?offset=${offset}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not open this book')
      setSection(data)
      try {
        await apiFetch(`/api/books/${bookId}/progress`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ offset: data.offset }),
        })
      } catch { /* Keep reading if progress saving temporarily fails. */ }
      setBooks(current => current.map(book =>
        book.id === bookId
          ? {
              ...book,
              progress_offset: data.offset,
              progress_percent: data.total_characters
                ? Math.round((data.offset / data.total_characters) * 1000) / 10
                : 0,
            }
          : book
      ))
    } catch (err) {
      setError(err.message || 'Could not open this section')
    } finally {
      setLoading(false)
    }
  }, [apiFetch])

  useEffect(() => {
    let cancelled = false
    if (!selectedId) {
      return () => { cancelled = true }
    }

    async function openSavedBook() {
      let offset = 0
      let nextBookmarks = []
      try {
        const response = await apiFetch(`/api/books/${selectedId}/reading-state`)
        if (response.ok) {
          const state = await response.json()
          offset = Number.isFinite(Number(state.progress_offset))
            ? Number(state.progress_offset) : 0
          nextBookmarks = Array.isArray(state.bookmarks) ? state.bookmarks : []
        }
      } catch { /* Start at the beginning if saved state is unavailable. */ }

      if (!cancelled) setBookmarks(nextBookmarks)

      const pendingSource = pendingExamSource?.bookId === selectedId
        ? pendingExamSource
        : null
      if (pendingSource) {
        offset = Number(pendingSource.offset || 0)
        setPendingExamSource(null)
      }

      if (!cancelled) await loadSection(selectedId, offset)
    }

    openSavedBook()
    return () => { cancelled = true }
  // pendingExamSource is intentionally read when the selected book changes.
  // Its state is consumed here; adding it as a dependency would reopen the book
  // at the saved offset immediately after consuming the requested exam offset.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, loadSection, apiFetch])

  async function searchCatalogue(page = 1) {
    setDiscoverLoading(true); setError(''); setDiscoverNotice('')
    try {
      const params = new URLSearchParams({ q: discoverQuery.trim(), page: String(page) })
      const response = await apiFetch(`/api/books/discover?${params.toString()}`)
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Book catalogue unavailable')
      setDiscoverBooks(data.books || [])
      setDiscoverPage(page)
      if (!data.books?.length) setDiscoverNotice('No supported downloadable books were found. Try another title or author.')
    } catch (err) {
      setError(err.message || 'Could not search the public catalogue')
    } finally { setDiscoverLoading(false) }
  }

  async function downloadCatalogueBook(book) {
    if (downloadingId) return
    setDownloadingId(book.catalogue_id); setError(''); setDiscoverNotice('')
    try {
      const response = await apiFetch(`/api/books/discover/${book.catalogue_id}/download`, { method: 'POST' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Book download failed')
      await loadBooks()
      setSelectedId(data.book.id)
      setActiveTab('library')
      setNotice(data.already_in_library ? `“${data.book.title}” is already in your library.` : `Downloaded “${data.book.title}” into your library.`)
    } catch (err) {
      setError(err.message || 'Book download failed')
    } finally { setDownloadingId(null) }
  }

  async function downloadOpenTechBook(resource) {
    if (!resource.downloadId || openTechDownloadingId) return

    setOpenTechDownloadingId(resource.downloadId)
    setError('')
    setNotice('')

    try {
      const response = await apiFetch(
        `/api/books/open-tech/${resource.downloadId}/download`,
        { method: 'POST' }
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Open Tech download failed')
      }

      await loadBooks()
      setSelectedId(data.book.id)
      setActiveTab('library')
      setNotice(
        data.already_in_library
          ? `“${data.book.title}” is already in your library.`
          : `Added “${data.book.title}” to your library.`
      )
    } catch (err) {
      setError(err.message || 'Open Tech download failed')
    } finally {
      setOpenTechDownloadingId(null)
    }
  }

  async function uploadBook(event) {
    event.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file || uploading) return
    setUploading(true); setError(''); setNotice('')
    try {
      const body = new FormData()
      body.append('file', file)
      const response = await apiFetch('/api/books', { method: 'POST', body })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Book upload failed')
      await loadBooks()
      setSelectedId(data.book.id)
      setNotice(`Added “${data.book.title}” to your library.`)
      event.target.reset()
    } catch (err) {
      setError(err.message || 'Book upload failed')
    } finally { setUploading(false) }
  }

  async function saveBookmark() {
    if (!section || savingBookmark) return
    setSavingBookmark(true)
    setError('')
    try {
      const response = await apiFetch(`/api/books/${selectedId}/bookmarks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          offset: section.offset,
          excerpt: section.text.slice(0, 240),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not save bookmark')
      setBookmarks(current => [...current, data.bookmark])
      setNotice('Bookmark saved at this section.')
    } catch (err) {
      setError(err.message || 'Could not save bookmark')
    } finally {
      setSavingBookmark(false)
    }
  }

  async function removeBookmark(bookmarkId) {
    setError('')
    try {
      const response = await apiFetch(
        `/api/books/${selectedId}/bookmarks/${bookmarkId}`,
        { method: 'DELETE' }
      )
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not delete bookmark')
      setBookmarks(current => current.filter(item => item.id !== bookmarkId))
    } catch (err) {
      setError(err.message || 'Could not delete bookmark')
    }
  }

  async function explainSection() {
    if (!section?.text || explaining) return
    setExplaining(true); setError('')
    try {
      const response = await apiFetch(`/api/books/${selectedId}/explain`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: currentBook?.title || 'this book', text: section.text }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'WEDNESDAY AI could not explain this section')
      setExplanation(data.explanation || '')
    } catch (err) { setError(err.message || 'Explanation failed') }
    finally { setExplaining(false) }
  }

  async function generateExamQuestions() {
    if (!section?.text || !selectedId || examLoading) return

    const sourceSnapshot = {
      bookId: selectedId,
      bookTitle: currentBook?.title || 'Untitled book',
      offset: Number(section.offset || 0),
      chapter: section.current_chapter?.title ||
        (typeof section.current_chapter === 'string' ? section.current_chapter : ''),
    }
    setExamSource(sourceSnapshot)

    setExamLoading(true)
    setError('')
    setNotice('')
    setExamQuestions([])
    setExamAnswers({})
    setExamSubmitted(false)
    setExamTimeLeft(null)
    setExamTimedOut(false)

    try {
      const response = await apiFetch(`/api/books/${selectedId}/exam`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: currentBook?.title || 'this book',
          text: section.text.slice(0, 9000),
          count: examQuestionCount,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'WEDNESDAY AI could not generate exam questions')
      }

      const valid = (data.questions || []).filter(question =>
        question.question?.trim() &&
        Array.isArray(question.options) &&
        question.options.length === 4 &&
        Number.isInteger(question.correct_index) &&
        question.correct_index >= 0 &&
        question.correct_index < 4
      )

      if (valid.length < 2) {
        throw new Error('Not enough valid questions were generated. Please try again.')
      }

      setExamQuestions(valid)
      setExamTimeLeft(examDurationMinutes * 60)
      setExamTimedOut(false)
      setNotice(`${valid.length} exam questions generated from your book section.`)
    } catch (err) {
      setError(err.message || 'Exam generation failed')
    } finally {
      setExamLoading(false)
    }
  }

  const submitExam = useCallback((timedOut = false) => {
    if (!examQuestions.length || examSubmitted) return

    const correct = examQuestions.reduce((total, question, index) =>
      total + (examAnswers[index] === question.correct_index ? 1 : 0), 0
    )

    const attempt = {
      id: String(Date.now()),
      bookTitle: examSource?.bookTitle || currentBook?.title || 'Untitled book',
      bookId: examSource?.bookId || selectedId,
      sourceOffset: Number(examSource?.offset || 0),
      sourceChapter: examSource?.chapter || '',
      total: examQuestions.length,
      correct,
      percentage: Math.round(correct / examQuestions.length * 100),
      completedAt: new Date().toISOString(),
      timedOut,
      timeLimitMinutes: examDurationMinutes,
      timeRemainingSeconds: timedOut ? 0 : examTimeLeft,
      questions: examQuestions.map((question, index) => {
        const selected = examAnswers[index] ?? null
        return {
          question: question.question,
          topic: question.topic || question.question,
          selected,
          selectedText: selected === null ? null : question.options[selected],
          correct: question.correct_index,
          correctText: question.options[question.correct_index],
          explanation: question.explanation || '',
          isCorrect: selected === question.correct_index,
        }
      }),
      mistakes: examQuestions
        .map((question, index) => ({
          question: question.question,
          selected: examAnswers[index] ?? null,
          correct: question.correct_index,
          explanation: question.explanation,
        }))
        .filter(item => item.selected !== item.correct),
    }

    setExamSubmitted(true)
    setExamTimedOut(timedOut)
    setExamTimeLeft(null)
    setExamHistory(previous => {
      const next = [attempt, ...previous].slice(0, 100)
      localStorage.setItem('hellbot-exam-history', JSON.stringify(next))
      return next
    })
  }, [
    examQuestions,
    examSubmitted,
    examAnswers,
    examSource,
    currentBook?.title,
    selectedId,
    examDurationMinutes,
    examTimeLeft,
  ])

  useEffect(() => {
    if (!examQuestions.length || examSubmitted || examTimeLeft === null) {
      return
    }

    if (examTimeLeft <= 0) {
      const submitTimer = window.setTimeout(() => submitExam(true), 0)
      return () => window.clearTimeout(submitTimer)
    }

    const timer = window.setTimeout(() => {
      setExamTimeLeft(previous =>
        previous === null ? null : Math.max(0, previous - 1)
      )
    }, 1000)

    return () => window.clearTimeout(timer)
  }, [examQuestions.length, examSubmitted, examTimeLeft, submitExam])

  async function generateFlashcards() {
    if (!section?.text || !selectedId || generatingFlashcards) return

    setGeneratingFlashcards(true)
    setError('')
    setNotice('')

    try {
      const response = await apiFetch(`/api/books/${selectedId}/flashcards`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: currentBook?.title || 'this book',
          text: section.text,
        }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'WEDNESDAY AI could not generate flashcards')
      }

      const generated = (data.cards || []).filter(
        card => card.question?.trim() && card.answer?.trim()
      )

      if (!generated.length) {
        throw new Error('No valid flashcards were returned. Please try again.')
      }

      const bookTitle = currentBook?.title || 'Untitled book'
      const existing = Array.isArray(learningNotes[bookTitle])
        ? learningNotes[bookTitle]
        : []

      const existingQuestions = new Set(
        existing.map(note => String(note.title || '').trim().toLowerCase())
      )

      let duplicateCount = 0

      const additions = generated
        .filter(card => {
          const question = card.question.trim().toLowerCase()
          if (existingQuestions.has(question)) {
            duplicateCount += 1
            return false
          }
          existingQuestions.add(question)
          return true
        })
        .map((card, index) => ({
          id: `ai-${Date.now()}-${index}`,
          title: card.question.trim(),
          content: card.answer.trim(),
          code: '',
          updatedAt: new Date().toISOString(),
        }))

      if (additions.length > 0) {
        const next = {
          ...learningNotes,
          [bookTitle]: [...existing, ...additions],
        }

        localStorage.setItem('hellbot-learning-notes', JSON.stringify(next))
        setLearningNotes(next)

        setNotice(
          `${additions.length} new flashcards saved.` +
          (duplicateCount ? ` ${duplicateCount} duplicate questions skipped.` : '') +
          ' Open Revision Mode to review them.'
        )
      } else {
        setNotice('All generated questions already exist in your notes. No duplicates were added.')
      }
    } catch (err) {
      setError(err.message || 'Flashcard generation failed')
    } finally {
      setGeneratingFlashcards(false)
    }
  }

  function announceVoiceState(state) {
    setVoiceState(state === 'speaking' ? 'WEDNESDAY AI IS SPEAKING' : 'VOICE READY')
    window.dispatchEvent(new CustomEvent('hellbot:book-voice-state', { detail: { state } }))
  }

  function stopReading() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    utterancesRef.current = []
    announceVoiceState('idle')
  }

  function speak(text) {
    if (!text?.trim()) return
    if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
      setError('Speech playback is not supported in this browser.'); return
    }
    stopReading()
    const chunks = splitForSpeech(text)
    utterancesRef.current = chunks.map((chunk, index) => {
      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.lang = 'en-IN'
      utterance.rate = 0.96
      utterance.pitch = 1
      utterance.onstart = () => announceVoiceState('speaking')
      utterance.onend = () => {
        if (index === chunks.length - 1) announceVoiceState('idle')
      }
      utterance.onerror = () => {
        if (index === chunks.length - 1) {
          announceVoiceState('idle')
          setVoiceState('VOICE PLAYBACK ERROR')
        }
      }
      return utterance
    })
    window.speechSynthesis.speak(utterancesRef.current[0])
    for (let i = 1; i < utterancesRef.current.length; i += 1) {
      window.speechSynthesis.speak(utterancesRef.current[i])
    }
  }

  function pauseReading() {
    if (!('speechSynthesis' in window)) return
    if (window.speechSynthesis.paused) window.speechSynthesis.resume()
    else window.speechSynthesis.pause()
  }

  async function deleteBook(book) {
    if (!window.confirm(`Remove “${book.title}” from this library?`)) return
    stopReading(); setError('')
    try {
      const response = await apiFetch(`/api/books/${book.id}`, { method: 'DELETE' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not remove this book')
      const next = books.filter((item) => item.id !== book.id)
      setBooks(next); setSelectedId(next[0]?.id || ''); setSection(null); setExplanation('')
    } catch (err) { setError(err.message || 'Could not remove this book') }
  }

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    window.dispatchEvent(new CustomEvent('hellbot:book-voice-state', { detail: { state: 'idle' } }))
  }, [])

  const readText = explanation || section?.text || ''

  const revisionCards = Object.entries(learningNotes).flatMap(([bookTitle, notes]) =>
    (Array.isArray(notes) ? notes : []).map(note => ({
      ...note,
      bookTitle,
      cardId: `${bookTitle}::${note.id}`
    }))
  )

  const revisionBooks = [...new Set(revisionCards.map(card => card.bookTitle))].sort()
  const filteredRevisionCards = revisionCards
    .filter(card => revisionBookFilter === 'All' || card.bookTitle === revisionBookFilter)
    .filter(card => revisionMode === 'All' || revisionRatings[card.cardId] === (
      revisionMode === 'Needs Practice' ? 'practice' : 'known'
    ))

  const sessionCards = revisionOrder.length
    ? revisionOrder
        .map(id => filteredRevisionCards.find(card => card.cardId === id))
        .filter(Boolean)
    : filteredRevisionCards

  const safeRevisionIndex = Math.min(revisionIndex, Math.max(0, sessionCards.length - 1))
  const activeRevisionCard = sessionCards[safeRevisionIndex]
  const sessionReviewedCount = sessionReviewed.filter(id =>
    sessionCards.some(card => card.cardId === id)
  ).length
  const sessionPercent = sessionCards.length
    ? Math.round((sessionReviewedCount / sessionCards.length) * 100)
    : 0
  const sessionComplete = sessionCards.length > 0 &&
    sessionReviewedCount >= sessionCards.length
  const knownRevisionCount = revisionCards.filter(card => revisionRatings[card.cardId] === 'known').length
  const practiceRevisionCount = revisionCards.filter(card => revisionRatings[card.cardId] === 'practice').length

  const localDateKey = date => {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
  }
  const reviewedDays = [...new Set(revisionHistory.map(item => {
    const date = new Date(item.reviewedAt)
    return Number.isNaN(date.getTime()) ? '' : localDateKey(date)
  }).filter(Boolean))]
  const today = new Date()
  const todayKey = localDateKey(today)
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  let studyStreak = 0
  let streakDate = reviewedDays.includes(todayKey) ? today : yesterday
  while (reviewedDays.includes(localDateKey(streakDate))) {
    studyStreak += 1
    streakDate = new Date(streakDate)
    streakDate.setDate(streakDate.getDate() - 1)
  }
  const recentReviewCount = revisionHistory.filter(item => {
    const date = new Date(item.reviewedAt)
    const age = today.getTime() - date.getTime()
    return !Number.isNaN(date.getTime()) && age >= 0 && age < 7 * 86400000
  }).length
  const bookReviewStats = revisionBooks.map(book => {
    const reviews = revisionHistory.filter(item => item.bookTitle === book)
    const successful = reviews.filter(item =>
      ['good', 'easy'].includes(item.detailedRating) ||
      (!item.detailedRating && item.rating === 'known')
    ).length

    return {
      title: book,
      total: revisionCards.filter(card => card.bookTitle === book).length,
      reviewed: reviews.length,
      practice: revisionCards.filter(card =>
        card.bookTitle === book && revisionRatings[card.cardId] === 'practice'
      ).length,
      accuracy: reviews.length ? Math.round(successful / reviews.length * 100) : 0
    }
  })

  const topicMastery = (() => {
    const groups = new Map()

    revisionCards.forEach(card => {
      const topic = String(card.title || "Untitled topic").trim()
      const key = `${card.bookTitle}::${topic}`
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          title: topic,
          bookTitle: card.bookTitle,
          cardIds: [],
          attempts: 0,
          score: 0
        })
      }
      groups.get(key).cardIds.push(card.cardId)
    })

    revisionHistory.forEach(event => {
      const group = [...groups.values()].find(item =>
        item.cardIds.includes(event.cardId)
      )
      if (!group) return

      group.attempts += 1
      if (event.detailedRating === "good" || event.detailedRating === "easy") {
        group.score += 1
      } else if (event.detailedRating === "hard") {
        group.score += 0.5
      } else if (!event.detailedRating && event.rating === "known") {
        group.score += 1
      }
    })

    return [...groups.values()]
      .map(group => ({
        ...group,
        mastery: group.attempts
          ? Math.round(group.score / group.attempts * 100)
          : null
      }))
      .sort((a, b) => {
        if (a.mastery === null) return -1
        if (b.mastery === null) return 1
        return a.mastery - b.mastery
      })
  })()

  const getRevisionSchedule = card => {
    const saved = revisionSchedule[card.cardId]
    if (saved && saved.dueAt) return saved

    const lastReview = [...revisionHistory]
      .reverse()
      .find(item => item.cardId === card.cardId)
    const lastDate = lastReview ? new Date(lastReview.reviewedAt) : new Date(revisionClockNow)
    const legacyRating = revisionRatings[card.cardId]
    const intervalDays = legacyRating === 'known' ? 3 : 0
    const dueAt = new Date(lastDate.getTime() + intervalDays * 86400000)

    return {
      intervalDays,
      repetitions: legacyRating === 'known' ? 1 : 0,
      ease: 2.5,
      lapses: 0,
      dueAt: dueAt.toISOString(),
      lastReviewedAt: lastReview?.reviewedAt || null
    }
  }

  const dueRevisionCards = revisionCards
    .filter(card => new Date(getRevisionSchedule(card).dueAt).getTime() <= revisionClockNow)
    .sort((a, b) =>
      new Date(getRevisionSchedule(a).dueAt) - new Date(getRevisionSchedule(b).dueAt)
    )

  const overdueRevisionCount = dueRevisionCards.filter(card => {
    const due = new Date(getRevisionSchedule(card).dueAt)
    const startOfToday = new Date(revisionClockNow)
    startOfToday.setHours(0, 0, 0, 0)
    return due < startOfToday
  }).length

  const upcomingRevisionCount = revisionCards.filter(card => {
    const due = new Date(getRevisionSchedule(card).dueAt).getTime()
    return due > revisionClockNow && due <= revisionClockNow + 7 * 86400000
  }).length

  const startDueRevisionSession = () => {
    const ids = dueRevisionCards.map(card => card.cardId)
    setRevisionBookFilter('All')
    setRevisionMode('All')
    setRevisionOrder(ids)
    setSessionReviewed([])
    localStorage.setItem('hellbot-revision-session-order', JSON.stringify(ids))
    localStorage.setItem('hellbot-revision-session-reviewed', '[]')
    setRevisionIndex(0)
    setRevisionRevealed(false)
  }

  const updateRevisionDailyTarget = value => {
    const target = Math.max(5, Math.min(100, Number(value) || 20))
    setRevisionDailyTarget(target)
    localStorage.setItem('hellbot-revision-daily-target', String(target))
  }

  const todayReviewCount = revisionHistory.filter(item => {
    const date = new Date(item.reviewedAt)
    return !Number.isNaN(date.getTime()) && localDateKey(date) === todayKey
  }).length

  const dailyGoalPercent = Math.min(
    100,
    Math.round(todayReviewCount / revisionDailyTarget * 100)
  )

  const weeklyActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today)
    date.setDate(today.getDate() - (6 - index))
    const key = localDateKey(date)
    const count = revisionHistory.filter(item => {
      const reviewed = new Date(item.reviewedAt)
      return !Number.isNaN(reviewed.getTime()) && localDateKey(reviewed) === key
    }).length

    return {
      key,
      label: date.toLocaleDateString(undefined, { weekday: 'short' }),
      count
    }
  })

  const weakRevisionCards = revisionCards
    .map(card => {
      const reviews = revisionHistory.filter(item => item.cardId === card.cardId)
      const recent = reviews.filter(item => {
        const date = new Date(item.reviewedAt)
        const age = today.getTime() - date.getTime()
        return !Number.isNaN(date.getTime()) && age >= 0 && age <= 30 * 86400000
      })

      const difficultyScore = recent.reduce((score, item) => {
        if (item.detailedRating === 'again') return score + 3
        if (item.detailedRating === 'hard') return score + 2
        if (!item.detailedRating && item.rating === 'practice') return score + 2
        return score
      }, 0)

      return { ...card, difficultyScore, recentDifficultyReviews: recent.length }
    })
    .filter(card => card.difficultyScore >= 2)
    .sort((a, b) => b.difficultyScore - a.difficultyScore)

  const startWeakRevisionSession = () => {
    const ids = weakRevisionCards.map(card => card.cardId)
    setRevisionBookFilter('All')
    setRevisionMode('All')
    setRevisionOrder(ids)
    setSessionReviewed([])
    localStorage.setItem('hellbot-revision-session-order', JSON.stringify(ids))
    localStorage.setItem('hellbot-revision-session-reviewed', '[]')
    setRevisionIndex(0)
    setRevisionRevealed(false)
  }

  return (
    <section className="workspace voice-books-workspace">
      <div className="workspace-kicker">WEDNESDAY AI / AUDIO INTELLIGENCE</div>
      <div className="workspace-icon"><BookOpen size={29} /></div>
      <div className="workspace-status"><span /> PRIVATE BOOK LIBRARY</div>
      <h1>VOICE BOOKS</h1>
      <p>Read, understand, and listen to your books with WEDNESDAY AI.</p>

      <div className="voice-books-tabs">
        <button type="button" className={activeTab === 'library' ? 'active' : ''} onClick={() => setActiveTab('library')}><BookOpen size={15} /> MY LIBRARY</button>
        <button type="button" className={activeTab === 'discover' ? 'active' : ''} onClick={() => { setActiveTab('discover'); if (!discoverBooks.length && !discoverLoading) searchCatalogue(1) }}><Search size={15} /> DISCOVER BOOKS</button>
        <button type="button" className={activeTab === 'revision' ? 'active' : ''} onClick={() => { setActiveTab('revision'); setRevisionIndex(0); setRevisionRevealed(false) }}>REVISION MODE</button>
      </div>

      {activeTab === 'revision' ? (
        <section className="voice-books-revision">
          <div className="voice-books-revision-heading">
            <strong>FLASHCARDS & REVISION</strong>
            <span>GENERATED FROM YOUR SAVED LEARNING NOTES</span>
          </div>

          <div className="voice-books-revision-summary">
            <div><strong>{revisionCards.length}</strong><span>TOTAL CARDS</span></div>
            <div><strong>{knownRevisionCount}</strong><span>KNOWN</span></div>
            <div><strong>{practiceRevisionCount}</strong><span>NEEDS PRACTICE</span></div>
          </div>

          <section className="voice-books-due-dashboard">
            <strong>SPACED REPETITION</strong>
            <div className="voice-books-due-grid">
              <div><strong>{dueRevisionCards.length}</strong><span>DUE NOW</span></div>
              <div><strong>{overdueRevisionCount}</strong><span>OVERDUE</span></div>
              <div><strong>{upcomingRevisionCount}</strong><span>NEXT 7 DAYS</span></div>
            </div>
            <div className="voice-books-due-target">
              <label>
                DAILY TARGET
                <select
                  value={revisionDailyTarget}
                  onChange={event => updateRevisionDailyTarget(event.target.value)}
                >
                  {[5, 10, 15, 20, 30, 40, 50, 75, 100].map(value => (
                    <option key={value} value={value}>{value} cards</option>
                  ))}
                </select>
              </label>
              <span>{todayReviewCount} / {revisionDailyTarget} reviews today</span>
            </div>
            <button
              type="button"
              disabled={!dueRevisionCards.length}
              onClick={startDueRevisionSession}
            >
              REVIEW DUE CARDS ({dueRevisionCards.length})
            </button>
          </section>

          <section className="voice-books-insights">
            <strong>DAILY STUDY GOAL</strong>
            <div className="voice-books-goal-heading">
              <span>{todayReviewCount} / {revisionDailyTarget} reviews</span>
              <strong>{dailyGoalPercent}%</strong>
            </div>
            <div className="voice-books-goal-track">
              <div style={{ width: `${dailyGoalPercent}%` }} />
            </div>
            <p>{dailyGoalPercent >= 100
              ? 'Daily study goal completed.'
              : `${revisionDailyTarget - todayReviewCount} reviews remaining to reach today's goal.`}
            </p>

            <strong>LAST 7 DAYS</strong>
            <div className="voice-books-week-chart">
              {weeklyActivity.map(day => (
                <div key={day.key}>
                  <span>{day.count}</span>
                  <div className="voice-books-week-track">
                    <div style={{
                      height: `${Math.max(5, Math.round(
                        day.count / Math.max(1, ...weeklyActivity.map(item => item.count)) * 54
                      ))}px`
                    }} />
                  </div>
                  <small>{day.label}</small>
                </div>
              ))}
            </div>

            <div className="voice-books-weak-heading">
              <strong>WEAK-CARD INSIGHTS</strong>
              <span>{weakRevisionCards.length} cards flagged</span>
            </div>
            <p>Cards are prioritised when AGAIN or HARD ratings repeat within the last 30 days.</p>
            <button
              type="button"
              disabled={!weakRevisionCards.length}
              onClick={startWeakRevisionSession}
            >
              PRACTISE WEAK CARDS ({weakRevisionCards.length})
            </button>
          </section>

          <section className="voice-books-topic-mastery">
            <div className="voice-books-topic-heading">
              <strong>TOPIC MASTERY</strong>
              <span>{topicMastery.length} topics tracked</span>
            </div>
            <p>Mastery is estimated from your saved review ratings. Unreviewed topics remain unassessed.</p>
            {!topicMastery.length ? (
              <div className="voice-books-empty">
                Save learning notes to start tracking topic mastery.
              </div>
            ) : (
              <div className="voice-books-topic-list">
                {topicMastery.map(topic => (
                  <div className="voice-books-topic-item" key={topic.key}>
                    <div className="voice-books-topic-title">
                      <span>{topic.title}</span>
                      <strong>
                        {topic.mastery === null ? "NOT ASSESSED" : `${topic.mastery}%`}
                      </strong>
                    </div>
                    <small>{topic.bookTitle} · {topic.attempts} reviews</small>
                    <div className="voice-books-topic-track">
                      <div style={{ width: `${topic.mastery ?? 0}%` }} />
                    </div>
                    <small>
                      {topic.mastery === null
                        ? "Review this topic to measure mastery."
                        : topic.mastery >= 80
                          ? "Strong understanding"
                          : topic.mastery >= 60
                            ? "Developing understanding"
                            : "Needs more practice"}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="voice-books-exam">
            <div className="voice-books-exam-heading">
              <strong>EXAM PRACTICE</strong>
              <span>LOCAL AI QUESTION GENERATION</span>
            </div>
            <p>Generate multiple-choice questions from the currently open book section.</p>

            <div className="voice-books-exam-controls">
              <label>
                TIME LIMIT
                <select
                  value={examDurationMinutes}
                  onChange={event => setExamDurationMinutes(Number(event.target.value))}
                  disabled={examLoading || examQuestions.length > 0}
                >
                  <option value={5}>5 minutes</option>
                  <option value={10}>10 minutes</option>
                  <option value={15}>15 minutes</option>
                  <option value={20}>20 minutes</option>
                </select>
              </label>
              <label>
                QUESTION COUNT
                <select
                  value={examQuestionCount}
                  onChange={event => setExamQuestionCount(Number(event.target.value))}
                  disabled={examLoading}
                >
                  <option value={3}>3 questions</option>
                  <option value={5}>5 questions</option>
                  <option value={8}>8 questions</option>
                </select>
              </label>
              <button
                type="button"
                onClick={generateExamQuestions}
                disabled={!section?.text || !selectedId || examLoading}
              >
                {examLoading ? 'GENERATING...' : 'GENERATE EXAM'}
              </button>
            </div>

            {!section?.text && (
              <small>Open a book and select a readable section first.</small>
            )}

            {examQuestions.length > 0 && (
              <>
                <div className="voice-books-exam-progress">
                  {Object.keys(examAnswers).length} / {examQuestions.length} ANSWERED
                </div>

                {!examSubmitted && examTimeLeft !== null && (
                  <div className={`voice-books-exam-timer${examTimeLeft <= 60 ? ' urgent' : ''}`}>
                    <span>TIME REMAINING</span>
                    <strong>
                      {String(Math.floor(examTimeLeft / 60)).padStart(2, '0')}:
                      {String(examTimeLeft % 60).padStart(2, '0')}
                    </strong>
                  </div>
                )}

                {examSubmitted && examTimedOut && (
                  <p className="voice-books-exam-timeout">
                    TIME EXPIRED — your answers were submitted automatically.
                  </p>
                )}

                {examQuestions.map((question, index) => (
                  <article className="voice-books-exam-question" key={`${index}-${question.question}`}>
                    <strong>QUESTION {index + 1}</strong>
                    <p>{question.question}</p>
                    <div className="voice-books-exam-options">
                      {question.options.map((option, optionIndex) => {
                        const selected = examAnswers[index] === optionIndex
                        const correct = question.correct_index === optionIndex
                        const resultClass = examSubmitted
                          ? correct ? ' correct' : selected ? ' incorrect' : ''
                          : selected ? ' selected' : ''

                        return (
                          <button
                            type="button"
                            key={optionIndex}
                            className={`voice-books-exam-option${resultClass}`}
                            disabled={examSubmitted}
                            onClick={() => setExamAnswers(previous => ({
                              ...previous,
                              [index]: optionIndex,
                            }))}
                          >
                            <span>{String.fromCharCode(65 + optionIndex)}.</span>
                            {option}
                          </button>
                        )
                      })}
                    </div>

                    {examSubmitted && (
                      <div className="voice-books-exam-explanation">
                        <strong>
                          {examAnswers[index] === question.correct_index
                            ? 'CORRECT'
                            : 'INCORRECT'}
                        </strong>
                        <p>{question.explanation || 'No additional explanation was provided.'}</p>
                      </div>
                    )}
                  </article>
                ))}

                {!examSubmitted ? (
                  <button
                    type="button"
                    className="voice-books-exam-submit"
                    onClick={submitExam}
                    disabled={Object.keys(examAnswers).length !== examQuestions.length}
                  >
                    SUBMIT EXAM
                  </button>
                ) : (
                  <div className="voice-books-exam-result">
                    <strong>EXAM RESULT</strong>
                    <div>{examQuestions.reduce((total, question, index) =>
                      total + (examAnswers[index] === question.correct_index ? 1 : 0), 0
                    )} / {examQuestions.length} CORRECT</div>
                    <p>
                      {Math.round(
                        examQuestions.reduce((total, question, index) =>
                          total + (examAnswers[index] === question.correct_index ? 1 : 0), 0
                        ) / examQuestions.length * 100
                      )}% score
                    </p>
                    <button type="button" onClick={generateExamQuestions} disabled={examLoading}>
                      GENERATE ANOTHER EXAM
                    </button>
                  </div>
                )}
              </>
            )}

            <div className="voice-books-exam-analysis">
              <strong>EXAM PERFORMANCE ANALYSIS</strong>
              {(() => {
                const attempts = examHistory.filter(attempt =>
                  Array.isArray(attempt.questions) && attempt.questions.length > 0
                )
                const recent = attempts.slice(0, 5)
                const average = recent.length
                  ? Math.round(recent.reduce((sum, item) =>
                      sum + Number(item.percentage || 0), 0) / recent.length)
                  : 0
                const confidence = Math.min(100, Math.round(attempts.length / 5 * 100))
                const readiness = Math.round(average * confidence / 100)

                const allQuestions = attempts.flatMap(attempt =>
                  attempt.questions.map(question => ({
                    ...question,
                    bookTitle: attempt.bookTitle,
                    bookId: attempt.bookId || null,
                    sourceOffset: Number(attempt.sourceOffset || 0),
                    sourceChapter: attempt.sourceChapter || '',
                    completedAt: attempt.completedAt,
                  }))
                )

                const topicMap = new Map()
                allQuestions.forEach(question => {
                  const topic = String(question.topic || question.question || 'General')
                    .trim()
                  const key = topic.toLowerCase()
                  const current = topicMap.get(key) || {
                    topic,
                    total: 0,
                    correct: 0,
                    mistakes: 0,
                    bookId: null,
                    sourceOffset: 0,
                    sourceChapter: '',
                    bookTitle: question.bookTitle || '',
                  }
                  current.total += 1
                  if (question.isCorrect) {
                    current.correct += 1
                  } else {
                    current.mistakes += 1
                    if (question.bookId) {
                      current.bookId = question.bookId
                      current.sourceOffset = question.sourceOffset
                      current.sourceChapter = question.sourceChapter
                      current.bookTitle = question.bookTitle || current.bookTitle
                    }
                  }
                  topicMap.set(key, current)
                })

                const topics = [...topicMap.values()]
                  .map(item => ({
                    ...item,
                    accuracy: Math.round(item.correct / item.total * 100),
                  }))
                  .sort((a, b) =>
                    a.accuracy - b.accuracy || b.mistakes - a.mistakes
                  )

                const weakTopics = topics.filter(item => item.mistakes > 0).slice(0, 5)
                const repeated = topics.filter(item => item.mistakes >= 2).slice(0, 5)

                const oldMistakes = examHistory
                  .filter(attempt => !Array.isArray(attempt.questions))
                  .flatMap(attempt => (attempt.mistakes || []).map(mistake => ({
                    ...mistake,
                    bookTitle: attempt.bookTitle,
                    completedAt: attempt.completedAt,
                  })))
                  .slice(0, 5)

                return (
                  <>
                    <div className="voice-books-exam-analysis-stats">
                      <div>
                        <strong>{attempts.length}</strong>
                        <span>ANALYSED ATTEMPTS</span>
                      </div>
                      <div>
                        <strong>{allQuestions.length}</strong>
                        <span>ANSWERED QUESTIONS</span>
                      </div>
                      <div>
                        <strong>{average}%</strong>
                        <span>RECENT AVERAGE</span>
                      </div>
                    </div>

                    <div className="voice-books-exam-readiness">
                      <span>EXAM READINESS INDICATOR</span>
                      <strong>{attempts.length ? `${readiness}%` : '—'}</strong>
                      <div className="voice-books-exam-readiness-track">
                        <span style={{ width: `${readiness}%` }} />
                      </div>
                      <small>
                        {attempts.length === 0
                          ? 'Complete an exam to begin your estimate.'
                          : attempts.length < 3
                            ? `Provisional estimate. Complete ${3 - attempts.length} more analysed exam(s) for a better sample.`
                            : `Based on the latest ${recent.length} analysed attempts. Sample confidence: ${confidence}%.`}
                      </small>
                      <small>
                        This is a study-progress indicator, not a prediction or guarantee of exam results.
                      </small>
                    </div>

                    <div className="voice-books-exam-analysis-section">
                      <strong>WEAK CONCEPTS TO REVISE</strong>
                      {!weakTopics.length ? (
                        <small>
                          {allQuestions.length
                            ? 'No incorrect answers in the analysed attempts.'
                            : 'New exam attempts will populate this analysis.'}
                        </small>
                      ) : weakTopics.map((item, index) => (
                        <div className="voice-books-exam-topic" key={`${item.topic}-${index}`}>
                          <span>{item.topic}</span>
                          <strong>{item.accuracy}% accuracy</strong>
                          <small>{item.mistakes} mistake(s) in {item.total} attempt(s)</small>
                          {item.bookId && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('library')
                                if (selectedId === item.bookId) {
                                  loadSection(item.bookId, item.sourceOffset || 0)
                                } else {
                                  setPendingExamSource({
                                    bookId: item.bookId,
                                    offset: item.sourceOffset || 0,
                                  })
                                  setSelectedId(item.bookId)
                                }
                              }}
                            >
                              RETURN TO SOURCE SECTION
                              {item.sourceChapter ? ` · ${item.sourceChapter}` : ''}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="voice-books-exam-analysis-section">
                      <strong>REPEATED MISTAKES</strong>
                      {!repeated.length ? (
                        <small>No repeated incorrect concepts recorded yet.</small>
                      ) : repeated.map((item, index) => (
                        <div className="voice-books-exam-topic" key={`repeat-${index}`}>
                          <span>{item.topic}</span>
                          <strong>{item.mistakes} incorrect attempts</strong>
                          <small>{item.accuracy}% accuracy across {item.total} attempts</small>
                        </div>
                      ))}
                    </div>

                    <div className="voice-books-exam-analysis-section">
                      <strong>MISTAKE REVIEW</strong>
                      {allQuestions.filter(question => !question.isCorrect).length === 0 &&
                       oldMistakes.length === 0 ? (
                        <small>No saved mistakes to review yet.</small>
                      ) : (
                        <>
                          {allQuestions.filter(question => !question.isCorrect)
                            .slice(-5).reverse().map((item, index) => (
                              <div className="voice-books-exam-mistake" key={`mistake-${index}`}>
                                <strong>{item.bookTitle}</strong>
                                <p>{item.question}</p>
                                <small>
                                  Your answer: {item.selectedText || 'Not answered'}
                                </small>
                                <small>Correct answer: {item.correctText}</small>
                                <p>{item.explanation}</p>
                              </div>
                            ))}
                          {oldMistakes.map((item, index) => (
                            <div className="voice-books-exam-mistake" key={`old-${index}`}>
                              <strong>{item.bookTitle} · Older attempt</strong>
                              <p>{item.question}</p>
                              <small>
                                Correct option: {Number.isInteger(item.correct)
                                  ? String.fromCharCode(65 + item.correct)
                                  : 'Not recorded'}
                              </small>
                              <p>{item.explanation}</p>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </>
                )
              })()}
            </div>

            <div className="voice-books-exam-history">
              <strong>RECENT EXAM ATTEMPTS</strong>
              {!examHistory.length ? (
                <small>No completed exams yet.</small>
              ) : (
                examHistory.slice(0, 5).map(attempt => (
                  <div key={attempt.id}>
                    <span>{attempt.bookTitle}</span>
                    <strong>{attempt.correct}/{attempt.total} · {attempt.percentage}%</strong>
                    <small>{new Date(attempt.completedAt).toLocaleString()}</small>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="voice-books-smart-stats">
            <strong>LEARNING ANALYTICS</strong>
            <div className="voice-books-smart-stats-grid">
              <div><strong>{revisionHistory.length}</strong><span>TOTAL REVIEWS</span></div>
              <div><strong>{recentReviewCount}</strong><span>LAST 7 DAYS</span></div>
              <div><strong>{studyStreak}</strong><span>DAY STREAK</span></div>
            </div>
            {bookReviewStats.length > 0 && (
              <div className="voice-books-book-stats">
                {bookReviewStats.map(book => (
                  <div key={book.title}>
                    <span>{book.title}</span>
                    <small>
                      {book.reviewed} reviews · {book.practice} to practise ·
                      {book.total} cards · {book.accuracy}% review accuracy
                    </small>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="voice-books-session-controls">
            <button
              type="button"
              disabled={!filteredRevisionCards.length}
              onClick={startSmartRevisionSession}
            >
              SMART REVIEW
            </button>
            <button
              type="button"
              disabled={!filteredRevisionCards.length}
              onClick={() => startRevisionSession(true)}
            >
              SHUFFLE SESSION
            </button>
            <button
              type="button"
              disabled={!filteredRevisionCards.length}
              onClick={() => startRevisionSession(false)}
            >
              RESET SESSION
            </button>
          </div>

          <div className="voice-books-session-progress">
            <div>
              <span>SESSION PROGRESS</span>
              <strong>{sessionReviewedCount} / {sessionCards.length} REVIEWED</strong>
            </div>
            <div className="voice-books-session-track">
              <div style={{ width: `${sessionPercent}%` }} />
            </div>
            {sessionComplete && (
              <p>SESSION COMPLETE — YOU REVIEWED EVERY CARD.</p>
            )}
          </div>

          <div className="voice-books-revision-filters">
            <label>
              BOOK
              <select value={revisionBookFilter} onChange={event => {
                setRevisionBookFilter(event.target.value)
                setRevisionIndex(0)
                setRevisionRevealed(false)
                setRevisionOrder([])
                setSessionReviewed([])
                localStorage.setItem('hellbot-revision-session-order', '[]')
                localStorage.setItem('hellbot-revision-session-reviewed', '[]')
              }}>
                <option value="All">All books</option>
                {revisionBooks.map(book => <option key={book} value={book}>{book}</option>)}
              </select>
            </label>
            <label>
              REVIEW
              <select value={revisionMode} onChange={event => {
                setRevisionMode(event.target.value)
                setRevisionIndex(0)
                setRevisionRevealed(false)
                setRevisionOrder([])
                setSessionReviewed([])
                localStorage.setItem('hellbot-revision-session-order', '[]')
                localStorage.setItem('hellbot-revision-session-reviewed', '[]')
              }}>
                <option value="All">All cards</option>
                <option value="Needs Practice">Needs practice</option>
                <option value="Known">Known cards</option>
              </select>
            </label>
          </div>

          {!revisionCards.length ? (
            <div className="voice-books-empty">
              Save a learning note in the Discover Books section to create your first flashcard.
            </div>
          ) : !activeRevisionCard ? (
            <div className="voice-books-empty">
              No cards match this filter. Try selecting All cards or another book.
            </div>
          ) : (
            <>
              <div className="voice-books-revision-count">
                CARD {safeRevisionIndex + 1} OF {sessionCards.length}
              </div>
              <article className="voice-books-flashcard">
                <span>QUESTION / TOPIC</span>
                <h3>{activeRevisionCard.title}</h3>
                {revisionRevealed ? (
                  <div className="voice-books-flashcard-answer">
                    <span>ANSWER / EXPLANATION</span>
                    <p>{activeRevisionCard.content}</p>
                    {activeRevisionCard.code && (
                      <>
                        <span>EXAMPLE / CODE</span>
                        <pre>{activeRevisionCard.code}</pre>
                      </>
                    )}
                  </div>
                ) : (
                  <button type="button" className="voice-books-reveal" onClick={() => setRevisionRevealed(true)}>
                    REVEAL ANSWER
                  </button>
                )}
                <small>{activeRevisionCard.bookTitle}</small>
              </article>

              {revisionRevealed && (
                <div className="voice-books-revision-rating">
                  <span>HOW WELL DID YOU REMEMBER IT?</span>
                  <div className="voice-books-spaced-ratings">
                    <button type="button" onClick={() => rateRevisionCard(activeRevisionCard.cardId, 'again')}>
                      AGAIN
                    </button>
                    <button type="button" onClick={() => rateRevisionCard(activeRevisionCard.cardId, 'hard')}>
                      HARD
                    </button>
                    <button type="button" onClick={() => rateRevisionCard(activeRevisionCard.cardId, 'good')}>
                      GOOD
                    </button>
                    <button type="button" onClick={() => rateRevisionCard(activeRevisionCard.cardId, 'easy')}>
                      EASY
                    </button>
                  </div>
                  <small>
                    CURRENT RATING: {
                      revisionRatings[activeRevisionCard.cardId] === 'known'
                        ? 'KNOWN'
                        : revisionRatings[activeRevisionCard.cardId] === 'practice'
                          ? 'NEEDS PRACTICE'
                          : 'NOT RATED'
                    }
                  </small>
                  <small>
                    NEXT REVIEW: {new Date(getRevisionSchedule(activeRevisionCard).dueAt).toLocaleString()}
                  </small>
                </div>
              )}

              <div className="voice-books-revision-navigation">
                <button type="button" disabled={safeRevisionIndex === 0} onClick={() => {
                  setRevisionIndex(index => Math.max(0, index - 1))
                  setRevisionRevealed(false)
                }}>PREVIOUS</button>
                <button type="button" disabled={safeRevisionIndex >= sessionCards.length - 1} onClick={() => {
                  setRevisionIndex(index => Math.min(sessionCards.length - 1, index + 1))
                  setRevisionRevealed(false)
                }}>NEXT CARD</button>
              </div>
            </>
          )}
          <p className="voice-books-revision-footnote">Your flashcards and ratings are saved locally on this device.</p>
        </section>
      ) : activeTab === 'discover' ? (
        <section className="voice-books-discover">
          <div className="voice-books-collections">
            <strong>OPEN TECH LIBRARY</strong>
            <p>Curated learning books and documentation from their official publishers and projects.</p>
            <div className="voice-books-collection-cards">
              {[
                ["All", "Complete learning library", "Browse every resource"],
                ["Python", "Python programming", "Learn syntax, logic and coding"],
                ["JavaScript", "Web development", "Learn JavaScript and browser development"],
                ["Git & Tools", "Developer tools", "Version control and workflows"],
                ["Linux", "Linux fundamentals", "Learn the Linux command line and system basics"],
                ["Defensive Security", "Secure development", "Learn defensive security practices"],
                ["Arts & Humanities", "Arts and humanities", "Philosophy, art, culture and human thought"],
                ["Science", "Natural sciences", "Physics, chemistry, biology and astronomy"],
                ["Commerce & Business", "Commerce and business", "Accounting, economics, finance and management"],
                ["Mathematics", "Mathematical sciences", "Algebra, calculus, statistics and more"],
                ["Geography & Earth Science", "Earth and geography", "Physical geography, climate and Earth systems"],
                ["Psychology & Human Biology", "Mind and human body", "Psychology, anatomy and physiology"],
                ["History & Folklore", "History and folklore", "World history, mythology and cultural traditions"],
                ["Social Sciences & Politics", "Society and politics", "Sociology, government and political science"],
                ["Languages & Literature", "Languages and literature", "Literary classics, language and writing"]
              ].map(([category, subtitle, description]) => (
                <button
                  type="button"
                  key={category}
                  className={openTechCategory === category ? "active" : ""}
                  onClick={() => setOpenTechCategory(category)}
                >
                  <strong>{subtitle}</strong>
                  <span>{description}</span>
                  <small>
                    {category === "All"
                      ? OPEN_TECH_RESOURCES.length
                      : OPEN_TECH_RESOURCES.filter(resource => resource.category === category).length}
                    {" "}RESOURCES
                  </small>
                </button>
              ))}
            </div>
            <div className="voice-books-learning-summary">
              <div>
                <strong>{OPEN_TECH_RESOURCES.filter(r => learningProgress[r.title]?.status === 'Completed').length}</strong>
                <span>COMPLETED</span>
              </div>
              <div>
                <strong>{OPEN_TECH_RESOURCES.filter(r => learningProgress[r.title]?.status === 'In progress').length}</strong>
                <span>IN PROGRESS</span>
              </div>
              <div>
                <strong>{Math.round(OPEN_TECH_RESOURCES.reduce((total, r) => total + (Number(learningProgress[r.title]?.percent) || 0), 0) / OPEN_TECH_RESOURCES.length)}%</strong>
                <span>AVERAGE PROGRESS</span>
              </div>
            </div>
            <div className="voice-books-learning-filter">
              <label htmlFor="voice-books-learning-status">FILTER BY STATUS</label>
              <select id="voice-books-learning-status" value={learningStatusFilter} onChange={event => setLearningStatusFilter(event.target.value)}>
                <option value="All">All statuses</option>
                <option value="Not started">Not started</option>
                <option value="In progress">In progress</option>
                <option value="Completed">Completed</option>
              </select>
              <span>Progress is saved on this device.</span>
            </div>
            <div className="voice-books-open-tech-list">
              {OPEN_TECH_RESOURCES
                .filter(resource => openTechCategory === "All" || resource.category === openTechCategory)
                .filter(resource => learningStatusFilter === 'All' || (learningProgress[resource.title]?.status || 'Not started') === learningStatusFilter)
                .map(resource => (
                  <article className="voice-books-open-tech-item" key={resource.title}>
                    <div className="voice-books-open-tech-info">
                      <strong>{resource.title}</strong>
                      <span>{resource.author} · {resource.format}</span>
                      <p>{resource.description}</p>
                      <small>LICENCE / ACCESS: {resource.licence}</small>
                      <div className="voice-books-resource-progress">
                        <div className="voice-books-resource-progress-heading">
                          <label>LEARNING PROGRESS</label>
                          <strong>{Number(learningProgress[resource.title]?.percent) || 0}%</strong>
                        </div>
                        <input
                          type="range" min="0" max="100" step="5"
                          value={Number(learningProgress[resource.title]?.percent) || 0}
                          onChange={event => {
                            const percent = Number(event.target.value)
                            updateLearningProgress(resource, {
                              percent,
                              status: percent >= 100 ? 'Completed' : percent > 0 ? 'In progress' : 'Not started'
                            })
                          }}
                          aria-label={`Learning progress for ${resource.title}`}
                        />
                        <select
                          value={learningProgress[resource.title]?.status || 'Not started'}
                          onChange={event => updateLearningProgress(resource, {
                            status: event.target.value,
                            ...(event.target.value === 'Completed' ? { percent: 100 } : {})
                          })}
                          aria-label={`Learning status for ${resource.title}`}
                        >
                          <option value="Not started">Not started</option>
                          <option value="In progress">In progress</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </div>
                    </div>
                    <div className="voice-books-resource-notes">
                      <div className="voice-books-notes-heading">
                        <strong>MY LEARNING NOTES</strong>
                        <span>{(learningNotes[resource.title] || []).length} SAVED</span>
                      </div>

                      <input
                        type="search"
                        value={noteSearch}
                        onChange={event => setNoteSearch(event.target.value)}
                        placeholder="Search saved notes..."
                        aria-label="Search learning notes"
                      />

                      {(learningNotes[resource.title] || [])
                        .filter(note => {
                          const q = noteSearch.toLowerCase()
                          return !q || [note.title, note.content, note.code].some(value => (value || '').toLowerCase().includes(q))
                        })
                        .map(note => (
                          <div className="voice-books-note-item" key={note.id}>
                            <strong>{note.title}</strong>
                            <p>{note.content}</p>
                            {note.code && <pre><code>{note.code}</code></pre>}
                            <div className="voice-books-note-actions">
                              <button type="button" onClick={() => editLearningNote(resource, note)}>EDIT</button>
                              <button type="button" onClick={() => deleteLearningNote(resource, note.id)}>DELETE</button>
                            </div>
                          </div>
                        ))}

                      {activeNoteResource === resource.title ? (
                        <div className="voice-books-note-editor">
                          <input
                            value={noteTitle}
                            onChange={event => setNoteTitle(event.target.value)}
                            placeholder="Note title"
                            maxLength={100}
                          />
                          <textarea
                            value={noteContent}
                            onChange={event => setNoteContent(event.target.value)}
                            placeholder="Write your explanation or important points..."
                            rows={4}
                            maxLength={10000}
                          />
                          <textarea
                            value={noteCode}
                            onChange={event => setNoteCode(event.target.value)}
                            placeholder="Code snippet (optional)"
                            rows={4}
                            maxLength={10000}
                          />
                          <div className="voice-books-note-actions">
                            <button
                              type="button"
                              disabled={!noteTitle.trim() || !noteContent.trim()}
                              onClick={() => saveLearningNote(resource)}
                            >
                              {noteEditingId ? 'UPDATE NOTE' : 'SAVE NOTE'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActiveNoteResource('')
                                setNoteEditingId(null)
                                setNoteTitle('')
                                setNoteContent('')
                                setNoteCode('')
                              }}
                            >
                              CANCEL
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="voice-books-add-note"
                          onClick={() => {
                            setActiveNoteResource(resource.title)
                            setNoteEditingId(null)
                            setNoteTitle('')
                            setNoteContent('')
                            setNoteCode('')
                          }}
                        >
                          + ADD NOTE
                        </button>
                      )}
                    </div>
                    <div className="voice-books-open-tech-actions">
                      <a
                        href={resource.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if ((learningProgress[resource.title]?.status || 'Not started') !== 'Completed') {
                            updateLearningProgress(resource, { status: 'In progress' })
                          }
                        }}
                      >
                        {(Number(learningProgress[resource.title]?.percent) || 0) > 0 ? 'RESUME RESOURCE' : 'OPEN OFFICIAL RESOURCE'}
                      </a>
                      {resource.downloadId && (
                        <button
                          type="button"
                          disabled={Boolean(openTechDownloadingId)}
                          onClick={() => downloadOpenTechBook(resource)}
                        >
                          {openTechDownloadingId === resource.downloadId
                            ? 'DOWNLOADING…'
                            : 'ADD TO MY LIBRARY'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
            </div>
            <p className="voice-books-open-tech-note">
              Downloadable editions are imported into your private local library with their original attribution and licence. Other resources remain available on their official websites.
            </p>
          </div>
          <form className="voice-books-search" onSubmit={(event) => { event.preventDefault(); searchCatalogue(1) }}>
            <input value={discoverQuery} onChange={(event) => setDiscoverQuery(event.target.value)} placeholder="Search public-domain books by title or author" maxLength={120} />
            <button type="submit" disabled={discoverLoading}><Search size={15} /> {discoverLoading ? 'SEARCHING…' : 'SEARCH'}</button>
          </form>
          <div className="voice-books-catalogue-note">PUBLIC-DOMAIN CATALOGUE · PROJECT GUTENBERG · TEXT DOWNLOADS</div>
          {discoverNotice && <div className="voice-books-notice">{discoverNotice}</div>}
          <div className="voice-books-discover-list">
            {discoverLoading ? <div className="voice-books-empty">Searching catalogue…</div> : discoverBooks.map((book) => (
              <article className="voice-books-discover-item" key={book.catalogue_id}>
                <div className="voice-books-discover-info">
                  <strong>{book.title}</strong>
                  <span>{book.authors || 'Author not listed'} · {book.languages?.join(', ') || 'Language not listed'}</span>
                  <small>Project Gutenberg · TXT</small>
                </div>
                <button type="button" onClick={() => downloadCatalogueBook(book)} disabled={downloadingId !== null}>
                  <Download size={14} /> {downloadingId === book.catalogue_id ? 'DOWNLOADING…' : 'ADD TO LIBRARY'}
                </button>
              </article>
            ))}
            {!discoverLoading && discoverBooks.length === 0 && !discoverNotice && <div className="voice-books-empty">Search for a title or author to discover books.</div>}
          </div>
          <div className="voice-books-catalogue-footer">
            <span>Downloads are stored in your private WEDNESDAY AI library.</span>
            <div><button type="button" onClick={() => searchCatalogue(Math.max(1, discoverPage - 1))} disabled={discoverLoading || discoverPage <= 1}>PREVIOUS</button><span>PAGE {discoverPage}</span><button type="button" onClick={() => searchCatalogue(discoverPage + 1)} disabled={discoverLoading || discoverBooks.length === 0}>NEXT</button></div>
          </div>
          <p className="voice-books-legal">Catalogue inclusion does not guarantee that a title is public domain in every country. Check local copyright rules before downloading or using a title.</p>
        </section>
      ) : (
      <div className="voice-books-layout">
        <aside className="voice-books-library">
          <div className="voice-books-panel-heading"><strong>MY LIBRARY</strong><button type="button" onClick={loadBooks} disabled={loading} aria-label="Refresh library"><RefreshCw size={15} /></button></div>
          <form className="voice-books-upload" onSubmit={uploadBook}>
            <input ref={fileRef} type="file" accept=".txt,.md,.pdf,.epub,text/plain,application/pdf,application/epub+zip" required />
            <button type="submit" disabled={uploading}>{uploading ? 'ADDING BOOK…' : <><Upload size={15} /> ADD BOOK</>}</button>
            <small>TXT · MD · PDF · EPUB · 15 MB maximum</small>
          </form>
          <div className="voice-books-library-tools">
            <input
              type="search"
              value={libraryQuery}
              onChange={(event) => setLibraryQuery(event.target.value)}
              placeholder="Search title or author…"
              aria-label="Search books by title or author"
            />
            <div className="voice-books-library-filters">
              <select value={libraryFormat} onChange={(event) => setLibraryFormat(event.target.value)} aria-label="Filter books by format">
                <option value="all">All formats</option>
                <option value="pdf">PDF</option>
                <option value="epub">EPUB</option>
                <option value="txt">TXT</option>
                <option value="md">MD</option>
              </select>
              <select value={librarySort} onChange={(event) => setLibrarySort(event.target.value)} aria-label="Sort books">
                <option value="recent">Recently added</option>
                <option value="title">Title A–Z</option>
                <option value="author">Author A–Z</option>
                <option value="progress">Reading progress</option>
              </select>
            </div>
            <small>{visibleBooks.length} OF {books.length} BOOKS</small>
          </div>
          <div className="voice-books-list">
            {loading && books.length === 0 ? <div className="voice-books-empty">Loading library…</div> : books.length === 0 ? <div className="voice-books-empty">Your library is empty. Add a book to begin.</div> : visibleBooks.length === 0 ? <div className="voice-books-empty">No books match your search or filter.</div> : visibleBooks.map((book) => (
              <button type="button" key={book.id} className={`voice-book-item ${book.id === selectedId ? 'selected' : ''}`} onClick={() => { stopReading(); setSelectedId(book.id) }}>
                <FileText size={17} />
                <span className="voice-book-info">
                  <strong>{book.title}</strong>
                  <small>{book.author ? `${book.author} · ` : ''}{book.format} · {book.words.toLocaleString()} WORDS</small>
                  <span className="voice-book-progress">
                    <span className="voice-book-progress-track">
                      <span style={{ width: `${Math.min(100, Math.max(0, book.progress_percent || 0))}%` }} />
                    </span>
                    <small>{Number(book.progress_percent || 0).toFixed(1)}% READ</small>
                  </span>
                </span>
              </button>
            ))}
          </div>
        </aside>

        <div className="voice-books-reader">
          <div className="voice-books-reader-heading"><div><span>NOW READING</span><strong>{currentBook?.title || 'SELECT A BOOK'}</strong></div><span className="voice-books-voice-state"><Volume2 size={14} /> {voiceState}</span></div>
          {notice && <div className="voice-books-notice">{notice}</div>}
          {error && <div className="voice-books-error">{error}</div>}
          {!currentBook ? <div className="voice-books-empty reader-empty"><BookOpen size={30} /><strong>YOUR NEXT CHAPTER STARTS HERE</strong><span>Upload a TXT, Markdown, PDF, or EPUB book to begin.</span></div> : (
            <>
              <section className="voice-books-details">
                <div className="voice-books-details-heading">BOOK DETAILS</div>
                <div className="voice-books-details-grid">
                  <div><small>EDITION</small><strong>{currentBook.edition || 'Not specified'}</strong></div>
                  <div><small>AUTHOR</small><strong>{currentBook.author || 'Unknown author'}</strong></div>
                  <div><small>FORMAT</small><strong>{currentBook.format || 'Unknown'}</strong></div>
                  <div><small>LICENCE</small><strong>{currentBook.license || 'Not specified'}</strong></div>
                  <div><small>SOURCE</small><strong>{currentBook.source || 'Uploaded book'}</strong></div>
                  <div><small>WORD COUNT</small><strong>{Number(currentBook.words || 0).toLocaleString()}</strong></div>
                </div>
                <div className="voice-books-details-progress">
                  <div><small>READING PROGRESS</small><strong>{Number(currentBook.progress_percent || 0).toFixed(1)}%</strong></div>
                  <span><span style={{ width: `${Math.min(100, Math.max(0, currentBook.progress_percent || 0))}%` }} /></span>
                </div>
              </section>
              {section?.chapters?.length > 0 && (
                <div className="voice-books-chapter-tools">
                  <div className="voice-books-current-chapter">
                    <small>CURRENT STORY</small>
                    <strong>{section.current_chapter
                      ? `${section.current_chapter.number}. ${section.current_chapter.title}`
                      : 'Before the first story'}</strong>
                  </div>
                  <select
                    aria-label="Jump to story"
                    value={section.current_chapter?.offset ?? ''}
                    onChange={event => {
                      if (event.target.value !== '') {
                        loadSection(selectedId, Number(event.target.value))
                      }
                    }}
                  >
                    <option value="">JUMP TO STORY</option>
                    {section.chapters.map(chapter => (
                      <option key={chapter.offset} value={chapter.offset}>
                        {chapter.number}. {chapter.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="voice-books-reader-settings">
                <strong>READER SETTINGS</strong>

                <label>
                  FONT SIZE
                  <select value={readerSettings.fontSize}
                    onChange={e => updateReaderSettings('fontSize', Number(e.target.value))}>
                    <option value={12}>Small</option>
                    <option value={14}>Medium</option>
                    <option value={16}>Large</option>
                    <option value={19}>Extra large</option>
                  </select>
                </label>

                <label>
                  THEME
                  <select value={readerSettings.theme}
                    onChange={e => updateReaderSettings('theme', e.target.value)}>
                    <option value="dark">Dark</option>
                    <option value="black">Midnight black</option>
                    <option value="sepia">Sepia</option>
                    <option value="light">Light</option>
                  </select>
                </label>

                <label>
                  LINE SPACING
                  <select value={readerSettings.lineSpacing}
                    onChange={e => updateReaderSettings('lineSpacing', e.target.value)}>
                    <option value="compact">Compact</option>
                    <option value="normal">Normal</option>
                    <option value="relaxed">Relaxed</option>
                  </select>
                </label>

                <label>
                  READING WIDTH
                  <select value={readerSettings.width}
                    onChange={e => updateReaderSettings('width', e.target.value)}>
                    <option value="narrow">Narrow</option>
                    <option value="comfortable">Comfortable</option>
                    <option value="wide">Wide</option>
                  </select>
                </label>
              </div>

              <div
                className={`voice-books-text reader-theme-${readerSettings.theme} reader-width-${readerSettings.width} reader-spacing-${readerSettings.lineSpacing}`}
                style={{ fontSize: `${readerSettings.fontSize}px` }}
              >
                {loading ? 'Loading book section…' : section?.text || 'No readable text was found in this section.'}
              </div>
              {explanation && <div className="voice-books-explanation"><div><Sparkles size={15} /> WEDNESDAY AI EXPLAINS</div><p>{explanation}</p></div>}
              <div className="voice-books-actions">
                <button type="button" onClick={() => speak(readText)} disabled={!readText}><Play size={15} /> {explanation ? 'LISTEN TO EXPLANATION' : 'READ ALOUD'}</button>
                <button type="button" onClick={pauseReading} disabled={!readText}><Pause size={15} /> PAUSE / RESUME</button>
                <button type="button" onClick={stopReading}><Square size={14} /> STOP</button>
                <button type="button" onClick={explainSection} disabled={!section?.text || explaining}>{explaining ? <RefreshCw size={15} className="voice-books-spin" /> : <Sparkles size={15} />} {explaining ? 'THINKING…' : 'EXPLAIN THIS SECTION'}</button>
                <button
                  type="button"
                  onClick={generateFlashcards}
                  disabled={!section?.text || generatingFlashcards}
                >
                  {generatingFlashcards
                    ? <RefreshCw size={15} className="voice-books-spin" />
                    : <Sparkles size={15} />}
                  {generatingFlashcards ? 'GENERATING CARDS…' : 'GENERATE FLASHCARDS'}
                </button>
              </div>
              <div className="voice-books-reading-tools">
                <button type="button" onClick={saveBookmark}
                  disabled={!section?.text || savingBookmark}>
                  <Bookmark size={15} />
                  {savingBookmark ? 'SAVING…' : 'BOOKMARK THIS SECTION'}
                </button>
                <span>Progress is saved automatically when you open a section.</span>
              </div>

              {bookmarks.length > 0 && (
                <div className="voice-books-bookmarks">
                  <strong>SAVED BOOKMARKS ({bookmarks.length})</strong>
                  {bookmarks.map(bookmark => (
                    <div className="voice-books-bookmark" key={bookmark.id}>
                      <button type="button"
                        className="voice-books-bookmark-open"
                        onClick={() => loadSection(selectedId, bookmark.offset)}>
                        <span>{bookmark.excerpt || `Saved position ${Number(bookmark.offset).toLocaleString()}`}</span>
                        <small>POSITION {Number(bookmark.offset).toLocaleString()}</small>
                      </button>
                      <button type="button"
                        className="voice-books-bookmark-delete"
                        onClick={() => removeBookmark(bookmark.id)}
                        aria-label="Delete bookmark">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="voice-books-pagination">
                <span>{section ? `${Math.min(section.offset + section.text.length, section.total_characters).toLocaleString()} / ${section.total_characters.toLocaleString()} CHARACTERS` : ' '}</span>
                <div><button type="button" disabled={!section?.previous_offset || loading} onClick={() => loadSection(selectedId, section.previous_offset)}><ChevronLeft size={15} /> PREVIOUS</button><button type="button" disabled={!section?.next_offset || loading} onClick={() => loadSection(selectedId, section.next_offset)}>NEXT SECTION <ChevronRight size={15} /></button></div>
              </div>
              <button type="button" className="voice-books-remove" onClick={() => deleteBook(currentBook)}><Trash2 size={14} /> REMOVE BOOK</button>
            </>
          )}
        </div>
      </div>
      )}
      <div className="voice-books-footnote">BOOK CONTENT STAYS IN YOUR PRIVATE WEDNESDAY AI BACKEND. AI EXPLANATIONS USE YOUR CONFIGURED LOCAL MODEL.</div>
    </section>
  )
}
