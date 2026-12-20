import { useEffect, useState } from 'react'

const BAR_COUNT = 32

export default function SceneVoiceActivity() {
  const [speaking, setSpeaking] = useState(false)
  const [spokenText, setSpokenText] = useState('Waiting for WEDNESDAY voice output.')

  useEffect(() => {
    const onSpeechState = (event) => {
      setSpeaking(event.detail?.state === 'speaking')
    }

    const onAnnouncement = (event) => {
      const text = event.detail?.text
      if (typeof text === 'string' && text.trim()) {
        setSpokenText(text.trim().slice(0, 180))
      }
    }

    window.addEventListener('hellbot:speech-state', onSpeechState)
    window.addEventListener('hellbot:announce', onAnnouncement)

    return () => {
      window.removeEventListener('hellbot:speech-state', onSpeechState)
      window.removeEventListener('hellbot:announce', onAnnouncement)
    }
  }, [])

  return (
    <section className="scene-voice-panel">
      <div className="scene-panel-heading">
        <span>VOICE OUTPUT ACTIVITY</span>
        <span className={speaking ? 'voice-live' : ''}>
          {speaking ? 'SPEAKING' : 'VOICE IDLE'}
        </span>
      </div>

      <div className={`scene-voice-bars ${speaking ? 'is-speaking' : ''}`}>
        {Array.from({ length: BAR_COUNT }, (_, index) => (
          <span
            key={index}
            style={{ '--bar-index': index, '--bar-height': `${12 + ((index * 17) % 27)}%` }}
          />
        ))}
      </div>

      <p className="scene-voice-caption">{spokenText}</p>
      <div className="scene-voice-note">
        VISUALIZATION FOLLOWS SPEECH SYNTHESIS EVENTS; IT IS NOT AN AUDIO SPECTRUM ANALYSER.
      </div>
    </section>
  )
}
