"use client"

import { useId, useMemo, useRef, useState } from "react"
import useSWR from "swr"

export type BarrioItem = { name: string; kind: "barrio" | "distrito" | "departamento"; department: string | null }

const fetchBarrios = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : { items: [] })) as Promise<{ items?: BarrioItem[] }>

export function useBarrioItems() {
  const { data } = useSWR("/api/barrios", fetchBarrios, { revalidateOnFocus: false })
  return data?.items ?? []
}

export function useBarrios() {
  return useBarrioItems().map((b) => b.name)
}

const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim()

type Option = { key: string; value: string; label: string; detail?: string; isNew?: boolean }

type Props = {
  id: string
  className: string
  name?: string
  placeholder?: string
} & ({ value: string; onChange: (value: string) => void; defaultValue?: never } | { defaultValue?: string; value?: never; onChange?: never })

export function BarrioInput({ id, className, name = "neighborhood", placeholder = "Elegí tu barrio o escribí uno nuevo", ...rest }: Props) {
  const listId = useId()
  const items = useBarrioItems()
  const controlled = "value" in rest && rest.value !== undefined
  const [internal, setInternal] = useState(rest.defaultValue ?? "")
  const value = controlled ? rest.value : internal
  const setValue = (next: string) => (controlled ? rest.onChange?.(next) : setInternal(next))

  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [filtering, setFiltering] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)

  const { barrios, zonas, all } = useMemo(() => {
    const q = filtering ? normalize(value) : ""
    const matches = (b: BarrioItem) => !q || normalize(b.name).includes(q) || normalize(b.department ?? "").includes(q)
    const toOption = (b: BarrioItem): Option => ({
      key: b.name,
      value: b.name,
      label: b.name,
      detail: b.kind === "departamento" ? "Departamento" : (b.department ?? undefined),
    })
    const barrios = items.filter((b) => b.kind === "barrio" && matches(b)).map(toOption)
    const zonas = items.filter((b) => b.kind !== "barrio" && matches(b)).map(toOption)
    const typed = value.trim().replace(/\s+/g, " ")
    const exists = items.some((b) => normalize(b.name) === normalize(typed))
    const extra: Option[] =
      typed.length >= 2 && !exists ? [{ key: "__new", value: typed, label: `Agregar nuevo barrio: "${typed}"`, isNew: true }] : []
    return { barrios, zonas, all: [...barrios, ...zonas, ...extra] }
  }, [items, value, filtering])

  const newOption = all.find((o) => o.isNew)
  const activeIndex = Math.min(active, Math.max(all.length - 1, 0))

  function choose(option: Option) {
    setValue(option.value)
    setOpen(false)
    setFiltering(false)
  }

  function move(delta: number) {
    if (!all.length) return
    const next = (activeIndex + delta + all.length) % all.length
    setActive(next)
    listRef.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" })
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault()
      if (!open) setOpen(true)
      else move(1)
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      move(-1)
    } else if (e.key === "Enter" && open && all[activeIndex]) {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return
      e.preventDefault()
      choose(all[activeIndex])
    } else if (e.key === "Escape" && open) {
      e.preventDefault()
      setOpen(false)
    }
  }

  const renderOption = (option: Option, index: number) => (
    <li
      key={option.key}
      id={`${listId}-${index}`}
      data-index={index}
      role="option"
      aria-selected={index === activeIndex}
      onMouseDown={(e) => e.preventDefault()}
      onMouseEnter={() => setActive(index)}
      onClick={() => choose(option)}
      className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm ${
        index === activeIndex ? "bg-primary text-primary-foreground" : "text-foreground"
      } ${option.isNew ? "font-medium" : ""}`}
    >
      <span className="truncate">{option.label}</span>
      {option.detail ? (
        <span className={`shrink-0 text-xs ${index === activeIndex ? "text-primary-foreground" : "text-muted-foreground"}`}>
          {option.detail}
        </span>
      ) : null}
    </li>
  )

  return (
    <div className="relative min-w-0 flex-1">
      <input
        id={id}
        name={name}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && all[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        maxLength={120}
        autoComplete="off"
        placeholder={placeholder}
        className={`${className} w-full`}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setFiltering(true)
          setActive(0)
          setOpen(true)
        }}
        onFocus={() => {
          setFiltering(false)
          setOpen(true)
        }}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {open ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label="Barrios"
          className="absolute inset-x-0 top-full z-50 mt-1 flex max-h-72 flex-col overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-lg"
        >
          {barrios.length > 0 ? (
            <li role="presentation" className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Barrios
            </li>
          ) : null}
          {barrios.map((o, i) => renderOption(o, i))}
          {zonas.length > 0 ? (
            <li role="presentation" className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Distritos y departamentos
            </li>
          ) : null}
          {zonas.map((o, i) => renderOption(o, barrios.length + i))}
          {newOption ? (
            <li role="presentation" className="mt-1 border-t border-border pt-1">
              <ul role="group" aria-label="Barrio nuevo">
                {renderOption(newOption, all.length - 1)}
              </ul>
            </li>
          ) : (
            <li role="presentation" className="px-3 py-2 text-xs leading-relaxed text-muted-foreground">
              {"¿No está tu barrio? Escribí el nombre completo para agregarlo."}
            </li>
          )}
        </ul>
      ) : null}
    </div>
  )
}
