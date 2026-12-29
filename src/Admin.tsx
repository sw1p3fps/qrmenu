import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { db, load } from './db'
import type { Cat, Row } from './db'

function errorText(error: unknown, fallback: string): string {
  const message = error && typeof error === 'object' && 'message' in error
    ? String((error as { message?: unknown }).message || '')
    : error instanceof Error ? error.message : String(error || '')

  if (/abort|timeout|timed out|failed to fetch|network|load failed|networkerror/i.test(message)) {
    return 'Сеть не ответила вовремя. Проверьте подключение и нажмите «Повторить».'
  }

  return message ? `${fallback}: ${message}` : fallback
}

// Уменьшает фото до 1280 px и пересохраняет в JPEG, если это уменьшает файл.
async function shrink(file: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(file)
    const scale = Math.min(1, 1280 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.width * scale)
    canvas.height = Math.round(img.height * scale)

    const context = canvas.getContext('2d')
    if (!context) return file

    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(img, 0, 0, canvas.width, canvas.height)

    const output = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', 0.78),
    )
    return output && output.size < file.size ? output : file
  } catch {
    return file
  }
}

export default function Admin() {
  const [ok, setOk] = useState(false)
  const [sessionFound, setSessionFound] = useState(false)
  const [d, setD] = useState<Awaited<ReturnType<typeof load>>>()
  const [open, setOpen] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const refresh = async (): Promise<boolean> => {
    try {
      setD(await load())
      setMsg('')
      return true
    } catch (error) {
      setMsg(errorText(error, 'Не удалось загрузить меню'))
      return false
    }
  }

  async function isAdmin(): Promise<boolean> {
    const { data, error } = await db.rpc('is_admin')
    if (error) throw error
    return Boolean(data)
  }

  async function retryAccess() {
    if (busy) return
    setBusy(true)
    setMsg('Проверяем права администратора…')
    try {
      if (!(await isAdmin())) {
        setSessionFound(false)
        setMsg('У этого аккаунта нет прав администратора.')
        return
      }
      setOk(true)
      setMsg('Загружаем меню…')
      await refresh()
    } catch (error) {
      setMsg(errorText(error, 'Не удалось проверить права администратора'))
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const { data, error } = await db.auth.getSession()
        if (error) throw error
        if (!data.session || !active) return

        setSessionFound(true)
        const admin = await isAdmin()
        if (!active) return

        if (!admin) {
          setSessionFound(false)
          setMsg('У сохранённого аккаунта нет прав администратора.')
          return
        }

        setOk(true)
        setMsg('Загружаем меню…')
        const menu = await load()
        if (active) {
          setD(menu)
          setMsg('')
        }
      } catch (error) {
        if (active) setMsg(errorText(error, 'Не удалось восстановить вход'))
      }
    })()

    return () => { active = false }
  }, [])

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const form = new FormData(event.currentTarget)
    setBusy(true)
    setMsg('Входим…')
    let authenticated = false

    try {
      const { error } = await db.auth.signInWithPassword({
        email: String(form.get('e') || '').trim(),
        password: String(form.get('p') || ''),
      })

      if (error) {
        setMsg(error.status === 400
          ? 'Неверная почта или пароль.'
          : errorText(error, 'Не удалось войти'))
        return
      }

      authenticated = true
      setSessionFound(true)
      setMsg('Проверяем права администратора…')

      if (!(await isAdmin())) {
        setSessionFound(false)
        setMsg('У этого аккаунта нет прав администратора.')
        return
      }

      setOk(true)
      setMsg('Загружаем меню…')
      await refresh()
    } catch (error) {
      setMsg(authenticated
        ? `Вход сохранён, но проверка доступа не завершилась. ${errorText(error, 'Попробуйте ещё раз')}`
        : errorText(error, 'Не удалось войти'))
    } finally {
      setBusy(false)
    }
  }

  async function run(query: PromiseLike<{ error: { message: string } | null }>) {
    try {
      const { error } = await query
      if (error) {
        setMsg(errorText(error, 'Не удалось сохранить изменения'))
        return
      }
      setMsg('Сохранено.')
      await refresh()
    } catch (error) {
      setMsg(errorText(error, 'Не удалось выполнить запрос'))
    }
  }

  async function move(table: string, list: Row[], index: number, step: number) {
    const reordered = [...list]
    if (!reordered[index + step]) return
    ;[reordered[index], reordered[index + step]] = [reordered[index + step], reordered[index]]

    try {
      for (const [sort, row] of reordered.entries()) {
        const { error } = await db.from(table).update({ sort }).eq('id', row.id)
        if (error) throw error
      }
      setMsg('Порядок обновлён.')
      await refresh()
    } catch (error) {
      setMsg(errorText(error, 'Не удалось изменить порядок'))
    }
  }

  async function logout() {
    setBusy(true)
    try {
      const { error } = await db.auth.signOut()
      if (error) throw error
      setOk(false)
      setSessionFound(false)
      setD(undefined)
      setMsg('Вы вышли из админки.')
    } catch (error) {
      setMsg(errorText(error, 'Не удалось завершить сеанс'))
    } finally {
      setBusy(false)
    }
  }

  if (!ok) {
    return (
      <form onSubmit={login} className="mx-auto grid max-w-sm gap-3 p-6">
        <h1 className="text-3xl">Вход для администратора</h1>
        <input name="e" type="email" required placeholder="Почта" className="f" />
        <input name="p" type="password" required placeholder="Пароль" className="f" />
        <button disabled={busy} className="b disabled:opacity-40">
          {busy ? 'Входим…' : 'Войти'}
        </button>
        {sessionFound && (
          <button type="button" disabled={busy} className="b disabled:opacity-40" onClick={retryAccess}>
            Повторить проверку доступа
          </button>
        )}
        <p role="status" aria-live="polite">{msg}</p>
      </form>
    )
  }

  if (!d) {
    return (
      <div className="p-6">
        <p role="status" aria-live="polite">{msg || 'Загрузка меню…'}</p>
        <button className="b mt-3" disabled={busy} onClick={() => { setMsg(''); void refresh() }}>
          Повторить
        </button>
      </div>
    )
  }

  function exportMenu() {
    const categories = d!.cats
      .filter((category) => !category.hidden)
      .map((category) => ({
        ...category,
        products: category.products.filter((product) => !product.hidden),
      }))

    const fileUrl = URL.createObjectURL(new Blob(
      [JSON.stringify({ venue: d!.venue, cats: categories })],
      { type: 'application/json' },
    ))
    const link = document.createElement('a')
    link.href = fileUrl
    link.download = 'menu.json'
    link.click()
    URL.revokeObjectURL(fileUrl)
  }

  function item({
    t, r, list, i, extra, k,
  }: {
    k: string
    t: 'categories' | 'products'
    r?: Row
    list: Row[]
    i: number
    extra?: object
  }) {
    async function save(event: FormEvent<HTMLFormElement>) {
      event.preventDefault()
      const form = event.currentTarget
      const fields = new FormData(form)
      const button = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
      const originalLabel = button?.textContent || 'Сохранить'
      if (button) button.disabled = true

      try {
        const values: Record<string, unknown> = {
          name: fields.get('name'),
          hidden: fields.has('hidden'),
        }

        if (t === 'categories') {
          values.note = fields.get('note') || null
        } else {
          Object.assign(values, {
            description: fields.get('description') || null,
            volume: fields.get('volume') || null,
            price: fields.get('price') ? Number(fields.get('price')) : null,
          })
        }

        const file = fields.get('file') as File
        if (file?.size) {
          if (button) button.textContent = 'Загружаем фото…'
          const photo = await shrink(file)
          const extension = photo === file ? file.name.split('.').pop() : 'jpg'
          const path = `${d!.venue.id}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension || 'jpg'}`
          const upload = await db.storage.from('menu').upload(path, photo, { contentType: photo.type })

          if (upload.error) {
            throw new Error(`Фото не загрузилось (${Math.round(photo.size / 1024)} КБ): ${upload.error.message}`)
          }

          values.image = db.storage.from('menu').getPublicUrl(path).data.publicUrl
          const { error } = await db.from('images').insert({
            venue_id: d!.venue.id,
            path,
            url: values.image,
          })
          if (error) throw error
        }

        await run(r
          ? db.from(t).update(values).eq('id', r.id)
          : db.from(t).insert({ ...values, ...extra, sort: list.length }))
      } catch (error) {
        setMsg(errorText(error, 'Не удалось сохранить изменения'))
      } finally {
        if (button) {
          button.disabled = false
          button.textContent = originalLabel
        }
      }
    }

    return (
      <details key={k} className="rounded-lg bg-[#1C1C1C] p-3">
        <summary className="py-2">
          {r ? r.name + (r.hidden ? ' (скрыто)' : '') : t === 'products' ? '+ Добавить блюдо' : '+ Добавить категорию'}
        </summary>
        <form onSubmit={save} className="grid gap-2">
          <input name="name" required defaultValue={r?.name} placeholder="Название" className="f" />
          {t === 'categories' ? (
            <textarea name="note" defaultValue={r?.note ?? ''} placeholder="Пояснение в разделе" className="f" />
          ) : (
            <>
              <textarea name="description" defaultValue={r?.description ?? ''} placeholder="Описание, вкусы" className="f" />
              <input name="volume" defaultValue={r?.volume ?? ''} placeholder="Объём или вес" className="f" />
              <input name="price" type="number" min="0" defaultValue={r?.price ?? ''} placeholder="Цена, ₽" className="f" />
            </>
          )}
          {r?.image ? (
            <div className="grid gap-2">
              <p>Сейчас стоит это фото:</p>
              <img src={r.image} alt="" className="h-32 w-full rounded-lg object-cover" />
              <button
                type="button"
                className="b"
                onClick={() => confirm('Удалить фото?') && void run(db.from(t).update({ image: null }).eq('id', r.id))}
              >
                Удалить фото
              </button>
            </div>
          ) : <p>Своего фото нет</p>}
          <label>
            {r?.image ? 'Заменить фото' : 'Добавить фото'}
            <input name="file" type="file" accept="image/*" className="f" />
          </label>
          <label><input name="hidden" type="checkbox" defaultChecked={r?.hidden} /> Скрыть из меню</label>
          <button className="b disabled:opacity-40">Сохранить</button>
          {r && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className="b" onClick={() => void move(t, list, i, -1)}>Выше</button>
              <button type="button" className="b" onClick={() => void move(t, list, i, 1)}>Ниже</button>
              <button
                type="button"
                className="b"
                onClick={() => confirm(`Удалить «${r.name}»${t === 'categories' ? ' вместе с блюдами' : ''}?`) && void run(db.from(t).delete().eq('id', r.id))}
              >
                Удалить
              </button>
            </div>
          )}
        </form>
      </details>
    )
  }

  const category: Cat | undefined = d.cats.find((cat) => cat.id === open)
  const list: Row[] = category ? category.products : d.cats

  return (
    <main className="mx-auto grid max-w-xl gap-3 p-4">
      <div className="flex justify-between">
        <a href="#/" className="b">Открыть меню</a>
        <button className="b" disabled={busy} onClick={() => void logout()}>Выйти</button>
      </div>
      <button className="b" onClick={exportMenu}>Скачать menu.json (быстрый первый запуск)</button>
      <p role="status" aria-live="polite" className="text-[#A77A3C]">{msg}</p>
      <select className="f" value={open} onChange={(event) => setOpen(event.target.value)}>
        <option value="">Все категории</option>
        {d.cats.map((cat) => <option key={cat.id} value={cat.id}>Блюда: {cat.name}</option>)}
      </select>
      {list.map((row, index) => item({ k: row.id, t: category ? 'products' : 'categories', r: row, list, i: index }))}
      {item({
        k: 'new' + open + list.length,
        t: category ? 'products' : 'categories',
        list,
        i: 0,
        extra: category ? { category_id: category.id } : { venue_id: d.venue.id },
      })}
    </main>
  )
}
