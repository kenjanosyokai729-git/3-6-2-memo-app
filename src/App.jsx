import { useEffect, useState } from 'react'
import './App.css'

const CATEGORIES = ['仕事', '個人', 'アイデア']
const ALL = 'すべて'
const STORAGE_KEY = 'memos'

const BROKEN_MESSAGE =
  '保存されていたメモを読めませんでした。次に保存するとき、元のデータを消さずに別の名前で残します。'
const SAVE_ERROR_MESSAGE =
  '保存できませんでした。変更は反映していません。ブラウザの空き容量や設定を確かめてください。'

// 保存されている文字列をメモに直す。読めない形なら null
const parseMemos = (raw) => {
  if (raw === null) return []
  try {
    const saved = JSON.parse(raw)
    if (!Array.isArray(saved)) return null
    return saved.every((memo) => memo && typeof memo === 'object') ? saved : null
  } catch {
    return null
  }
}

// 読めなければ memos は null
const loadMemos = () => {
  try {
    const memos = parseMemos(localStorage.getItem(STORAGE_KEY))
    return memos ? { memos, error: '' } : { memos: null, error: BROKEN_MESSAGE }
  } catch {
    return { memos: null, error: SAVE_ERROR_MESSAGE }
  }
}

// 保存されている最新のメモに change を当てて保存する。
// 画面が持つ古い一覧で上書きすると、別のタブで足したメモが消えるため、毎回読み直す。
// 読めない形になっていたら、元の文字列を控えてから、画面に出ている shown に当てる。
// 保存できなければ例外を投げ、保存済みの内容は変えない。
const saveChange = (change, shown) => {
  const raw = localStorage.getItem(STORAGE_KEY)
  const current = parseMemos(raw)
  const next = change(current ?? shown)
  if (current) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    return next
  }
  const backupKey = `${STORAGE_KEY}-broken-${Date.now()}`
  localStorage.setItem(backupKey, raw)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch (e) {
    localStorage.removeItem(backupKey) // 元の文字列は残っているので、控えを重ねない
    throw e
  }
  return next
}

const formatDateTime = (iso) => {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '日時不明'
  return new Intl.DateTimeFormat('ja-JP', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function App() {
  const [text, setText] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [filter, setFilter] = useState(ALL)
  const [{ memos, error }, setStored] = useState(() => {
    const loaded = loadMemos()
    return { ...loaded, memos: loaded.memos ?? [] }
  })
  const [editing, setEditing] = useState(null) // 編集を始めたときのメモ
  const [editText, setEditText] = useState('')

  // 別のタブで保存されたら、この画面にも取り込む（key が null なのは全部消されたとき）
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== STORAGE_KEY && e.key !== null) return
      const loaded = loadMemos()
      // 読めないときは、画面に出ている一覧を残す
      setStored((prev) => ({ ...loaded, memos: loaded.memos ?? prev.memos }))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // 保存できてから画面を変える。保存できたかどうかを返す
  const update = (change) => {
    try {
      setStored({ memos: saveChange(change, memos), error: '' })
      return true
    } catch {
      setStored((prev) => ({ ...prev, error: SAVE_ERROR_MESSAGE }))
      return false
    }
  }

  const handleAdd = (e) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed) return
    const saved = update((prev) => [
      {
        id: crypto.randomUUID(),
        text: trimmed,
        category,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ])
    if (saved) setText('')
  }

  const handleDelete = (id) => {
    const saved = update((prev) => prev.filter((memo) => memo.id !== id))
    if (saved && editing?.id === id) setEditing(null)
  }

  const startEdit = (memo) => {
    setEditing(memo)
    setEditText(memo.text)
  }

  const cancelEdit = () => setEditing(null)

  const handleSave = (e) => {
    e.preventDefault()
    const trimmed = editText.trim()
    if (!trimmed) return
    // 別のタブで消されていたら、書いた文章を失わないように、メモとして足し直す
    const saved = update((prev) =>
      prev.some((memo) => memo.id === editing.id)
        ? prev.map((memo) =>
            memo.id === editing.id ? { ...memo, text: trimmed } : memo,
          )
        : [{ ...editing, text: trimmed }, ...prev],
    )
    if (saved) setEditing(null)
  }

  const filteredMemos =
    filter === ALL ? memos : memos.filter((memo) => memo.category === filter)
  const editingRemoved =
    editing !== null && !memos.some((memo) => memo.id === editing.id)
  const visibleMemos = editingRemoved ? [editing, ...filteredMemos] : filteredMemos

  return (
    <main className="app">
      <h1>メモアプリ</h1>

      <form className="memo-form" onSubmit={handleAdd}>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="カテゴリ"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="メモを入力"
          aria-label="メモ"
        />
        <button type="submit" disabled={!text.trim()}>
          追加
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="filter-bar" role="group" aria-label="カテゴリで絞り込み">
        {[ALL, ...CATEGORIES].map((c) => (
          <button
            key={c}
            type="button"
            className={filter === c ? 'filter-btn active' : 'filter-btn'}
            aria-pressed={filter === c}
            onClick={() => setFilter(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {editingRemoved && (
        <p className="error" role="alert">
          編集中のメモは、別のタブで消されました。「保存」を押すと、メモとして足し直します。
        </p>
      )}

      <ul className="memo-list">
        {visibleMemos.map((memo) => (
          <li key={memo.id} className="memo-item">
            {editing?.id === memo.id ? (
              <form className="memo-form" onSubmit={handleSave}>
                <input
                  type="text"
                  value={editText}
                  onChange={(e) => setEditText(e.target.value)}
                  aria-label="メモを編集"
                  autoFocus
                />
                <button type="submit" disabled={!editText.trim()}>
                  保存
                </button>
                <button type="button" onClick={cancelEdit}>
                  キャンセル
                </button>
              </form>
            ) : (
              <>
                <span className="memo-category">{memo.category}</span>
                <p className="memo-text">{memo.text}</p>
                <div className="memo-footer">
                  <time
                    className="memo-date"
                    dateTime={memo.createdAt}
                  >
                    {formatDateTime(memo.createdAt)}
                  </time>
                  <div className="memo-actions">
                    <button type="button" onClick={() => startEdit(memo)}>
                      編集
                    </button>
                    <button type="button" onClick={() => handleDelete(memo.id)}>
                      削除
                    </button>
                  </div>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  )
}

export default App
