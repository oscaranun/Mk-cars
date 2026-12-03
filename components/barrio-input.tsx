"use client"

import { useId } from "react"
import useSWR from "swr"

const fetchBarrios = (url: string) =>
  fetch(url).then((r) => (r.ok ? r.json() : { barrios: [] })) as Promise<{ barrios: string[] }>

export function useBarrios() {
  const { data } = useSWR("/api/barrios", fetchBarrios, { revalidateOnFocus: false })
  return data?.barrios ?? []
}

type Props = {
  id: string
  className: string
  name?: string
  placeholder?: string
} & ({ value: string; onChange: (value: string) => void; defaultValue?: never } | { defaultValue?: string; value?: never; onChange?: never })

export function BarrioInput({ id, className, name = "neighborhood", placeholder = "Elegí de la lista o escribilo", ...rest }: Props) {
  const listId = useId()
  const barrios = useBarrios()
  const controlled = "value" in rest && rest.value !== undefined

  return (
    <>
      <input
        id={id}
        name={name}
        list={listId}
        maxLength={120}
        autoComplete="off"
        placeholder={placeholder}
        className={className}
        {...(controlled
          ? { value: rest.value, onChange: (e: React.ChangeEvent<HTMLInputElement>) => rest.onChange?.(e.target.value) }
          : { defaultValue: rest.defaultValue })}
      />
      <datalist id={listId}>
        {barrios.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>
    </>
  )
}
