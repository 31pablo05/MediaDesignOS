import { useEffect, useState } from 'react'

/**
 * Permite abrir un formulario (modal) desde cualquier parte de la app,
 * por ejemplo desde el menú "+ Crear", sin pasar props por todos lados.
 */
export function createOpener<T>() {
  let fn: ((v: T | null) => void) | null = null
  return {
    open: (v: T) => fn?.(v),
    useHost(): [T | null, () => void] {
      const [value, setValue] = useState<T | null>(null)
      useEffect(() => {
        fn = setValue
        return () => {
          if (fn === setValue) fn = null
        }
      }, [])
      return [value, () => setValue(null)]
    },
  }
}
