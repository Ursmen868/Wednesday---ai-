import { useEffect, useMemo, useState } from 'react'
import CodeMirror from '@uiw/react-codemirror'
import { python } from '@codemirror/lang-python'
import { oneDark } from '@codemirror/theme-one-dark'
import {
  Files, Search, GitBranch, Settings, Plus, Folder,
  FileCode2, Terminal, Download, ChevronDown,
  ChevronRight, X
} from 'lucide-react'
import './OSSStudio.css'

const initialFiles = {
  'main.py': 'print("Hello from WEDNESDAY")\\n',
  'README.md': '# My Project\\n\\nWelcome to OSS Code Studio.\\n',
  'app.js': 'console.log("WEDNESDAY AI");\\n',
}

const STORAGE_KEY = 'wednesday-oss-studio-files-v1'

export default function OSSStudio() {
  const [files, setFiles] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return saved ? JSON.parse(saved) : initialFiles
    } catch {
      return initialFiles
    }
  })

  const [activeFile, setActiveFile] = useState('main.py')
  const [openFiles, setOpenFiles] = useState(['main.py'])
  const [panel, setPanel] = useState('terminal')
  const [activity, setActivity] = useState('files')
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [, setMessage] = useState('Independent workspace initialized.')

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files))
  }, [files])

  const currentCode = files[activeFile] ?? ''

  const extensions = useMemo(
    () => activeFile.endsWith('.py') ? [python()] : [],
    [activeFile]
  )

  function openFile(name) {
    setActiveFile(name)
    setOpenFiles(old => old.includes(name) ? old : [...old, name])
  }

  function updateCode(value) {
    setFiles(old => ({ ...old, [activeFile]: value }))
  }

  function createFile(event) {
    event.preventDefault()
    const name = newName.trim()
    if (!name || name.includes('/') || name.includes('..')) return
    if (Object.hasOwn(files, name)) {
      setMessage('That filename already exists.')
      return
    }
    setFiles(old => ({ ...old, [name]: '' }))
    setOpenFiles(old => [...old, name])
    setActiveFile(name)
    setNewName('')
    setCreating(false)
    setMessage(`Created ${name}`)
  }

  function closeTab(name) {
    const remaining = openFiles.filter(item => item !== name)
    setOpenFiles(remaining)
    if (activeFile === name && remaining.length) {
      setActiveFile(remaining[remaining.length - 1])
    }
  }

  function downloadFile() {
    const blob = new Blob([currentCode], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = activeFile
    anchor.click()
    URL.revokeObjectURL(url)
    setMessage(`Downloaded ${activeFile}`)
  }

  return (
    <div className="oss-ide">
      <div className="oss-ide-toolbar">
        <div className="oss-ide-brand">
          <span className="oss-ide-brand-mark">W</span>
          <strong>OSS CODE STUDIO</strong>
          <span className="oss-ide-edition">INDEPENDENT EDITION</span>
        </div>
        <div className="oss-ide-actions">
          <button onClick={() => setCreating(true)} title="New file"><Plus size={16}/> New</button>
          <button onClick={downloadFile} title="Download current file"><Download size={16}/> Export</button>
          <button onClick={() => setPanel('terminal')} title="Open terminal"><Terminal size={16}/></button>
        </div>
      </div>

      <div className="oss-ide-workspace">
        <aside className="oss-ide-activity">
          <button className={activity === 'files' ? 'selected' : ''} onClick={() => setActivity('files')} title="Explorer"><Files/></button>
          <button className={activity === 'search' ? 'selected' : ''} onClick={() => setActivity('search')} title="Search"><Search/></button>
          <button className={activity === 'git' ? 'selected' : ''} onClick={() => setActivity('git')} title="Source control"><GitBranch/></button>
          <button className={activity === 'settings' ? 'selected' : ''} onClick={() => setActivity('settings')} title="Settings"><Settings/></button>
        </aside>

        <aside className="oss-ide-explorer">
          <div className="oss-ide-side-heading">
            {activity === 'files' ? 'EXPLORER' : activity.toUpperCase()}
          </div>
          {activity === 'files' ? (
            <>
              <div className="oss-ide-folder"><ChevronDown size={14}/><Folder size={15}/> WEDNESDAY-PROJECT</div>
              {Object.keys(files).sort().map(name => (
                <button key={name} className={`oss-ide-file ${activeFile === name ? 'active' : ''}`} onClick={() => openFile(name)}>
                  <FileCode2 size={14}/>{name}
                </button>
              ))}
              {creating && (
                <form className="oss-ide-new-file" onSubmit={createFile}>
                  <input autoFocus value={newName} onChange={e => setNewName(e.target.value)} placeholder="filename.ext"/>
                  <button type="submit">Create</button>
                  <button type="button" onClick={() => setCreating(false)}>Cancel</button>
                </form>
              )}
            </>
          ) : (
            <div className="oss-ide-placeholder">
              {activity === 'search' ? 'Workspace search will be added in a later phase.' :
               activity === 'git' ? 'Git integration is not connected yet.' :
               'Editor settings will be added in a later phase.'}
            </div>
          )}
        </aside>

        <main className="oss-ide-main">
          <div className="oss-ide-tabs">
            {openFiles.map(name => (
              <button key={name} className={activeFile === name ? 'active' : ''} onClick={() => setActiveFile(name)}>
                <FileCode2 size={13}/>{name}
                <span onClick={e => { e.stopPropagation(); closeTab(name) }}><X size={12}/></span>
              </button>
            ))}
          </div>

          <div className="oss-ide-breadcrumb">
            <Folder size={13}/> WEDNESDAY-PROJECT <ChevronRight size={12}/> {activeFile}
          </div>

          <div className="oss-ide-editor">
            {activeFile ? (
              <CodeMirror
                value={currentCode}
                height="100%"
                theme={oneDark}
                extensions={extensions}
                onChange={updateCode}
                basicSetup={{
                  lineNumbers: true,
                  foldGutter: true,
                  highlightActiveLine: true,
                  autocompletion: true,
                  bracketMatching: true,
                  closeBrackets: true,
                }}
              />
            ) : <div className="oss-ide-placeholder">Select a file to begin editing.</div>}
          </div>

          <section className="oss-ide-bottom">
            <div className="oss-ide-panel-tabs">
              <button className={panel === 'terminal' ? 'active' : ''} onClick={() => setPanel('terminal')}>TERMINAL</button>
              <button className={panel === 'output' ? 'active' : ''} onClick={() => setPanel('output')}>OUTPUT</button>
              <button className={panel === 'problems' ? 'active' : ''} onClick={() => setPanel('problems')}>PROBLEMS</button>
            </div>
            <div className="oss-ide-panel-content">
              {panel === 'terminal'
                ? <><span className="oss-ide-prompt">wednesday $</span> Browser execution runtime is not connected yet.</>
                : panel === 'output'
                ? 'Execution output will appear here when a runtime is connected.'
                : 'No editor diagnostics available yet.'}
            </div>
          </section>

          <footer className="oss-ide-status">
            <span>INDEPENDENT WORKSPACE</span>
            <span>{activeFile || 'No file'} · UTF-8</span>
            <span>LOCAL BROWSER STORAGE</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
