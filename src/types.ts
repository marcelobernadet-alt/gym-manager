export type UserRole = 'client' | 'owner';

export type TaxCondition = 'consumidor_final' | 'monotributo' | 'responsable_inscripto' | 'exento';

export interface Profile {
  id: string;
  auth_user_id: string | null;
  email: string;
  full_name: string;
  avatar_url: string | null;
  role: UserRole;
  phone: string | null;
  dni: string | null;
  birth_date: string | null;
  address: string | null;
  tax_condition: TaxCondition;
  medical_fitness_expiry: string | null;
  health_coverage: string | null;
  emergency_contact: string | null;
  notes: string | null;
  archived_at: string | null;
  created_at: string;
}

export type MembershipStatus = 'active' | 'expired' | 'paused' | 'cancelled';

// session_count null = unlimited monthly plan (billed by date). A number makes
// it a "bono": that many classes, decremented per booking, no fixed expiry.
export interface Plan {
  id: string;
  name: string;
  price: number;
  session_count: number | null;
  is_active: boolean;
  created_at: string;
}

export interface Membership {
  id: string;
  client_id: string;
  plan_id: string | null;
  plan_name: string;
  price: number;
  status: MembershipStatus;
  start_date: string;
  end_date: string | null;
  sessions_remaining: number | null;
  low_sessions_notified_at: string | null;
  created_at: string;
}

export interface GymClass {
  id: string;
  name: string;
  description: string | null;
  instructor_name: string | null;
  duration_min: number;
  category: string | null;
  color: string;
  is_active: boolean;
  created_at: string;
}

export interface ClassSession {
  id: string;
  class_id: string;
  start_time: string;
  end_time: string;
  capacity: number;
  location: string | null;
  schedule_id: string | null;
  created_at: string;
  gym_classes?: GymClass;
  booked_count?: number;
}

// Recurring weekly slot: weekday 0 = domingo ... 6 = sábado (igual que Date#getDay()).
// Se mantiene para siempre hasta que el dueño lo edite o lo borre; un job corre
// todos los días para ir generando las próximas semanas de gm_class_sessions.
export interface ClassSchedule {
  id: string;
  class_id: string;
  weekday: number;
  start_time: string;
  capacity: number;
  location: string | null;
  is_active: boolean;
  created_at: string;
}

export type BookingStatus = 'booked' | 'cancelled' | 'attended' | 'no_show';

export interface Booking {
  id: string;
  session_id: string;
  client_id: string;
  status: BookingStatus;
  created_at: string;
  class_sessions?: ClassSession;
}

export interface Product {
  id: string;
  name: string;
  description: string | null;
  price: number;
  currency: string;
  stock: number;
  image_url: string | null;
  category: string | null;
  is_active: boolean;
  created_at: string;
}

export type OrderStatus = 'pending' | 'paid' | 'cancelled';
export type OrderSource = 'store' | 'pos';
export type OrderItemKind = 'product' | 'membership';

// Mercado Pago collection sub-method, used for display on the receipt. 'cash' isn't
// really Mercado Pago but shares the same payment_method column for simplicity.
export type PaymentMethod = 'mercadopago_qr' | 'mercadopago_card' | 'mercadopago_link' | 'cash';

export interface OrderItem {
  id: string;
  order_id: string;
  kind: OrderItemKind;
  product_id: string | null;
  membership_id: string | null;
  description: string | null;
  quantity: number;
  unit_price: number;
  products?: Product;
}

export interface Order {
  id: string;
  client_id: string | null;
  created_by: string;
  total: number;
  status: OrderStatus;
  payment_method: string;
  source: OrderSource;
  notes: string | null;
  invoice_number: number | null;
  invoice_type: string;
  cae: string | null;
  cae_expiry: string | null;
  created_at: string;
  order_items?: OrderItem[];
  profiles?: Profile;
}

export interface CartLine {
  product: Product;
  quantity: number;
}

// A single line in an in-progress sale/charge, before it becomes an order.
export type SaleLine =
  | { key: string; kind: 'product'; label: string; amount: number; productId: string; quantity: number }
  | { key: string; kind: 'membership'; label: string; amount: number; membershipId: string };

export type PostMediaType = 'image' | 'video';

// Comunicado de la sección "Comunidad": texto y, opcionalmente, una imagen o
// un video. Solo el dueño puede publicar; los socios solo pueden verlos.
export interface CommunityPost {
  id: string;
  body: string;
  media_url: string | null;
  media_type: PostMediaType | null;
  created_by: string | null;
  created_at: string;
  profiles?: Profile;
}

// Pago mensual del gimnasio (alquiler, sueldos, servicios, etc.), cargado a mano por el dueño.
export interface Expense {
  id: string;
  description: string;
  category: string | null;
  amount: number;
  expense_date: string;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}
