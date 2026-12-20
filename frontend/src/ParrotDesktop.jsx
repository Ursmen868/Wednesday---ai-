import { useState } from 'react'
import {
  Terminal, Folder, Code2, Settings, Activity,
  Network, Shield, Search, Menu, X, Minus,
  Maximize2, ChevronRight, Power, HardDrive,
  Monitor, Command, Wifi, Battery,
  PanelLeftClose, PanelLeftOpen
} from 'lucide-react'
import TerminalConsole from './TerminalConsole'
import './ParrotDesktop.css'

const apps = [
  { id: 'terminal', name: 'Terminal', icon: Terminal },
  { id: 'files', name: 'File Manager', icon: Folder },
  { id: 'editor', name: 'Code Editor', icon: Code2 },
  { id: 'monitor', name: 'System Monitor', icon: Activity },
  { id: 'network', name: 'Network', icon: Network },
  { id: 'settings', name: 'Settings', icon: Settings },
]

export default function ParrotDesktop({ onExit }) {
  const [open, setOpen] = useState([])
  const [active, setActive] = useState('')
  const [launcher, setLauncher] = useState(false)
  const [sidebar, setSidebar] = useState(true)
  const [maximized, setMaximized] = useState({})
  const [clock] = useState(() => new Date())

  const launch = id => {
    setOpen(old => old.includes(id) ? old : [...old, id])
    setActive(id)
    setLauncher(false)
  }

  const close = id => {
    setOpen(old => old.filter(x => x !== id))
    if (active === id) setActive(open.filter(x => x !== id).at(-1) || '')
  }

  const app = apps.find(a => a.id === active)
  const Icon = app?.icon

  return (
    <main className="hb-desktop">
      <header className="hb-topbar">
        <button className="hb-brand" onClick={() => setLauncher(!launcher)}>
          <span className="hb-brand-mark">W</span>
          <span>WEDNESDAY AI <small>WORKSPACE</small></span>
        </button>

        <div className="hb-top-center">
          <span className="hb-live-dot" /> LOCAL WORKSPACE
        </div>

        <div className="hb-status">
          <Wifi size={15}/>
          <Battery size={16}/>
          <span>{clock.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</span>
          <button className="hb-icon-button" onClick={() => setLauncher(!launcher)}>
            <Menu size={19}/>
          </button>
        </div>
      </header>

      <div className="hb-body">
        {sidebar && (
          <aside className="hb-sidebar">
            <div className="hb-sidebar-heading">WORKSPACE</div>
            <button className="hb-side-item selected" onClick={() => setActive('')}>
              <Monitor size={18}/> Desktop
            </button>
            <div className="hb-sidebar-heading">APPLICATIONS</div>
            {apps.map(a => {
              const I = a.icon
              return (
                <button key={a.id}
                  className={`hb-side-item ${active === a.id ? 'selected' : ''}`}
                  onClick={() => launch(a.id)}>
                  <I size={18}/>{a.name}
                  {open.includes(a.id) && <span className="hb-running"/>}
                </button>
              )
            })}
            <div className="hb-sidebar-bottom">
              <div className="hb-runtime-card">
                <span className="hb-runtime-dot"/>
                <div><b>Local runtime</b><small>Connection pending</small></div>
              </div>
              <button className="hb-side-item" onClick={onExit}>
                <Power size={18}/> Exit workspace
              </button>
              <button className="hb-collapse" onClick={() => setSidebar(false)}>
                <PanelLeftClose size={17}/> Collapse sidebar
              </button>
            </div>
          </aside>
        )}

        {!sidebar && (
          <button className="hb-expand" onClick={() => setSidebar(true)}>
            <PanelLeftOpen size={19}/>
          </button>
        )}

        <section className="hb-workarea">
          {!active && (
            <div className="hb-welcome">
              <div className="hb-welcome-mark">W</div>
              <div className="hb-eyebrow">WEDNESDAY AI / LOCAL WORKSPACE</div>
              <h1>Your workspace.<br/><span>Your control.</span></h1>
              <p>A local Linux workspace, designed for your phone and desktop.</p>
              <button className="hb-primary" onClick={() => setLauncher(true)}>
                <Command size={17}/> Open applications
              </button>

              <div className="hb-app-grid">
                {apps.slice(0,4).map(a => {
                  const I = a.icon
                  return (
                    <button className="hb-app-tile" key={a.id} onClick={() => launch(a.id)}>
                      <span className="hb-app-icon"><I size={23}/></span>
                      <b>{a.name}</b>
                      <small>Open application <ChevronRight size={12}/></small>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {active && app && (
            <section className={`hb-window ${maximized[active] ? 'maximized' : ''}`}>
              <div className="hb-window-title">
                <span><Icon size={17}/>{app.name}</span>
                <div className="hb-window-controls">
                  <button onClick={() => close(active)} title="Close"><Minus size={16}/></button>
                  <button onClick={() => setMaximized(p => ({...p,[active]:!p[active]}))} title="Maximize"><Maximize2 size={15}/></button>
                  <button onClick={() => close(active)} title="Close"><X size={17}/></button>
                </div>
              </div>
              {active === 'terminal' ? (
                <TerminalConsole />
              ) : (
                <div className="hb-window-content">
                  <div className="hb-connection-symbol"><HardDrive size={32}/></div>
                  <h2>{app.name}</h2>
                  <p>This application is waiting for the local Linux runtime connection.</p>
                  <div className="hb-connection-status">
                    <span className="hb-runtime-dot"/> Runtime not connected
                  </div>
                  <small className="hb-hint">
                    No simulated commands or sample files are being presented as real data.
                  </small>
                </div>
              )}
            </section>
          )}

          <div className="hb-bottom-info">
            <span><Shield size={13}/> LOCAL WORKSPACE</span>
            <span>LINUX RUNTIME: NOT CONNECTED</span>
          </div>
        </section>
      </div>

      {launcher && (
        <div className="hb-launcher-backdrop" onClick={() => setLauncher(false)}>
          <section className="hb-launcher" onClick={e => e.stopPropagation()}>
            <div className="hb-launcher-head">
              <div><small>WEDNESDAY AI</small><h2>Applications</h2></div>
              <button onClick={() => setLauncher(false)}><X size={20}/></button>
            </div>
            <div className="hb-search"><Search size={17}/><span>Choose an application</span></div>
            <div className="hb-launcher-grid">
              {apps.map(a => {
                const I = a.icon
                return <button key={a.id} onClick={() => launch(a.id)}>
                  <span className="hb-app-icon"><I size={24}/></span>
                  <b>{a.name}</b>
                </button>
              })}
            </div>
            <div className="hb-launcher-foot">Local workspace · WEDNESDAY AI</div>
          </section>
        </div>
      )}

      <nav className="hb-dock">
        <button className="hb-dock-home" onClick={() => {setActive('');setLauncher(false)}}>
          <Command size={21}/>
        </button>
        {apps.slice(0,5).map(a => {
          const I = a.icon
          return <button key={a.id}
            className={`hb-dock-item ${active === a.id ? 'active' : ''}`}
            onClick={() => launch(a.id)} title={a.name}>
            <I size={20}/>
            {open.includes(a.id) && <i/>}
          </button>
        })}
        <span className="hb-dock-spacer"/>
        <button className="hb-dock-exit" onClick={onExit}><Power size={19}/></button>
      </nav>
    </main>
  )
}
