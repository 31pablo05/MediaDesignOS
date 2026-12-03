import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import Calendario from './pages/Calendario'
import Canal from './pages/Canal'
import Equipo from './pages/Equipo'
import ClienteDetalle from './pages/ClienteDetalle'
import Clientes from './pages/Clientes'
import Cobros from './pages/Cobros'
import Configuracion from './pages/Configuracion'
import Ideas from './pages/Ideas'
import Inicio from './pages/Inicio'
import MediaDesignBoard from './pages/MediaDesignBoard'
import MiTrabajo from './pages/MiTrabajo'
import Ventas from './pages/Ventas'
import VistaGlobal from './pages/VistaGlobal'
import { AppProvider } from './state/store'

export default function App() {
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
            <Route path="configuracion" element={<Configuracion />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </AppProvider>
    </BrowserRouter>
  )
}
