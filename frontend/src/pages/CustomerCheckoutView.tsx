import { ArrowLeft, Heart, Receipt, ShieldCheck } from 'lucide-react'
import type { AddressItem } from '../lib/qbApi'
import type { MenuItemData } from '../lib/qbOrdersApi'

interface CartEntry {
  restaurantId: string
  restaurantName: string
  item: MenuItemData
  qty: number
}

interface CustomerCheckoutViewProps {
  cartLines: CartEntry[]
  savedAddresses: AddressItem[]
  selectedAddress: string
  onAddressChange: (addr: string) => void
  deliveryNote: string
  onDeliveryNoteChange: (note: string) => void
  paymentMethod: 'simulated_upi' | 'simulated_card' | 'cod'
  onPaymentMethodChange: (pm: 'simulated_upi' | 'simulated_card' | 'cod') => void
  itemTotal: number
  tax: number
  deliveryFee: number
  grandTotal: number
  placingOrder: boolean
  error: string | null
  onBack: () => void
  onUpdateQty: (
    rest: { id: string; name: string },
    item: MenuItemData,
    delta: number
  ) => void
  onPlaceOrder: () => void
}

export function CustomerCheckoutView({
  cartLines,
  savedAddresses,
  selectedAddress,
  onAddressChange,
  deliveryNote,
  onDeliveryNoteChange,
  paymentMethod,
  onPaymentMethodChange,
  itemTotal,
  tax,
  deliveryFee,
  grandTotal,
  placingOrder,
  error,
  onBack,
  onUpdateQty,
  onPlaceOrder,
}: CustomerCheckoutViewProps) {
  return (
    <div className="min-h-screen bg-[#f4f5f7] pb-24">
      {/* Top Bar (Matching Reference!) */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900">
              {cartLines[0]?.restaurantName ?? 'Checkout'}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {selectedAddress || 'Enter delivery address below'}
            </p>
          </div>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600">
          <Heart className="h-4 w-4" />
        </span>
      </header>

      {/* Soft Mint Highlight Strip */}
      <div className="bg-emerald-50 px-4 py-2 text-center text-xs font-medium text-[#0f6b3a]">
        Private internet calling included — your number stays hidden
      </div>

      <div className="space-y-4 p-4">
        {error && (
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}

        {/* Order Items Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="mb-3 text-sm font-bold text-slate-900">Your Items</p>
          <div className="space-y-3">
            {cartLines.map(({ item, qty, restaurantId, restaurantName }) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-slate-900">
                    {item.name}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    ₹{item.price_inr} each
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center rounded-lg border border-emerald-600 bg-emerald-50 text-[#0f6b3a]">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(
                          { id: restaurantId, name: restaurantName },
                          item,
                          -1
                        )
                      }
                      className="px-2 py-1 font-bold"
                    >
                      -
                    </button>
                    <span className="min-w-[16px] text-center text-xs font-bold">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateQty(
                          { id: restaurantId, name: restaurantName },
                          item,
                          1
                        )
                      }
                      className="px-2 py-1 font-bold"
                    >
                      +
                    </button>
                  </div>
                  <span className="w-14 text-right text-sm font-bold text-slate-900">
                    ₹{item.price_inr * qty}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bill Summary Card (Matching Reference!) */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-4 flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
              <Receipt className="h-4 w-4" />
            </div>
            <h2 className="text-base font-bold text-slate-900">Bill Summary</h2>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Item Total</span>
              <span className="font-semibold text-slate-900">
                ₹{itemTotal.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-semibold text-slate-900">
                ₹{deliveryFee.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (5%)</span>
              <span className="font-semibold text-slate-900">
                ₹{tax.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-3 text-sm font-bold text-slate-900">
              <span>To Pay</span>
              <span>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* Privacy Highlight Card (Replaces fake discount card honestly) */}
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#0f6b3a]" />
            <div>
              <p className="text-xs font-bold text-emerald-950">
                Private Call Protection Included
              </p>
              <p className="text-[11px] text-emerald-800">
                Temporary IDs auto-expire after delivery completion
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-[#0f6b3a] px-2.5 py-1 text-[11px] font-bold text-white">
            FREE
          </span>
        </div>

        {/* Delivery Address & Note */}
        <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-sm font-bold text-slate-900">Delivery Details</p>

          {savedAddresses.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {savedAddresses.map((addr) => {
                const formatted = [addr.address_line, addr.landmark, addr.city]
                  .filter(Boolean)
                  .join(', ')
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => onAddressChange(formatted)}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                      selectedAddress === formatted
                        ? 'border-[#0f6b3a] bg-emerald-50 text-[#0f6b3a]'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {addr.label}
                  </button>
                )
              })}
            </div>
          )}

          <input
            type="text"
            value={selectedAddress}
            onChange={(e) => onAddressChange(e.target.value)}
            placeholder="Delivery address"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0f6b3a] focus:outline-none"
          />
          <input
            type="text"
            value={deliveryNote}
            onChange={(e) => onDeliveryNoteChange(e.target.value)}
            placeholder="Delivery instructions (e.g. leave at security gate)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-[#0f6b3a] focus:outline-none"
          />

          <div className="pt-1">
            <p className="mb-1.5 text-xs font-semibold text-slate-700">
              Payment Method (Demo — not charged)
            </p>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              {[
                { key: 'simulated_upi', label: 'Simulated UPI' },
                { key: 'simulated_card', label: 'Simulated Card' },
                { key: 'cod', label: 'COD' },
              ].map((pm) => (
                <button
                  key={pm.key}
                  type="button"
                  onClick={() =>
                    onPaymentMethodChange(
                      pm.key as 'simulated_upi' | 'simulated_card' | 'cod'
                    )
                  }
                  className={`rounded-xl border px-2 py-2 font-semibold ${
                    paymentMethod === pm.key
                      ? 'border-[#ec1c5f] bg-rose-50 text-[#ec1c5f]'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Pay Bar (Matching Reference!) */}
      <div className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-3 shadow-lg sm:max-w-lg">
        <div>
          <p className="text-[11px] font-medium text-slate-500">To Pay</p>
          <p className="text-base font-bold text-slate-900">
            ₹{grandTotal.toFixed(2)}
          </p>
        </div>
        <button
          type="button"
          disabled={placingOrder || cartLines.length === 0}
          onClick={onPlaceOrder}
          className="flex-1 rounded-xl bg-[#ec1c5f] py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#d11753] disabled:opacity-60"
        >
          {placingOrder
            ? 'Placing Order...'
            : `Click to Pay ₹${grandTotal.toFixed(2)}`}
        </button>
      </div>
    </div>
  )
}