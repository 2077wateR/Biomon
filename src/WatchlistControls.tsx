import { useId, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { Button } from '@astryxdesign/core/Button'
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput'
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { DropdownMenu, DropdownMenuDivider, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Pagination } from '@astryxdesign/core/Pagination'
import { HStack, Layout, LayoutContent, LayoutFooter, VStack } from '@astryxdesign/core/Layout'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { List, Pencil, Pin, PinOff, Plus, Trash2 } from 'lucide-react'
import {
  instrumentLabel, isInstrumentId, marketLabels, marketPair, searchInstruments, type Instrument, type InstrumentId,
} from './market-data'
import { moveItem, removeWatchlistCodes, setWatchlistPin, type UpdateWatchlists, type Watchlist } from './preferences'
import { SortableWatchlist, type WatchlistRow } from './SortableWatchlist'

export function WatchlistGroupStrip({ watchlists, activeId, choose }: {
  watchlists: Watchlist[]
  activeId: string
  choose: (id: string) => void
}) {
  const rail = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const container = rail.current
    const selected = container?.querySelector('[aria-pressed="true"]')
    if (!container || !selected) return
    const view = container.getBoundingClientRect()
    const item = selected.getBoundingClientRect()
    if (item.right > view.right) container.scrollLeft += item.right - view.right
    if (item.left < view.left) container.scrollLeft += item.left - view.left
  }, [activeId, watchlists])

  return (
    <section ref={rail} className="watch-filters" role="group" aria-label="关注分组">
      {watchlists.map(list => (
        <button type="button" key={list.id}
          aria-pressed={list.id === activeId} onClick={() => choose(list.id)}>
          <Text type="inherit" maxLines={1} hasTruncateTooltip={false}>{list.name}</Text>
        </button>
      ))}
    </section>
  )
}

function WatchlistDialog({ title, close, children, footer, scroll, form = false, descriptionId }: {
  title: string; close: () => void; children: ReactNode; footer: ReactNode
  scroll?: RefObject<HTMLDivElement | null>; form?: boolean; descriptionId?: string
}) {
  return (
    <Dialog isOpen purpose={form ? 'form' : 'info'} width="min(26rem, calc(100vw - 2rem))"
      aria-describedby={descriptionId} onOpenChange={close}>
      <Layout
        header={<DialogHeader title={title} onOpenChange={close}/>}
        content={<LayoutContent ref={scroll} padding={3}>{children}</LayoutContent>}
        footer={<LayoutFooter padding={3}>{footer}</LayoutFooter>}
      />
    </Dialog>
  )
}

function GroupNameForm({ initial, watchlists, instruments, close, update }: {
  initial?: Watchlist; watchlists: Watchlist[]; instruments: Instrument[]; close: () => void; update: UpdateWatchlists
}) {
  const formId = useId()
  const [name, setName] = useState(initial?.name ?? '')
  const [codes, setCodes] = useState<InstrumentId[]>([])
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const matches = initial ? [] : searchInstruments(instruments, query)
  const size = 8
  const currentPage = Math.min(page, Math.max(1, Math.ceil(matches.length / size)))
  const choices = matches.slice((currentPage - 1) * size, currentPage * size)
  const visibleIds = new Set(choices.map(item => item.id))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError('请输入分组名称')
      return
    }
    if (watchlists.some(list => list.id !== initial?.id && list.name.toLowerCase() === trimmed.toLowerCase())) {
      setError('已有同名分组')
      return
    }
    if (initial) {
      update(lists => lists.map(list => list.id === initial.id ? { ...list, name: trimmed } : list))
    } else {
      const id = crypto.randomUUID()
      update(lists => [...lists, { id, name: trimmed, codes, pinned: [] }], id)
    }
    close()
  }

  return (
    <WatchlistDialog title={initial ? '重命名分组' : '新建分组'} close={close} form
      footer={<HStack gap={2} hAlign="end">
        <Button label="取消" size="sm" onClick={close}/>
        <Button label="保存" variant="primary" size="sm" type="submit" form={formId}/>
      </HStack>}>
      <form id={formId} onSubmit={submit}>
        <VStack gap={3}>
          <TextInput label="分组名称" isRequired hasAutoFocus value={name}
            onChange={value => { setName(value); setError('') }}
            status={error ? { type: 'error', message: error } : undefined}/>
          {!initial && <>
            <TextInput label="搜索要加入的交易对" value={query}
              onChange={value => { setQuery(value); setPage(1) }}/>
            {choices.length ? <CheckboxList label={`已选 ${codes.length} 项`} density="compact" value={codes}
              onChange={values => setCodes(previous => [
                ...previous.filter(id => !visibleIds.has(id)),
                ...values.filter(isInstrumentId).filter(id => visibleIds.has(id)),
              ])}>
              {choices.map(coin => <CheckboxListItem key={coin.id} value={coin.id} label={instrumentLabel(coin)}/>)}
            </CheckboxList> : <Text as="p" color="secondary">没有匹配的交易对</Text>}
            {matches.length > size && <Pagination page={currentPage} totalItems={matches.length} pageSize={size}
              variant="compact" size="sm" label="候选交易对翻页" onChange={setPage}/>}
          </>}
        </VStack>
      </form>
    </WatchlistDialog>
  )
}

function EditWatchlist({ watchlists, active, choose, update, close }: {
  watchlists: Watchlist[]; active: Watchlist; choose: (id: string) => void
  update: UpdateWatchlists; close: () => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const [checked, setChecked] = useState<InstrumentId[]>([])
  const [message, setMessage] = useState('')
  const selected = active.codes.filter(code => checked.includes(code))
  const targets = watchlists.filter(list => list.id !== active.id)
  const editActive = (edit: (list: Watchlist) => Watchlist) =>
    update(lists => lists.map(list => list.id === active.id ? edit(list) : list))

  function copyTo(target: Watchlist) {
    update(lists => lists.map(list => list.id === target.id ? { ...list, codes: [...new Set([...list.codes, ...selected])] } : list))
    setChecked([])
    setMessage(`已添加到 ${target.name}`)
  }

  function removeSelected() {
    editActive(list => removeWatchlistCodes(list, selected))
    setChecked([])
    setMessage(`已移除 ${selected.length} 个币种`)
  }

  const rows: WatchlistRow[] = active.codes.map(code => {
    const pinned = active.pinned.includes(code)
    const { market, symbol } = marketPair(code)
    const label = market === 'spot' ? code : `${symbol} · ${marketLabels[market]}`
    return {
      id: code, label, pinned,
      leading: <CheckboxInput label={`选择 ${label}`} isLabelHidden size="sm" value={selected.includes(code)}
        onChange={value => setChecked(previous => value ? [...previous, code] : previous.filter(item => item !== code))}/>,
      actions: <IconButton label={`${pinned ? '取消固顶' : '固顶'} ${label}`} tooltip={pinned ? '取消固顶' : '固顶'}
        icon={pinned ? <PinOff size={15} aria-hidden="true"/> : <Pin size={15} aria-hidden="true"/>}
        variant="ghost" size="sm" onClick={() => editActive(list => setWatchlistPin(list, code))}/>,
    }
  })

  return (
    <WatchlistDialog title="编辑自选" close={close} scroll={scroll}
      footer={<VStack gap={2}>
        <CheckboxInput label="全选" size="sm" isDisabled={!rows.length}
          value={selected.length > 0 && (selected.length === rows.length || 'indeterminate')}
          onChange={value => setChecked(value ? active.codes : [])}/>
        <HStack gap={1} hAlign="end" vAlign="center">
          <DropdownMenu hasChevron={false} placement="above" alignment="end"
            button={{ label: '添加到分组', size: 'sm', isDisabled: !selected.length || !targets.length }}
            items={targets.map(list => ({ label: list.name, onClick: () => copyTo(list) }))}/>
          <Button label="移除" variant="destructive" size="sm" isDisabled={!selected.length} onClick={removeSelected}/>
          <Button label="完成" variant="primary" size="sm" onClick={close}/>
        </HStack>
      </VStack>}>
      <VStack gap={2}>
        <WatchlistGroupStrip watchlists={watchlists} activeId={active.id} choose={choose}/>
        {rows.length > 0
          ? <SortableWatchlist rows={rows} label="自选币种" scroll={scroll}
              move={(from, to) => editActive(list => ({ ...list, codes: moveItem(list.codes, from, to) }))}/>
          : <Text as="p" color="secondary">此分组暂无币种</Text>}
        <p className="visually-hidden" role="status">{message}</p>
      </VStack>
    </WatchlistDialog>
  )
}

function ManageGroups({ watchlists, update, close, add, rename }: {
  watchlists: Watchlist[]; update: UpdateWatchlists; close: () => void
  add: () => void; rename: (id: string) => void
}) {
  const scroll = useRef<HTMLDivElement>(null)
  const deleteDescriptionId = useId()
  const [deleteId, setDeleteId] = useState<string>()
  const groupToDelete = watchlists.find(list => list.id === deleteId)
  const canDelete = watchlists.length > 1
  const cancelDelete = () => setDeleteId(undefined)

  function confirmDelete(id: string) {
    update(lists => lists.length > 1 ? lists.filter(list => list.id !== id) : lists)
    cancelDelete()
  }

  return (
    <WatchlistDialog title="管理分组" close={close} scroll={scroll}
      footer={<HStack gap={2} hAlign="end">
        <Button label="添加分组" icon={<Plus size={14} aria-hidden="true"/>} variant="primary" size="sm" onClick={add}/>
        <Button label="完成" size="sm" onClick={close}/>
      </HStack>}>
      <SortableWatchlist label="分组顺序" scroll={scroll} move={(from, to) => update(lists => moveItem(lists, from, to))}
        rows={watchlists.map(list => ({
          id: list.id, label: list.name,
          actions: <HStack gap={0.5} vAlign="center">
            <IconButton label={`重命名 ${list.name}`} tooltip="重命名" variant="ghost" size="sm"
              icon={<Pencil size={15} aria-hidden="true"/>} onClick={() => rename(list.id)}/>
            <IconButton label={`删除分组 ${list.name}`} tooltip={canDelete ? '删除分组' : '至少保留一个分组'}
              variant="ghost" size="sm" icon={<Trash2 size={15} aria-hidden="true"/>}
              isDisabled={!canDelete} onClick={() => setDeleteId(list.id)}/>
          </HStack>,
        }))}/>
      {groupToDelete && <WatchlistDialog title="删除分组" close={cancelDelete} descriptionId={deleteDescriptionId}
        footer={<HStack gap={2} hAlign="end">
          <Button label="取消" size="sm" data-autofocus="" onClick={cancelDelete}/>
          <Button label="删除" variant="destructive" size="sm" isDisabled={!canDelete}
            onClick={() => confirmDelete(groupToDelete.id)}/>
        </HStack>}>
        <Text as="p" id={deleteDescriptionId}>确定删除「{groupToDelete.name}」？</Text>
      </WatchlistDialog>}
    </WatchlistDialog>
  )
}

type Screen = { type: 'symbols' | 'groups' } | { type: 'name'; id?: string; back?: 'groups' }

export function WatchlistControls({ watchlists, active, instruments, choose, update }: {
  watchlists: Watchlist[]; active: Watchlist; instruments: Instrument[]
  choose: (id: string) => void; update: UpdateWatchlists
}) {
  const [screen, setScreen] = useState<Screen>()
  const close = () => setScreen(undefined)
  return (
    <>
      <DropdownMenu button={{
        label: '管理关注列表', icon: <List size={17} aria-hidden="true"/>,
        isIconOnly: true, variant: 'ghost', size: 'sm',
      }} alignment="end" hasChevron={false} menuWidth="12rem">
        <DropdownMenuItem label="编辑自选" icon={<Pencil size={15} aria-hidden="true"/>} onClick={() => setScreen({ type: 'symbols' })}/>
        <DropdownMenuDivider/>
        <DropdownMenuItem label="新建分组" icon={<Plus size={16} aria-hidden="true"/>} onClick={() => setScreen({ type: 'name' })}/>
        <DropdownMenuItem label="管理分组" icon={<List size={16} aria-hidden="true"/>} onClick={() => setScreen({ type: 'groups' })}/>
      </DropdownMenu>
      {screen?.type === 'symbols' && <EditWatchlist key={active.id} watchlists={watchlists} active={active}
        choose={choose} update={update} close={close}/>}
      {screen?.type === 'groups' && <ManageGroups watchlists={watchlists} update={update} close={close}
        add={() => setScreen({ type: 'name', back: 'groups' })}
        rename={id => setScreen({ type: 'name', id, back: 'groups' })}/>}
      {screen?.type === 'name' && <GroupNameForm watchlists={watchlists} instruments={instruments} initial={watchlists.find(list => list.id === screen.id)}
        update={update} close={() => screen.back ? setScreen({ type: screen.back }) : close()}/>}
    </>
  )
}
