import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { CustomerAppPage } from './pages/CustomerAppPage'
import { DeliveryAppPage } from './pages/DeliveryAppPage'
import { QuickBiteEntryPage } from './pages/QuickBiteEntryPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<QuickBiteEntryPage />} />
        <Route path="/quickbite" element={<Navigate to="/" replace />} />
        <Route path="/customer-app" element={<CustomerAppPage />} />
        <Route path="/delivery-app" element={<DeliveryAppPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}