import { lazy, Suspense, type ComponentType } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import Inicio from './pages/Inicio'
import { AppProvider } from './state/store'

/**
 * Cada pantalla se descarga recién cuando se abre: la app arranca más rápido.
 * Si justo se publicó una versión nueva y el archivo viejo ya no existe, recarga una vez.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(() =>
    load().catch((e) => {
      if (!sessionStorage.getItem('mdos-chunk-reload')) {
        sessionStorage.setItem('mdos-chunk-reload', '1')
        window.location.reload()
      }
      throw e
    }),
  )
}

const MiTrabajo = page(() => import('./pages/MiTrabajo'))
const Equipo = page(() => import('./pages/Equipo'))
const Canal = page(() => import('./pages/Canal'))
const VistaGlobal = page(() => import('./pages/VistaGlobal'))
const MediaDesignBoard = page(() => import('./pages/MediaDesignBoard'))
const Ideas = page(() => import('./pages/Ideas'))
const Calendario = page(() => import('./pages/Calendario'))
const Clientes = page(() => import('./pages/Clientes'))
const ClienteDetalle = page(() => import('./pages/ClienteDetalle'))
const Ventas = page(() => import('./pages/Ventas'))
const Cobros = page(() => import('./pages/Cobros'))
const Configuracion = page(() => import('./pages/Configuracion'))
const Numeros = page(() => import('./pages/Numeros'))
const AprobarCliente = page(() => import('./pages/AprobarCliente'))

/** /aprobar/<token>: página pública para el cliente, sin login ni menú. */
const clientToken = () => window.location.pathname.match(/^\/aprobar\/([\w-]+)\/?$/)?.[1]

export default function App() {
  const token = clientToken()
  if (token)
    return (
      <Suspense fallback={null}>
        <AprobarCliente token={token} />
      </Suspense>
    )
  return (
    <BrowserRouter>
      <AppProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<Inicio />} />
            <Route path="mi-trabajo" element={<MiTrabajo />} />
            <Route path="equipo" element={<Equipo />} />
            <Route path="canal" element={<Canal />} />
            <Route path="vista-global" element={<VistaGlobal />} />
            <Route path="mediadesign" element={<MediaDesignBoard />} />
            <Route path="ideas" element={<Ideas />} />
            <Route path="calendario" element={<Calendario />} />
            <Route path="clientes" element={<Clientes />} />
            <Route path="clientes/:id" element={<ClienteDetalle />} />
            <Route path="ventas" element={<Ventas />} />
            <Route path="cobros" element={<Cobros />} />
            <Route path="numeros" element={<Numeros />} />
            <Route path="configuracion" element={<Configuracion />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  )
}
