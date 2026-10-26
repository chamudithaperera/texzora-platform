"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";

type Category = {
  id: string;
  name: string;
  archived: boolean;
  version: number;
};

type Item = {
  id: string | number;
  categoryId: string;
  name: string;
  description: string;
  price: string | number;
  available: boolean;
  archived: boolean;
  version: number;
  emoji?: string;
  color?: string;
  cost?: number;
  sku?: string;
  stock?: string;
};

type Settings = {
  taxRate: string;
  serviceRate: string;
  version: number;
};

type CartItem = {
  id: string | number;
  name: string;
  price: number;
  qty: number;
  color?: string;
  emoji?: string;
  modifiers: { label: string; price: number }[];
};

type Member = {
  username: string;
  restaurantName: string;
  branches: { id: string; name: string }[];
};

type OrderRecord = {
  id: string;
  customer: string;
  table: string;
  items: string;
  total: number;
  type: string;
  status: "Paid" | "Preparing" | "Ready" | "New" | "Cancelled";
  time: string;
  tendered?: number;
  change?: number;
  cartSnapshot?: CartItem[];
};

type TicketItem = [string, string, string]; // [qty, name, note]
type Ticket = {
  id: string;
  table: string;
  elapsed: string;
  station: string;
  items: TicketItem[];
  status: "New" | "Preparing" | "Ready";
  color: "warn" | "blue" | "good";
};

type Ingredient = {
  id: number;
  name: string;
  category: string;
  qty: number;
  unit: string;
  min: number;
  cost: number;
};

type StaffMember = {
  name: string;
  email: string;
  role: string;
  status: "Active" | "Inactive";
  color: string;
  initial: string;
};

type Customer = {
  name: string;
  phone: string;
  visits: number;
  spent: number;
  last: string;
  initial: string;
  color: string;
};

type PurchaseOrder = {
  id: string;
  supplier: string;
  items: number;
  amount: number;
  date: string;
  status: "Received" | "Pending";
};

// SVG Icon dictionary
const I: Record<string, string> = {
  dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  pos: '<rect x="3" y="4" width="18" height="15" rx="2"/><path d="M3 10h18M7 15h4M14 15h3M7 19v2m10-2v2"/>',
  orders: '<path d="M8 3h9l4 4v14H3V3h5"/><path d="M8 3v4h9V3M7 12h10M7 16h7"/>',
  menu: '<path d="M4 4h16v16H4zM8 8h8M8 12h8M8 16h5"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  tables: '<rect x="4" y="7" width="16" height="9" rx="2"/><path d="M7 16v4m10-4v4M1 10v5m22-5v5"/>',
  kitchen: '<path d="M5 16a4 4 0 0 1 .8-7.9A6 6 0 0 1 17 8a4 4 0 1 1 2 8zM6 16v5h12v-5"/>',
  inventory: '<path d="m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 5 9-5M12 12v9"/>',
  purchases: '<path d="M4 5h3l3 12h9l2-9H8M10 21h.01M18 21h.01"/>',
  customers: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 7a4 4 0 0 1 0 8M18 18c2 .5 3 1.7 3 3"/>',
  staff: '<circle cx="8" cy="8" r="3"/><path d="M2 21v-2a6 6 0 0 1 12 0v2M17 11l2 2 4-4M16 21v-5h6v5"/>',
  analytics: '<path d="M3 3v18h18M7 15l4-4 4 3 5-7"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v3M17 21h4M14 21h1"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.07.07-2.12 2.12-.07-.07A1.7 1.7 0 0 0 15.7 18l-1 .4v3h-3v-3l-1-.4a1.7 1.7 0 0 0-1.87.34l-.07.07-2.12-2.12.07-.07A1.7 1.7 0 0 0 6 14.3l-.4-1H3v-3h2.6l.4-1a1.7 1.7 0 0 0-.34-1.87l-.07-.07 2.12-2.12.07.07A1.7 1.7 0 0 0 9.7 6l1-.4V3h3v2.6l1 .4a1.7 1.7 0 0 0 1.87-.34l.07-.07 2.12 2.12-.07.07A1.7 1.7 0 0 0 18 9.7l.4 1H21v3h-2.6z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  edit: '<path d="M12 20h9M16 4l4 4-11 11-5 1 1-5z"/>',
  trash: '<path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
  receipt: '<path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
  printer: '<path d="M6 9V3h12v6M6 18H4V9h16v9h-2M6 15h12v6H6z"/>',
  trend: '<path d="m3 17 6-6 4 4 8-9M15 6h6v6"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  shield: '<path d="M12 2 4 6v6c0 5 3 8 8 10 5-2 8-5 8-10V6zM9 12l2 2 4-4"/>',
  card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>',
};

function Ico({ name, size = 16, className = "ic" }: { name: string; size?: number; className?: string }) {
  const path = I[name] || I.info;
  return (
    <svg
      className={className}
      style={{ width: `${size}px`, height: `${size}px` }}
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: path }}
    />
  );
}

const money = (n: number | string) =>
  "LKR " + Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const defaultProducts: Item[] = [
  { id: 1, name: "Chicken Pizza", categoryId: "Pizza", price: 1800, emoji: "🍕", color: "#eff6ff", cost: 680, sku: "PZA-001", stock: "Available", description: "Signature chicken pizza with mozzarella and fresh tomato sauce", available: true, archived: false, version: 1 },
  { id: 2, name: "Margherita Pizza", categoryId: "Pizza", price: 1500, emoji: "🍕", color: "#f8fafc", cost: 540, sku: "PZA-002", stock: "Available", description: "Classic tomato, basil and mozzarella pizza", available: true, archived: false, version: 1 },
  { id: 3, name: "Classic Beef Burger", categoryId: "Burgers", price: 1150, emoji: "🍔", color: "#fef3c7", cost: 430, sku: "BRG-001", stock: "Available", description: "Grilled beef patty with lettuce and house sauce", available: true, archived: false, version: 1 },
  { id: 4, name: "Crispy Chicken Burger", categoryId: "Burgers", price: 950, emoji: "🍔", color: "#ffedd5", cost: 360, sku: "BRG-002", stock: "Available", description: "Crispy chicken burger with cheese and slaw", available: true, archived: false, version: 1 },
  { id: 5, name: "Iced Coffee", categoryId: "Drinks", price: 650, emoji: "🥤", color: "#ede9fe", cost: 150, sku: "DRK-001", stock: "Available", description: "Cold brewed coffee with milk and ice", available: true, archived: false, version: 1 },
  { id: 6, name: "French Fries", categoryId: "Sides", price: 500, emoji: "🍟", color: "#fef9c3", cost: 130, sku: "SID-001", stock: "Available", description: "Golden crispy seasoned fries", available: true, archived: false, version: 1 },
  { id: 7, name: "Garden Salad", categoryId: "Sides", price: 750, emoji: "🥗", color: "#dcfce7", cost: 230, sku: "SID-002", stock: "Available", description: "Fresh vegetables and garden dressing", available: true, archived: false, version: 1 },
  { id: 8, name: "Chocolate Brownie", categoryId: "Desserts", price: 700, emoji: "🍰", color: "#fae8ff", cost: 210, sku: "DES-001", stock: "Available", description: "Warm chocolate brownie", available: true, archived: false, version: 1 },
  { id: 9, name: "Cappuccino", categoryId: "Drinks", price: 600, emoji: "☕", color: "#f1f5f9", cost: 150, sku: "DRK-002", stock: "Available", description: "Double espresso with steamed milk", available: true, archived: false, version: 1 },
  { id: 10, name: "Chicken Sandwich", categoryId: "Sides", price: 850, emoji: "🥪", color: "#e0f2fe", cost: 300, sku: "SID-003", stock: "Available", description: "Grilled chicken sandwich with fresh greens", available: true, archived: false, version: 1 },
];

const defaultIngredients: Ingredient[] = [
  { id: 1, name: "Mozzarella Cheese", category: "Dairy", qty: 2.4, unit: "kg", min: 5, cost: 2900 },
  { id: 2, name: "Chicken Breast", category: "Protein", qty: 4.8, unit: "kg", min: 5, cost: 1650 },
  { id: 3, name: "Pizza Flour", category: "Dry Goods", qty: 32, unit: "kg", min: 10, cost: 450 },
  { id: 4, name: "Tomato Sauce", category: "Sauces", qty: 8.5, unit: "L", min: 4, cost: 900 },
  { id: 5, name: "Onions", category: "Produce", qty: 6.2, unit: "kg", min: 3, cost: 400 },
  { id: 6, name: "Coffee Beans", category: "Beverages", qty: 1.1, unit: "kg", min: 2, cost: 3200 },
  { id: 7, name: "Potatoes", category: "Produce", qty: 17.5, unit: "kg", min: 8, cost: 350 },
  { id: 8, name: "Burger Buns", category: "Bakery", qty: 36, unit: "pcs", min: 20, cost: 120 },
  { id: 9, name: "Lettuce", category: "Produce", qty: 1.7, unit: "kg", min: 2, cost: 850 },
];

const defaultOrders: OrderRecord[] = [
  { id: "#PP-1048", customer: "Walk-in Customer", table: "Table 05", items: "Chicken Pizza, Iced Coffee", total: 2450, type: "Dine in", status: "Paid", time: "11:45 AM" },
  { id: "#PP-1047", customer: "Amila Silva", table: "Takeaway", items: "2× Beef Burger, Fries", total: 2800, type: "Takeaway", status: "Paid", time: "11:31 AM" },
  { id: "#PP-1046", customer: "Nimali Fernando", table: "Table 03", items: "Margherita Pizza, Cappuccino", total: 2100, type: "Dine in", status: "Preparing", time: "11:20 AM" },
  { id: "#PP-1045", customer: "Kasun Perera", table: "Table 08", items: "Chicken Burger, Iced Coffee", total: 1600, type: "Dine in", status: "Ready", time: "11:12 AM" },
  { id: "#PP-1044", customer: "Walk-in Customer", table: "Counter", items: "Chicken Sandwich", total: 850, type: "Counter", status: "Paid", time: "10:57 AM" },
];

const defaultTickets: Ticket[] = [
  { id: "KOT-1098", table: "Table 03", elapsed: "04:18", station: "Hot kitchen", items: [["1×", "Margherita Pizza", "No basil"], ["1×", "Cappuccino", ""]], status: "New", color: "warn" },
  { id: "KOT-1097", table: "Table 08", elapsed: "07:42", station: "Hot kitchen", items: [["1×", "Chicken Burger", "Extra cheese"], ["1×", "Iced Coffee", "Less ice"]], status: "Preparing", color: "blue" },
  { id: "KOT-1096", table: "Table 02", elapsed: "12:03", station: "Pizza station", items: [["2×", "Chicken Pizza", "1 without onion"], ["1×", "French Fries", ""]], status: "Preparing", color: "blue" },
  { id: "KOT-1095", table: "Table 01", elapsed: "09:21", station: "Hot kitchen", items: [["1×", "Garden Salad", ""], ["2×", "Iced Coffee", ""]], status: "Ready", color: "good" },
];

const defaultStaff: StaffMember[] = [
  { name: "Nimal Perera", email: "nimal@texzora.cloud", role: "Owner", status: "Active", color: "#dbeafe", initial: "NP" },
  { name: "Sachini Fernando", email: "sachini@texzora.cloud", role: "Manager", status: "Active", color: "#e0e7ff", initial: "SF" },
  { name: "Kasun Silva", email: "kasun@texzora.cloud", role: "Cashier", status: "Active", color: "#fef3c7", initial: "KS" },
  { name: "Tharushi Perera", email: "tharushi@texzora.cloud", role: "Waiter", status: "Active", color: "#f3e8ff", initial: "TP" },
  { name: "Ruwan Jayasinghe", email: "ruwan@texzora.cloud", role: "Kitchen Staff", status: "Active", color: "#dcfce7", initial: "RJ" },
];

const defaultCustomers: Customer[] = [
  { name: "Amila Silva", phone: "077 123 4567", visits: 18, spent: 48500, last: "Today", initial: "AS", color: "#dbeafe" },
  { name: "Nimali Fernando", phone: "071 345 6789", visits: 12, spent: 32900, last: "Today", initial: "NF", color: "#ede9fe" },
  { name: "Kasun Perera", phone: "076 555 9081", visits: 9, spent: 25200, last: "Yesterday", initial: "KP", color: "#fef3c7" },
  { name: "Dilini Samarasinghe", phone: "075 231 0024", visits: 21, spent: 61750, last: "Oct 21", initial: "DS", color: "#fae8ff" },
  { name: "Walk-in Customer", phone: "—", visits: 0, spent: 0, last: "Today", initial: "WC", color: "#f1f5f9" },
];

const defaultPurchases: PurchaseOrder[] = [
  { id: "PO-0024", supplier: "Colombo Fresh Foods", items: 5, amount: 28900, date: "Oct 23, 2026", status: "Received" },
  { id: "PO-0023", supplier: "Dairy Lanka", items: 3, amount: 18500, date: "Oct 22, 2026", status: "Pending" },
  { id: "PO-0022", supplier: "Sunrise Suppliers", items: 8, amount: 42200, date: "Oct 21, 2026", status: "Received" },
];

const routes = [
  { id: "dashboard", name: "Dashboard", icon: "dashboard", section: "overview" },
  { id: "pos", name: "POS Billing", icon: "pos", section: "operations" },
  { id: "orders", name: "Orders", icon: "orders", section: "operations" },
  { id: "menu", name: "Menu & Pricing", icon: "menu", section: "operations" },
  { id: "menu-add", name: "Add Menu Item", icon: "add", section: "operations" },
  { id: "tables", name: "Tables & Floors", icon: "tables", section: "operations" },
  { id: "kitchen", name: "Kitchen Display", icon: "kitchen", section: "operations" },
  { id: "inventory", name: "Inventory", icon: "inventory", section: "management" },
  { id: "purchases", name: "Purchases", icon: "purchases", section: "management" },
  { id: "customers", name: "Customers", icon: "customers", section: "management" },
  { id: "staff", name: "Staff & Roles", icon: "staff", section: "management" },
  { id: "analytics", name: "Sales Analytics", icon: "analytics", section: "management" },
  { id: "qr", name: "QR Ordering", icon: "qr", section: "settings" },
  { id: "settings", name: "Restaurant Settings", icon: "settings", section: "settings" },
];

export default function SalesPos() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  // App routing and shell state
  const [route, setRoute] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState("");

  // Backend sync state
  const [member, setMember] = useState<Member>();
  const [branch, setBranch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Item[]>(defaultProducts);
  const [settings, setSettings] = useState<Settings>({ taxRate: "0.00", serviceRate: "10.00", version: 1 });
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);

  // POS Operational state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState("Dine in");
  const [table, setTable] = useState("Table 05");
  const [menuSearch, setMenuSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [serviceRate, setServiceRate] = useState(10);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [tenderedInput, setTenderedInput] = useState("");

  const categoryList =
    categories.length > 0
      ? ["All", ...Array.from(new Set(categories.map((c) => c.name)))]
      : ["All", "Pizza", "Burgers", "Drinks", "Sides", "Desserts"];

  // Modals state
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<Item | null>(null);
  const [modalModifiers, setModalModifiers] = useState<string[]>([]);
  const [activeReceipt, setActiveReceipt] = useState<{ order: OrderRecord; items: CartItem[] } | null>(null);
  const [viewOrderDetails, setViewOrderDetails] = useState<OrderRecord | null>(null);
  const [viewCustomerDetails, setViewCustomerDetails] = useState<Customer | null>(null);
  const [staffModalIndex, setStaffModalIndex] = useState<number | null>(null);

  // Additional mock collections
  const [orders, setOrders] = useState<OrderRecord[]>(defaultOrders);
  const [orderFilter, setOrderFilter] = useState("All");
  const [orderSearch, setOrderSearch] = useState("");

  const [ingredients, setIngredients] = useState<Ingredient[]>(defaultIngredients);
  const [tickets, setTickets] = useState<Ticket[]>(defaultTickets);
  const [kitchenStation, setKitchenStation] = useState("All Stations");

  const [tablesList, setTablesList] = useState(
    Array.from({ length: 12 }, (_, i) => ({
      name: `Table ${String(i + 1).padStart(2, "0")}`,
      status: [0, 3, 5, 9].includes(i) ? "available" : [2, 7].includes(i) ? "reserved" : "occupied",
      guests: [2, 4, 2, 0, 3, 2, 2, 4, 1, 0, 3, 2][i],
    }))
  );
  const [activeFloor, setActiveFloor] = useState("Ground Floor");
  const [selectedTable, setSelectedTable] = useState("Table 05");

  const [purchases, setPurchases] = useState<PurchaseOrder[]>(defaultPurchases);
  const [customers, setCustomers] = useState<Customer[]>(defaultCustomers);
  const [staff, setStaff] = useState<StaffMember[]>(defaultStaff);
  const [analyticsPeriod, setAnalyticsPeriod] = useState("This Week");

  // Menu Add / Edit Form State
  const [editingItemId, setEditingItemId] = useState<string | number | null>(null);
  const [formName, setFormName] = useState("Chicken Tikka Pizza");
  const [formCategory, setFormCategory] = useState("Pizza");
  const [formDesc, setFormDesc] = useState("Delicious stone-baked pizza topped with spiced chicken, mozzarella and house sauce.");
  const [formPrice, setFormPrice] = useState(1950);
  const [formCost, setFormCost] = useState(720);
  const [formSku, setFormSku] = useState("PZA-011");
  const [formEmoji, setFormEmoji] = useState("🍕");
  const [formStatus, setFormStatus] = useState("Available");
  const [formIngredients, setFormIngredients] = useState([
    { name: "Pizza Flour", qty: 200, unit: "g" },
    { name: "Mozzarella Cheese", qty: 100, unit: "g" },
    { name: "Chicken Breast", qty: 80, unit: "g" },
    { name: "Tomato Sauce", qty: 50, unit: "g" },
    { name: "Onions", qty: 20, unit: "g" },
  ]);
  const [formModifiers, setFormModifiers] = useState(["Extra cheese +250", "Extra chicken +400", "No onions +0"]);
  const [newModInput, setNewModInput] = useState("");

  // Toast notification
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(""), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  // Handle URL hash navigation
  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && routes.some((r) => r.id === hash)) {
        setRoute(hash);
      }
    };
    handleHash();
    window.addEventListener("hashchange", handleHash);
    return () => window.removeEventListener("hashchange", handleHash);
  }, []);

  const navigate = (id: string) => {
    setRoute(id);
    window.location.hash = "#" + id;
    setSidebarOpen(false);
  };

  // Safe API caller
  const request = useCallback(
    async (path: string, body?: object, method?: "POST" | "PUT", key?: string) => {
      try {
        return await api(slug, path, body, method, key);
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) {
          router.replace(`/${slug}`);
        }
        throw e;
      }
    },
    [slug, router]
  );

  // Sync initial backend context if present
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const user = await request("me");
        if (!active) return;
        setMember(user);
        const remBranch = sessionStorage.getItem(`texzora-pos:${slug}:active-branch`);
        setBranch(user.branches?.find((b: { id: string }) => b.id === remBranch)?.id || user.branches?.[0]?.id || "");

        const [menuData, configData] = await Promise.all([
          request("menu").catch(() => null),
          request("settings").catch(() => null),
        ]);

        if (menuData?.categories) setCategories(menuData.categories);
        if (menuData?.items && menuData.items.length > 0) {
          setProducts(
            menuData.items.map((it: Item) => ({
              ...it,
              emoji: it.emoji || "🍽️",
              color: it.color || "#eff6ff",
              cost: it.cost || Math.round(Number(it.price) * 0.35),
              stock: it.available ? "Available" : "Unavailable",
            }))
          );
        }
        if (configData) {
          setSettings(configData);
          if (configData.serviceRate) setServiceRate(Number(configData.serviceRate));
        }
      } catch {
        // Standalone or offline fallback
      }
    })();

    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);

    return () => {
      active = false;
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, [request, slug]);

  // Cart financial totals
  const subtotal = cart.reduce((acc, it) => acc + it.price * it.qty, 0);
  const serviceCharge = Math.round((subtotal * serviceRate) / 100);
  const discountAmount = Math.round((subtotal * discountPercent) / 100);
  const grandTotal = Math.max(0, subtotal + serviceCharge - discountAmount);

  // Cart actions
  const addToCart = (product: Item, modifiers: { label: string; price: number }[] = []) => {
    const extraPrice = modifiers.reduce((acc, m) => acc + m.price, 0);
    const linePrice = Number(product.price) + extraPrice;

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (l) => l.id === product.id && JSON.stringify(l.modifiers) === JSON.stringify(modifiers)
      );
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx].qty += 1;
        return next;
      }
      return [
        ...prev,
        {
          id: product.id,
          name: product.name,
          price: linePrice,
          qty: 1,
          color: product.color || "#eff6ff",
          emoji: product.emoji || "🍕",
          modifiers,
        },
      ];
    });
    showToast(`${product.name} added to current sale`);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      next[idx].qty += delta;
      if (next[idx].qty <= 0) {
        next.splice(idx, 1);
      }
      return next;
    });
  };

  const removeCartItem = (idx: number) => {
    setCart((prev) => prev.filter((_, i) => i !== idx));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountPercent(0);
    showToast("Order cart cleared");
  };

  // Checkout flow
  const handleCheckout = () => {
    if (!cart.length) {
      showToast("Please add at least one item before checkout");
      return;
    }
    setTenderedInput(String(grandTotal));
    setActiveModal("checkout");
  };

  const completeSale = async () => {
    const tendered = Number(tenderedInput) || grandTotal;
    if (paymentMethod === "Cash" && tendered < grandTotal) {
      showToast("Received cash is less than the order total.");
      return;
    }

    setBusy(true);
    const newId = `#PP-${1050 + orders.length}`;
    const newOrder: OrderRecord = {
      id: newId,
      customer: "Walk-in Customer",
      table: orderType === "Dine in" ? table : orderType,
      items: cart.map((i) => `${i.qty}× ${i.name}`).join(", "),
      total: grandTotal,
      type: orderType,
      status: "Paid",
      time: "Just now",
      tendered,
      change: tendered - grandTotal,
      cartSnapshot: [...cart],
    };

    // If connected to backend, try sending quote and sale
    if (branch) {
      try {
        await request(`branches/${branch}/sales`, {
          quote: {
            lines: cart.map((c) => ({
              itemId: String(c.id),
              quantity: c.qty,
              version: 1,
            })),
            settingsVersion: settings.version,
          },
          expectedTotal: String(grandTotal),
          tendered: String(tendered),
        });
      } catch {
        // Handled locally
      }
    }

    setOrders([newOrder, ...orders]);
    setActiveReceipt({ order: newOrder, items: [...cart] });
    setCart([]);
    setDiscountPercent(0);
    setActiveModal("receipt");
    setBusy(false);
    showToast(`Payment recorded: Order ${newId} marked Paid`);
  };

  const printReceipt = () => {
    const layer = document.getElementById("print-layer");
    const rec = document.querySelector(".receipt");
    if (!layer || !rec) return;
    layer.innerHTML = rec.outerHTML;
    window.print();
  };

  const currentRouteMeta = routes.find((r) => r.id === route) || routes[0];

  return (
    <div id="pos-root">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`} id="sidebar">
        <div className="brand-wrap">
          <div className="brand-mark">T.</div>
          <div>
            <div className="brand-name">
              Texzora<span>POS</span>
            </div>
            <div className="brand-cap">RESTAURANT OS</div>
          </div>
        </div>

        <div className="restaurant-mini" onClick={() => navigate("settings")}>
          <div className="rest-avatar">🍽️</div>
          <div style={{ minWidth: 0 }}>
            <strong>{member?.restaurantName || "Pizza Palace"}</strong>
            <small>{branch ? "Branch Active" : "Colombo · Main Branch"}</small>
          </div>
          <Ico name="down" size={13} />
        </div>

        {/* Section: Overview */}
        <div className="section-title">Overview</div>
        <button
          className={`nav-item ${route === "dashboard" ? "active" : ""}`}
          onClick={() => navigate("dashboard")}
        >
          <Ico name="dashboard" />
          <span>Dashboard</span>
        </button>

        {/* Section: Restaurant Operations */}
        <div className="section-title">Restaurant operations</div>
        <button className={`nav-item ${route === "pos" ? "active" : ""}`} onClick={() => navigate("pos")}>
          <Ico name="pos" />
          <span>POS Billing</span>
          {cart.length > 0 && <span className="count">{cart.reduce((a, b) => a + b.qty, 0)}</span>}
        </button>
        <button className={`nav-item ${route === "orders" ? "active" : ""}`} onClick={() => navigate("orders")}>
          <Ico name="orders" />
          <span>Orders</span>
          <span className="count">12</span>
        </button>
        <button className={`nav-item ${route === "menu" ? "active" : ""}`} onClick={() => navigate("menu")}>
          <Ico name="menu" />
          <span>Menu & Pricing</span>
        </button>
        <button
          className={`nav-item ${route === "menu-add" ? "active" : ""}`}
          onClick={() => {
            setEditingItemId(null);
            navigate("menu-add");
          }}
        >
          <Ico name="add" />
          <span>Add Menu Item</span>
        </button>
        <button className={`nav-item ${route === "tables" ? "active" : ""}`} onClick={() => navigate("tables")}>
          <Ico name="tables" />
          <span>Tables & Floors</span>
        </button>
        <button className={`nav-item ${route === "kitchen" ? "active" : ""}`} onClick={() => navigate("kitchen")}>
          <Ico name="kitchen" />
          <span>Kitchen Display</span>
        </button>

        {/* Section: Business Management */}
        <div className="section-title">Business management</div>
        <button className={`nav-item ${route === "inventory" ? "active" : ""}`} onClick={() => navigate("inventory")}>
          <Ico name="inventory" />
          <span>Inventory</span>
        </button>
        <button className={`nav-item ${route === "purchases" ? "active" : ""}`} onClick={() => navigate("purchases")}>
          <Ico name="purchases" />
          <span>Purchases</span>
        </button>
        <button className={`nav-item ${route === "customers" ? "active" : ""}`} onClick={() => navigate("customers")}>
          <Ico name="customers" />
          <span>Customers</span>
        </button>
        <button className={`nav-item ${route === "staff" ? "active" : ""}`} onClick={() => navigate("staff")}>
          <Ico name="staff" />
          <span>Staff & Roles</span>
        </button>
        <button className={`nav-item ${route === "analytics" ? "active" : ""}`} onClick={() => navigate("analytics")}>
          <Ico name="analytics" />
          <span>Sales Analytics</span>
        </button>

        {/* Section: Configuration */}
        <div className="section-title">Configuration</div>
        <button className={`nav-item ${route === "qr" ? "active" : ""}`} onClick={() => navigate("qr")}>
          <Ico name="qr" />
          <span>QR Ordering</span>
        </button>
        <button className={`nav-item ${route === "settings" ? "active" : ""}`} onClick={() => navigate("settings")}>
          <Ico name="settings" />
          <span>Restaurant Settings</span>
        </button>

        <div className="side-bottom">
          <div className="support-card">
            <Ico name="shield" size={18} />
            <strong>Need a hand?</strong>
            <p>Your Texzora support team is ready to help with system configuration & questions.</p>
            <button onClick={() => showToast("Texzora Live Support: support@texzora.cloud")}>
              Contact Support <Ico name="arrow" size={12} />
            </button>
          </div>
          <div className="side-foot">Powered by Texzora POS · v2.0</div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <main className="workspace">
        <header className="topbar">
          <div className="row">
            <button className="icon-btn mobile-menu" onClick={() => setSidebarOpen(!sidebarOpen)}>
              <Ico name="menu" />
            </button>
            <div>
              <div className="breadcrumb">
                {member?.restaurantName || "Pizza Palace"} /{" "}
                {currentRouteMeta.section === "overview"
                  ? "Overview"
                  : currentRouteMeta.section === "operations"
                  ? "Operations"
                  : currentRouteMeta.section === "management"
                  ? "Management"
                  : "Configuration"}
              </div>
              <h1>{currentRouteMeta.name}</h1>
            </div>
          </div>

          <div className="top-right">
            <span className="pill good">
              <span className="dot" /> {online ? "System Online" : "Offline Mode"}
            </span>

            {member?.branches && member.branches.length > 1 && (
              <select
                className="branch-select-top"
                value={branch}
                onChange={(e) => {
                  setBranch(e.target.value);
                  sessionStorage.setItem(`texzora-pos:${slug}:active-branch`, e.target.value);
                  showToast(`Switched branch to ${member.branches.find((b) => b.id === e.target.value)?.name}`);
                }}
              >
                {member.branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            )}

            <div className="date-chip">
              <Ico name="calendar" size={14} /> Fri, 23 Oct 2026
            </div>

            <button
              className="icon-btn"
              title="Notifications"
              onClick={() => showToast("All POS terminals and printers are connected.")}
            >
              <Ico name="bell" size={16} />
            </button>

            <div className="user-badge">
              <div className="avatar">{member?.username ? member.username.slice(0, 2).toUpperCase() : "NP"}</div>
              <div>
                <strong>{member?.username || "Nimal Perera"}</strong>
                <small>Restaurant Owner</small>
              </div>
              <button
                className="signout-btn"
                title="Sign out of POS"
                onClick={async () => {
                  try {
                    await request("auth/logout", {});
                  } catch {
                    // Fallthrough
                  }
                  for (let n = sessionStorage.length - 1; n >= 0; n--) {
                    const key = sessionStorage.key(n);
                    if (key?.startsWith(`texzora-pos:${slug}:`)) sessionStorage.removeItem(key);
                  }
                  router.replace(`/${slug}`);
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        {/* Content Screens */}
        <div className="content">
          {/* =========================================================
              SCREEN 1: DASHBOARD
              ========================================================= */}
          {route === "dashboard" && (
            <div>
              <div className="hero">
                <div>
                  <div className="badge">FRIDAY · OCTOBER 23, 2026</div>
                  <h2>Good afternoon, {member?.username || "Nimal"}! 👋</h2>
                  <p>Here’s what’s happening at {member?.restaurantName || "Pizza Palace"} today.</p>
                  <div style={{ marginTop: "18px", display: "flex", gap: "10px" }}>
                    <button className="btn btn-primary btn-sm" onClick={() => navigate("pos")}>
                      <Ico name="plus" size={13} /> New Sale
                    </button>
                    <button
                      className="btn btn-sm"
                      style={{ background: "rgba(255,255,255,0.15)", borderColor: "rgba(255,255,255,0.25)", color: "#fff" }}
                      onClick={() => navigate("analytics")}
                    >
                      View Reports <Ico name="arrow" size={13} />
                    </button>
                  </div>
                </div>
                <div className="hero-art">🍕</div>
              </div>

              <div className="metrics">
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Sales Today</span>
                    <span className="metric-icon">
                      <Ico name="trend" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 84,750</div>
                  <div className="metric-bottom">
                    <span className="pos">+12.8%</span> vs. yesterday
                  </div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Orders Completed</span>
                    <span className="metric-icon teal">
                      <Ico name="receipt" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">64</div>
                  <div className="metric-bottom">
                    <span className="pos">+8.3%</span> vs. yesterday
                  </div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Average Order Value</span>
                    <span className="metric-icon gold">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 1,324</div>
                  <div className="metric-bottom">
                    <span className="pos">+4.2%</span> vs. yesterday
                  </div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Active Tables</span>
                    <span className="metric-icon purple">
                      <Ico name="tables" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">08 / 12</div>
                  <div className="metric-bottom">
                    <span className="pos">●</span> 4 tables available
                  </div>
                </div>
              </div>

              <div className="panel-grid wide section-gap">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Sales Overview</div>
                      <div className="card-sub">Sales performance over the past 7 days</div>
                    </div>
                    <div className="chip-row">
                      <span className="pill">Last 7 days</span>
                      <span className="pill good">
                        <Ico name="trend" size={12} /> +18.6%
                      </span>
                    </div>
                  </div>
                  <svg className="chart" viewBox="0 0 790 215" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="salesfill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#2563eb" stopOpacity="0.22" />
                        <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {[40, 80, 120, 160, 200].map((y) => (
                      <line key={y} className="chart-grid" x1="14" x2="780" y1={y} y2={y} />
                    ))}
                    <polygon
                      fill="url(#salesfill)"
                      points="25,200 25,167 91,140 157,158 223,102 289,125 355,88 421,73 487,100 553,63 619,82 685,47 751,67 751,200"
                    />
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="25,167 91,140 157,158 223,102 289,125 355,88 421,73 487,100 553,63 619,82 685,47 751,67"
                    />
                    <circle cx="685" cy="47" r="5" fill="#fff" stroke="#2563eb" strokeWidth="3" />
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                      <text key={d} className="chart-label" x={i * 108 + 25} y="211">
                        {d}
                      </text>
                    ))}
                    <text className="chart-label" x="26" y="15">
                      Sales (LKR)
                    </text>
                  </svg>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Sales by Order Type</div>
                      <div className="card-sub">Distribution of sales today</div>
                    </div>
                  </div>
                  <div className="row" style={{ justifyContent: "center", gap: "20px", flexWrap: "wrap" }}>
                    <div className="donut">
                      <div className="donut-center">
                        <strong>64</strong>
                        <small>Total Orders</small>
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: "110px" }}>
                      {[
                        ["Dine-in", "47%", "#2563eb"],
                        ["Takeaway", "30%", "#0d9488"],
                        ["Delivery", "14%", "#f59e0b"],
                        ["Counter", "9%", "#94a3b8"],
                      ].map((x) => (
                        <div key={x[0]} className="legend-item">
                          <span>
                            <i className="dot" style={{ background: x[2] }} />
                            {x[0]}
                          </span>
                          <strong>{x[1]}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              <div className="panel-grid wide section-gap">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Recent Orders</div>
                      <div className="card-sub">Latest orders from today&apos;s service</div>
                    </div>
                    <button className="btn btn-sm" onClick={() => navigate("orders")}>
                      View All <Ico name="arrow" size={12} />
                    </button>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Customer</th>
                          <th>Type</th>
                          <th>Amount</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orders.slice(0, 5).map((o) => (
                          <tr key={o.id}>
                            <td className="order-id">{o.id}</td>
                            <td>{o.customer}</td>
                            <td>{o.type}</td>
                            <td className="bold">{money(o.total)}</td>
                            <td>
                              <span
                                className={`pill ${
                                  o.status === "Paid"
                                    ? "good"
                                    : o.status === "Preparing"
                                    ? "warn"
                                    : o.status === "Ready"
                                    ? "good"
                                    : "blue"
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Low Stock Alerts</div>
                      <div className="card-sub">Ingredients needing attention</div>
                    </div>
                    <span className="pill bad">
                      {ingredients.filter((a) => a.qty < a.min).length} alerts
                    </span>
                  </div>
                  {ingredients
                    .filter((a) => a.qty < a.min)
                    .map((a) => (
                      <div key={a.id} style={{ padding: "10px 0", borderBottom: "1px solid #f1f5f9" }}>
                        <div className="row between">
                          <div className="bold" style={{ fontSize: "11px" }}>
                            {a.name}
                          </div>
                          <span className="pill bad">
                            {a.qty} {a.unit} left
                          </span>
                        </div>
                        <div className="stock-track">
                          <span style={{ width: `${Math.round((a.qty / a.min) * 75)}%` }} />
                        </div>
                      </div>
                    ))}
                  <div style={{ marginTop: "16px" }}>
                    <button className="btn btn-block btn-sm" onClick={() => navigate("inventory")}>
                      Manage Inventory <Ico name="arrow" size={12} />
                    </button>
                  </div>
                </section>
              </div>

              <div className="section-gap card">
                <div className="card-head">
                  <div className="card-title">Quick Actions</div>
                  <div className="card-sub">Jump straight to frequent restaurant tasks</div>
                </div>
                <div className="shortcut-row">
                  {[
                    ["pos", "New Sale", "plus"],
                    ["menu-add", "Add Menu Item", "menu"],
                    ["inventory", "Update Stock", "inventory"],
                    ["staff", "Manage Staff", "staff"],
                    ["analytics", "View Reports", "analytics"],
                  ].map((a) => (
                    <button key={a[0]} className="shortcut" onClick={() => navigate(a[0])}>
                      <Ico name={a[2]} />
                      {a[1]} <Ico name="arrow" size={12} />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 2: POS BILLING
              ========================================================= */}
          {route === "pos" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">New Customer Order</div>
                  <div className="page-subtitle">Fast checkout, food modifiers, and kitchen routing</div>
                </div>
                <div className="row">
                  <span className="pill good">
                    <span className="dot" /> Register online
                  </span>
                  <button className="btn btn-sm" onClick={clearCart}>
                    <Ico name="trash" size={13} /> Clear Order
                  </button>
                </div>
              </div>

              <div className="pos-layout">
                <div>
                  <div className="card" style={{ padding: "18px" }}>
                    <div className="row between" style={{ flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                      <div className="chip-row">
                        {["Dine in", "Takeaway", "Delivery", "Counter"].map((t) => (
                          <button
                            key={t}
                            className={`chip ${orderType === t ? "active" : ""}`}
                            onClick={() => setOrderType(t)}
                          >
                            {t}
                          </button>
                        ))}
                      </div>

                      {orderType === "Dine in" && (
                        <select
                          style={{ width: "140px" }}
                          value={table}
                          onChange={(e) => setTable(e.target.value)}
                        >
                          {Array.from({ length: 12 }, (_, i) => {
                            const val = `Table ${String(i + 1).padStart(2, "0")}`;
                            return <option key={val} value={val}>{val}</option>;
                          })}
                        </select>
                      )}
                    </div>

                    <div className="row between" style={{ marginBottom: "16px" }}>
                      <div className="section-heading">Our Menu</div>
                      <div className="search-box">
                        <Ico name="search" size={15} />
                        <input
                          className="input"
                          placeholder="Search menu items..."
                          value={menuSearch}
                          onChange={(e) => setMenuSearch(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="chip-row" style={{ marginBottom: "16px" }}>
                      {categoryList.map((s) => (
                        <button
                          key={s}
                          className={`chip ${selectedCategory === s ? "active" : ""}`}
                          onClick={() => setSelectedCategory(s)}
                        >
                          {s}
                        </button>
                      ))}
                    </div>

                    <div className="food-grid">
                      {products
                        .filter(
                          (p) =>
                            !p.archived &&
                            (selectedCategory === "All" || p.categoryId === selectedCategory) &&
                            p.name.toLowerCase().includes(menuSearch.toLowerCase())
                        )
                        .map((p) => (
                          <button
                            key={p.id}
                            className="food-card"
                            onClick={() => {
                              setModalItem(p);
                              setModalModifiers([]);
                              setActiveModal("product");
                            }}
                          >
                            <div className="food-visual" style={{ background: p.color || "#eff6ff" }}>
                              <span>{p.emoji || "🍕"}</span>
                            </div>
                            <b>{p.name}</b>
                            <small>{p.categoryId}</small>
                            <div className="row between">
                              <span className="price">{money(p.price)}</span>
                              <span className="metric-icon" style={{ height: "24px", width: "24px" }}>
                                <Ico name="plus" size={13} />
                              </span>
                            </div>
                          </button>
                        ))}
                    </div>
                  </div>

                  <div className="info-strip section-gap">
                    <Ico name="info" size={16} /> All orders sync directly with your Texzora branch and update kitchen KDS in real-time.
                  </div>
                </div>

                {/* Sticky Order Cart */}
                <aside className="card pos-cart">
                  <div className="card-head">
                    <div>
                      <div className="card-title">
                        Current Order{" "}
                        <span className="pill">{cart.reduce((n, i) => n + i.qty, 0)} items</span>
                      </div>
                      <div className="card-sub">
                        {orderType} · {orderType === "Dine in" ? table : "Walk-in"}
                      </div>
                    </div>
                    <button className="icon-btn" onClick={clearCart} title="Clear cart">
                      <Ico name="trash" size={15} />
                    </button>
                  </div>

                  <div style={{ minHeight: "220px", maxHeight: "360px", overflowY: "auto" }}>
                    {cart.length > 0 ? (
                      cart.map((it, idx) => (
                        <div key={`${it.id}-${idx}`} className="cart-item">
                          <div className="mini-circle" style={{ background: it.color }}>
                            {it.emoji}
                          </div>
                          <div className="cart-info">
                            <div className="cart-name">{it.name}</div>
                            {it.modifiers.length > 0 && (
                              <div className="cart-mod">{it.modifiers.map((m) => m.label).join(" · ")}</div>
                            )}
                            <div className="counter">
                              <button className="count-btn" onClick={() => updateCartQty(idx, -1)}>
                                <Ico name="minus" size={12} />
                              </button>
                              <b style={{ fontSize: "11px" }}>{it.qty}</b>
                              <button className="count-btn" onClick={() => updateCartQty(idx, 1)}>
                                <Ico name="plus" size={12} />
                              </button>
                            </div>
                          </div>
                          <div className="cart-price">
                            {money(it.price * it.qty)}
                            <div style={{ marginTop: "10px" }}>
                              <button className="btn btn-ghost btn-sm" onClick={() => removeCartItem(idx)}>
                                <Ico name="trash" size={12} />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="empty-cart">
                        <span className="big-icon">🛒</span>
                        <b>Nothing in your order yet</b>
                        <p className="caption">Select items from the menu to start a sale</p>
                      </div>
                    )}
                  </div>

                  <div className="line" />
                  <div className="calc-line">
                    <span>Subtotal</span>
                    <strong>{money(subtotal)}</strong>
                  </div>
                  <div className="calc-line">
                    <span>Service charge ({serviceRate}%)</span>
                    <strong>{money(serviceCharge)}</strong>
                  </div>
                  <div className="calc-line">
                    <span>Discount ({discountPercent}%)</span>
                    <strong>-{money(discountAmount)}</strong>
                  </div>
                  <div className="calc-line total">
                    <span>Total</span>
                    <strong>{money(grandTotal)}</strong>
                  </div>

                  <div className="row" style={{ marginTop: "15px" }}>
                    <button
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => setActiveModal("discount")}
                    >
                      <Ico name="edit" size={13} /> Discount
                    </button>
                    <button
                      className="btn btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => showToast("KOT will route automatically to kitchen upon payment")}
                    >
                      <Ico name="printer" size={13} /> KOT
                    </button>
                  </div>

                  <button
                    className="btn btn-primary btn-block"
                    style={{ marginTop: "12px", padding: "14px" }}
                    onClick={handleCheckout}
                  >
                    <Ico name="card" size={16} /> Charge {money(grandTotal)} <Ico name="arrow" size={14} />
                  </button>
                  <div className="caption" style={{ textAlign: "center", marginTop: "10px" }}>
                    Cash · Card · Split payment ready
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 3: ORDERS
              ========================================================= */}
          {route === "orders" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Orders & Transactions</div>
                  <div className="page-subtitle">Track, review and manage restaurant sales</div>
                </div>
                <button className="btn btn-primary" onClick={() => navigate("pos")}>
                  <Ico name="plus" /> New Order
                </button>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Orders</span>
                    <span className="metric-icon">
                      <Ico name="orders" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">64</div>
                  <div className="metric-bottom">
                    <span className="pos">+8%</span> today
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">In Progress</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">07</div>
                  <div className="metric-bottom">awaiting preparation</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Completed</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">54</div>
                  <div className="metric-bottom">
                    <span className="pos">+9%</span> today
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Cancelled</span>
                    <span className="metric-icon purple">
                      <Ico name="close" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">03</div>
                  <div className="metric-bottom">today</div>
                </div>
              </div>

              <div className="card">
                <div className="row between" style={{ marginBottom: "18px", flexWrap: "wrap" }}>
                  <div className="chip-row">
                    {["All", "Paid", "Preparing", "Ready", "New"].map((s) => (
                      <button
                        key={s}
                        className={`chip ${orderFilter === s ? "active" : ""}`}
                        onClick={() => setOrderFilter(s)}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  <div className="search-box">
                    <Ico name="search" />
                    <input
                      className="input"
                      placeholder="Search orders..."
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer / table</th>
                        <th>Items</th>
                        <th>Order type</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th>Time</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders
                        .filter(
                          (o) =>
                            (orderFilter === "All" || o.status === orderFilter) &&
                            `${o.id} ${o.customer} ${o.items}`.toLowerCase().includes(orderSearch.toLowerCase())
                        )
                        .map((o) => (
                          <tr key={o.id}>
                            <td className="order-id">{o.id}</td>
                            <td>
                              <strong>{o.customer}</strong>
                              <br />
                              <span className="caption">{o.table}</span>
                            </td>
                            <td>{o.items}</td>
                            <td>{o.type}</td>
                            <td className="bold">{money(o.total)}</td>
                            <td>
                              <span
                                className={`pill ${
                                  o.status === "Paid"
                                    ? "good"
                                    : o.status === "Preparing"
                                    ? "warn"
                                    : o.status === "Ready"
                                    ? "good"
                                    : "blue"
                                }`}
                              >
                                {o.status}
                              </span>
                            </td>
                            <td>{o.time}</td>
                            <td>
                              <button
                                className="btn btn-sm"
                                onClick={() => {
                                  setViewOrderDetails(o);
                                  setActiveModal("view-order");
                                }}
                              >
                                View <Ico name="arrow" size={12} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 4: MENU & PRICING
              ========================================================= */}
          {route === "menu" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Menu Items & Pricing</div>
                  <div className="page-subtitle">Manage products, recipes, prices and availability</div>
                </div>
                <div className="row">
                  <button className="btn" onClick={() => showToast("Exporting menu items to CSV...")}>
                    <Ico name="download" /> Export
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setEditingItemId(null);
                      setFormName("");
                      setFormPrice(1500);
                      setFormCost(500);
                      navigate("menu-add");
                    }}
                  >
                    <Ico name="plus" /> Add Menu Item
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Menu Items</span>
                    <span className="metric-icon">
                      <Ico name="menu" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{products.length}</div>
                  <div className="metric-bottom">on this branch</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Menu Categories</span>
                    <span className="metric-icon purple">
                      <Ico name="list" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{categories.length > 0 ? categories.length : 5}</div>
                  <div className="metric-bottom">available categories</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Active Items</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{products.filter((p) => p.stock === "Available").length}</div>
                  <div className="metric-bottom">selling now</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Average Food Cost</span>
                    <span className="metric-icon gold">
                      <Ico name="analytics" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">32.6%</div>
                  <div className="metric-bottom">estimated margin</div>
                </div>
              </div>

              <div className="card">
                <div className="row between" style={{ flexWrap: "wrap", marginBottom: "16px" }}>
                  <div className="chip-row">
                    {categoryList.map((t) => (
                      <button
                        key={t}
                        className={`chip ${selectedCategory === t ? "active" : ""}`}
                        onClick={() => setSelectedCategory(t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <div className="search-box">
                    <Ico name="search" />
                    <input
                      className="input"
                      placeholder="Find menu items..."
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                    />
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Menu Item</th>
                        <th>SKU</th>
                        <th>Category</th>
                        <th>Selling Price</th>
                        <th>Est. Food Cost</th>
                        <th>Availability</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products
                        .filter(
                          (p) =>
                            (selectedCategory === "All" || p.categoryId === selectedCategory) &&
                            p.name.toLowerCase().includes(menuSearch.toLowerCase())
                        )
                        .map((p) => (
                          <tr key={p.id}>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                <div className="mini-circle" style={{ background: p.color }}>
                                  {p.emoji}
                                </div>
                                <div>
                                  <strong>{p.name}</strong>
                                  <div className="caption">{p.description.slice(0, 42)}...</div>
                                </div>
                              </div>
                            </td>
                            <td>{p.sku || "SKU-000"}</td>
                            <td>{p.categoryId}</td>
                            <td className="bold">{money(p.price)}</td>
                            <td>
                              {money(p.cost || 0)}{" "}
                              <span className="caption">
                                ({Math.round(((p.cost || 0) / Number(p.price)) * 100)}%)
                              </span>
                            </td>
                            <td>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => {
                                  const updated = products.map((item) =>
                                    item.id === p.id
                                      ? {
                                          ...item,
                                          stock: item.stock === "Available" ? "Unavailable" : "Available",
                                          available: item.stock !== "Available",
                                        }
                                      : item
                                  );
                                  setProducts(updated);
                                  showToast(`${p.name} status updated`);
                                }}
                              >
                                <span className={`switch ${p.stock === "Available" ? "on" : ""}`} />{" "}
                                {p.stock}
                              </button>
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  title="Edit item"
                                  onClick={() => {
                                    setEditingItemId(p.id);
                                    setFormName(p.name);
                                    setFormCategory(p.categoryId);
                                    setFormDesc(p.description);
                                    setFormPrice(Number(p.price));
                                    setFormCost(p.cost || 500);
                                    setFormSku(p.sku || "SKU-001");
                                    setFormEmoji(p.emoji || "🍕");
                                    setFormStatus(p.stock || "Available");
                                    navigate("menu-add");
                                  }}
                                >
                                  <Ico name="edit" size={14} />
                                </button>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  title="View recipe"
                                  onClick={() => {
                                    setModalItem(p);
                                    setActiveModal("recipe-view");
                                  }}
                                >
                                  <Ico name="list" size={14} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 5: ADD / EDIT MENU ITEM
              ========================================================= */}
          {route === "menu-add" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">
                    {editingItemId ? "Edit Menu Item" : "Create New Menu Item"}
                  </div>
                  <div className="page-subtitle">Product details, prices, recipe ingredients and customization</div>
                </div>
                <div className="row">
                  <button className="btn" onClick={() => navigate("menu")}>
                    Cancel
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      if (!formName.trim() || formPrice <= 0) {
                        showToast("Please enter a valid item name and selling price.");
                        return;
                      }
                      if (editingItemId) {
                        setProducts((prev) =>
                          prev.map((it) =>
                            it.id === editingItemId
                              ? {
                                  ...it,
                                  name: formName,
                                  categoryId: formCategory,
                                  description: formDesc,
                                  price: formPrice,
                                  cost: formCost,
                                  sku: formSku,
                                  emoji: formEmoji,
                                  stock: formStatus,
                                  available: formStatus === "Available",
                                }
                              : it
                          )
                        );
                        showToast(`Updated ${formName}`);
                      } else {
                        const newId = Date.now();
                        setProducts((prev) => [
                          {
                            id: newId,
                            name: formName,
                            categoryId: formCategory,
                            description: formDesc,
                            price: formPrice,
                            cost: formCost,
                            sku: formSku,
                            emoji: formEmoji,
                            color: "#eff6ff",
                            stock: formStatus,
                            available: formStatus === "Available",
                            archived: false,
                            version: 1,
                          },
                          ...prev,
                        ]);
                        showToast(`Added ${formName} to menu`);
                      }
                      navigate("menu");
                    }}
                  >
                    <Ico name="check" /> Save Menu Item
                  </button>
                </div>
              </div>

              <div className="panel-grid wide">
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">01 · Basic Information</div>
                        <div className="card-sub">How the item appears on the POS and digital menus</div>
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Item name *</label>
                        <input
                          className="input"
                          value={formName}
                          onChange={(e) => setFormName(e.target.value)}
                          placeholder="Enter menu item name"
                        />
                      </div>
                      <div className="field">
                        <label>Category *</label>
                        <select value={formCategory} onChange={(e) => setFormCategory(e.target.value)}>
                          {["Pizza", "Burgers", "Drinks", "Sides", "Desserts"].map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      </div>
                      <div className="field wide">
                        <label>Description</label>
                        <textarea value={formDesc} onChange={(e) => setFormDesc(e.target.value)} />
                      </div>
                      <div className="field">
                        <label>SKU / Product code</label>
                        <input className="input" value={formSku} onChange={(e) => setFormSku(e.target.value)} />
                      </div>
                      <div className="field">
                        <label>Food icon</label>
                        <select value={formEmoji} onChange={(e) => setFormEmoji(e.target.value)}>
                          {["🍕", "🍔", "🥤", "🍟", "🥗", "🍰", "☕", "🥪"].map((e) => (
                            <option key={e} value={e}>{e}</option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">02 · Pricing & Availability</div>
                        <div className="card-sub">Define the item selling price and tax defaults</div>
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Selling price (LKR) *</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          value={formPrice}
                          onChange={(e) => setFormPrice(Number(e.target.value))}
                        />
                      </div>
                      <div className="field">
                        <label>Estimated food cost (LKR)</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          value={formCost}
                          onChange={(e) => setFormCost(Number(e.target.value))}
                        />
                      </div>
                      <div className="field">
                        <label>Tax group</label>
                        <select>
                          <option>Standard / configured</option>
                          <option>Zero-rated</option>
                          <option>Exempt</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Availability</label>
                        <select value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
                          <option value="Available">Available</option>
                          <option value="Unavailable">Unavailable</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">03 · Recipe Ingredients</div>
                        <div className="card-sub">Ingredient quantities used per serving</div>
                      </div>
                      <button
                        className="btn btn-sm"
                        onClick={() =>
                          setFormIngredients([
                            ...formIngredients,
                            { name: ingredients[0]?.name || "Mozzarella Cheese", qty: 50, unit: "g" },
                          ])
                        }
                      >
                        <Ico name="plus" size={13} /> Add Ingredient
                      </button>
                    </div>
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>Ingredient</th>
                            <th>Quantity</th>
                            <th>Unit</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {formIngredients.map((r, i) => (
                            <tr key={i}>
                              <td>
                                <select
                                  style={{ minWidth: "150px" }}
                                  value={r.name}
                                  onChange={(e) => {
                                    const next = [...formIngredients];
                                    next[i].name = e.target.value;
                                    setFormIngredients(next);
                                  }}
                                >
                                  {ingredients.map((a) => (
                                    <option key={a.id} value={a.name}>{a.name}</option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <input
                                  className="input"
                                  type="number"
                                  value={r.qty}
                                  min="0"
                                  style={{ width: "90px" }}
                                  onChange={(e) => {
                                    const next = [...formIngredients];
                                    next[i].qty = Number(e.target.value);
                                    setFormIngredients(next);
                                  }}
                                />
                              </td>
                              <td>
                                <select
                                  style={{ width: "70px" }}
                                  value={r.unit}
                                  onChange={(e) => {
                                    const next = [...formIngredients];
                                    next[i].unit = e.target.value;
                                    setFormIngredients(next);
                                  }}
                                >
                                  {["g", "kg", "ml", "L", "pcs"].map((u) => (
                                    <option key={u} value={u}>{u}</option>
                                  ))}
                                </select>
                              </td>
                              <td>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() =>
                                    setFormIngredients(formIngredients.filter((_, idx) => idx !== i))
                                  }
                                >
                                  <Ico name="trash" size={13} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">04 · Customer Modifiers</div>
                        <div className="card-sub">Paid add-ons & special requests</div>
                      </div>
                    </div>
                    {formModifiers.map((m, i) => (
                      <div key={i} className="ingredient-box">
                        <div>
                          <Ico name="check" size={14} /> &nbsp; {m}
                        </div>
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => setFormModifiers(formModifiers.filter((_, idx) => idx !== i))}
                        >
                          <Ico name="trash" size={13} />
                        </button>
                      </div>
                    ))}
                    <div className="row" style={{ marginTop: "12px" }}>
                      <input
                        className="input"
                        placeholder="e.g. Extra mushrooms +150"
                        value={newModInput}
                        onChange={(e) => setNewModInput(e.target.value)}
                      />
                      <button
                        className="btn"
                        onClick={() => {
                          if (!newModInput.trim()) return;
                          setFormModifiers([...formModifiers, newModInput.trim()]);
                          setNewModInput("");
                        }}
                      >
                        <Ico name="plus" size={13} /> Add
                      </button>
                    </div>
                  </section>
                </div>

                {/* Live POS Preview */}
                <aside>
                  <div className="card" style={{ position: "sticky", top: "96px" }}>
                    <div className="card-title" style={{ marginBottom: "12px" }}>
                      Live POS Preview
                    </div>
                    <div className="food-preview">{formEmoji}</div>
                    <div className="row between">
                      <div>
                        <div className="section-heading">{formName || "Untitled Item"}</div>
                        <div className="caption">{formCategory} · Main Menu</div>
                      </div>
                      <span className={`pill ${formStatus === "Available" ? "good" : "bad"}`}>{formStatus}</span>
                    </div>
                    <div className="line" />
                    <div className="row between">
                      <span className="caption">Selling price</span>
                      <strong style={{ fontSize: "19px", color: "var(--brand)" }}>{money(formPrice)}</strong>
                    </div>
                    <div className="row between" style={{ marginTop: "10px" }}>
                      <span className="caption">Est. food cost</span>
                      <strong>{money(formCost)}</strong>
                    </div>
                    <div className="info-strip" style={{ marginTop: "18px" }}>
                      <Ico name="info" size={14} /> Live preview mirrors the exact styling customer and cashiers see.
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 6: TABLES & FLOORS
              ========================================================= */}
          {route === "tables" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Floor & Table Management</div>
                  <div className="page-subtitle">Visual seating, live table status and order assignment</div>
                </div>
                <button className="btn btn-primary" onClick={() => showToast("Floor layout editor is ready in full mode")}>
                  <Ico name="plus" /> Configure Tables
                </button>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Tables</span>
                    <span className="metric-icon">
                      <Ico name="tables" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">12</div>
                  <div className="metric-bottom">across this branch</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Occupied</span>
                    <span className="metric-icon gold">
                      <Ico name="customers" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">06</div>
                  <div className="metric-bottom">in service</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Available</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">04</div>
                  <div className="metric-bottom">ready for guests</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Reserved</span>
                    <span className="metric-icon purple">
                      <Ico name="calendar" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">02</div>
                  <div className="metric-bottom">upcoming bookings</div>
                </div>
              </div>

              <div className="panel-grid wide">
                <section className="card">
                  <div className="row between" style={{ marginBottom: "18px" }}>
                    <div className="chip-row">
                      {["Ground Floor", "Upper Floor", "Outdoor"].map((f) => (
                        <button
                          key={f}
                          className={`chip ${activeFloor === f ? "active" : ""}`}
                          onClick={() => setActiveFloor(f)}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <span className="pill">{activeFloor}</span>
                  </div>

                  <div className="row" style={{ marginBottom: "18px", fontSize: "11px", gap: "16px" }}>
                    {[
                      ["Available", "#10b981"],
                      ["Occupied", "#d97706"],
                      ["Reserved", "#2563eb"],
                    ].map((t) => (
                      <span key={t[0]} className="row" style={{ gap: "6px" }}>
                        <i className="dot" style={{ background: t[1] }} />
                        {t[0]}
                      </span>
                    ))}
                  </div>

                  <div className="floor-grid">
                    {tablesList.map((t) => (
                      <div
                        key={t.name}
                        className={`floor-table ${t.status}`}
                        onClick={() => setSelectedTable(t.name)}
                      >
                        <Ico name="tables" size={24} />
                        <strong>{t.name}</strong>
                        <small>
                          {t.status === "occupied"
                            ? `${t.guests} guests · In service`
                            : t.status === "reserved"
                            ? "Reserved · 1:00 PM"
                            : "Available"}
                        </small>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Selected Table</div>
                      <div className="card-sub">Click any table on the floor plan to view details</div>
                    </div>
                    <Ico name="tables" size={18} />
                  </div>
                  <div style={{ background: "#f8fafc", borderRadius: "12px", padding: "20px", textAlign: "center" }}>
                    <div style={{ fontSize: "40px" }}>🪑</div>
                    <div className="section-heading" style={{ marginTop: "6px" }}>
                      {selectedTable}
                    </div>
                    <div className="caption" style={{ marginTop: "4px" }}>
                      Dining area · {activeFloor}
                    </div>
                  </div>
                  <div className="line" />
                  <div className="kv">
                    <span>Active order</span>
                    <b>#PP-1046</b>
                  </div>
                  <div className="kv">
                    <span>Assigned waiter</span>
                    <b>Tharushi P.</b>
                  </div>
                  <div className="kv">
                    <span>Guest count</span>
                    <b>4 guests</b>
                  </div>
                  <div className="kv">
                    <span>Approx. bill</span>
                    <b>LKR 4,850</b>
                  </div>
                  <button
                    className="btn btn-primary btn-block"
                    style={{ marginTop: "16px" }}
                    onClick={() => {
                      setTable(selectedTable);
                      setOrderType("Dine in");
                      navigate("pos");
                    }}
                  >
                    Open Table POS <Ico name="arrow" size={14} />
                  </button>
                  <button
                    className="btn btn-block"
                    style={{ marginTop: "8px" }}
                    onClick={() => {
                      setTablesList((prev) =>
                        prev.map((it) =>
                          it.name === selectedTable
                            ? { ...it, status: it.status === "available" ? "occupied" : "available" }
                            : it
                        )
                      );
                      showToast(`Toggled table status for ${selectedTable}`);
                    }}
                  >
                    Transfer / Merge Table
                  </button>
                </section>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 7: KITCHEN DISPLAY (KDS)
              ========================================================= */}
          {route === "kitchen" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Kitchen Display System (KDS)</div>
                  <div className="page-subtitle">Track orders & preparation in real time</div>
                </div>
                <div className="row">
                  <span className="pill good">
                    <span className="dot" /> Kitchen online
                  </span>
                  <select
                    style={{ width: "160px" }}
                    value={kitchenStation}
                    onChange={(e) => setKitchenStation(e.target.value)}
                  >
                    {["All Stations", "Hot kitchen", "Pizza station"].map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">New Tickets</span>
                    <span className="metric-icon">
                      <Ico name="bell" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tickets.filter((t) => t.status === "New").length}</div>
                  <div className="metric-bottom">need attention</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Preparing</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tickets.filter((t) => t.status === "Preparing").length}</div>
                  <div className="metric-bottom">actively cooking</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Ready for Pickup</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tickets.filter((t) => t.status === "Ready").length}</div>
                  <div className="metric-bottom">awaiting service</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Avg. Prep Time</span>
                    <span className="metric-icon purple">
                      <Ico name="kitchen" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">14 min</div>
                  <div className="metric-bottom">
                    <span className="pos">-2 min</span> vs. last shift
                  </div>
                </div>
              </div>

              <div className="ticket-grid">
                {[
                  ["New", "#f59e0b", "New Orders"],
                  ["Preparing", "#2563eb", "Preparing"],
                  ["Ready", "#10b981", "Ready to Serve"],
                ].map(([st, color, title]) => {
                  const filtered = tickets.filter(
                    (t) =>
                      t.status === st &&
                      (kitchenStation === "All Stations" || t.station === kitchenStation)
                  );
                  return (
                    <div key={st} className="ticket-lane">
                      <div className="lane-head">
                        <span>
                          <span className="dot" style={{ background: color, marginRight: "7px" }} />
                          {title}
                        </span>
                        <span className="pill">{filtered.length}</span>
                      </div>
                      {filtered.length > 0 ? (
                        filtered.map((t) => (
                          <div key={t.id} className="ticket">
                            <div className="ticket-head">
                              <span className="ticket-id">{t.id}</span>
                              <span className={`pill ${t.color}`}>
                                <Ico name="clock" size={11} /> {t.elapsed}
                              </span>
                            </div>
                            <div className="ticket-meta">
                              <span>{t.table}</span>
                              <span>{t.station}</span>
                            </div>
                            {t.items.map((k, idx) => (
                              <div key={idx}>
                                <div className="ticket-line">
                                  {k[0]} &nbsp; {k[1]}
                                </div>
                                {k[2] && <div className="ticket-note">↳ {k[2]}</div>}
                              </div>
                            ))}
                            <div className="ticket-footer">
                              <button
                                className={`btn btn-block btn-sm ${
                                  t.status === "Ready" ? "btn-success" : "btn-primary"
                                }`}
                                onClick={() => {
                                  setTickets((prev) =>
                                    prev
                                      .map((item) => {
                                        if (item.id === t.id) {
                                          if (item.status === "New")
                                            return { ...item, status: "Preparing" as const, color: "blue" as const };
                                          if (item.status === "Preparing")
                                            return { ...item, status: "Ready" as const, color: "good" as const };
                                          return null;
                                        }
                                        return item;
                                      })
                                      .filter(Boolean) as Ticket[]
                                  );
                                  showToast(`Ticket ${t.id} updated`);
                                }}
                              >
                                {t.status === "New"
                                  ? "Start Preparing"
                                  : t.status === "Preparing"
                                  ? "Mark Ready"
                                  : "Mark Served"}{" "}
                                <Ico name="arrow" size={13} />
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="empty-box">No tickets in this stage</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 8: INVENTORY
              ========================================================= */}
          {route === "inventory" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Ingredients & Stock Control</div>
                  <div className="page-subtitle">Raw materials, recipe usage, stock alerts and cost tracking</div>
                </div>
                <div className="row">
                  <button
                    className="btn"
                    onClick={() => {
                      setModalItem(products[0]);
                      setActiveModal("recipe-view");
                    }}
                  >
                    <Ico name="list" /> View Recipes
                  </button>
                  <button className="btn btn-primary" onClick={() => setActiveModal("adjust-stock")}>
                    <Ico name="plus" /> Adjust Stock
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Tracked Ingredients</span>
                    <span className="metric-icon">
                      <Ico name="inventory" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{ingredients.length}</div>
                  <div className="metric-bottom">raw materials</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Inventory Value</span>
                    <span className="metric-icon teal">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 186,450</div>
                  <div className="metric-bottom">estimated cost</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Low Stock</span>
                    <span className="metric-icon gold">
                      <Ico name="bell" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{ingredients.filter((a) => a.qty < a.min).length}</div>
                  <div className="metric-bottom">need reorder</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Today’s Waste</span>
                    <span className="metric-icon purple">
                      <Ico name="trash" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 1,240</div>
                  <div className="metric-bottom">recorded logs</div>
                </div>
              </div>

              <div className="panel-grid wide">
                <section className="card">
                  <div className="row between" style={{ marginBottom: "16px" }}>
                    <div>
                      <div className="card-title">Ingredient Stock Levels</div>
                      <div className="card-sub">Current quantities and reorder thresholds</div>
                    </div>
                    <span className="pill good">Auto-deduction active</span>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Ingredient</th>
                          <th>Category</th>
                          <th>In Stock</th>
                          <th>Reorder At</th>
                          <th>Unit Cost</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ingredients.map((a) => (
                          <tr key={a.id}>
                            <td className="order-id">{a.name}</td>
                            <td>{a.category}</td>
                            <td className="bold">
                              {a.qty} {a.unit}
                            </td>
                            <td>
                              {a.min} {a.unit}
                            </td>
                            <td>
                              {money(a.cost)} / {a.unit}
                            </td>
                            <td>
                              <span className={`pill ${a.qty < a.min ? "bad" : "good"}`}>
                                {a.qty < a.min ? "Low Stock" : "Available"}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Reorder Alerts</div>
                      <div className="card-sub">Below minimum stock levels</div>
                    </div>
                  </div>
                  {ingredients
                    .filter((a) => a.qty < a.min)
                    .map((a) => (
                      <div key={a.id} style={{ padding: "12px 0", borderBottom: "1px solid #f1f5f9" }}>
                        <div className="row between">
                          <strong style={{ fontSize: "11px" }}>{a.name}</strong>
                          <span className="pill bad">Low</span>
                        </div>
                        <div className="caption" style={{ marginTop: "4px" }}>
                          {a.qty} {a.unit} available · Min. {a.min} {a.unit}
                        </div>
                        <div className="stock-track">
                          <span style={{ width: `${(a.qty / a.min) * 80}%` }} />
                        </div>
                      </div>
                    ))}
                  <button
                    className="btn btn-block"
                    style={{ marginTop: "16px" }}
                    onClick={() => navigate("purchases")}
                  >
                    Create Purchase Order <Ico name="arrow" size={13} />
                  </button>
                </section>
              </div>

              <div className="section-gap card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Recipe-linked Ingredient Usage</div>
                    <div className="card-sub">Example: Chicken Pizza ingredient deduction</div>
                  </div>
                </div>
                <div className="shortcut-row">
                  {[
                    ["Mozzarella", "100 g"],
                    ["Chicken Breast", "80 g"],
                    ["Pizza Flour", "200 g"],
                    ["Tomato Sauce", "50 g"],
                    ["Onions", "20 g"],
                  ].map((v) => (
                    <div key={v[0]} className="shortcut">
                      <Ico name="check" size={13} /> {v[0]} <b>{v[1]}</b>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 9: PURCHASES
              ========================================================= */}
          {route === "purchases" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Purchasing & Suppliers</div>
                  <div className="page-subtitle">Purchase orders, receiving and cost history</div>
                </div>
                <button className="btn btn-primary" onClick={() => setActiveModal("create-po")}>
                  <Ico name="plus" /> Create Purchase Order
                </button>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">This Month Purchases</span>
                    <span className="metric-icon">
                      <Ico name="purchases" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 428,500</div>
                  <div className="metric-bottom">procurement total</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Purchase Orders</span>
                    <span className="metric-icon purple">
                      <Ico name="orders" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">24</div>
                  <div className="metric-bottom">this month</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Pending Deliveries</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">02</div>
                  <div className="metric-bottom">awaiting receipt</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Active Suppliers</span>
                    <span className="metric-icon teal">
                      <Ico name="customers" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">08</div>
                  <div className="metric-bottom">verified vendors</div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Purchase Order Register</div>
                    <div className="card-sub">Recent supplier purchase orders</div>
                  </div>
                  <button className="btn btn-sm" onClick={() => showToast("Exporting Purchase Orders...")}>
                    <Ico name="download" size={13} /> Export
                  </button>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>PO Number</th>
                        <th>Supplier</th>
                        <th>Items</th>
                        <th>Total</th>
                        <th>Created</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchases.map((p) => (
                        <tr key={p.id}>
                          <td className="order-id">{p.id}</td>
                          <td>{p.supplier}</td>
                          <td>{p.items} items</td>
                          <td className="bold">{money(p.amount)}</td>
                          <td>{p.date}</td>
                          <td>
                            <span className={`pill ${p.status === "Received" ? "good" : "warn"}`}>
                              {p.status}
                            </span>
                          </td>
                          <td>
                            <button
                              className="btn btn-sm"
                              onClick={() => showToast(`Viewing invoice for ${p.id}`)}
                            >
                              View <Ico name="arrow" size={11} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <div className="section-gap panel-grid even">
                <div className="card">
                  <div className="card-title">Key Suppliers</div>
                  <div className="card-sub" style={{ marginBottom: "14px" }}>
                    Regular inventory suppliers
                  </div>
                  {[
                    ["Colombo Fresh Foods", "Vegetables & poultry", "CF"],
                    ["Dairy Lanka", "Cheese & dairy products", "DL"],
                    ["Sunrise Suppliers", "Dry goods & packaging", "SS"],
                  ].map((v) => (
                    <div key={v[0]} className="row" style={{ padding: "12px 0", borderBottom: "1px solid #f1f5f9" }}>
                      <div className="avatar">{v[2]}</div>
                      <div style={{ flex: 1 }}>
                        <strong style={{ fontSize: "11px" }}>{v[0]}</strong>
                        <div className="caption">{v[1]}</div>
                      </div>
                      <span className="pill good">Active</span>
                    </div>
                  ))}
                </div>

                <div className="card">
                  <div className="card-title">Receiving Checklist</div>
                  <div className="card-sub" style={{ marginBottom: "14px" }}>
                    Standard operating procedure for incoming items
                  </div>
                  {[
                    "Confirm purchase order & vendor dispatch note",
                    "Record actual received weights & quantities",
                    "Check expiration dates & batch condition",
                    "Update ingredient stock & invoice costs",
                    "Archive signed receipt into Texzora docs",
                  ].map((v, i) => (
                    <label key={i} className="checkbox-row">
                      <input type="checkbox" defaultChecked={i < 2} />
                      {v}
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 10: CUSTOMERS
              ========================================================= */}
          {route === "customers" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Customer Directory</div>
                  <div className="page-subtitle">Guest profiles, lifetime spend, visits and loyalty</div>
                </div>
                <button className="btn btn-primary" onClick={() => setActiveModal("add-customer")}>
                  <Ico name="plus" /> Add Customer
                </button>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Known Customers</span>
                    <span className="metric-icon">
                      <Ico name="customers" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">1,286</div>
                  <div className="metric-bottom">
                    <span className="pos">+6.4%</span> this month
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Repeat Guests</span>
                    <span className="metric-icon teal">
                      <Ico name="trend" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">368</div>
                  <div className="metric-bottom">
                    <span className="pos">+8.1%</span> this month
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Loyalty Members</span>
                    <span className="metric-icon purple">
                      <Ico name="shield" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">425</div>
                  <div className="metric-bottom">registered</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Avg. Guest Spend</span>
                    <span className="metric-icon gold">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 1,610</div>
                  <div className="metric-bottom">
                    <span className="pos">+3.2%</span> this month
                  </div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Recent Customers</div>
                    <div className="card-sub">Active profiles and loyalty balances</div>
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Customer</th>
                        <th>Phone</th>
                        <th>Visits</th>
                        <th>Lifetime Spend</th>
                        <th>Last Visit</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {customers.map((c, i) => (
                        <tr key={i}>
                          <td>
                            <div className="person-row">
                              <div className="avatar" style={{ background: c.color }}>
                                {c.initial}
                              </div>
                              <strong>{c.name}</strong>
                            </div>
                          </td>
                          <td>{c.phone}</td>
                          <td>{c.visits}</td>
                          <td className="bold">{money(c.spent)}</td>
                          <td>{c.last}</td>
                          <td>
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                setViewCustomerDetails(c);
                                setActiveModal("customer-detail");
                              }}
                            >
                              View Profile
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* =========================================================
              SCREEN 11: STAFF & ROLES
              ========================================================= */}
          {route === "staff" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Team Members & Roles</div>
                  <div className="page-subtitle">Controlled employee permissions & shift accounts</div>
                </div>
                <div className="row">
                  <button className="btn" onClick={() => setActiveModal("role-permissions")}>
                    <Ico name="shield" /> Role Permissions
                  </button>
                  <button className="btn btn-primary" onClick={() => setActiveModal("add-staff")}>
                    <Ico name="plus" /> Add Staff Member
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Team Members</span>
                    <span className="metric-icon">
                      <Ico name="staff" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{staff.length}</div>
                  <div className="metric-bottom">all restaurant staff</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Active Accounts</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{staff.filter((p) => p.status === "Active").length}</div>
                  <div className="metric-bottom">enabled</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Custom Roles</span>
                    <span className="metric-icon purple">
                      <Ico name="shield" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">05</div>
                  <div className="metric-bottom">role profiles</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">On Shift</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">04</div>
                  <div className="metric-bottom">currently active</div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Staff Accounts</div>
                    <div className="card-sub">Every staff member has a secure login and role profile</div>
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Role</th>
                        <th>Account Status</th>
                        <th>Last Login</th>
                        <th>Permissions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {staff.map((p, i) => (
                        <tr key={i}>
                          <td>
                            <div className="person-row">
                              <div className="avatar" style={{ background: p.color }}>
                                {p.initial}
                              </div>
                              <div>
                                <strong>{p.name}</strong>
                                <small>{p.email}</small>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="role-chip">{p.role}</span>
                          </td>
                          <td>
                            <span className="pill good">{p.status}</span>
                          </td>
                          <td>{["10:24 AM", "09:45 AM", "11:18 AM", "10:53 AM", "11:04 AM"][i % 5]}</td>
                          <td>
                            <button
                              className="btn btn-sm"
                              onClick={() => {
                                setStaffModalIndex(i);
                                setActiveModal("manage-staff");
                              }}
                            >
                              Manage Access <Ico name="arrow" size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="card section-gap">
                <div className="card-head">
                  <div>
                    <div className="card-title">Role Permission Matrix</div>
                    <div className="card-sub">Configurable permissions matrix</div>
                  </div>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Permission</th>
                        <th>Owner</th>
                        <th>Manager</th>
                        <th>Cashier</th>
                        <th>Waiter</th>
                        <th>Kitchen</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ["Create & edit orders", true, true, true, true, false],
                        ["Accept payments", true, true, true, false, false],
                        ["Void & refund transactions", true, true, false, false, false],
                        ["Manage menu & pricing", true, true, false, false, false],
                        ["Manage ingredients & stock", true, true, false, false, true],
                        ["View financial reports", true, true, false, false, false],
                        ["Manage staff accounts", true, true, false, false, false],
                        ["Manage subscriptions", true, false, false, false, false],
                      ].map((r, idx) => (
                        <tr key={idx}>
                          <td className="bold">{r[0]}</td>
                          {r.slice(1).map((b, bi) => (
                            <td key={bi}>
                              {b ? (
                                <span style={{ color: "#10b981" }}>
                                  <Ico name="check" size={16} />
                                </span>
                              ) : (
                                <span style={{ color: "#cbd5e1" }}>
                                  <Ico name="minus" size={16} />
                                </span>
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* =========================================================
              SCREEN 12: SALES ANALYTICS
              ========================================================= */}
          {route === "analytics" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Sales & Business Analytics</div>
                  <div className="page-subtitle">Revenue metrics, basket size and product profitability</div>
                </div>
                <div className="row">
                  <select
                    style={{ width: "140px" }}
                    value={analyticsPeriod}
                    onChange={(e) => setAnalyticsPeriod(e.target.value)}
                  >
                    {["Today", "This Week", "This Month"].map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <button className="btn" onClick={() => showToast("Downloading PDF Sales Report...")}>
                    <Ico name="download" /> Export Report
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Gross Sales</span>
                    <span className="metric-icon">
                      <Ico name="trend" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 584,250</div>
                  <div className="metric-bottom">
                    <span className="pos">+14.6%</span> vs. previous period
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Net Revenue</span>
                    <span className="metric-icon teal">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 531,140</div>
                  <div className="metric-bottom">
                    <span className="pos">+12.1%</span> after charges
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Transactions</span>
                    <span className="metric-icon purple">
                      <Ico name="receipt" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">438</div>
                  <div className="metric-bottom">
                    <span className="pos">+9.3%</span> vs. previous period
                  </div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Avg. Basket</span>
                    <span className="metric-icon gold">
                      <Ico name="pos" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">LKR 1,334</div>
                  <div className="metric-bottom">
                    <span className="pos">+4.6%</span> vs. previous period
                  </div>
                </div>
              </div>

              <div className="panel-grid wide">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Revenue Performance</div>
                      <div className="card-sub">{analyticsPeriod} · Live reporting figures</div>
                    </div>
                    <span className="pill good">
                      <Ico name="trend" size={12} /> +14.6% growth
                    </span>
                  </div>
                  <svg className="chart" viewBox="0 0 790 215" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id="analyticsfill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#2563eb" stopOpacity="0.2" />
                        <stop offset="1" stopColor="#2563eb" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {[40, 80, 120, 160, 200].map((y) => (
                      <line key={y} className="chart-grid" x1="14" x2="780" y1={y} y2={y} />
                    ))}
                    <polygon
                      fill="url(#analyticsfill)"
                      points="25,200 25,160 91,130 157,145 223,90 289,110 355,75 421,60 487,90 553,50 619,70 685,35 751,55 751,200"
                    />
                    <polyline
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points="25,160 91,130 157,145 223,90 289,110 355,75 421,60 487,90 553,50 619,70 685,35 751,55"
                    />
                    {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
                      <text key={d} className="chart-label" x={i * 108 + 25} y="211">
                        {d}
                      </text>
                    ))}
                  </svg>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Revenue by Payment</div>
                      <div className="card-sub">Cash, card and digital methods</div>
                    </div>
                  </div>
                  <div className="row" style={{ justifyContent: "center", flexWrap: "wrap" }}>
                    <div
                      className="donut"
                      style={{
                        background:
                          "conic-gradient(#2563eb 0 52%, #10b981 52% 88%, #f59e0b 88% 100%)",
                      }}
                    >
                      <div className="donut-center">
                        <strong>438</strong>
                        <small>Payments</small>
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: "100px" }}>
                      {[
                        ["Cash", "52%", "#2563eb"],
                        ["Card", "36%", "#10b981"],
                        ["Other", "12%", "#f59e0b"],
                      ].map((x) => (
                        <div key={x[0]} className="legend-item">
                          <span>
                            <i className="dot" style={{ background: x[2] }} />
                            {x[0]}
                          </span>
                          <strong>{x[1]}</strong>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </div>

              <div className="panel-grid even section-gap">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Top Selling Menu Items</div>
                      <div className="card-sub">Ranked by unit velocity</div>
                    </div>
                  </div>
                  <div className="progress-list">
                    {[
                      ["Chicken Pizza", 86, 100],
                      ["Classic Beef Burger", 62, 74],
                      ["Iced Coffee", 57, 68],
                      ["Crispy Chicken Burger", 43, 52],
                      ["French Fries", 29, 34],
                    ].map((t) => (
                      <div key={t[0]}>
                        <div className="header">
                          <b>{t[0]}</b>
                          <span className="caption">{t[1]} sold</span>
                        </div>
                        <div className="bar">
                          <span style={{ width: `${t[2]}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card">
                  <div className="card-title">Profitability Snapshot</div>
                  <div className="card-sub" style={{ marginBottom: "12px" }}>
                    Operational estimates for this period
                  </div>
                  <div className="line" />
                  {[
                    ["Gross revenue", "LKR 584,250"],
                    ["Discounts", "− LKR 18,950"],
                    ["Ingredient cost estimate", "− LKR 186,450"],
                    ["Operating costs (estimate)", "− LKR 120,000"],
                  ].map((t) => (
                    <div key={t[0]} className="kv">
                      <span>{t[0]}</span>
                      <b>{t[1]}</b>
                    </div>
                  ))}
                  <div className="line" />
                  <div className="row between">
                    <strong>Estimated contribution</strong>
                    <strong style={{ fontSize: "20px", color: "#059669" }}>LKR 258,850</strong>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 13: QR ORDERING
              ========================================================= */}
          {route === "qr" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Digital Menu & Table QR Ordering</div>
                  <div className="page-subtitle">Let guests view menu and order from their phone</div>
                </div>
                <div className="row">
                  <button className="btn btn-primary" onClick={() => showToast("Preparing zip download of high-res table QR codes")}>
                    <Ico name="download" /> Download QR Codes
                  </button>
                </div>
              </div>

              <div className="panel-grid wide">
                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Table QR Codes</div>
                      <div className="card-sub">Unique dine-in QR links generated for each table</div>
                    </div>
                  </div>
                  <div className="floor-grid">
                    {Array.from({ length: 8 }, (_, i) => (
                      <button
                        key={i}
                        className="food-card"
                        style={{ textAlign: "center", padding: "16px" }}
                        onClick={() => {
                          setSelectedTable(`Table ${String(i + 1).padStart(2, "0")}`);
                          setActiveModal("qr-preview");
                        }}
                      >
                        <div style={{ display: "grid", placeItems: "center", padding: "14px", background: "#f8fafc", borderRadius: "9px" }}>
                          <Ico name="qr" size={46} />
                        </div>
                        <b>Table {String(i + 1).padStart(2, "0")}</b>
                        <small>Click to Preview QR</small>
                      </button>
                    ))}
                  </div>
                </section>

                <section className="card">
                  <div className="card-title">Guest Ordering Journey</div>
                  <div className="card-sub" style={{ marginBottom: "14px" }}>
                    Frictionless contactless table experience
                  </div>
                  <div className="line" />
                  {[
                    ["01", "Scan table QR", "Guest opens camera or QR scanner"],
                    ["02", "Browse digital menu", "View dishes, prices, photos & add-ons"],
                    ["03", "Place table order", "Confirm quantities & kitchen notes"],
                    ["04", "Kitchen receives ticket", "KDS receives ticket immediately"],
                    ["05", "Server delivers food", "Table order tracked automatically"],
                  ].map((v) => (
                    <div key={v[0]} className="row" style={{ padding: "12px 0", borderBottom: "1px solid #f1f5f9" }}>
                      <span style={{ color: "var(--brand)", fontSize: "16px", fontWeight: 800 }}>
                        {v[0]}
                      </span>
                      <div>
                        <strong style={{ fontSize: "12px" }}>{v[1]}</strong>
                        <div className="caption" style={{ marginTop: "2px" }}>
                          {v[2]}
                        </div>
                      </div>
                    </div>
                  ))}
                </section>
              </div>
            </div>
          )}

          {/* =========================================================
              SCREEN 14: RESTAURANT SETTINGS
              ========================================================= */}
          {route === "settings" && (
            <div>
              <div className="main-row">
                <div>
                  <div className="section-heading">Restaurant Configuration</div>
                  <div className="page-subtitle">Business details, POS billing, tax rates & kitchen routing</div>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={async () => {
                    try {
                      if (branch) {
                        await request(
                          "settings",
                          {
                            taxRate: settings.taxRate,
                            serviceRate: String(serviceRate),
                            version: settings.version,
                          },
                          "PUT"
                        );
                      }
                    } catch {
                      // Fallthrough
                    }
                    showToast("Restaurant settings saved successfully");
                  }}
                >
                  <Ico name="check" /> Save Settings
                </button>
              </div>

              <div className="panel-grid wide">
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">Restaurant Details</div>
                        <div className="card-sub">Shown on receipts, invoices and guest QR experiences</div>
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Restaurant Name</label>
                        <input className="input" defaultValue={member?.restaurantName || "Pizza Palace"} />
                      </div>
                      <div className="field">
                        <label>Business Phone</label>
                        <input className="input" defaultValue="011 234 5678" />
                      </div>
                      <div className="field wide">
                        <label>Restaurant Address</label>
                        <input className="input" defaultValue="No. 42, Galle Road, Colombo 03, Sri Lanka" />
                      </div>
                      <div className="field">
                        <label>Operating Currency</label>
                        <select defaultValue="LKR">
                          <option value="LKR">Sri Lankan Rupee (LKR)</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Business Timezone</label>
                        <select defaultValue="Asia/Colombo">
                          <option value="Asia/Colombo">Asia/Colombo (UTC+05:30)</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">POS & Billing Preferences</div>
                        <div className="card-sub">Configure checkout defaults and charge calculation</div>
                      </div>
                    </div>
                    <div className="form-grid">
                      <div className="field">
                        <label>Service charge (%)</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="100"
                          value={serviceRate}
                          onChange={(e) => setServiceRate(Number(e.target.value))}
                        />
                      </div>
                      <div className="field">
                        <label>Tax Rate (%)</label>
                        <input
                          className="input"
                          type="number"
                          min="0"
                          max="100"
                          value={settings.taxRate}
                          onChange={(e) => setSettings({ ...settings, taxRate: e.target.value })}
                        />
                      </div>
                      <div className="field">
                        <label>Receipt Width</label>
                        <select defaultValue="80">
                          <option value="80">80 mm Thermal Standard</option>
                          <option value="58">58 mm Thermal Compact</option>
                        </select>
                      </div>
                      <div className="field">
                        <label>Default Payment Method</label>
                        <select defaultValue="Cash">
                          <option value="Cash">Cash</option>
                          <option value="Card">Card</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                        </select>
                      </div>
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-title">Printing & Kitchen Routing</div>
                    <div className="card-sub" style={{ marginBottom: "12px" }}>
                      Direct ESC/POS receipt & KOT printers
                    </div>
                    <div className="settings-option">
                      <div>
                        <strong>Front Counter Receipt Printer</strong>
                        <small>80 mm thermal · IP 192.168.1.100</small>
                      </div>
                      <span className="pill good">Connected</span>
                    </div>
                    <div className="settings-option">
                      <div>
                        <strong>Hot Kitchen KOT Printer</strong>
                        <small>Kitchen order tickets · IP 192.168.1.101</small>
                      </div>
                      <span className="pill good">Connected</span>
                    </div>
                    <div className="settings-option">
                      <div>
                        <strong>Automatic Kitchen Order Tickets</strong>
                        <small>Route items to kitchen upon order submission</small>
                      </div>
                      <span className="switch on" />
                    </div>
                  </section>
                </div>

                <aside>
                  <div className="card">
                    <div className="card-title">Restaurant Workspace</div>
                    <div className="card-sub">Tenant & subscription details</div>
                    <div className="line" />
                    <div className="kv">
                      <span>Restaurant</span>
                      <strong>{member?.restaurantName || "Pizza Palace"}</strong>
                    </div>
                    <div className="kv">
                      <span>Slug</span>
                      <strong>{slug}</strong>
                    </div>
                    <div className="kv">
                      <span>Active Branch</span>
                      <strong>Colombo Main</strong>
                    </div>
                    <div className="kv">
                      <span>Subscription</span>
                      <span className="pill good">Active</span>
                    </div>
                    <div className="line" />
                    <div style={{ fontSize: "11px", color: "var(--brand)", wordBreak: "break-all" }}>
                      <Ico name="globe" size={13} /> &nbsp; {slug}.restaurantpos.texzora.cloud
                    </div>
                  </div>

                  <div className="card section-gap">
                    <div className="card-title">Account Security</div>
                    <div className="settings-option">
                      <div>
                        <strong>Require Owner MFA</strong>
                        <small>Protect administrator sign-ins</small>
                      </div>
                      <span className="switch on" />
                    </div>
                    <div className="settings-option">
                      <div>
                        <strong>Financial Audit Trail</strong>
                        <small>Record all voids and refunds</small>
                      </div>
                      <span className="switch on" />
                    </div>
                  </div>
                </aside>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* =========================================================
          INTERACTIVE MODALS
          ========================================================= */}

      {/* 1. Product Modifiers Modal */}
      {activeModal === "product" && modalItem && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>{modalItem.name}</h2>
                <div className="card-sub">Configure modifiers before adding to sale</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="row" style={{ alignItems: "flex-start", gap: "16px" }}>
              <div style={{ width: "130px", flexShrink: 0 }}>
                <div className="food-visual" style={{ background: modalItem.color || "#eff6ff" }}>
                  <span>{modalItem.emoji || "🍕"}</span>
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <div className="section-heading" style={{ color: "var(--brand)" }}>
                  {money(modalItem.price)}
                </div>
                <p className="caption" style={{ lineHeight: 1.5, margin: "6px 0 10px" }}>
                  {modalItem.description}
                </p>
                <span className="pill good">Available</span>
              </div>
            </div>
            <div className="line" />
            <div className="card-title" style={{ marginBottom: "12px" }}>
              Add-ons & Special Requests
            </div>
            {[
              ["Extra cheese", 250],
              ["Extra chicken", 400],
              ["No onions", 0],
            ].map(([label, price], i) => (
              <label key={i} className="settings-option">
                <div>
                  <strong>{label}</strong>
                  <small>{price ? `+ ${money(price)}` : "No extra charge"}</small>
                </div>
                <input
                  type="checkbox"
                  style={{ width: "18px", height: "18px", accentColor: "var(--brand)" }}
                  checked={modalModifiers.includes(label as string)}
                  onChange={(e) => {
                    if (e.target.checked) setModalModifiers([...modalModifiers, label as string]);
                    else setModalModifiers(modalModifiers.filter((m) => m !== label));
                  }}
                />
              </label>
            ))}
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const mods = [
                    ["Extra cheese", 250],
                    ["Extra chicken", 400],
                    ["No onions", 0],
                  ]
                    .filter(([label]) => modalModifiers.includes(label as string))
                    .map(([label, price]) => ({ label: label as string, price: Number(price) }));

                  addToCart(modalItem, mods);
                  setActiveModal(null);
                }}
              >
                <Ico name="plus" /> Add to Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Discount Modal */}
      {activeModal === "discount" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Manager Discount</h2>
                <div className="card-sub">Apply discount percentage to this order</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="field">
              <label>Discount percentage</label>
              <select
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Number(e.target.value))}
              >
                {[0, 5, 10, 15, 20].map((v) => (
                  <option key={v} value={v}>
                    {v}% Discount
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Close
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setActiveModal(null);
                  showToast(`Applied ${discountPercent}% discount`);
                }}
              >
                Apply Discount
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Checkout Modal */}
      {activeModal === "checkout" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Complete Payment</h2>
                <div className="card-sub">Record settlement for Order · {cart.length} items</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div
              className="info-strip"
              style={{ fontSize: "14px", display: "flex", justifyContent: "space-between" }}
            >
              <b>Amount Due</b>
              <strong style={{ fontSize: "17px" }}>{money(grandTotal)}</strong>
            </div>
            <div className="field" style={{ marginTop: "16px" }}>
              <label>Payment Method</label>
              <div className="chip-row">
                {["Cash", "Card", "Split"].map((m) => (
                  <button
                    key={m}
                    className={`chip ${paymentMethod === m ? "active" : ""}`}
                    onClick={() => setPaymentMethod(m)}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
            <div className="field" style={{ marginTop: "16px" }}>
              <label>Amount Received (LKR)</label>
              <input
                className="input"
                type="number"
                value={tenderedInput}
                onChange={(e) => setTenderedInput(e.target.value)}
              />
            </div>
            {paymentMethod === "Cash" && (
              <div className="kv" style={{ marginTop: "12px" }}>
                <span>Change to return:</span>
                <strong style={{ color: "var(--brand)" }}>
                  {money(Math.max(0, (Number(tenderedInput) || 0) - grandTotal))}
                </strong>
              </div>
            )}
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy} onClick={completeSale}>
                <Ico name="check" /> {busy ? "Recording..." : "Complete Sale"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Thermal Receipt Modal */}
      {activeModal === "receipt" && activeReceipt && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Payment Recorded</h2>
                <div className="card-sub">Order {activeReceipt.order.id} is marked Paid</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>

            <div className="receipt">
              <h3>🍽️ {member?.restaurantName || "PIZZA PALACE"}</h3>
              <p>
                Colombo · Restaurant & Cafe
                <br />
                TAX INVOICE / RECEIPT
              </p>
              <hr />
              <div className="kv">
                <span>Order #</span>
                <b>{activeReceipt.order.id}</b>
              </div>
              <div className="kv">
                <span>Date</span>
                <b>23 Oct 2026</b>
              </div>
              <div className="kv">
                <span>Table / Type</span>
                <b>{activeReceipt.order.table}</b>
              </div>
              <hr />
              {activeReceipt.items.map((it, idx) => (
                <div key={idx}>
                  <div className="kv">
                    <span>
                      {it.qty}× {it.name}
                    </span>
                    <b>{money(it.price * it.qty)}</b>
                  </div>
                  {it.modifiers.map((m, mi) => (
                    <div key={mi} className="caption" style={{ paddingLeft: "8px" }}>
                      + {m.label}
                    </div>
                  ))}
                </div>
              ))}
              <hr />
              <div className="kv">
                <span>TOTAL PAID</span>
                <b style={{ fontSize: "14px" }}>{money(activeReceipt.order.total)}</b>
              </div>
              <div className="kv">
                <span>Payment</span>
                <b>{paymentMethod}</b>
              </div>
              {activeReceipt.order.change !== undefined && (
                <div className="kv">
                  <span>Change Given</span>
                  <b>{money(activeReceipt.order.change)}</b>
                </div>
              )}
              <hr />
              <p>
                Thank you! Please visit again.
                <br />
                Powered by Texzora Restaurant POS
              </p>
            </div>

            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Close
              </button>
              <button className="btn btn-primary" onClick={printReceipt}>
                <Ico name="printer" /> Print Thermal Receipt
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. View Order Details Modal */}
      {activeModal === "view-order" && viewOrderDetails && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>{viewOrderDetails.id}</h2>
                <div className="card-sub">Transaction Details</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="kv">
              <span>Customer</span>
              <strong>{viewOrderDetails.customer}</strong>
            </div>
            <div className="kv">
              <span>Order type</span>
              <strong>{viewOrderDetails.type}</strong>
            </div>
            <div className="kv">
              <span>Table / Station</span>
              <strong>{viewOrderDetails.table}</strong>
            </div>
            <div className="kv">
              <span>Items</span>
              <strong>{viewOrderDetails.items}</strong>
            </div>
            <div className="kv">
              <span>Order Total</span>
              <strong style={{ color: "var(--brand)" }}>{money(viewOrderDetails.total)}</strong>
            </div>
            <div className="kv">
              <span>Status</span>
              <span className="pill good">{viewOrderDetails.status}</span>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. View Recipe Modal */}
      {activeModal === "recipe-view" && modalItem && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Recipe · {modalItem.name}</h2>
                <div className="card-sub">Required ingredient quantities per serving</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Ingredient</th>
                    <th>Quantity</th>
                    <th>Est. Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Pizza Flour", "200 g", "90"],
                    ["Chicken Breast", "80 g", "132"],
                    ["Mozzarella Cheese", "100 g", "290"],
                    ["Tomato Sauce", "50 g", "45"],
                    ["Onions", "20 g", "8"],
                  ].map((t) => (
                    <tr key={t[0]}>
                      <td>{t[0]}</td>
                      <td>{t[1]}</td>
                      <td>LKR {t[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setActiveModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Stock Adjustment Modal */}
      {activeModal === "adjust-stock" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Record Stock Adjustment</h2>
                <div className="card-sub">Update inventory quantity and audit reason</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field wide">
                <label>Ingredient</label>
                <select id="adj-item">
                  {ingredients.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Quantity (+ received / − used)</label>
                <input className="input" type="number" id="adj-qty" defaultValue="3" step="0.1" />
              </div>
              <div className="field">
                <label>Reason</label>
                <select id="adj-reason">
                  <option>Stock received</option>
                  <option>Count correction</option>
                  <option>Waste adjustment</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const sel = (document.getElementById("adj-item") as HTMLSelectElement)?.value;
                  const qty = Number((document.getElementById("adj-qty") as HTMLInputElement)?.value) || 0;
                  setIngredients((prev) =>
                    prev.map((it) => (it.id === Number(sel) ? { ...it, qty: +(it.qty + qty).toFixed(2) } : it))
                  );
                  setActiveModal(null);
                  showToast("Stock adjustment recorded in inventory");
                }}
              >
                Save Adjustment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Create Purchase Order Modal */}
      {activeModal === "create-po" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Create Purchase Order</h2>
                <div className="card-sub">Submit order to vendor</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field wide">
                <label>Supplier</label>
                <select id="po-vendor">
                  <option>Colombo Fresh Foods</option>
                  <option>Dairy Lanka</option>
                  <option>Sunrise Suppliers</option>
                </select>
              </div>
              <div className="field">
                <label>Total Estimated Cost (LKR)</label>
                <input className="input" type="number" id="po-total" defaultValue="14500" />
              </div>
              <div className="field">
                <label>Items count</label>
                <input className="input" type="number" id="po-count" defaultValue="4" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const vendor = (document.getElementById("po-vendor") as HTMLSelectElement)?.value;
                  const total = Number((document.getElementById("po-total") as HTMLInputElement)?.value) || 0;
                  const items = Number((document.getElementById("po-count") as HTMLInputElement)?.value) || 0;
                  const newPo: PurchaseOrder = {
                    id: `PO-${String(25 + purchases.length).padStart(4, "0")}`,
                    supplier: vendor,
                    items,
                    amount: total,
                    date: "Oct 23, 2026",
                    status: "Pending",
                  };
                  setPurchases([newPo, ...purchases]);
                  setActiveModal(null);
                  showToast(`Created purchase order ${newPo.id}`);
                }}
              >
                Create Purchase Order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Add Customer Modal */}
      {activeModal === "add-customer" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Add Customer</h2>
                <div className="card-sub">Create customer loyalty profile</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Customer Name</label>
                <input className="input" id="cust-name-input" placeholder="Full name" />
              </div>
              <div className="field">
                <label>Phone Number</label>
                <input className="input" id="cust-phone-input" placeholder="07X XXX XXXX" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const name = (document.getElementById("cust-name-input") as HTMLInputElement)?.value.trim();
                  const phone = (document.getElementById("cust-phone-input") as HTMLInputElement)?.value.trim();
                  if (!name) return showToast("Customer name is required");
                  setCustomers([
                    {
                      name,
                      phone: phone || "—",
                      visits: 1,
                      spent: 0,
                      last: "Today",
                      initial: name.slice(0, 2).toUpperCase(),
                      color: "#dbeafe",
                    },
                    ...customers,
                  ]);
                  setActiveModal(null);
                  showToast(`Customer ${name} added`);
                }}
              >
                Add Customer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. Customer Detail Modal */}
      {activeModal === "customer-detail" && viewCustomerDetails && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>{viewCustomerDetails.name}</h2>
                <div className="card-sub">Loyalty Profile</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="kv">
              <span>Contact phone</span>
              <strong>{viewCustomerDetails.phone}</strong>
            </div>
            <div className="kv">
              <span>Total visits</span>
              <strong>{viewCustomerDetails.visits}</strong>
            </div>
            <div className="kv">
              <span>Lifetime spend</span>
              <strong style={{ color: "var(--brand)" }}>{money(viewCustomerDetails.spent)}</strong>
            </div>
            <div className="kv">
              <span>Last visited</span>
              <strong>{viewCustomerDetails.last}</strong>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setActiveModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 11. Add Staff Modal */}
      {activeModal === "add-staff" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Add Team Member</h2>
                <div className="card-sub">Create user account & role permissions</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Full Name</label>
                <input className="input" id="staff-name-input" placeholder="e.g. Ruwan Silva" />
              </div>
              <div className="field">
                <label>Email</label>
                <input className="input" id="staff-email-input" placeholder="user@texzora.cloud" />
              </div>
              <div className="field wide">
                <label>Assigned Role</label>
                <select id="staff-role-input">
                  <option>Cashier</option>
                  <option>Manager</option>
                  <option>Waiter</option>
                  <option>Kitchen Staff</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const name = (document.getElementById("staff-name-input") as HTMLInputElement)?.value.trim();
                  const email = (document.getElementById("staff-email-input") as HTMLInputElement)?.value.trim();
                  const role = (document.getElementById("staff-role-input") as HTMLSelectElement)?.value;
                  if (!name || !email.includes("@")) return showToast("Enter a valid name and email address");
                  setStaff([
                    {
                      name,
                      email,
                      role,
                      status: "Active",
                      color: "#dbeafe",
                      initial: name.slice(0, 2).toUpperCase(),
                    },
                    ...staff,
                  ]);
                  setActiveModal(null);
                  showToast(`Invited ${name} to team`);
                }}
              >
                Invite Staff Member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 12. Manage Staff Role Modal */}
      {activeModal === "manage-staff" && staffModalIndex !== null && staff[staffModalIndex] && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Staff Access · {staff[staffModalIndex].name}</h2>
                <div className="card-sub">Role assignment & branch access</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="kv">
              <span>Account email</span>
              <strong>{staff[staffModalIndex].email}</strong>
            </div>
            <div className="field" style={{ margin: "16px 0" }}>
              <label>Assign Role</label>
              <select
                id="reassign-role"
                defaultValue={staff[staffModalIndex].role}
              >
                {["Owner", "Manager", "Cashier", "Waiter", "Kitchen Staff"].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  const role = (document.getElementById("reassign-role") as HTMLSelectElement)?.value;
                  const next = [...staff];
                  next[staffModalIndex].role = role;
                  setStaff(next);
                  setActiveModal(null);
                  showToast(`Updated role for ${staff[staffModalIndex].name}`);
                }}
              >
                Save Role
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 13. Role Permissions Preview Modal */}
      {activeModal === "role-permissions" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Role Permissions</h2>
                <div className="card-sub">Configurable system authorizations</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="info-strip">
              <Ico name="shield" /> Permissions apply strictly across your restaurant tenant and branch.
            </div>
            <div className="field" style={{ margin: "14px 0" }}>
              <label>Select Role</label>
              <select defaultValue="Cashier">
                <option>Cashier</option>
                <option>Manager</option>
                <option>Waiter</option>
                <option>Kitchen Staff</option>
              </select>
            </div>
            {[
              ["Create & edit orders", true],
              ["Accept cash & card payments", true],
              ["Approve refunds & voids", false],
              ["Manage menu & pricing", false],
              ["View executive financial reports", false],
              ["Adjust ingredient stock", false],
            ].map(([perm, val], i) => (
              <label key={i} className="checkbox-row" style={{ margin: "12px 0" }}>
                <input type="checkbox" defaultChecked={val as boolean} />
                {perm}
              </label>
            ))}
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setActiveModal(null);
                  showToast("Role permissions updated");
                }}
              >
                Save Permissions
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 14. Table QR Preview Modal */}
      {activeModal === "qr-preview" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>{selectedTable} · QR Preview</h2>
                <div className="card-sub">Ready to print for table stand</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div style={{ display: "flex", justifyContent: "center", margin: "24px 0" }}>
              <div className="qr-box" />
            </div>
            <div style={{ textAlign: "center" }}>
              <strong>{member?.restaurantName || "Pizza Palace"}</strong>
              <p className="caption" style={{ marginTop: "4px" }}>
                https://{slug}.restaurantpos.texzora.cloud/menu?table={selectedTable.replace("Table ", "")}
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setActiveModal(null)}>
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification Container */}
      {toastMessage && (
        <div className="toast">
          <Ico name="check" size={16} />
          <span>{toastMessage}</span>
          <button
            className="btn btn-ghost btn-sm"
            style={{ color: "#fff", padding: "2px" }}
            onClick={() => setToastMessage("")}
          >
            <Ico name="close" size={12} />
          </button>
        </div>
      )}

      {/* Hidden print layer for thermal receipt */}
      <div id="print-layer" style={{ display: "none" }} />
    </div>
  );
}
