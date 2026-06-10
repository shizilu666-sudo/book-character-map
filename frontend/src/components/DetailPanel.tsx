import { useState } from 'react'
import type { DetailPanelMode, Character, Relation } from '../types'
import { getFactionColor } from '../types'
import { getEdition } from '../utils/api'
import PersonalityRadar from './PersonalityRadar'

interface DetailPanelProps {
  detail: DetailPanelMode
  onSelectCharacter: (character: Character) => void
  onClose: () => void
  workId?: string
  editionId?: string
  onAliasUpdate?: () => void | Promise<void>
}

export default function DetailPanel({ detail, onSelectCharacter, onClose, workId, editionId, onAliasUpdate }: DetailPanelProps) {
  if (detail.type === 'empty') {
    return (
      <div className="h-full flex flex-col items-center justify-center px-6 text-center">
        <p className="eyebrow mb-3">Reading note</p>
        <p className="text-caption text-text-muted leading-loose">
          点击人物或关系<br />展开阅读札记
        </p>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      <div className="flex justify-end px-3 pt-2.5">
        <button onClick={onClose} className="btn-ghost w-6 h-6">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-5">
        {detail.type === 'character' && <CharacterDetail detail={detail} onSelectCharacter={onSelectCharacter} workId={workId} editionId={editionId} onAliasUpdate={onAliasUpdate} />}
        {detail.type === 'relation' && <RelationDetail detail={detail} onSelectCharacter={onSelectCharacter} />}
        {detail.type === 'event' && <EventDetail detail={detail} onSelectCharacter={onSelectCharacter} />}
      </div>
    </div>
  )
}

function CharacterDetail({ detail, onSelectCharacter, workId, editionId, onAliasUpdate }: {
  detail: { type: 'character'; character: Character; relatedCharacters: Array<{ character: Character; relation: Relation }> }
  onSelectCharacter: (c: Character) => void
  workId?: string
  editionId?: string
  onAliasUpdate?: () => void | Promise<void>
}) {
  const { character, relatedCharacters } = detail
  const color = getFactionColor(character.faction)
  const [editingAliases, setEditingAliases] = useState(false)
  const [aliases, setAliases] = useState<string[]>([])
  const [editionName, setEditionName] = useState(character.name)
  const [newAlias, setNewAlias] = useState('')
  const [saving, setSaving] = useState(false)
  const [aliasError, setAliasError] = useState('')

  async function startEditAliases() {
    if (!workId || !editionId) return
    setAliasError('')
    try {
      const edition = await getEdition(workId, editionId)
      setAliases(edition.characterAliases?.[character.id] || [])
      setEditionName(edition.characterNames?.[character.id] || character.name)
      setEditingAliases(true)
    } catch (e: any) {
      setAliasError(e.message || '加载别名失败')
    }
  }

  async function saveAliases() {
    if (!workId || !editionId) return
    setSaving(true); setAliasError('')
    try {
      const edition = await getEdition(workId, editionId)
      const allAliases = { ...edition.characterAliases, [character.id]: aliases }
      const allNames = { ...edition.characterNames, [character.id]: editionName.trim() || character.name }
      const res = await fetch(`/api/works/${encodeURIComponent(workId)}/editions/${encodeURIComponent(editionId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterAliases: allAliases, characterNames: allNames }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: '保存失败' }))
        setAliasError(err.error || '保存失败')
        return
      }
      setEditingAliases(false)
      await onAliasUpdate?.()
    } catch (e: any) {
      setAliasError(e.message || '网络错误')
    } finally { setSaving(false) }
  }

  function addAlias() {
    const a = newAlias.trim()
    if (a && !aliases.includes(a)) { setAliases([...aliases, a]); setNewAlias('') }
  }

  function removeAlias(i: number) {
    setAliases(aliases.filter((_, idx) => idx !== i))
  }

  return (<>
    <div>
      <div className="flex items-center gap-3 mb-3">
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-caption font-semibold text-white shrink-0 font-serif" style={{ backgroundColor: color }}>{character.name[0]}</div>
        <div>
          <p className="eyebrow mb-1">Character note</p>
          <h2 className="literary-title text-title text-text">{character.name}</h2>
          <div className="flex items-center gap-2 mt-0.5">
            <span className="tag" style={{ backgroundColor: `${color}18`, color }}>{character.faction}</span>
            <span className="text-tiny text-text-muted">{character.role}</span>
          </div>
        </div>
      </div>

      {/* 别名显示/编辑 */}
      {workId && editionId && (
        <div className="mb-3">
          {aliasError && !editingAliases && (
            <div className="text-tiny text-red-400 mb-1">{aliasError}</div>
          )}
          {editingAliases ? (
            <div className="panel-inset p-2 space-y-1.5">
              <div className="text-tiny text-text-muted mb-1">编辑别名</div>
              <input value={editionName} onChange={e => setEditionName(e.target.value)}
                placeholder="当前译本中的人物名称" className="input !py-0.5 text-tiny" />
              {aliasError && <div className="text-tiny text-red-400">{aliasError}</div>}
              {aliases.map((a, i) => (
                <div key={i} className="flex items-center gap-1">
                  <span className="text-caption text-text flex-1">{a}</span>
                  <button onClick={() => removeAlias(i)} className="text-tiny text-text-muted hover:text-red-400">✕</button>
                </div>
              ))}
              <div className="flex gap-1">
                <input value={newAlias} onChange={e => setNewAlias(e.target.value)} onKeyDown={e => e.key === 'Enter' && addAlias()}
                  placeholder="添加别名" className="input !py-0.5 text-tiny flex-1" />
                <button onClick={addAlias} className="btn-secondary !py-0.5 !px-2 text-tiny">+</button>
              </div>
              <div className="flex gap-1">
                <button onClick={saveAliases} className="btn-primary !py-0.5 flex-1 text-tiny" disabled={saving}>{saving ? '...' : '保存'}</button>
                <button onClick={() => setEditingAliases(false)} className="btn-secondary !py-0.5 text-tiny">取消</button>
              </div>
            </div>
          ) : (
            <button onClick={startEditAliases} className="text-tiny text-text-muted hover:text-accent transition-colors">
              编辑别名
            </button>
          )}
        </div>
      )}

      <div className="flex items-center gap-2 text-tiny text-text-muted mb-3 tabular-nums">
        <span className="font-mono">IMP</span>
        <div className="flex-1 h-px bg-border relative"><div className="absolute left-0 top-0 h-full bg-accent" style={{ width: `${character.importance * 10}%` }} /></div>
        <span className="font-mono">{character.importance}/10</span>
      </div>
      <p className="text-caption text-text-secondary leading-relaxed">{character.description}</p>
    </div>

    {/* 性格雷达图 */}
    {character.personality && Object.keys(character.personality).length > 0 && (
      <div>
        <h3 className="text-tiny text-text-muted mb-2">性格维度</h3>
        <div className="flex justify-center">
          <PersonalityRadar character={character} />
        </div>
      </div>
    )}

    {character.events.length > 0 && (<div>
      <h3 className="text-tiny text-text-muted mb-2">关键事件</h3>
      <div className="space-y-1.5">
        {character.events.map((ev, i) => (
          <div key={i} className="flex items-start gap-2 text-caption text-text-secondary">
            <span className="mt-1.5 w-1 h-1 shrink-0" style={{ backgroundColor: color }} />
            <span className="leading-relaxed">{ev}</span>
          </div>
        ))}
      </div>
    </div>)}

    {relatedCharacters.length > 0 && (<div>
      <h3 className="text-tiny text-text-muted mb-2">相关人物 ({relatedCharacters.length})</h3>
      <div className="space-y-px">
        {relatedCharacters.map(({ character: rel, relation }, i) => (
          <button key={i} onClick={() => onSelectCharacter(rel)}
            className="w-full text-left px-3 py-2 hover:bg-surface-overlay transition-colors flex items-center gap-2.5">
            <div className="w-5 h-5 rounded-full flex items-center justify-center text-tiny text-white shrink-0 font-serif"
              style={{ backgroundColor: getFactionColor(rel.faction) }}>{rel.name[0]}</div>
            <div className="flex-1 min-w-0">
              <div className="text-caption text-text truncate">{rel.name}</div>
              <div className="text-tiny text-text-muted truncate">{relation.type} · {relation.description}</div>
            </div>
          </button>
        ))}
      </div>
    </div>)}
  </>)
}

function RelationDetail({ detail, onSelectCharacter }: {
  detail: { type: 'relation'; relation: Relation; sourceCharacter: Character; targetCharacter: Character }
  onSelectCharacter: (c: Character) => void
}) {
  const { relation, sourceCharacter, targetCharacter } = detail
  return (<>
    <div>
      <p className="eyebrow mb-2">Relation note</p>
      <h2 className="literary-title text-title text-text mb-3">关系详情</h2>
      <div className="flex items-center justify-center gap-3 my-4">
        <button onClick={() => onSelectCharacter(sourceCharacter)} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-overlay transition-colors">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-tiny text-white font-serif"
            style={{ backgroundColor: getFactionColor(sourceCharacter.faction) }}>{sourceCharacter.name[0]}</div>
          <span className="text-caption text-text">{sourceCharacter.name}</span>
        </button>
        <div className="flex flex-col items-center">
          <span className="tag mb-1">{relation.type}</span>
          <div className="flex gap-0.5">
            {Array.from({ length: 10 }, (_, i) => (
              <div key={i} className={`w-1 h-1 ${i < relation.strength ? 'bg-accent' : 'bg-border'}`} />
            ))}
          </div>
        </div>
        <button onClick={() => onSelectCharacter(targetCharacter)} className="flex items-center gap-2 px-3 py-2 hover:bg-surface-overlay transition-colors">
          <div className="w-7 h-7 rounded-full flex items-center justify-center text-tiny text-white font-serif"
            style={{ backgroundColor: getFactionColor(targetCharacter.faction) }}>{targetCharacter.name[0]}</div>
          <span className="text-caption text-text">{targetCharacter.name}</span>
        </button>
      </div>
      <p className="text-caption text-text-secondary leading-relaxed">{relation.description}</p>
    </div>
    {relation.events.length > 0 && (<div>
      <h3 className="text-tiny text-text-muted mb-2">相关事件</h3>
      <div className="space-y-1.5">
        {relation.events.map((ev, i) => (
          <div key={i} className="flex items-start gap-2 text-caption text-text-secondary">
            <span className="mt-1.5 w-1 h-1 bg-accent shrink-0" />
            <span className="leading-relaxed">{ev}</span>
          </div>
        ))}
      </div>
    </div>)}
  </>)
}

function EventDetail({ detail, onSelectCharacter }: {
  detail: { type: 'event'; event: import('../types').KeyEvent; relatedCharacters: Character[] }
  onSelectCharacter: (c: Character) => void
}) {
  const { event, relatedCharacters } = detail
  return (<>
    <div>
      <p className="eyebrow mb-2">Event note</p>
      <h2 className="literary-title text-title text-text mb-2">{event.title}</h2>
      <p className="text-caption text-text-secondary leading-relaxed">{event.description}</p>
    </div>
    {relatedCharacters.length > 0 && (<div>
      <h3 className="text-tiny text-text-muted mb-2">相关人物</h3>
      <div className="flex flex-wrap gap-1">
        {relatedCharacters.map(ch => (
          <button key={ch.id} onClick={() => onSelectCharacter(ch)}
            className="flex items-center gap-1 px-2 py-1 hover:bg-surface-overlay transition-colors">
            <div className="w-4 h-4 rounded-full flex items-center justify-center text-tiny text-white font-serif"
              style={{ backgroundColor: getFactionColor(ch.faction) }}>{ch.name[0]}</div>
            <span className="text-tiny text-text">{ch.name}</span>
          </button>
        ))}
      </div>
    </div>)}
  </>)
}
