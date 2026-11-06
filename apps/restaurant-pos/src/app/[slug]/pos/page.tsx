"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";

import { RestaurantLogo } from "@/components/restaurant-logo";
import { SalesDashboardCharts, useSalesDashboard } from "@/components/sales-dashboard";
import { orderTypeCode } from "@/lib/sales-dashboard";
import { MealConfigurator } from "@/components/meal-configurator";
import { SearchableSuggestions } from "@/components/searchable-suggestions";
import { restaurantExtraSuggestions } from "@/lib/extra-suggestions";
import { MenuExtrasEditor } from "@/components/menu-extras-editor";
import { FoodIcon, FoodIconPicker } from "@/components/food-icon-picker";
import { DEFAULT_FOOD_ICON } from "@/lib/food-icons";

import { menuPrices, sizeOptions, lineName, mergeSizeLines, cartTotals, quoteLines, normalizeAddOns, extraSummary, type AddOnDefinition, type SelectedAddOn, type MealConfiguration, type MenuSize } from "@/lib/menu-pricing";
import { cents, decimal } from "@/lib/money";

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
  addOns?: AddOnDefinition[];
  mediumPrice?: string | number | null;
  largePrice?: string | number | null;
  available: boolean;
  archived: boolean;
  version: number;
  iconUrl?: string;
  emoji?: string;
  color?: string;
  cost?: number;
  sku?: string;
  stock?: string;
  recipe?: { ingredientId: string; name: string; unit: string; quantity: string }[];
};

type Settings = {
  taxRate: string;
  serviceRate: string;
  version: number;
};

type CartItem = {
  addOns?: SelectedAddOn[];
  baseUnitPrice?: number;
  size?: MenuSize;
  version?: number;
  id: string | number;
  name: string;
  price: number;
  qty: number;
  color?: string;
  iconUrl?: string;
  emoji?: string;
  modifiers: { label: string; price: number }[];
};

type Member = {
  logo?: string;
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
  number?: string;
  table: string;
  elapsed: string;
  station: string;
  items: TicketItem[];
  status: "New" | "Preparing" | "Ready";
  color: "warn" | "blue" | "good";
  version: number;
  createdAt?: string;
};

type Ingredient = {
  id: string;
  name: string;
  category: string;
  qty: number;
  unit: string;
  min: number;
  cost: number;
  active: boolean;
  version: number;
  stockVersion: number;
};

type TableRecord = {
  id: string;
  floorId: string;
  name: string;
  floor: string;
  status: "available" | "occupied" | "reserved";
  guests: number;
  active: boolean;
  version: number;
};

type FloorRecord = { id: string; name: string; sortOrder: number; active: boolean; version: number };

type StaffMember = {
  id?: string | number;
  name: string;
  email: string;
  role: string;
  status: "Active" | "Inactive";
  color: string;
  initial: string;
};

type Customer = {
  id: string;
  name: string;
  email?: string;
  phone: string;
  address?: string;
  notes?: string;
  groupId?: string | null;
  groupName?: string | null;
  active?: boolean;
  version: number;
  visits: number;
  spent: number;
  last: string;
  initial: string;
  color: string;
};

type CustomerGroup = {
  id: string;
  name: string;
  description: string;
  discountRate: string;
  active: boolean;
  version: number;
};

type PurchaseOrder = {
  id: string;
  number?: string;
  supplierId?: string;
  supplier: string;
  items: number;
  amount: number;
  date: string;
  status: "Received" | "Pending" | "Cancelled";
  version?: number;
};

type Supplier = {
  id: string;
  name: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxNumber?: string;
  notes?: string;
  active: boolean;
  version: number;
};

type PurchaseDraftLine = { ingredientId?: string; description: string; quantity: string; unitCost: string };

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
  "LKR " + Number(n || 0).toLocaleString("en-LK", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const colomboDate = () => {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date()).reduce<Record<string, string>>((value, part) => ({ ...value, [part.type]: part.value }), {});
  return `${parts.year}-${parts.month}-${parts.day}`;
};

function customerView(record: Record<string, unknown>): Customer {
  const name = String(record.name || "Customer");
  const lastVisit = record.lastVisitAt ? new Date(String(record.lastVisitAt)) : null;
  return {
    id: String(record.id),
    name,
    email: record.email ? String(record.email) : undefined,
    phone: record.phone ? String(record.phone) : "—",
    address: record.address ? String(record.address) : "",
    notes: record.notes ? String(record.notes) : "",
    groupId: record.groupId ? String(record.groupId) : null,
    groupName: record.groupName ? String(record.groupName) : null,
    active: record.active !== false,
    version: Number(record.version || 0),
    visits: Number(record.visits || 0),
    spent: Number(record.spent || 0),
    last: lastVisit && !Number.isNaN(lastVisit.valueOf()) ? lastVisit.toLocaleDateString("en-LK") : "Never",
    initial: name.slice(0, 2).toUpperCase(),
    color: "#ffedd5",
  };
}

function purchaseView(record: Record<string, unknown>): PurchaseOrder {
  const status = String(record.status || "ORDERED");
  return {
    id: String(record.id),
    number: String(record.number || record.id),
    supplierId: record.supplierId ? String(record.supplierId) : undefined,
    supplier: String(record.supplier || "Supplier"),
    items: Number(record.itemCount || 0),
    amount: Number(record.total || 0),
    date: record.orderDate ? new Date(`${String(record.orderDate)}T00:00:00`).toLocaleDateString("en-LK") : "—",
    status: status === "RECEIVED" ? "Received" : status === "CANCELLED" ? "Cancelled" : "Pending",
    version: Number(record.version || 0),
  };
}

function ingredientView(record: Record<string, unknown>): Ingredient {
  return {
    id: String(record.id),
    name: String(record.name || "Ingredient"),
    category: String(record.category || "General"),
    qty: Number(record.quantity || 0),
    unit: String(record.unit || "pcs"),
    min: Number(record.reorderLevel || 0),
    cost: Number(record.unitCost || 0),
    active: record.active !== false,
    version: Number(record.version || 0),
    stockVersion: Number(record.stockVersion || 0),
  };
}

function tableView(record: Record<string, unknown>): TableRecord {
  const status = String(record.status || "AVAILABLE");
  return {
    id: String(record.id), floorId: String(record.floorId), name: String(record.name || "Table"),
    floor: String(record.floor || "Floor"), guests: Number(record.capacity || 1),
    status: status === "OCCUPIED" ? "occupied" : status === "RESERVED" ? "reserved" : "available",
    active: record.active !== false, version: Number(record.version || 0),
  };
}

function ticketView(record: Record<string, unknown>): Ticket {
  const status = String(record.status || "NEW");
  const created = record.createdAt ? new Date(String(record.createdAt)) : new Date();
  const minutes = Math.max(0, Math.floor((Date.now() - created.valueOf()) / 60000));
  const lines = Array.isArray(record.lines) ? record.lines as Record<string, unknown>[] : [];
  return {
    id: String(record.id), number: String(record.number || record.id),
    table: String(record.tableName || record.orderType || "Counter"), station: String(record.station || "Hot kitchen"),
    elapsed: `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`,
    items: lines.map((line) => [`${Number(line.quantity || 0)}×`, String(line.name || "Item"), String(line.note || "")]),
    status: status === "PREPARING" ? "Preparing" : status === "READY" ? "Ready" : "New",
    color: status === "PREPARING" ? "blue" : status === "READY" ? "good" : "warn",
    version: Number(record.version || 0), createdAt: record.createdAt ? String(record.createdAt) : undefined,
  };
}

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

const workspaceNamespaces = new Set([
  "staff",
]);

function getStoredInit<T>(slug: string, key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const val = localStorage.getItem(`texzora-pos:${slug}:${key}`);
    return val ? (JSON.parse(val) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function SalesPos() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();

  // App routing and shell state
  const [route, setRoute] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  // Backend sync state
  const [member, setMember] = useState<Member>();
  const [branch, setBranch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Item[]>([]);
  const [settings, setSettings] = useState<Settings>({ taxRate: "0.00", serviceRate: "10.00", version: 1 });
  const [online, setOnline] = useState(true);
  const [busy, setBusy] = useState(false);

  // POS Operational state
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderType, setOrderType] = useState("Dine in");
  const [table, setTable] = useState(""); // Default empty — optional for Dine In
  const [menuSearch, setMenuSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [discountPercent, setDiscountPercent] = useState(0);
  const [serviceRate, setServiceRate] = useState(10);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [tenderedInput, setTenderedInput] = useState("");

  // Card payment extra fields
  const [cardBank, setCardBank] = useState("");
  const [cardLast8, setCardLast8] = useState("");

  // Split payment state
  const [splitCashAmount, setSplitCashAmount] = useState("");
  const [splitCardAmount, setSplitCardAmount] = useState("");
  const [splitCardBank, setSplitCardBank] = useState("");
  const [splitCardLast8, setSplitCardLast8] = useState("");

  // Dynamic user-created collections
  const [orders, setOrders] = useState<OrderRecord[]>(() => getStoredInit(slug, "orders", []));
  const [orderFilter, setOrderFilter] = useState("All");
  const [orderSearch, setOrderSearch] = useState("");

  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [kitchenStation, setKitchenStation] = useState("All Stations");

  const [tablesList, setTablesList] = useState<TableRecord[]>([]);
  const [floors, setFloors] = useState<FloorRecord[]>([]);
  const [activeFloor, setActiveFloor] = useState("Ground Floor");
  const [selectedTable, setSelectedTable] = useState("");

  const [purchases, setPurchases] = useState<PurchaseOrder[]>(() => getStoredInit(slug, "purchases", []));
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseDraftLines, setPurchaseDraftLines] = useState<PurchaseDraftLine[]>([
    { description: "", quantity: "1", unitCost: "0" },
  ]);
  const [customers, setCustomers] = useState<Customer[]>(() => getStoredInit(slug, "customers", []));
  const [customerGroups, setCustomerGroups] = useState<CustomerGroup[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>(() => getStoredInit(slug, "staff", []));
  const [analyticsPeriod, setAnalyticsPeriod] = useState("This Week");

  // Modals state
  const [activeModal, setActiveModal] = useState<string | null>(null);
  const [modalItem, setModalItem] = useState<Item | null>(null);
  const [editingCartIndex, setEditingCartIndex] = useState<number | null>(null);
  const paymentAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<{ order: OrderRecord; items: CartItem[] } | null>(null);
  const [viewOrderDetails, setViewOrderDetails] = useState<OrderRecord | null>(null);
  const [viewCustomerDetails, setViewCustomerDetails] = useState<Customer | null>(null);
  const [staffModalIndex, setStaffModalIndex] = useState<number | null>(null);
  const workspaceVersions = useRef<Record<string, number>>({});
  const workspaceQueues = useRef<Record<string, Promise<void>>>({});

  // Menu Add / Edit Form State
  const [editingItemId, setEditingItemId] = useState<string | number | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formMediumPrice, setFormMediumPrice] = useState("");
  const [formLargePrice, setFormLargePrice] = useState("");
  const [formSku, setFormSku] = useState("");
  const [formEmoji, setFormEmoji] = useState(DEFAULT_FOOD_ICON);
  const [formStatus, setFormStatus] = useState("Available");
  const [formIngredients, setFormIngredients] = useState<{ ingredientId: string; qty: number }[]>([]);
  const [formAddOns, setFormAddOns] = useState<AddOnDefinition[]>([]);

  // Toast notification
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(""), 4000);
    return () => clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const shortcuts = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      } else if (event.key === "Escape") {
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", shortcuts);
    return () => window.removeEventListener("keydown", shortcuts);
  }, []);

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

  const dashboard = useSalesDashboard(branch, route === "dashboard", request);

  // Synchronize state changes to localStorage
  const persistState = useCallback(
    (key: string, data: unknown) => {
      if (typeof window === "undefined") return;
      try {
        localStorage.setItem(`texzora-pos:${slug}:${key}`, JSON.stringify(data));
      } catch {
        // Ignore quota limits
      }

      if (!branch || !workspaceNamespaces.has(key)) return;
      const stateKey = `${branch}:${key}`;
      const previous = workspaceQueues.current[stateKey] || Promise.resolve();
      const next = previous
        .catch(() => undefined)
        .then(async () => {
          const saved = await request(
            `branches/${branch}/workspace/${key}`,
            { payload: data, version: workspaceVersions.current[stateKey] || 0 },
            "PUT",
          );
          workspaceVersions.current[stateKey] = Number(saved.version);
        })
        .catch((error) => {
          if (error instanceof ApiError && error.status === 409) {
            showToast("This workspace changed on another device. Reload before making more changes.");
          }
        });
      workspaceQueues.current[stateKey] = next;
    },
    [branch, request, showToast, slug]
  );

  // Sync initial backend context & real menu / settings if present
  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const user = await request("me");
        if (!active) return;
        setMember(user);
        const remBranch = sessionStorage.getItem(`texzora-pos:${slug}:active-branch`);
        const activeBranchId = user.branches?.find((b: { id: string }) => b.id === remBranch)?.id || user.branches?.[0]?.id || "";
        setBranch(activeBranchId);

        // Populate staff list with current user if staff is empty
        setStaff((prev) => {
          if (prev.length === 0 && user.username) {
            const initialStaff: StaffMember[] = [
              {
                id: "current-user",
                name: user.username,
                email: `${user.username}@${slug}.texzora.cloud`,
                role: "Owner",
                status: "Active",
                color: "#dbeafe",
                initial: user.username.slice(0, 2).toUpperCase(),
              },
            ];
            persistState("staff", initialStaff);
            return initialStaff;
          }
          return prev;
        });

        const [menuData, configData, customerData, groupData, supplierData, purchaseData, ingredientData, floorData, kitchenData] = await Promise.all([
          request("menu").catch(() => null),
          request("settings").catch(() => null),
          request("customers").catch(() => null),
          request("customer-groups").catch(() => null),
          request("suppliers").catch(() => null),
          activeBranchId ? request(`branches/${activeBranchId}/purchases`).catch(() => null) : Promise.resolve(null),
          activeBranchId ? request(`branches/${activeBranchId}/ingredients`).catch(() => null) : Promise.resolve(null),
          activeBranchId ? request(`branches/${activeBranchId}/floor-plan`).catch(() => null) : Promise.resolve(null),
          activeBranchId ? request(`branches/${activeBranchId}/kitchen-tickets`).catch(() => null) : Promise.resolve(null),
        ]);

        const workspace = activeBranchId
          ? await request(`branches/${activeBranchId}/workspace`).catch(() => null)
          : null;
        if (workspace?.states) {
          const restore = <T,>(key: string, setter: (value: T) => void) => {
            const saved = workspace.states[key];
            if (!saved || !Array.isArray(saved.payload)) return;
            workspaceVersions.current[`${activeBranchId}:${key}`] = Number(saved.version);
            setter(saved.payload as T);
            try {
              localStorage.setItem(`texzora-pos:${slug}:${key}`, JSON.stringify(saved.payload));
            } catch {
              // The server remains authoritative if the browser cache is full.
            }
          };
          restore<StaffMember[]>("staff", setStaff);
        }

        if (customerData?.items) {
          const savedCustomers = customerData.items.map((item: Record<string, unknown>) => customerView(item));
          setCustomers(savedCustomers);
          try {
            localStorage.setItem(`texzora-pos:${slug}:customers`, JSON.stringify(savedCustomers));
          } catch {
            // Server data remains authoritative.
          }
        }
        if (groupData?.items) setCustomerGroups(groupData.items);
        if (supplierData?.items) setSuppliers(supplierData.items);
        if (ingredientData?.items) setIngredients(ingredientData.items.map((item: Record<string, unknown>) => ingredientView(item)));
        if (floorData?.floors) {
          setFloors(floorData.floors);
          const firstFloor = floorData.floors.find((item: FloorRecord) => item.active)?.name;
          if (firstFloor) setActiveFloor(firstFloor);
        }
        if (floorData?.tables) {
          const savedTables = floorData.tables.filter((item: Record<string, unknown>) => item.active !== false).map((item: Record<string, unknown>) => tableView(item));
          setTablesList(savedTables);
          setSelectedTable((current) => current || savedTables[0]?.name || "");
        }
        if (kitchenData?.items) setTickets(kitchenData.items.map((item: Record<string, unknown>) => ticketView(item)));
        if (purchaseData?.items) {
          const savedPurchases = purchaseData.items.map((item: Record<string, unknown>) => purchaseView(item));
          setPurchases(savedPurchases);
          try {
            localStorage.setItem(`texzora-pos:${slug}:purchases`, JSON.stringify(savedPurchases));
          } catch {
            // Server data remains authoritative.
          }
        }

        if (menuData?.categories) {
          setCategories(menuData.categories);
        }
        if (menuData?.items) {
          setProducts(
            menuData.items.map((it: Item) => ({
              ...it,
              emoji: it.iconUrl || it.emoji || DEFAULT_FOOD_ICON,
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
  }, [request, slug, persistState]);

  // Derived category list
  const categoryList = categories.length > 0
    ? ["All", ...Array.from(new Set(categories.map((c) => c.name)))]
    : ["All"];

  // Cart financial totals
  const totals = cartTotals(cart, settings.taxRate || "0", String(serviceRate), String(discountPercent));
  const { subtotal, tax: taxAmount, service: serviceCharge, discount: discountAmount, total: grandTotal } = totals;

  // Cart actions
  const saveConfigurations = (product: Item, configurations: MealConfiguration[]) => {
    const original = editingCartIndex == null ? undefined : cart[editingCartIndex];
    const additions: CartItem[] = configurations.map(configuration => ({
      ...configuration, id: product.id, name: product.name, version: product.version,
      modifiers: original?.modifiers || [], color: product.color || "#eff6ff",
      emoji: product.iconUrl || product.emoji || DEFAULT_FOOD_ICON,
    }));
    const remaining = editingCartIndex == null ? cart : cart.filter((_, index) => index !== editingCartIndex);
    const updated = mergeSizeLines(remaining, additions);
    if (updated.length > 100) throw new Error("An order can have at most 100 meal configurations.");
    setCart(updated);
    setActiveModal(null);
    setEditingCartIndex(null);
    showToast(original ? "Order configuration updated" : `${product.name} added to current sale`);
  };

  const updateCartQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], qty: Math.min(999, next[idx].qty + delta) };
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

  const transitionPurchase = async (purchase: PurchaseOrder, action: "receive" | "cancel") => {
    if (!branch || busy) return;
    setBusy(true);
    try {
      const saved = await request(`branches/${branch}/purchases/${purchase.id}/${action}`, {});
      const updated = purchases.map((item) => item.id === purchase.id ? purchaseView(saved) : item);
      setPurchases(updated);
      persistState("purchases", updated);
      if (action === "receive") {
        const ingredientData = await request(`branches/${branch}/ingredients`);
        if (ingredientData?.items) setIngredients(ingredientData.items.map((item: Record<string, unknown>) => ingredientView(item)));
      }
      showToast(`${purchase.number || purchase.id} ${action === "receive" ? "received" : "cancelled"}`);
    } catch (error) {
      showToast((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  // Checkout flow
  const handleCheckout = () => {
    if (!cart.length) {
      showToast("Please add at least one item before checkout");
      return;
    }
    setTenderedInput(String(grandTotal));
    setCardBank("");
    setCardLast8("");
    setSplitCashAmount(String(Math.floor(grandTotal / 2)));
    setSplitCardAmount(String(grandTotal - Math.floor(grandTotal / 2)));
    setSplitCardBank("");
    setSplitCardLast8("");
    setActiveModal("checkout");
  };

  const completeSale = async () => {
    if (busy || !cart.length) return;
    if (paymentMethod === "Cash") {
      const tendered = Number(tenderedInput) || 0;
      if (tendered < grandTotal) {
        showToast("Received cash is less than the order total.");
        return;
      }
    }
    if (paymentMethod === "Split") {
      const cashAmt = Number(splitCashAmount) || 0;
      const cardAmt = Number(splitCardAmount) || 0;
      if (cashAmt + cardAmt < grandTotal) {
        showToast("Split total must cover the full order amount.");
        return;
      }
    }

    setBusy(true);
    const tendered = paymentMethod === "Cash"
      ? Number(tenderedInput) || grandTotal
      : paymentMethod === "Split"
        ? (Number(splitCashAmount) || 0) + (Number(splitCardAmount) || 0)
        : grandTotal;

    const newId = `#PP-${1001 + orders.length}`;
    const newOrder: OrderRecord = {
      id: newId,
      customer: "Walk-in Customer",
      table: orderType === "Dine in" ? (table || "No table") : orderType,
      items: cart.map((i) => `${i.qty}× ${lineName(i)}${i.addOns?.length ? ` (${i.addOns.map(extra => extraSummary(extra)).join(", ")})` : ""}`).join(", "),
      total: grandTotal,
      type: orderType,
      status: "Paid",
      time: "Just now",
      tendered,
      change: paymentMethod === "Cash" ? tendered - grandTotal : 0,
      cartSnapshot: [...cart],
    };

    // Automatically create a real Kitchen Display ticket
    const newTicket: Ticket = {
      id: `KOT-${1000 + tickets.length + 1}`,
      number: `KOT-${1000 + tickets.length + 1}`,
      table: orderType === "Dine in" ? (table || "Table 01") : orderType,
      elapsed: "00:01",
      station: "Hot kitchen",
      items: cart.map((c) => [
        `${c.qty}×`,
        lineName(c),
        [...c.modifiers.map((m) => m.label), ...(c.addOns || []).map(extra => extraSummary(extra, false))].join(", "),
      ]),
      status: "New",
      color: "warn",
      version: 0,
    };

    try {
      if (!branch) throw new Error("Connect to your restaurant before recording payment.");
      if (paymentMethod !== "Cash") throw new Error("The connected payment service currently supports cash payments only.");
      if (discountPercent !== 0) throw new Error("Discounts are not supported by the connected payment service. Remove the discount before checkout.");
      const payload = {
        quote: { lines: quoteLines(cart), settingsVersion: settings.version },
        expectedTotal: decimal(cents(String(grandTotal))), tendered: decimal(cents(String(tendered))), orderType: orderTypeCode(orderType),
        tableName: orderType === "Dine in" ? (table || null) : null,
      };
      const fingerprint = JSON.stringify({ branch, payload });
      if (paymentAttempt.current?.fingerprint !== fingerprint) {
        const quote = await request(`branches/${branch}/quotes`, payload.quote);
        if (cents(quote.total) !== cents(payload.expectedTotal)) throw new Error("The server total differs from this cart. Reload the menu and review prices and charges.");
        paymentAttempt.current = { fingerprint, key: crypto.randomUUID() };
      }
      const receipt = await request(`branches/${branch}/sales`, payload, "POST", paymentAttempt.current.key);
      newOrder.id = receipt.receiptNumber;
      newOrder.total = Number(receipt.total);
      newOrder.tendered = Number(receipt.tendered);
      newOrder.change = Number(receipt.change);
      newTicket.id = String(receipt.kitchenTicketId || newTicket.id);
      newTicket.number = String(receipt.kitchenTicketNumber || newTicket.number);
      paymentAttempt.current = null;
    } catch (error) {
      showToast((error as Error).message);
      setBusy(false);
      return;
    }

    const updatedOrders = [newOrder, ...orders];
    let updatedTickets = [newTicket, ...tickets];
    try {
      const kitchenData = await request(`branches/${branch}/kitchen-tickets`);
      if (kitchenData?.items) updatedTickets = kitchenData.items.map((item: Record<string, unknown>) => ticketView(item));
    } catch {
      // The sale and its server-side ticket are already committed; the optimistic ticket remains visible.
    }

    setOrders(updatedOrders);
    setTickets(updatedTickets);
    persistState("orders", updatedOrders);

    setActiveReceipt({ order: newOrder, items: [...cart] });
    setCart([]);
    setDiscountPercent(0);
    setActiveModal("receipt");
    setBusy(false);
    showToast(`Payment recorded: Order ${newOrder.id} marked Paid`);
  };

  const printReceipt = () => {
    const layer = document.getElementById("print-layer");
    const rec = document.querySelector(".receipt");
    if (!layer || !rec) return;
    layer.innerHTML = rec.outerHTML;
    window.print();
  };

  const currentRouteMeta = routes.find((r) => r.id === route) || routes[0];

  // Dynamic dashboard calculations
  const totalSalesRevenue = orders.reduce((sum, o) => sum + (o.status === "Paid" ? o.total : 0), 0);
  const completedOrdersCount = orders.filter((o) => o.status === "Paid").length;
  const avgOrderValue = completedOrdersCount > 0 ? Math.round(totalSalesRevenue / completedOrdersCount) : 0;
  const occupiedTablesCount = tablesList.filter((t) => t.status === "occupied").length;
  const selectedTableRecord = tablesList.find((item) => item.name === selectedTable);

  return (
    <div id="pos-root">
      {/* Sidebar Navigation */}
      <aside className={`sidebar ${sidebarOpen ? "open" : ""} ${sidebarCollapsed ? "collapsed" : ""}`} id="sidebar">
        <div className="brand-wrap">
          <span className="pos-brand-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/texzora-cloud-wordmark.png" alt="TexZora Cloud" width={2172} height={724} className="sidebar-logo" />
          </span>
          <span className="collapsed-mark">TZ</span>
          <div className="brand-cap" style={{ marginTop: "2px", fontSize: "9px", letterSpacing: "3px", color: "#94a3b8" }}>RESTAURANT OS</div>
          <button
            className="sidebar-toggle"
            type="button"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setSidebarCollapsed((value) => !value)}
          >
            <Ico name="chevron" size={14} />
          </button>
        </div>

        <div className="restaurant-mini" onClick={() => navigate("settings")}>
          <div className="rest-avatar"><RestaurantLogo src={member?.logo} name={member?.restaurantName || "Restaurant"} /></div>
          <div style={{ minWidth: 0 }}>
            <strong>{member?.restaurantName || (slug ? slug.toUpperCase() : "My Restaurant")}</strong>
            <small>{branch ? "Branch Active" : "Main Branch"}</small>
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
          {orders.length > 0 && <span className="count">{orders.length}</span>}
        </button>
        <button className={`nav-item ${route === "menu" ? "active" : ""}`} onClick={() => navigate("menu")}>
          <Ico name="menu" />
          <span>Menu & Pricing</span>
        </button>
        <button
          className={`nav-item ${route === "menu-add" ? "active" : ""}`}
          onClick={() => {
            setEditingItemId(null);
            setFormName("");
            setFormCategory(categories[0]?.name || "");
            setFormDesc("");
            setFormPrice("");
            setFormMediumPrice("");
            setFormLargePrice("");

            setFormSku("");
            setFormEmoji(DEFAULT_FOOD_ICON);
            setFormStatus("Available");
            setFormIngredients([]);
            setFormAddOns([]);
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
          {tickets.length > 0 && <span className="count">{tickets.length}</span>}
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
                {member?.restaurantName || (slug ? slug.toUpperCase() : "My Restaurant")} /{" "}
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

          <button className="command-trigger" type="button" onClick={() => setCommandOpen(true)}>
            <Ico name="search" size={15} />
            <span>Search pages and actions…</span>
            <kbd>⌘ K</kbd>
          </button>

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
              <Ico name="calendar" size={14} /> Today
            </div>

            <button
              className="icon-btn"
              title="Notifications"
              onClick={() => showToast("All POS terminals and printers are connected.")}
            >
              <Ico name="bell" size={16} />
            </button>

            <div className="user-badge">
              <div className="avatar">{member?.username ? member.username.slice(0, 2).toUpperCase() : "ME"}</div>
              <div>
                <strong>{member?.username || "Admin"}</strong>
                <small>Restaurant Account</small>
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
                  <div className="badge">OVERVIEW · LIVE SERVICE</div>
                  <h2>Good afternoon, {member?.username || "Admin"}! 👋</h2>
                  <p>Here&apos;s what&apos;s happening at {member?.restaurantName || "your restaurant"} today.</p>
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
                  <div className="metric-value">{dashboard.data ? money(dashboard.data.todayTotals.total) : "—"}</div>
                  <div className="metric-bottom">
                    <span className="pos">●</span> {dashboard.data?.todayTotals.orderCount ?? "—"} orders today
                  </div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Orders Completed</span>
                    <span className="metric-icon teal">
                      <Ico name="receipt" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{dashboard.data?.todayTotals.orderCount ?? "—"}</div>
                  <div className="metric-bottom">recorded transactions</div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Average Order Value</span>
                    <span className="metric-icon gold">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{dashboard.data ? money(dashboard.data.todayTotals.averageOrderValue) : "—"}</div>
                  <div className="metric-bottom">per customer ticket</div>
                </div>

                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Active Tables</span>
                    <span className="metric-icon purple">
                      <Ico name="tables" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {tablesList.length > 0 ? `${occupiedTablesCount} / ${tablesList.length}` : "0"}
                  </div>
                  <div className="metric-bottom">
                    {tablesList.length > 0
                      ? `${tablesList.length - occupiedTablesCount} tables available`
                      : "Configure tables in Floor view"}
                  </div>
                </div>
              </div>

              <SalesDashboardCharts {...dashboard} />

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
                    {orders.length > 0 ? (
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
                    ) : (
                      <div className="empty-box">
                        No orders recorded yet.{" "}
                        <button className="btn btn-primary btn-sm" style={{ marginLeft: "8px" }} onClick={() => navigate("pos")}>
                          Start First Sale
                        </button>
                      </div>
                    )}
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
                  {ingredients.length > 0 ? (
                    ingredients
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
                            <span style={{ width: `${Math.min(100, Math.round((a.qty / Math.max(1, a.min)) * 75))}%` }} />
                          </div>
                        </div>
                      ))
                  ) : (
                    <div className="empty-box">
                      No tracked ingredients.{" "}
                      <button className="btn btn-sm" onClick={() => navigate("inventory")}>
                        Add Ingredients
                      </button>
                    </div>
                  )}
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
                        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                          {tablesList.length > 0 ? (
                            <select
                              style={{ width: "160px" }}
                              value={table}
                              onChange={(e) => setTable(e.target.value)}
                            >
                              <option value="">— No table selected —</option>
                              {tablesList.map((tb) => (
                                <option key={tb.name} value={tb.name}>
                                  {tb.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <>
                              <span style={{ fontSize: "12px", color: "var(--muted)" }}>No tables configured</span>
                              <button className="btn btn-sm" onClick={() => setActiveModal("add-table")}>
                                + Add Table
                              </button>
                            </>
                          )}
                        </div>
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
                      <button className="btn btn-ghost btn-sm" onClick={() => setActiveModal("add-category")}>
                        + New Category
                      </button>
                    </div>

                    {products.length > 0 ? (
                      <div className="food-grid">
                        {products
                          .filter(
                            (p) =>
                              !p.archived &&
                              (selectedCategory === "All" ||
                                p.categoryId === selectedCategory ||
                                categories.find((c) => c.id === p.categoryId)?.name === selectedCategory) &&
                              p.name.toLowerCase().includes(menuSearch.toLowerCase())
                          )
                          .map((p) => (
                            <button
                              key={p.id}
                              className="food-card"
                              onClick={() => {
                                setModalItem(p);
                                setEditingCartIndex(null);
                                setActiveModal("product");
                              }}
                            >
                              <div className="food-visual" style={{ background: p.color || "#eff6ff" }}>
                                <span><FoodIcon value={p.iconUrl || p.emoji} /></span>
                              </div>
                              <b>{p.name}</b>
                              <small>
                                {categories.find((c) => c.id === p.categoryId)?.name || p.categoryId}
                              </small>
                              <div className="row between">
                                <span className="price">{money(p.price)}</span>
                                <span className="metric-icon" style={{ height: "24px", width: "24px" }}>
                                  <Ico name="plus" size={13} />
                                </span>
                              </div>
                            </button>
                          ))}
                      </div>
                    ) : (
                      <div className="empty-box" style={{ padding: "50px 20px" }}>
                        <div style={{ fontSize: "44px", marginBottom: "10px" }}>🍽️</div>
                        <strong style={{ fontSize: "14px" }}>Your menu is empty</strong>
                        <p className="caption" style={{ margin: "6px 0 16px" }}>
                          Create menu categories and items from your POS to start accepting customer orders.
                        </p>
                        <div className="row" style={{ justifyContent: "center", gap: "10px" }}>
                          <button className="btn" onClick={() => setActiveModal("add-category")}>
                            + Add Category
                          </button>
                          <button
                            className="btn btn-primary"
                            onClick={() => {
                              setEditingItemId(null);
                              setFormName("");
                              setFormPrice("");
                              setFormMediumPrice("");
                              setFormLargePrice("");
                              setFormDesc("");
                              setFormAddOns([]);
                              setFormEmoji(DEFAULT_FOOD_ICON);
                              setFormStatus("Available");
                              setFormCategory(categories[0]?.name || "");
                              navigate("menu-add");
                            }}
                          >
                            + Add Menu Item
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="info-strip section-gap">
                    <Ico name="info" size={16} /> All customer orders synchronize with your Texzora branch and update Kitchen KDS in real-time.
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
                        {orderType} · {orderType === "Dine in" ? (table || "No table") : "Walk-in"}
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
                            <FoodIcon value={it.iconUrl || it.emoji} />
                          </div>
                          <div className="cart-info">
                            <div className="cart-name">{lineName(it)}</div>
                            {it.modifiers.length > 0 && (
                              <div className="cart-mod">{it.modifiers.map((m) => m.label).join(" · ")}</div>
                            )}
                            {(it.addOns || []).map(extra => <div className="cart-mod" key={extra.id}>{extraSummary(extra)}</div>)}
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => {
                              const product = products.find(product => product.id === it.id);
                              if (!product || product.version !== it.version) { showToast("Menu changed. Remove this configuration and re-add the item."); return; }
                              setModalItem(product); setEditingCartIndex(idx); setActiveModal("product");
                            }}>Edit extras / quantity</button>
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
                  <div className="calc-line"><span>Tax ({settings.taxRate}%)</span><strong>{money(taxAmount)}</strong></div>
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
                  <div className="metric-value">{orders.length}</div>
                  <div className="metric-bottom">total recorded</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">In Progress</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {orders.filter((o) => o.status === "Preparing" || o.status === "New").length}
                  </div>
                  <div className="metric-bottom">awaiting preparation</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Completed</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{orders.filter((o) => o.status === "Paid").length}</div>
                  <div className="metric-bottom">paid transactions</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Ready</span>
                    <span className="metric-icon purple">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{orders.filter((o) => o.status === "Ready").length}</div>
                  <div className="metric-bottom">ready to serve</div>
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
                  {orders.length > 0 ? (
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
                  ) : (
                    <div className="empty-box">
                      No customer orders recorded yet. Completed sales will be listed here.
                    </div>
                  )}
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
                  <button className="btn" onClick={() => setActiveModal("add-category")}>
                    <Ico name="plus" /> Add Category
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setEditingItemId(null);
                      setFormName("");
                      setFormCategory(categories[0]?.name || "");
                      setFormDesc("");
                      setFormPrice("");
                      setFormMediumPrice("");
                      setFormLargePrice("");

                      setFormSku("");
                      setFormEmoji(DEFAULT_FOOD_ICON);
                      setFormStatus("Available");
                      setFormIngredients([]);
                      setFormAddOns([]);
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
                  <div className="metric-value">{categories.length}</div>
                  <div className="metric-bottom">created categories</div>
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
                    <span className="metric-label">Average Price</span>
                    <span className="metric-icon gold">
                      <Ico name="analytics" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {products.length > 0
                      ? money(Math.round(products.reduce((a, b) => a + Number(b.price), 0) / products.length))
                      : "LKR 0"}
                  </div>
                  <div className="metric-bottom">per menu item</div>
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
                  {products.length > 0 ? (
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
                              (selectedCategory === "All" ||
                                p.categoryId === selectedCategory ||
                                categories.find((c) => c.id === p.categoryId)?.name === selectedCategory) &&
                              p.name.toLowerCase().includes(menuSearch.toLowerCase())
                          )
                          .map((p) => (
                            <tr key={p.id}>
                              <td>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                  <div className="mini-circle" style={{ background: p.color || "#eff6ff" }}>
                                    <FoodIcon value={p.iconUrl || p.emoji} />
                                  </div>
                                  <div>
                                    <strong>{p.name}</strong>
                                    <div className="caption">
                                      {p.description ? `${p.description.slice(0, 42)}...` : "No description"}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td>{p.sku || "—"}</td>
                              <td>{categories.find((c) => c.id === p.categoryId)?.name || p.categoryId}</td>
                              <td className="bold">{sizeOptions(p).map(option => <div key={option.size}>{option.label}: {money(option.price)}</div>)}</td>
                              <td>
                                {money(p.cost || 0)}{" "}
                                {Number(p.price) > 0 && (
                                  <span className="caption">
                                    ({Math.round(((p.cost || 0) / Number(p.price)) * 100)}%)
                                  </span>
                                )}
                              </td>
                              <td>
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={async () => {
                                    const nextStock = p.stock === "Available" ? "Unavailable" : "Available";
                                    const nextAvailable = nextStock === "Available";
                                    try {
                                      if (branch && typeof p.id === "string") {
                                        await request(`menu/items/${p.id}`, {
                                          categoryId: p.categoryId,
                                          name: p.name,
                                          description: p.description,
                                          price: String(p.price),
                                          iconUrl: p.iconUrl,
                                          available: nextAvailable,
                                          archived: p.archived,
                                          version: p.version,
                                        }, "PUT");
                                      }
                                    } catch (error) {
                                      showToast((error as Error).message);
                                      return;
                                    }
                                    const updated = products.map((item) =>
                                      item.id === p.id
                                        ? { ...item, stock: nextStock, available: nextAvailable, version: item.version + 1 }
                                        : item
                                    );
                                    setProducts(updated);
                                    persistState("products", updated);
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
                                      setFormCategory(
                                        categories.find((c) => c.id === p.categoryId)?.name || p.categoryId
                                      );
                                      setFormDesc(p.description);
                                      setFormAddOns(p.addOns || []);
                                      setFormPrice(String(p.price));
                                      setFormMediumPrice(p.mediumPrice == null ? "" : String(p.mediumPrice));
                                      setFormLargePrice(p.largePrice == null ? "" : String(p.largePrice));

                                      setFormSku(p.sku || "");
                                      setFormEmoji(p.iconUrl || p.emoji || DEFAULT_FOOD_ICON);
                                      setFormStatus(p.stock || "Available");
                                      setFormIngredients((p.recipe || []).map((component) => ({
                                        ingredientId: component.ingredientId, qty: Number(component.quantity),
                                      })));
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
                  ) : (
                    <div className="empty-box">
                      No menu items created yet. Click &quot;Add Menu Item&quot; to add your dishes and drinks.
                    </div>
                  )}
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
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      try {
                        if (!formName.trim()) throw new Error("Please enter an item name.");
                        const prices = menuPrices(formPrice, formMediumPrice, formLargePrice);
                        const addOns = normalizeAddOns(formAddOns);
                        if (!branch) throw new Error("Connect to your restaurant before saving menu items.");
                        let matchedCategory = categories.find(c => c.name.toLowerCase() === formCategory.trim().toLowerCase());
                        if (!matchedCategory && formCategory.trim()) {
                          matchedCategory = await request("menu/categories", { name: formCategory.trim(), archived: false, version: 0 });
                          if (matchedCategory) {
                            const nextCategories = [...categories, matchedCategory];
                            setCategories(nextCategories);
                            persistState("categories", nextCategories);
                          }
                        }
                        if (!matchedCategory) throw new Error("Please select or enter a category.");
                        const existing = products.find(item => item.id === editingItemId);
                        const saved: Item = await request(editingItemId ? `menu/items/${editingItemId}` : "menu/items", {
                          categoryId: matchedCategory.id, name: formName.trim(), description: formDesc,
                          ...prices, addOns, recipe: formIngredients.map((component) => ({
                            ingredientId: component.ingredientId, quantity: component.qty,
                          })), iconUrl: formEmoji, available: formStatus === "Available",
                          archived: existing?.archived ?? false, version: existing?.version ?? 0,
                        }, editingItemId ? "PUT" : "POST");
                        const updatedItem: Item = { ...existing, ...saved, sku: formSku, emoji: saved.iconUrl || formEmoji, stock: formStatus };
                        const updatedProducts = editingItemId ? products.map(item => item.id === editingItemId ? updatedItem : item) : [updatedItem, ...products];
                        setProducts(updatedProducts);
                        persistState("products", updatedProducts);
                        showToast(`${editingItemId ? "Updated" : "Added"} ${formName}`);
                        navigate("menu");
                      } catch (e) {
                        showToast((e as Error).message);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Ico name="check" /> {busy ? "Saving..." : "Save Menu Item"}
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
                        <label htmlFor="menu-category">Category *</label>
                        <SearchableSuggestions id="menu-category" label="Category" value={formCategory} onChange={setFormCategory} options={categories.filter(category => !category.archived).map(category => ({ id: category.id, label: category.name }))} placeholder="Select a category or type a new one" emptyText="No categories match. Type a new category name to create it when saving." />
                      </div>
                      <div className="field wide">
                        <label>Description</label>
                        <textarea
                          value={formDesc}
                          onChange={(e) => setFormDesc(e.target.value)}
                          placeholder="Write a short description of the item..."
                        />
                      </div>
                      <div className="field">
                        <label>SKU / Product code</label>
                        <input
                          className="input"
                          value={formSku}
                          onChange={(e) => setFormSku(e.target.value)}
                          placeholder="e.g. PZA-001"
                        />
                      </div>
                      <div className="field">
                        <label htmlFor="food-icon-search">Food icon</label>
                        <FoodIconPicker key={editingItemId || "new"} value={formEmoji} onChange={setFormEmoji} />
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
                      {([
                        ["Regular price (LKR) *", formPrice, setFormPrice],
                        ["Medium price (LKR)", formMediumPrice, setFormMediumPrice],
                        ["Large price (LKR)", formLargePrice, setFormLargePrice],
                      ] as const).map(([label, value, setter], index) => (
                        <div className="field" key={label}>
                          <label htmlFor={`size-price-${index}`}>{label}</label>
                          <input id={`size-price-${index}`} className="input" type="number" min="0" max="99999999.99" step="0.01" required={index === 0} value={value} onChange={event => setter(event.target.value)} placeholder={index ? "Leave blank to disable this size" : "Enter Regular price"} />
                        </div>
                      ))}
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
                            { ingredientId: ingredients[0]?.id || "", qty: 1 },
                          ])
                        }
                        disabled={ingredients.length === 0}
                      >
                        <Ico name="plus" size={13} /> Add Ingredient
                      </button>
                    </div>
                    <div className="table-wrap">
                      {formIngredients.length > 0 ? (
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
                                    value={r.ingredientId}
                                    style={{ minWidth: "140px" }}
                                    onChange={(e) => {
                                      const next = [...formIngredients];
                                      next[i].ingredientId = e.target.value;
                                      setFormIngredients(next);
                                    }}
                                  >
                                    {ingredients.filter((a) => a.active).map((a) => (
                                      <option key={a.id} value={a.id}>{a.name}</option>
                                    ))}
                                  </select>
                                </td>
                                <td>
                                  <input
                                    className="input"
                                    type="number"
                                    value={r.qty}
                                    min="0.001"
                                    step="0.001"
                                    style={{ width: "90px" }}
                                    onChange={(e) => {
                                      const next = [...formIngredients];
                                      next[i].qty = Number(e.target.value);
                                      setFormIngredients(next);
                                    }}
                                  />
                                </td>
                                <td>
                                  <span className="pill">{ingredients.find((item) => item.id === r.ingredientId)?.unit || "—"}</span>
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
                      ) : (
                        <div className="empty-box" style={{ padding: "20px" }}>
                          No recipe ingredients added to this dish yet.
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="card">
                    <div className="card-head">
                      <div>
                        <div className="card-title">04 · Customer Modifiers</div>
                        <div className="card-sub">Paid add-ons & special requests</div>
                      </div>
                    </div>
                    <MenuExtrasEditor key={editingItemId || "new"} value={formAddOns} onChange={setFormAddOns} suggestions={restaurantExtraSuggestions(products)} />
                  </section>
                </div>

                {/* Live POS Preview */}
                <aside>
                  <div className="card" style={{ position: "sticky", top: "96px" }}>
                    <div className="card-title" style={{ marginBottom: "12px" }}>
                      Live POS Preview
                    </div>
                    <div className="food-preview"><FoodIcon value={formEmoji} /></div>
                    <div className="row between">
                      <div>
                        <div className="section-heading">{formName || "Untitled Item"}</div>
                        <div className="caption">{formCategory || "Category"} · Main Menu</div>
                      </div>
                      <span className={`pill ${formStatus === "Available" ? "good" : "bad"}`}>{formStatus}</span>
                    </div>
                    <div className="line" />
                    {[["Regular", formPrice], ["Medium", formMediumPrice], ["Large", formLargePrice]].filter(([, value]) => value !== "").map(([label, value]) => (
                      <div className="row between" key={label} style={{ marginTop: "10px" }}>
                        <span className="caption">{label} price</span><strong>{money(value)}</strong>
                      </div>
                    ))}
                    <div className="info-strip" style={{ marginTop: "18px" }}>
                      <Ico name="info" size={14} /> Live preview mirrors the exact styling customers and cashiers see.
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
                <div className="row">
                  <button className="btn" onClick={() => setActiveModal("add-floor")}><Ico name="plus" /> Add Floor</button>
                  <button className="btn btn-primary" disabled={!floors.some((floor) => floor.active)} onClick={() => setActiveModal("add-table")}>
                    <Ico name="plus" /> Add Table
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Tables</span>
                    <span className="metric-icon">
                      <Ico name="tables" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tablesList.length}</div>
                  <div className="metric-bottom">configured tables</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Occupied</span>
                    <span className="metric-icon gold">
                      <Ico name="customers" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tablesList.filter((t) => t.status === "occupied").length}</div>
                  <div className="metric-bottom">in service</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Available</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tablesList.filter((t) => t.status === "available").length}</div>
                  <div className="metric-bottom">ready for guests</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Reserved</span>
                    <span className="metric-icon purple">
                      <Ico name="calendar" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tablesList.filter((t) => t.status === "reserved").length}</div>
                  <div className="metric-bottom">upcoming bookings</div>
                </div>
              </div>

              <div className="panel-grid wide">
                <section className="card">
                  <div className="row between" style={{ marginBottom: "18px" }}>
                    <div className="chip-row">
                      {floors.filter((floor) => floor.active).map((floor) => (
                        <button
                          key={floor.id}
                          className={`chip ${activeFloor === floor.name ? "active" : ""}`}
                          onClick={() => setActiveFloor(floor.name)}
                        >
                          {floor.name}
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

                  {tablesList.filter((t) => t.floor === activeFloor).length > 0 ? (
                    <div className="floor-grid">
                      {tablesList
                        .filter((t) => t.floor === activeFloor)
                        .map((t) => (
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
                                ? "Reserved"
                                : "Available"}
                            </small>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="empty-box">
                      No tables added to {activeFloor} yet.{" "}
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ marginLeft: "8px" }}
                        onClick={() => setActiveModal("add-table")}
                      >
                        + Add First Table
                      </button>
                    </div>
                  )}
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Selected Table</div>
                      <div className="card-sub">Click any table on the floor plan to view details</div>
                    </div>
                    <Ico name="tables" size={18} />
                  </div>
                  {selectedTable ? (
                    <div>
                      <div style={{ background: "#f8fafc", borderRadius: "12px", padding: "20px", textAlign: "center" }}>
                        <div style={{ fontSize: "40px" }}>🪑</div>
                        <div className="section-heading" style={{ marginTop: "6px" }}>
                          {selectedTable}
                        </div>
                        <div className="caption" style={{ marginTop: "4px" }}>
                          Dining area · {selectedTableRecord?.floor || activeFloor}
                        </div>
                      </div>
                      <div className="line" />
                      <div className="kv">
                        <span>Table Status</span>
                        <b>{selectedTableRecord?.status || "available"}</b>
                      </div>
                      <div className="kv">
                        <span>Guest Capacity</span>
                        <b>{selectedTableRecord?.guests || 4} guests</b>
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
                        disabled={busy || !selectedTableRecord}
                        onClick={async () => {
                          if (!selectedTableRecord || !branch) return;
                          const status = selectedTableRecord.status === "available" ? "OCCUPIED" : selectedTableRecord.status === "occupied" ? "RESERVED" : "AVAILABLE";
                          setBusy(true);
                          try {
                            const saved = await request(`branches/${branch}/tables/${selectedTableRecord.id}`, {
                              floorId: selectedTableRecord.floorId, name: selectedTableRecord.name, capacity: selectedTableRecord.guests,
                              status, active: selectedTableRecord.active, version: selectedTableRecord.version,
                            }, "PUT");
                            setTablesList((current) => current.map((item) => item.id === selectedTableRecord.id ? tableView(saved) : item));
                            showToast(`Updated table status for ${selectedTable}`);
                          } catch (error) {
                            showToast((error as Error).message);
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Toggle Status
                      </button>
                    </div>
                  ) : (
                    <div className="empty-box">Select a table from the floor plan to view options.</div>
                  )}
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
                    <span className="metric-label">Total Tickets</span>
                    <span className="metric-icon purple">
                      <Ico name="kitchen" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{tickets.length}</div>
                  <div className="metric-bottom">in current service</div>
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
                              <span className="ticket-id">{t.number || t.id}</span>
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
                                disabled={busy || !branch}
                                onClick={async () => {
                                  const status = t.status === "New" ? "PREPARING" : t.status === "Preparing" ? "READY" : "COMPLETED";
                                  setBusy(true);
                                  try {
                                    const saved = await request(`branches/${branch}/kitchen-tickets/${t.id}`, { status, version: t.version }, "PUT");
                                    setTickets((current) => status === "COMPLETED"
                                      ? current.filter((item) => item.id !== t.id)
                                      : current.map((item) => item.id === t.id ? ticketView(saved) : item));
                                    showToast(`Ticket ${t.number || t.id} updated`);
                                  } catch (error) {
                                    showToast((error as Error).message);
                                  } finally {
                                    setBusy(false);
                                  }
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
                  <button className="btn" onClick={() => setActiveModal("adjust-stock")}>
                    <Ico name="edit" /> Adjust Stock
                  </button>
                  <button className="btn btn-primary" onClick={() => setActiveModal("add-ingredient")}>
                    <Ico name="plus" /> Add Ingredient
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
                  <div className="metric-value">
                    {money(ingredients.reduce((acc, i) => acc + i.qty * i.cost, 0))}
                  </div>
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
                    <span className="metric-label">Adequate Stock</span>
                    <span className="metric-icon purple">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{ingredients.filter((a) => a.qty >= a.min).length}</div>
                  <div className="metric-bottom">in stock</div>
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
                    {ingredients.length > 0 ? (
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
                    ) : (
                      <div className="empty-box">
                        No ingredients added to inventory yet. Click &quot;Add Ingredient&quot; above to create raw materials.
                      </div>
                    )}
                  </div>
                </section>

                <section className="card">
                  <div className="card-head">
                    <div>
                      <div className="card-title">Reorder Alerts</div>
                      <div className="card-sub">Below minimum stock levels</div>
                    </div>
                  </div>
                  {ingredients.filter((a) => a.qty < a.min).length > 0 ? (
                    ingredients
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
                            <span style={{ width: `${Math.min(100, (a.qty / Math.max(1, a.min)) * 80)}%` }} />
                          </div>
                        </div>
                      ))
                  ) : (
                    <div className="empty-box">All current ingredients are adequately stocked.</div>
                  )}
                  <button
                    className="btn btn-block"
                    style={{ marginTop: "16px" }}
                    onClick={() => navigate("purchases")}
                  >
                    Create Purchase Order <Ico name="arrow" size={13} />
                  </button>
                </section>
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
                <div className="row">
                  <button className="btn" onClick={() => setActiveModal("suppliers")}>
                    <Ico name="customers" /> Suppliers
                  </button>
                  <button
                    className="btn btn-primary"
                    onClick={() => {
                      setPurchaseDraftLines([{ description: "", quantity: "1", unitCost: "0" }]);
                      setActiveModal("create-po");
                    }}
                  >
                    <Ico name="plus" /> Create Purchase Order
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Purchases</span>
                    <span className="metric-icon">
                      <Ico name="purchases" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {money(purchases.reduce((a, b) => a + b.amount, 0))}
                  </div>
                  <div className="metric-bottom">procurement total</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Purchase Orders</span>
                    <span className="metric-icon purple">
                      <Ico name="orders" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{purchases.length}</div>
                  <div className="metric-bottom">total orders</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Pending Deliveries</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{purchases.filter((p) => p.status === "Pending").length}</div>
                  <div className="metric-bottom">awaiting receipt</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Received</span>
                    <span className="metric-icon teal">
                      <Ico name="check" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{purchases.filter((p) => p.status === "Received").length}</div>
                  <div className="metric-bottom">delivered</div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Purchase Order Register</div>
                    <div className="card-sub">Supplier purchase orders created from your POS</div>
                  </div>
                  <button className="btn btn-sm" onClick={() => showToast("Exporting Purchase Orders...")}>
                    <Ico name="download" size={13} /> Export
                  </button>
                </div>
                <div className="table-wrap">
                  {purchases.length > 0 ? (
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
                            <td className="order-id">{p.number || p.id}</td>
                            <td>{p.supplier}</td>
                            <td>{p.items} items</td>
                            <td className="bold">{money(p.amount)}</td>
                            <td>{p.date}</td>
                            <td>
                              <span className={`pill ${p.status === "Received" ? "good" : p.status === "Cancelled" ? "bad" : "warn"}`}>
                                {p.status}
                              </span>
                            </td>
                            <td>
                              {p.status === "Pending" ? (
                                <div className="row" style={{ gap: 6 }}>
                                  <button className="btn btn-sm btn-success" disabled={busy} onClick={() => void transitionPurchase(p, "receive")}>Receive</button>
                                  <button className="btn btn-sm" disabled={busy} onClick={() => void transitionPurchase(p, "cancel")}>Cancel</button>
                                </div>
                              ) : <span className="caption">Closed</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="empty-box">
                      No purchase orders recorded yet. Click &quot;Create Purchase Order&quot; above to log supplier orders.
                    </div>
                  )}
                </div>
              </section>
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
                <div className="row">
                  <button className="btn" onClick={() => setActiveModal("customer-groups")}>
                    <Ico name="list" /> Customer Groups
                  </button>
                  <button className="btn btn-primary" onClick={() => setActiveModal("add-customer")}>
                    <Ico name="plus" /> Add Customer
                  </button>
                </div>
              </div>

              <div className="metrics" style={{ marginBottom: "20px" }}>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Customers</span>
                    <span className="metric-icon">
                      <Ico name="customers" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{customers.length}</div>
                  <div className="metric-bottom">registered guests</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Lifetime Spend</span>
                    <span className="metric-icon teal">
                      <Ico name="card" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {money(customers.reduce((a, b) => a + b.spent, 0))}
                  </div>
                  <div className="metric-bottom">customer purchases</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Repeat Guests</span>
                    <span className="metric-icon purple">
                      <Ico name="trend" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{customers.filter((c) => c.visits > 1).length}</div>
                  <div className="metric-bottom">returning patrons</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Total Visits</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {customers.reduce((a, b) => a + b.visits, 0)}
                  </div>
                  <div className="metric-bottom">recorded visits</div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Customer Directory</div>
                    <div className="card-sub">Guest loyalty profiles and contact records</div>
                  </div>
                </div>
                <div className="table-wrap">
                  {customers.length > 0 ? (
                    <table>
                      <thead>
                        <tr>
                          <th>Customer</th>
                          <th>Phone</th>
                          <th>Group</th>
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
                            <td>{c.groupName || "General"}</td>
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
                  ) : (
                    <div className="empty-box">
                      No customer profiles added yet. Click &quot;Add Customer&quot; above to register your guests.
                    </div>
                  )}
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
                  <div className="metric-bottom">registered accounts</div>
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
                    <span className="metric-label">Roles</span>
                    <span className="metric-icon purple">
                      <Ico name="shield" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">
                    {Array.from(new Set(staff.map((s) => s.role))).length || 1}
                  </div>
                  <div className="metric-bottom">assigned profiles</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Branch</span>
                    <span className="metric-icon gold">
                      <Ico name="clock" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{branch ? "Active" : "Main"}</div>
                  <div className="metric-bottom">current location</div>
                </div>
              </div>

              <section className="card">
                <div className="card-head">
                  <div>
                    <div className="card-title">Staff Accounts</div>
                    <div className="card-sub">Staff members with login privileges and role access</div>
                  </div>
                </div>
                <div className="table-wrap">
                  {staff.length > 0 ? (
                    <table>
                      <thead>
                        <tr>
                          <th>Employee</th>
                          <th>Role</th>
                          <th>Account Status</th>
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
                  ) : (
                    <div className="empty-box">
                      No staff accounts created yet. Click &quot;Add Staff Member&quot; to invite cashiers, managers, and waiters.
                    </div>
                  )}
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
                  <button className="btn" onClick={() => showToast("Exporting Sales Report...")}>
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
                  <div className="metric-value">{money(totalSalesRevenue)}</div>
                  <div className="metric-bottom">recorded revenue</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Transactions</span>
                    <span className="metric-icon teal">
                      <Ico name="receipt" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{completedOrdersCount}</div>
                  <div className="metric-bottom">paid tickets</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Avg. Basket</span>
                    <span className="metric-icon gold">
                      <Ico name="pos" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{money(avgOrderValue)}</div>
                  <div className="metric-bottom">per ticket</div>
                </div>
                <div className="card metric">
                  <div className="metric-top">
                    <span className="metric-label">Menu Items</span>
                    <span className="metric-icon purple">
                      <Ico name="menu" size={17} />
                    </span>
                  </div>
                  <div className="metric-value">{products.length}</div>
                  <div className="metric-bottom">active catalogue</div>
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
                      <Ico name="trend" size={12} /> Active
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
                      <div className="card-title">Revenue by Order Type</div>
                      <div className="card-sub">Distribution of sales</div>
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
                        <strong>{orders.length}</strong>
                        <small>Total Sales</small>
                      </div>
                    </div>
                    <div style={{ flex: 1, minWidth: "100px" }}>
                      {[
                        ["Dine in", `${orders.filter((o) => o.type === "Dine in").length}`, "#2563eb"],
                        ["Takeaway", `${orders.filter((o) => o.type === "Takeaway").length}`, "#10b981"],
                        ["Counter", `${orders.filter((o) => o.type === "Counter").length}`, "#f59e0b"],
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
                  <button className="btn btn-primary" onClick={() => showToast("Preparing zip download of table QR codes")}>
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
                  {tablesList.length > 0 ? (
                    <div className="floor-grid">
                      {tablesList.map((t) => (
                        <button
                          key={t.name}
                          className="food-card"
                          style={{ textAlign: "center", padding: "16px" }}
                          onClick={() => {
                            setSelectedTable(t.name);
                            setActiveModal("qr-preview");
                          }}
                        >
                          <div style={{ display: "grid", placeItems: "center", padding: "14px", background: "#f8fafc", borderRadius: "9px" }}>
                            <Ico name="qr" size={46} />
                          </div>
                          <b>{t.name}</b>
                          <small>Click to Preview QR</small>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-box">
                      No tables created yet.{" "}
                      <button className="btn btn-primary btn-sm" onClick={() => setActiveModal("add-table")}>
                        + Add First Table
                      </button>
                    </div>
                  )}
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
                        <input className="input" defaultValue={member?.restaurantName || (slug ? slug.toUpperCase() : "")} />
                      </div>
                      <div className="field">
                        <label>Business Phone</label>
                        <input className="input" placeholder="011 XXX XXXX" />
                      </div>
                      <div className="field wide">
                        <label>Restaurant Address</label>
                        <input className="input" placeholder="Enter physical restaurant branch address" />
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
                </div>

                <aside>
                  <div className="card">
                    <div className="card-title">Restaurant Workspace</div>
                    <div className="card-sub">Tenant & subscription details</div>
                    <div className="line" />
                    <div className="kv">
                      <span>Restaurant</span>
                      <strong>{member?.restaurantName || (slug ? slug.toUpperCase() : "My Restaurant")}</strong>
                    </div>
                    <div className="kv">
                      <span>Slug</span>
                      <strong>{slug}</strong>
                    </div>
                    <div className="kv">
                      <span>Active Branch</span>
                      <strong>{branch ? "Branch Connected" : "Main"}</strong>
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
        <div className="item-popup-shade" onClick={(event) => event.target === event.currentTarget && setActiveModal(null)}>
            <MealConfigurator
              key={`${modalItem.id}-${editingCartIndex ?? "new"}`}
              item={{ ...modalItem, categoryName: categories.find(category => category.id === modalItem.categoryId)?.name }}
              initial={editingCartIndex == null ? undefined : {
                size: cart[editingCartIndex].size || "REGULAR", qty: cart[editingCartIndex].qty,
                baseUnitPrice: cart[editingCartIndex].baseUnitPrice ?? Number(modalItem.price),
                price: cart[editingCartIndex].price, addOns: cart[editingCartIndex].addOns || [],
              }}
              onCancel={() => setActiveModal(null)}
              onSave={configurations => saveConfigurations(modalItem, configurations)}
            />
        </div>
      )}

      {/* 2. Add Category Modal */}
      {activeModal === "add-category" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Create Menu Category</h2>
                <div className="card-sub">Group items into menus (e.g. Beverages, Mains, Desserts)</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="field">
              <label>Category Name *</label>
              <input className="input" id="new-cat-name" placeholder="e.g. Seafood, Hot Drinks, Pizza" />
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={async () => {
                  const name = (document.getElementById("new-cat-name") as HTMLInputElement)?.value.trim();
                  if (!name) return showToast("Enter category name");
                  let newCategory: Category;
                  try {
                    if (!branch) throw new Error("Connect to your restaurant before creating categories.");
                    if (categories.some(category => category.name.trim().toLowerCase() === name.toLowerCase())) throw new Error("This category already exists. Select it from the list.");
                    newCategory = await request("menu/categories", { name, archived: false, version: 0 });
                  } catch (error) {
                    showToast((error as Error).message);
                    return;
                  }
                  const updated = [...categories, newCategory];
                  setCategories(updated);
                  persistState("categories", updated);
                  setActiveModal(null);
                  showToast(`Category ${name} created`);
                }}
              >
                Create Category
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Discount Modal */}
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
                {[0, 5, 10, 15, 20, 25, 50].map((v) => (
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
                disabled={busy || !branch}
                onClick={async () => {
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

      {/* 4. Checkout Modal */}
      {activeModal === "checkout" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal" style={{ maxWidth: "520px" }}>
            <div className="modal-head">
              <div>
                <h2>Complete Payment</h2>
                <div className="card-sub">Order · {cart.length} item{cart.length !== 1 ? "s" : ""} · {orderType}{table ? ` · ${table}` : ""}</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>

            {/* Amount due banner */}
            <div style={{ background: "var(--brand)", color: "#fff", borderRadius: "10px", padding: "14px 18px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
              <span style={{ fontSize: "13px", opacity: 0.85 }}>Total Amount Due</span>
              <strong style={{ fontSize: "22px", letterSpacing: "-0.5px" }}>{money(grandTotal)}</strong>
            </div>

            {/* Payment method chips */}
            <div className="field">
              <label>Payment Method</label>
              <div className="chip-row" style={{ marginTop: "8px" }}>
                {["Cash", "Card", "Split"].map((m) => (
                  <button
                    key={m}
                    className={`chip ${paymentMethod === m ? "active" : ""}`}
                    onClick={() => setPaymentMethod(m)}
                    style={{ flex: 1, justifyContent: "center" }}
                  >
                    <Ico name={m === "Cash" ? "receipt" : m === "Card" ? "card" : "list"} size={13} />
                    &nbsp;{m}
                  </button>
                ))}
              </div>
            </div>

            {/* === CASH PAYMENT === */}
            {paymentMethod === "Cash" && (
              <div style={{ marginTop: "16px" }}>
                <div className="field">
                  <label>Customer Gives (LKR)</label>
                  <input
                    className="input"
                    type="number"
                    placeholder={String(grandTotal)}
                    value={tenderedInput}
                    onChange={(e) => setTenderedInput(e.target.value)}
                    style={{ fontSize: "16px", fontWeight: 600 }}
                  />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "12px" }}>
                  <div style={{ background: "var(--brand-soft)", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "var(--muted)", marginBottom: "4px" }}>Customer Gives</div>
                    <strong style={{ fontSize: "16px", color: "var(--brand)" }}>{money(Number(tenderedInput) || 0)}</strong>
                  </div>
                  <div style={{ background: (Number(tenderedInput) || 0) >= grandTotal ? "#ecfdf5" : "#fef2f2", borderRadius: "10px", padding: "12px 14px" }}>
                    <div style={{ fontSize: "11px", color: "var(--muted)", marginBottom: "4px" }}>Balance / Change</div>
                    <strong style={{ fontSize: "16px", color: (Number(tenderedInput) || 0) >= grandTotal ? "var(--green)" : "#ef4444" }}>
                      {(Number(tenderedInput) || 0) >= grandTotal
                        ? money((Number(tenderedInput) || 0) - grandTotal)
                        : `- ${money(grandTotal - (Number(tenderedInput) || 0))}`}
                    </strong>
                  </div>
                </div>
                {/* Quick cash buttons */}
                <div style={{ display: "flex", gap: "6px", marginTop: "10px", flexWrap: "wrap" }}>
                  {[grandTotal, Math.ceil(grandTotal / 100) * 100, Math.ceil(grandTotal / 500) * 500, Math.ceil(grandTotal / 1000) * 1000].filter((v, i, a) => a.indexOf(v) === i).map((amt) => (
                    <button key={amt} className="btn btn-sm" onClick={() => setTenderedInput(String(amt))} style={{ fontSize: "11px" }}>
                      {money(amt)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* === CARD PAYMENT === */}
            {paymentMethod === "Card" && (
              <div style={{ marginTop: "16px" }}>
                <div className="info-strip" style={{ marginBottom: "14px" }}>
                  <Ico name="card" size={15} /> Card payment of <strong>&nbsp;{money(grandTotal)}</strong>&nbsp;will be processed
                </div>
                <div className="form-grid">
                  <div className="field">
                    <label>Bank Name</label>
                    <select
                      className="input"
                      value={cardBank}
                      onChange={(e) => setCardBank(e.target.value)}
                    >
                      <option value="">— Select Bank —</option>
                      {["Commercial Bank", "Hatton National Bank", "People's Bank", "Bank of Ceylon", "Sampath Bank", "Seylan Bank", "DFCC Bank", "NTB", "Pan Asia Bank", "Nations Trust Bank", "Other"].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Card Last 8 Digits</label>
                    <input
                      className="input"
                      type="text"
                      maxLength={8}
                      placeholder="XXXX XXXX"
                      value={cardLast8}
                      onChange={(e) => setCardLast8(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* === SPLIT PAYMENT === */}
            {paymentMethod === "Split" && (
              <div style={{ marginTop: "16px" }}>
                <div className="info-strip" style={{ marginBottom: "14px" }}>
                  <Ico name="list" size={15} /> Split the bill between cash and card payments
                </div>
                <div style={{ background: "var(--brand-soft)", borderRadius: "10px", padding: "14px", marginBottom: "14px", display: "flex", justifyContent: "space-between" }}>
                  <span style={{ fontSize: "12px", color: "var(--muted)" }}>Remaining to assign</span>
                  <strong style={{ color: (Number(splitCashAmount) || 0) + (Number(splitCardAmount) || 0) >= grandTotal ? "var(--green)" : "var(--brand)" }}>
                    {(Number(splitCashAmount) || 0) + (Number(splitCardAmount) || 0) >= grandTotal
                      ? "✓ Fully covered"
                      : money(grandTotal - (Number(splitCashAmount) || 0) - (Number(splitCardAmount) || 0)) + " remaining"}
                  </strong>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "12px", marginBottom: "8px", display: "flex", gap: "6px", alignItems: "center" }}>
                      <Ico name="receipt" size={13} /> Cash Portion
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label>Amount (LKR)</label>
                      <input
                        className="input"
                        type="number"
                        placeholder="0"
                        value={splitCashAmount}
                        onChange={(e) => setSplitCashAmount(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: "12px", marginBottom: "8px", display: "flex", gap: "6px", alignItems: "center" }}>
                      <Ico name="card" size={13} /> Card Portion
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label>Amount (LKR)</label>
                      <input
                        className="input"
                        type="number"
                        placeholder="0"
                        value={splitCardAmount}
                        onChange={(e) => setSplitCardAmount(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "10px" }}>
                  <div className="field" style={{ margin: 0 }}>
                    <label>Card Bank</label>
                    <select
                      className="input"
                      value={splitCardBank}
                      onChange={(e) => setSplitCardBank(e.target.value)}
                    >
                      <option value="">— Select Bank —</option>
                      {["Commercial Bank", "Hatton National Bank", "People's Bank", "Bank of Ceylon", "Sampath Bank", "Seylan Bank", "DFCC Bank", "NTB", "Pan Asia Bank", "Nations Trust Bank", "Other"].map((b) => (
                        <option key={b} value={b}>{b}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field" style={{ margin: 0 }}>
                    <label>Card Last 8 Digits</label>
                    <input
                      className="input"
                      type="text"
                      maxLength={8}
                      placeholder="XXXX XXXX"
                      value={splitCardLast8}
                      onChange={(e) => setSplitCardLast8(e.target.value.replace(/\D/g, "").slice(0, 8))}
                    />
                  </div>
                </div>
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

      {/* 5. Thermal Receipt Modal */}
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
              <h3>🍽️ {member?.restaurantName || (slug ? slug.toUpperCase() : "RESTAURANT")}</h3>
              <p>TAX INVOICE / RECEIPT</p>
              <hr />
              <div className="kv">
                <span>Order #</span>
                <b>{activeReceipt.order.id}</b>
              </div>
              <div className="kv">
                <span>Date</span>
                <b>Today</b>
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
                      {it.qty}× {lineName(it)}
                    </span>
                    <b>{money(it.price * it.qty)}</b>
                  </div>
                  {(it.addOns || []).map(extra => <div key={extra.id} className="caption" style={{ paddingLeft: "8px" }}>+ {extraSummary(extra)}</div>)}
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

      {/* 6. View Order Details Modal */}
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

      {/* 7. View Recipe Modal */}
      {activeModal === "recipe-view" && modalItem && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Recipe · {modalItem.name}</h2>
                <div className="card-sub">Ingredient requirements per serving</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="info-strip">
              <Ico name="info" /> Ingredients are deducted from inventory as orders are completed.
            </div>
            {modalItem.recipe?.length ? (
              <div className="table-wrap section-gap"><table><thead><tr><th>Ingredient</th><th>Per serving</th></tr></thead>
                <tbody>{modalItem.recipe.map((component) => <tr key={component.ingredientId}><td className="bold">{component.name}</td><td>{Number(component.quantity)} {component.unit}</td></tr>)}</tbody>
              </table></div>
            ) : <div className="empty-box section-gap">No ingredients are configured for this menu item.</div>}
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setActiveModal(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {activeModal === "add-floor" && (
        <div className="modal-shade" onClick={(event) => event.target === event.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head"><div><h2>Add Dining Floor</h2><div className="card-sub">Create a seating area for this branch</div></div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}><Ico name="close" /></button></div>
            <div className="form-grid">
              <div className="field wide"><label>Floor name *</label><input className="input" id="floor-name-in" placeholder="Ground Floor" /></div>
              <div className="field"><label>Display order</label><input className="input" id="floor-order-in" type="number" min="0" defaultValue={floors.length} /></div>
            </div>
            <div className="modal-footer"><button className="btn" onClick={() => setActiveModal(null)}>Cancel</button>
              <button className="btn btn-primary" disabled={busy || !branch} onClick={async () => {
                const name = (document.getElementById("floor-name-in") as HTMLInputElement)?.value.trim();
                const sortOrder = Number((document.getElementById("floor-order-in") as HTMLInputElement)?.value) || 0;
                if (!name) return showToast("Enter a floor name");
                setBusy(true);
                try {
                  const saved = await request(`branches/${branch}/floors`, { name, sortOrder, active: true, version: 0 });
                  setFloors((current) => [...current, saved as FloorRecord].sort((a, b) => a.sortOrder - b.sortOrder));
                  setActiveFloor(name);setActiveModal(null);showToast(`${name} added`);
                } catch (error) { showToast((error as Error).message); } finally { setBusy(false); }
              }}><Ico name="plus" /> {busy ? "Saving…" : "Create Floor"}</button>
            </div>
          </div>
        </div>
      )}

      {/* 8. Add Dining Table Modal */}
      {activeModal === "add-table" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Add Dining Table</h2>
                <div className="card-sub">Configure a new seating table for floor orders</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Table Name *</label>
                <input
                  className="input"
                  id="table-name-in"
                  placeholder={`Table ${String(tablesList.length + 1).padStart(2, "0")}`}
                  defaultValue={`Table ${String(tablesList.length + 1).padStart(2, "0")}`}
                />
              </div>
              <div className="field">
                <label>Floor *</label>
                <select id="table-floor-in" defaultValue={floors.find((floor) => floor.name === activeFloor)?.id || floors[0]?.id}>
                  {floors.filter((floor) => floor.active).map((floor) => <option key={floor.id} value={floor.id}>{floor.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Guest Capacity</label>
                <input className="input" type="number" id="table-seats-in" defaultValue="4" min="1" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={busy || !branch || floors.length === 0}
                onClick={async () => {
                  const name = (document.getElementById("table-name-in") as HTMLInputElement)?.value.trim();
                  const floorId = (document.getElementById("table-floor-in") as HTMLSelectElement)?.value;
                  const guests = Number((document.getElementById("table-seats-in") as HTMLInputElement)?.value) || 4;
                  if (!name) return showToast("Enter table name");
                  if (guests < 1 || guests > 100) return showToast("Capacity must be between 1 and 100");
                  setBusy(true);
                  try {
                    const saved = await request(`branches/${branch}/tables`, {
                      floorId, name, capacity: guests, status: "AVAILABLE", active: true, version: 0,
                    });
                    const created = tableView(saved);
                    setTablesList((current) => [...current, created]);
                    if (!selectedTable) setSelectedTable(name);
                    if (!table) setTable(name);
                    setActiveFloor(created.floor);
                    setActiveModal(null);
                    showToast(`${name} added to ${created.floor}`);
                  } catch (error) {
                    showToast((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Create Table
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9. Add Ingredient Modal */}
      {activeModal === "add-ingredient" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>Add Raw Material / Ingredient</h2>
                <div className="card-sub">Track stock counts and reorder thresholds</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}>
                <Ico name="close" />
              </button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Ingredient Name *</label>
                <input className="input" id="ing-name-in" placeholder="e.g. Mozzarella Cheese, Flour" />
              </div>
              <div className="field">
                <label>Category</label>
                <input className="input" id="ing-cat-in" placeholder="Dairy, Protein, Produce, Dry Goods" />
              </div>
              <div className="field">
                <label>Initial Stock Qty</label>
                <input className="input" type="number" id="ing-qty-in" defaultValue="10" step="0.1" />
              </div>
              <div className="field">
                <label>Unit of Measurement</label>
                <select id="ing-unit-in">
                  <option value="kg">kg</option>
                  <option value="g">g</option>
                  <option value="L">L</option>
                  <option value="ml">ml</option>
                  <option value="pcs">pcs</option>
                </select>
              </div>
              <div className="field">
                <label>Reorder Alert Minimum</label>
                <input className="input" type="number" id="ing-min-in" defaultValue="5" step="0.1" />
              </div>
              <div className="field">
                <label>Estimated Cost Per Unit (LKR)</label>
                <input className="input" type="number" id="ing-cost-in" defaultValue="500" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={busy || !branch}
                onClick={async () => {
                  const name = (document.getElementById("ing-name-in") as HTMLInputElement)?.value.trim();
                  const cat = (document.getElementById("ing-cat-in") as HTMLInputElement)?.value.trim() || "General";
                  const qty = Number((document.getElementById("ing-qty-in") as HTMLInputElement)?.value) || 0;
                  const unit = (document.getElementById("ing-unit-in") as HTMLSelectElement)?.value;
                  const min = Number((document.getElementById("ing-min-in") as HTMLInputElement)?.value) || 0;
                  const cost = Number((document.getElementById("ing-cost-in") as HTMLInputElement)?.value) || 0;
                  if (!name) return showToast("Enter ingredient name");
                  if (qty < 0 || min < 0 || cost < 0) return showToast("Stock, minimum and cost cannot be negative");
                  setBusy(true);
                  try {
                    const saved = await request(`branches/${branch}/ingredients`, {
                      name, category: cat, unit, reorderLevel: min, unitCost: cost,
                      initialQuantity: qty, active: true, version: 0,
                    });
                    setIngredients((current) => [...current, ingredientView(saved)]);
                    setActiveModal(null);
                    showToast(`${name} added to inventory`);
                  } catch (error) {
                    showToast((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Add to Inventory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 10. Stock Adjustment Modal */}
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
            {ingredients.length > 0 ? (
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
                  <input className="input" type="number" id="adj-qty" defaultValue="5" step="0.1" />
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
            ) : (
              <div className="empty-box">No ingredients in inventory. Add an ingredient first.</div>
            )}
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              {ingredients.length > 0 && (
                <button
                  className="btn btn-primary"
                  disabled={busy || !branch}
                  onClick={async () => {
                    const sel = (document.getElementById("adj-item") as HTMLSelectElement)?.value;
                    let qty = Number((document.getElementById("adj-qty") as HTMLInputElement)?.value) || 0;
                    const label = (document.getElementById("adj-reason") as HTMLSelectElement)?.value;
                    const reason = label === "Waste adjustment" ? "WASTE" : label === "Count correction" ? "COUNT_CORRECTION" : "MANUAL_RECEIPT";
                    if (reason === "WASTE" && qty > 0) qty = -qty;
                    if (!qty) return showToast("Enter a non-zero stock adjustment");
                    setBusy(true);
                    try {
                      const saved = await request(`branches/${branch}/ingredients/${sel}/adjust`, { quantity: qty, reason, note: label });
                      setIngredients((current) => current.map((item) => item.id === sel ? ingredientView(saved) : item));
                      setActiveModal(null);
                      showToast("Stock adjustment recorded in inventory");
                    } catch (error) {
                      showToast((error as Error).message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  Save Adjustment
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Supplier Directory Modal */}
      {activeModal === "suppliers" && (
        <div className="modal-shade" onClick={(event) => event.target === event.currentTarget && setActiveModal(null)}>
          <div className="modal large">
            <div className="modal-head">
              <div><h2>Suppliers</h2><div className="card-sub">Vendor directory used by purchase orders</div></div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}><Ico name="close" /></button>
            </div>
            <div className="form-grid">
              <div className="field"><label>Supplier name *</label><input className="input" id="supplier-name" placeholder="Fresh Foods Ltd" /></div>
              <div className="field"><label>Contact person</label><input className="input" id="supplier-contact" placeholder="Contact name" /></div>
              <div className="field"><label>Email</label><input className="input" id="supplier-email" type="email" placeholder="orders@example.com" /></div>
              <div className="field"><label>Phone</label><input className="input" id="supplier-phone" placeholder="Telephone" /></div>
              <div className="field wide"><label>Address</label><input className="input" id="supplier-address" placeholder="Supplier address" /></div>
            </div>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                const name = (document.getElementById("supplier-name") as HTMLInputElement)?.value.trim();
                if (!name) return showToast("Supplier name is required");
                const value = (id: string) => (document.getElementById(id) as HTMLInputElement)?.value.trim() || null;
                setBusy(true);
                try {
                  const saved = await request("suppliers", {
                    name, contactPerson: value("supplier-contact"), email: value("supplier-email"),
                    phone: value("supplier-phone"), address: value("supplier-address") || "",
                    taxNumber: null, notes: "", active: true, version: 0,
                  });
                  setSuppliers((current) => [saved as Supplier, ...current]);
                  for (const id of ["supplier-name", "supplier-contact", "supplier-email", "supplier-phone", "supplier-address"])
                    (document.getElementById(id) as HTMLInputElement).value = "";
                  showToast(`Supplier ${name} created`);
                } catch (error) {
                  showToast((error as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            ><Ico name="plus" /> {busy ? "Saving…" : "Add Supplier"}</button>
            <div className="table-wrap section-gap">
              {suppliers.length ? (
                <table><thead><tr><th>Supplier</th><th>Contact</th><th>Email</th><th>Phone</th><th>Status</th></tr></thead>
                  <tbody>{suppliers.map((supplier) => (
                    <tr key={supplier.id}><td className="bold">{supplier.name}</td><td>{supplier.contactPerson || "—"}</td>
                      <td>{supplier.email || "—"}</td><td>{supplier.phone || "—"}</td>
                      <td><span className={`pill ${supplier.active ? "good" : "bad"}`}>{supplier.active ? "Active" : "Inactive"}</span></td></tr>
                  ))}</tbody></table>
              ) : <div className="empty-box">No suppliers yet. Create one before raising a purchase order.</div>}
            </div>
            <div className="modal-footer"><button className="btn" onClick={() => setActiveModal(null)}>Close</button></div>
          </div>
        </div>
      )}

      {/* 11. Create Purchase Order Modal */}
      {activeModal === "create-po" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal large">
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
                <label>Supplier *</label>
                <select id="po-supplier" defaultValue="">
                  <option value="" disabled>Select supplier</option>
                  {suppliers.filter((supplier) => supplier.active).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Order date</label>
                <input className="input" type="date" id="po-order-date" defaultValue={colomboDate()} />
              </div>
              <div className="field">
                <label>Expected date</label>
                <input className="input" type="date" id="po-expected-date" />
              </div>
              <div className="field">
                <label>Tax rate (%)</label>
                <input className="input" type="number" min="0" max="100" step="0.01" id="po-tax-rate" defaultValue="0" />
              </div>
              <div className="field wide">
                <label>Notes</label>
                <input className="input" id="po-notes" placeholder="Delivery or receiving instructions" />
              </div>
            </div>
            <div className="row between section-gap"><div className="card-title">Purchase lines</div>
              <button className="btn btn-sm" type="button" onClick={() => setPurchaseDraftLines((lines) => [...lines, { description: "", quantity: "1", unitCost: "0" }])}><Ico name="plus" /> Add Line</button>
            </div>
            <div className="po-lines">
              {purchaseDraftLines.map((line, index) => (
                <div className="po-line" key={index}>
                  <div className="field"><label>Stock item</label><select value={line.ingredientId || ""} onChange={(event) => {
                    const selected = ingredients.find((item) => item.id === event.target.value);
                    setPurchaseDraftLines((lines) => lines.map((item, itemIndex) => itemIndex === index ? {
                      ...item, ingredientId: event.target.value || undefined,
                      description: selected ? selected.name : item.description,
                      unitCost: selected ? String(selected.cost) : item.unitCost,
                    } : item));
                  }}><option value="">Untracked</option>{ingredients.filter((item) => item.active).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
                  <div className="field"><label>Description</label><input className="input" value={line.description} onChange={(event) => setPurchaseDraftLines((lines) => lines.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} placeholder="Ingredient or product" /></div>
                  <div className="field"><label>Quantity</label><input className="input" type="number" min="0.001" step="0.001" value={line.quantity} onChange={(event) => setPurchaseDraftLines((lines) => lines.map((item, itemIndex) => itemIndex === index ? { ...item, quantity: event.target.value } : item))} /></div>
                  <div className="field"><label>Unit cost</label><input className="input" type="number" min="0" step="0.01" value={line.unitCost} onChange={(event) => setPurchaseDraftLines((lines) => lines.map((item, itemIndex) => itemIndex === index ? { ...item, unitCost: event.target.value } : item))} /></div>
                  <strong>{money(Number(line.quantity || 0) * Number(line.unitCost || 0))}</strong>
                  <button className="icon-btn" type="button" disabled={purchaseDraftLines.length === 1} onClick={() => setPurchaseDraftLines((lines) => lines.filter((_, itemIndex) => itemIndex !== index))}><Ico name="trash" /></button>
                </div>
              ))}
            </div>
            <div className="po-total-row"><span>Estimated subtotal</span><strong>{money(purchaseDraftLines.reduce((total, line) => total + Number(line.quantity || 0) * Number(line.unitCost || 0), 0))}</strong></div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={busy || !branch}
                onClick={async () => {
                  const supplierId = (document.getElementById("po-supplier") as HTMLSelectElement)?.value;
                  const orderDate = (document.getElementById("po-order-date") as HTMLInputElement)?.value;
                  const expectedDate = (document.getElementById("po-expected-date") as HTMLInputElement)?.value || null;
                  const taxRate = (document.getElementById("po-tax-rate") as HTMLInputElement)?.value || "0";
                  const notes = (document.getElementById("po-notes") as HTMLInputElement)?.value.trim() || "";
                  if (!supplierId) return showToast("Select a supplier");
                  if (!orderDate) return showToast("Order date is required");
                  if (purchaseDraftLines.some((line) => !line.description.trim() || Number(line.quantity) <= 0 || Number(line.unitCost) < 0))
                    return showToast("Complete every purchase line with a valid quantity and cost");
                  setBusy(true);
                  try {
                    const saved = await request(`branches/${branch}/purchases`, {
                      supplierId, orderDate, expectedDate, taxRate, notes,
                      lines: purchaseDraftLines.map((line) => ({ ingredientId: line.ingredientId || null, description: line.description.trim(), quantity: line.quantity, unitCost: line.unitCost })),
                    });
                    const newPurchase = purchaseView(saved);
                    const updated = [newPurchase, ...purchases];
                    setPurchases(updated);
                    persistState("purchases", updated);
                    setActiveModal(null);
                    showToast(`Created purchase order ${newPurchase.number}`);
                  } catch (error) {
                    showToast((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Creating…" : "Create Purchase Order"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 12. Add Customer Modal */}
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
                <label>Customer Name *</label>
                <input className="input" id="cust-name-input" placeholder="Full name" />
              </div>
              <div className="field">
                <label>Phone Number</label>
                <input className="input" id="cust-phone-input" placeholder="07X XXX XXXX" />
              </div>
              <div className="field">
                <label>Email</label>
                <input className="input" id="cust-email-input" type="email" placeholder="guest@example.com" />
              </div>
              <div className="field">
                <label>Customer Group</label>
                <select id="cust-group-input" defaultValue="">
                  <option value="">General</option>
                  {customerGroups.filter((group) => group.active).map((group) => (
                    <option key={group.id} value={group.id}>{group.name}</option>
                  ))}
                </select>
              </div>
              <div className="field wide">
                <label>Address</label>
                <input className="input" id="cust-address-input" placeholder="Customer address" />
              </div>
              <div className="field wide">
                <label>Notes</label>
                <textarea className="input" id="cust-notes-input" rows={3} placeholder="Preferences, allergies or account notes" />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setActiveModal(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={async () => {
                  const name = (document.getElementById("cust-name-input") as HTMLInputElement)?.value.trim();
                  const phone = (document.getElementById("cust-phone-input") as HTMLInputElement)?.value.trim();
                  const email = (document.getElementById("cust-email-input") as HTMLInputElement)?.value.trim();
                  const groupId = (document.getElementById("cust-group-input") as HTMLSelectElement)?.value || null;
                  const address = (document.getElementById("cust-address-input") as HTMLInputElement)?.value.trim();
                  const notes = (document.getElementById("cust-notes-input") as HTMLTextAreaElement)?.value.trim();
                  if (!name) return showToast("Customer name is required");
                  setBusy(true);
                  try {
                    const saved = await request("customers", {
                      name, phone: phone || null, email: email || null, groupId,
                      address: address || "", notes: notes || "", active: true, version: 0,
                    });
                    const newCustomer = customerView(saved);
                    const updated = [newCustomer, ...customers];
                    setCustomers(updated);
                    persistState("customers", updated);
                    setActiveModal(null);
                    showToast(`Customer ${name} added`);
                  } catch (error) {
                    showToast((error as Error).message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Saving…" : "Add Customer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Groups Modal */}
      {activeModal === "customer-groups" && (
        <div className="modal-shade" onClick={(event) => event.target === event.currentTarget && setActiveModal(null)}>
          <div className="modal large">
            <div className="modal-head">
              <div>
                <h2>Customer Groups</h2>
                <div className="card-sub">Hyper-style pricing and loyalty segments</div>
              </div>
              <button className="icon-btn" onClick={() => setActiveModal(null)}><Ico name="close" /></button>
            </div>
            <div className="form-grid">
              <div className="field">
                <label>Group name *</label>
                <input className="input" id="customer-group-name" placeholder="e.g. VIP" />
              </div>
              <div className="field">
                <label>Default discount (%)</label>
                <input className="input" id="customer-group-discount" type="number" min="0" max="100" step="0.01" defaultValue="0" />
              </div>
              <div className="field wide">
                <label>Description</label>
                <input className="input" id="customer-group-description" placeholder="Who belongs in this group" />
              </div>
            </div>
            <button
              className="btn btn-primary"
              disabled={busy}
              onClick={async () => {
                const name = (document.getElementById("customer-group-name") as HTMLInputElement)?.value.trim();
                const description = (document.getElementById("customer-group-description") as HTMLInputElement)?.value.trim();
                const discountRate = (document.getElementById("customer-group-discount") as HTMLInputElement)?.value || "0";
                if (!name) return showToast("Customer group name is required");
                setBusy(true);
                try {
                  const saved = await request("customer-groups", {
                    name, description: description || "", discountRate, active: true, version: 0,
                  });
                  setCustomerGroups((current) => [saved as CustomerGroup, ...current]);
                  (document.getElementById("customer-group-name") as HTMLInputElement).value = "";
                  (document.getElementById("customer-group-description") as HTMLInputElement).value = "";
                  (document.getElementById("customer-group-discount") as HTMLInputElement).value = "0";
                  showToast(`Customer group ${name} created`);
                } catch (error) {
                  showToast((error as Error).message);
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Ico name="plus" /> {busy ? "Saving…" : "Add Group"}
            </button>
            <div className="table-wrap section-gap">
              {customerGroups.length ? (
                <table>
                  <thead><tr><th>Group</th><th>Description</th><th>Discount</th><th>Status</th></tr></thead>
                  <tbody>
                    {customerGroups.map((group) => (
                      <tr key={group.id}>
                        <td className="bold">{group.name}</td>
                        <td>{group.description || "—"}</td>
                        <td>{Number(group.discountRate).toLocaleString("en-LK", { maximumFractionDigits: 2 })}%</td>
                        <td><span className={`pill ${group.active ? "good" : "bad"}`}>{group.active ? "Active" : "Inactive"}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <div className="empty-box">No customer groups yet.</div>}
            </div>
            <div className="modal-footer"><button className="btn" onClick={() => setActiveModal(null)}>Close</button></div>
          </div>
        </div>
      )}

      {/* 13. Customer Detail Modal */}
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
              <span>Email</span>
              <strong>{viewCustomerDetails.email || "—"}</strong>
            </div>
            <div className="kv">
              <span>Customer group</span>
              <strong>{viewCustomerDetails.groupName || "General"}</strong>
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

      {/* 14. Add Staff Modal */}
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
                <label>Full Name *</label>
                <input className="input" id="staff-name-input" placeholder="Employee full name" />
              </div>
              <div className="field">
                <label>Email *</label>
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
                  const newStaff: StaffMember = {
                    id: `staff-${Date.now()}`,
                    name,
                    email,
                    role,
                    status: "Active",
                    color: "#dbeafe",
                    initial: name.slice(0, 2).toUpperCase(),
                  };
                  const updated = [...staff, newStaff];
                  setStaff(updated);
                  persistState("staff", updated);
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

      {/* 15. Manage Staff Role Modal */}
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
                  persistState("staff", next);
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

      {/* 16. Role Permissions Preview Modal */}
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

      {/* 17. Table QR Preview Modal */}
      {activeModal === "qr-preview" && (
        <div className="modal-shade" onClick={(e) => e.target === e.currentTarget && setActiveModal(null)}>
          <div className="modal">
            <div className="modal-head">
              <div>
                <h2>{selectedTable || "Table"} · QR Preview</h2>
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
              <strong>{member?.restaurantName || (slug ? slug.toUpperCase() : "Restaurant")}</strong>
              <p className="caption" style={{ marginTop: "4px" }}>
                https://{slug}.restaurantpos.texzora.cloud/menu?table={encodeURIComponent(selectedTable || "1")}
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

      {commandOpen && (
        <div className="command-shade" onClick={(event) => event.target === event.currentTarget && setCommandOpen(false)}>
          <section className="command-palette" role="dialog" aria-modal="true" aria-label="POS command palette">
            <div className="command-input-wrap">
              <Ico name="search" size={18} />
              <input
                autoFocus
                value={commandQuery}
                onChange={(event) => setCommandQuery(event.target.value)}
                placeholder="Search pages and actions…"
              />
              <kbd>ESC</kbd>
            </div>
            <div className="command-results">
              <div className="command-section-label">Pages</div>
              {routes
                .filter((item) => `${item.name} ${item.section}`.toLowerCase().includes(commandQuery.trim().toLowerCase()))
                .map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={route === item.id ? "is-active" : ""}
                    onClick={() => {
                      navigate(item.id);
                      setCommandOpen(false);
                      setCommandQuery("");
                    }}
                  >
                    <span className="command-icon"><Ico name={item.icon} size={16} /></span>
                    <span><strong>{item.name}</strong><small>{item.section}</small></span>
                    <Ico name="chevron" size={13} />
                  </button>
                ))}
              {routes.every((item) => !`${item.name} ${item.section}`.toLowerCase().includes(commandQuery.trim().toLowerCase())) && (
                <div className="command-empty">No matching POS page.</div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Hidden print layer for thermal receipt */}
      <div id="print-layer" style={{ display: "none" }} />
    </div>
  );
}
