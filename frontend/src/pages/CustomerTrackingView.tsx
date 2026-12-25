import {
  ArrowLeft,
  Bike,
  Check,
  ExternalLink,
  MapPin,
  PhoneCall,
  Receipt,
  ShieldCheck,
  Sparkles,
  Store,
  User,
  Zap,
} from 'lucide-react'
import { orderStatusLabel, type QBOrderData } from '../lib/qbOrdersApi'

interface CustomerTrackingViewProps {
  order: QBOrderData
  onBack: () => void
  onStartCall: (order: QBOrderData) => void
}

const verticalSteps: Array<{
  key: 'placed' | 'order_assigned' | 'picked_up' | 'on_the_way' | 'delivered'
  title: string
  subtitle: string
}> = [
  { key: 'placed', title: 'Order confirmed', subtitle: 'Sent to restaurant kitchen' },
  { key: 'order_assigned', title: 'Order assigned', subtitle: 'Delivery partner assigned to your order' },
  { key: 'picked_up', title: 'Order picked up', subtitle: 'Parcel collected and sealed' },
  { key: 'on_the_way', title: 'Out for delivery', subtitle: 'Travelling toward your location' },
  { key: 'delivered', title: 'Order delivered', subtitle: 'Completed · Call session expired' },
]

function mapStatusToStepIndex(status: QBOrderData['status']): number {
  switch (status) {
    case 'placed':
      return 0
    case 'partner_assigned':
    case 'reached_restaurant':
      return 1
    case 'picked_up':
      return 2
    case 'on_the_way':
    case 'reached_customer':
      return 3
    case 'delivered':
      return 4
    default:
      return 0
  }
}

function formatPaymentMethod(method: string): string {
  switch (method) {
    case 'simulated_upi':
      return 'Simulated UPI'
    case 'simulated_card':
      return 'Simulated Card'
    case 'cod':
      return 'Cash on Delivery'
    default:
      return method.replace(/_/g, ' ')
  }
}

export function CustomerTrackingView({
  order,
  onBack,
  onStartCall,
}: CustomerTrackingViewProps) {
  const currentIdx = mapStatusToStepIndex(order.status)
  const comm = order.comm_session
  const partner = order.delivery_partner
  const canCall = Boolean(partner) && Boolean(comm) && comm?.status === 'active'

  const originLabel = order.restaurant
    ? `${order.restaurant.name}, ${order.restaurant.area}, Bengaluru`
    : order.delivery_address
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(order.delivery_address)}&z=15&output=embed`
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originLabel)}&destination=${encodeURIComponent(order.delivery_address)}`

  const extraCharges = Math.max(
    0,
    Math.round(
      (order.total_inr -
        order.item_total_inr -
        order.delivery_fee_inr -
        order.tax_inr) *
        100
    ) / 100
  )

  return (
    <div className="min-h-screen bg-[#f4f5f7] pb-10">
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3">
        <button
          type="button"
          onClick={onBack}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-700 hover:bg-slate-50"
          aria-label="Back to orders"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900">Track Order</p>
          <p className="font-mono text-[11px] text-slate-500">{order.order_code}</p>
        </div>
      </header>

      <div className="space-y-4 p-4">
        {/* Live Status Banner */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#0f6b3a]">
                {orderStatusLabel(order.status)}
              </p>
              <p className="mt-1 text-base font-bold text-slate-900">
                {order.restaurant?.name ?? 'Restaurant'}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0f6b3a]" />
                {order.delivery_address}
              </p>
            </div>
            {order.status !== 'delivered' && order.restaurant && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-bold text-[#0f6b3a] shadow-xs">
                <Zap className="h-3.5 w-3.5 fill-current" />
                {order.restaurant.delivery_time_mins}m
              </span>
            )}
          </div>
        </div>

        {/* Google Maps Box */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <MapPin className="h-3.5 w-3.5 text-[#0f6b3a]" />
              Delivery Map
            </span>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0f6b3a] hover:underline"
            >
              Open Route
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <div className="h-44 w-full bg-slate-100">
            <iframe
              title="Delivery Location Map"
              src={mapEmbedUrl}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <p className="bg-slate-50 px-3 py-1.5 text-[10px] text-slate-500">
            Showing delivery destination map. Live moving rider GPS activates when partner shares device location.
          </p>
        </div>

        {/* Delivery Partner Details Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <ShieldCheck className="h-4 w-4 text-[#0f6b3a]" />
              Delivery Partner
            </span>
            {comm && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  comm.status === 'active'
                    ? 'bg-emerald-100 text-[#0f6b3a]'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {comm.status === 'active' ? 'Private Call Ready' : 'Expired'}
              </span>
            )}
          </div>

          {partner && comm ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3.5 rounded-xl bg-slate-50 p-3">
                <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#0f6b3a] bg-emerald-100 text-lg font-bold text-[#0f6b3a]">
                  {partner.name
                    .split(' ')
                    .map((part) => part[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {partner.name}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200">
                      <Bike className="h-3 w-3 text-[#0f6b3a]" />
                      {partner.vehicle_type}
                    </span>
                    <span className="rounded-md bg-yellow-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-900">
                      {partner.vehicle_number || 'Vehicle # not provided'}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-500">
                    IDs: {comm.customer_comm_id} ↔ {comm.delivery_comm_id} · Number hidden
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canCall}
                  onClick={() => onStartCall(order)}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0f6b3a] text-white shadow-sm transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  aria-label="Call delivery agent"
                >
                  <PhoneCall className="h-5 w-5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!canCall}
                onClick={() => onStartCall(order)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0f6b3a] py-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <PhoneCall className="h-4 w-4" />
                {canCall
                  ? `Call ${partner.name} (Private Internet Call)`
                  : 'Call Session Expired'}
              </button>

              {comm.ai_summaries.length > 0 && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-slate-700">
                  <p className="flex items-center gap-1 font-bold text-[#0f6b3a]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Call Summary
                  </p>
                  <p className="mt-1">{comm.ai_summaries[0].summary_text}</p>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-200 text-slate-400">
                <User className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-800">
                  Assigning delivery partner...
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Partner avatar, name, vehicle number & private call button appear once accepted.
                </p>
              </div>
              <button
                type="button"
                disabled
                className="flex h-10 w-10 shrink-0 cursor-not-allowed items-center justify-center rounded-full bg-slate-200 text-slate-400"
                aria-label="Call unavailable until assigned"
              >
                <PhoneCall className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>

        {/* Clean 5-Step Vertical Timeline */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Delivery Journey</h2>
          <div className="relative">
            {verticalSteps.map((step, idx) => {
              const isCompleted = idx < currentIdx || order.status === 'delivered'
              const isCurrent = idx === currentIdx && order.status !== 'delivered'
              const isLast = idx === verticalSteps.length - 1

              return (
                <div key={step.key} className="relative flex gap-3.5 pb-6 last:pb-0">
                  {!isLast && (
                    <span
                      className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${
                        idx < currentIdx ? 'bg-[#0f6b3a]' : 'bg-slate-200'
                      }`}
                    />
                  )}
                  <div
                    className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
                      isCurrent
                        ? 'border-[#0f6b3a] bg-[#0f6b3a] text-white shadow-sm ring-4 ring-emerald-100'
                        : isCompleted
                          ? 'border-[#0f6b3a] bg-emerald-50 text-[#0f6b3a]'
                          : 'border-slate-200 bg-white text-slate-300'
                    }`}
                  >
                    {isCurrent ? (
                      <MapPin className="h-4 w-4" />
                    ) : isCompleted ? (
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    ) : idx === 0 ? (
                      <Store className="h-3.5 w-3.5" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-slate-200" />
                    )}
                  </div>
                  <div className="min-w-0 pt-0.5">
                    <p
                      className={`text-sm ${
                        isCurrent
                          ? 'font-bold text-[#0f6b3a]'
                          : isCompleted
                            ? 'font-semibold text-slate-900'
                            : 'font-medium text-slate-400'
                      }`}
                    >
                      {step.title}
                    </p>
                    <p
                      className={`mt-0.5 text-xs ${
                        isCurrent || isCompleted ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {step.subtitle}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Complete Itemized Bill Summary */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
                <Receipt className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Bill Summary</p>
                <p className="text-[11px] text-slate-500">
                  {formatPaymentMethod(order.payment_method)} · {order.payment_status.replace('_', ' ')}
                </p>
              </div>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-1.5 border-b border-dashed border-slate-200 pb-3">
            {order.items.map((it) => (
              <div key={it.id} className="flex justify-between text-slate-700">
                <span>
                  {it.quantity} × {it.name}
                  <span className="ml-1 text-[11px] text-slate-400">
                    (₹{it.unit_price_inr.toFixed(2)})
                  </span>
                </span>
                <span className="font-medium text-slate-900">
                  ₹{(it.quantity * it.unit_price_inr).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          {/* Extra Charges Breakdown */}
          <div className="space-y-2 border-b border-slate-200 py-3">
            <div className="flex justify-between text-slate-600">
              <span>Item Total</span>
              <span className="font-medium text-slate-900">
                ₹{order.item_total_inr.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Delivery Fee</span>
              <span className="font-medium text-slate-900">
                ₹{order.delivery_fee_inr.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST & Restaurant Taxes (5%)</span>
              <span className="font-medium text-slate-900">
                ₹{order.tax_inr.toFixed(2)}
              </span>
            </div>
            {extraCharges > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Other Charges</span>
                <span className="font-medium text-slate-900">
                  ₹{extraCharges.toFixed(2)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-emerald-700">
              <span>Private Call Protection</span>
              <span className="font-bold">FREE</span>
            </div>
          </div>

          {/* Grand Total */}
          <div className="flex items-center justify-between pt-3 text-sm font-bold text-slate-900">
            <span>Grand Total Paid</span>
            <span>₹{order.total_inr.toFixed(2)}</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400">
            Demo order: simulated payment, no real money was charged.
          </p>
        </div>
      </div>
    </div>
  )
}