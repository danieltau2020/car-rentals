export const CAR_STATUSES = [
  { value: 'available',      label: 'Available',      color: 'green' },
  { value: 'rented',         label: 'On hire',        color: 'blue' },
  { value: 'maintenance',    label: 'Maintenance',    color: 'amber' },
  { value: 'out_of_service', label: 'Out of service', color: 'red' },
]

export const RENTAL_STATUSES = [
  { value: 'reserved',  label: 'Reserved',  color: 'amber' },
  { value: 'active',    label: 'On hire',   color: 'blue' },
  { value: 'returned',  label: 'Returned',  color: 'green' },
  { value: 'cancelled', label: 'Cancelled', color: 'slate' },
]

export const INVOICE_STATUSES = [
  { value: 'open',    label: 'Open',    color: 'red' },
  { value: 'partial', label: 'Partial', color: 'amber' },
  { value: 'paid',    label: 'Paid',    color: 'green' },
  { value: 'closed',  label: 'Closed',  color: 'slate' },
  { value: 'void',    label: 'Void',    color: 'slate' },
]

export const QUOTE_STATUSES = [
  { value: 'draft',     label: 'Draft',     color: 'slate' },
  { value: 'sent',      label: 'Sent',      color: 'blue' },
  { value: 'accepted',  label: 'Accepted',  color: 'green' },
  { value: 'declined',  label: 'Declined',  color: 'red' },
  { value: 'expired',   label: 'Expired',   color: 'amber' },
  { value: 'converted', label: 'Converted', color: 'green' },
]

export const PAYMENT_METHODS = [
  { value: 'cash',          label: 'Cash' },
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'card',          label: 'Card' },
  { value: 'mobile_money',  label: 'Mobile money' },
  { value: 'cheque',        label: 'Cheque' },
  { value: 'other',         label: 'Other' },
]

export const CATEGORIES = ['Sedan', 'SUV', 'Hatchback', 'Pickup', 'Van', 'Minibus', 'Luxury', 'Sports', 'Electric']
export const TRANSMISSIONS = ['Automatic', 'Manual']
export const FUEL_TYPES = ['Petrol', 'Diesel', 'Hybrid', 'Electric', 'LPG']
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'GHS', 'NGN', 'KES', 'ZAR', 'INR', 'AED', 'CAD', 'AUD']

export const DEFAULT_SETTINGS = {
  company_name: 'DriveEasy Car Rentals',
  tagline: 'Drive more. Worry less.',
  email: '', phone: '', address: '', website: '', logo_url: '',
  currency: 'USD', tax_rate: 0, default_deposit: 0,
  invoice_prefix: 'INV', quote_prefix: 'QT',
  payment_terms_days: 7, reminder_hours: 24, registration_alert_days: 30,
  bank_details: '',
}