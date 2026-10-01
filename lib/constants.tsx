import {
  LayoutDashboard,
  Shapes,
  ShoppingBag,
  Tag,
  UsersRound,
  Package,
  Folder,
  UserPlus,
  Settings,
  Store,
  Repeat,
  ShieldCheck,
  BarChart3,
  Megaphone,
} from "lucide-react";

import type { JSX } from "react";

type NavItem = {
  url: string;
  icon: JSX.Element;
  label: string;
};

const dashboardLink: NavItem = { url: "/", icon: <LayoutDashboard size={20} />, label: "Dashboard" };
const analyticsLink: NavItem = { url: "/analytics", icon: <BarChart3 size={20} />, label: "Analytics" };
const collectionsLink: NavItem = { url: "/collections", icon: <Shapes size={20} />, label: "Collections" };
const categoriesLink: NavItem = { url: "/categories", icon: <Folder size={20} />, label: "Categories" };
const productsLink: NavItem = { url: "/products", icon: <Tag size={20} />, label: "Products" };
const ordersLink: NavItem = { url: "/orders", icon: <ShoppingBag size={20} />, label: "Orders" };
const customersLink: NavItem = { url: "/customers", icon: <UsersRound size={20} />, label: "Customers" };
const wholesaleLink: NavItem = { url: "/wholesale", icon: <Package size={20} />, label: "Wholesale" };
const campaignsLink: NavItem = { url: "/campaigns", icon: <Megaphone size={20} />, label: "Campaigns" };
const leadsLink: NavItem = { url: "/leads", icon: <UserPlus size={20} />, label: "Leads" };
const pantryClubLink: NavItem = { url: "/pantry-club", icon: <Repeat size={20} />, label: "Pantry Club" };
const settingsLink: NavItem = { url: "/settings", icon: <Settings size={20} />, label: "Settings" };
const storeConfigLink: NavItem = { url: "/settings/store", icon: <Store size={20} />, label: "Store config" };

/** Flat list, kept for any code that still wants every link regardless of
 * section (e.g. a future command palette / search-all-pages feature). */
export const navLinks: NavItem[] = [
  dashboardLink,
  analyticsLink,
  collectionsLink,
  categoriesLink,
  productsLink,
  ordersLink,
  customersLink,
  wholesaleLink,
  campaignsLink,
  leadsLink,
  pantryClubLink,
  settingsLink,
  storeConfigLink,
];

export const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "Organization",
    items: [dashboardLink, analyticsLink],
  },
  {
    title: "Catalog",
    items: [collectionsLink, categoriesLink, productsLink],
  },
  {
    title: "Orders",
    items: [ordersLink, wholesaleLink],
  },
  {
    title: "Marketing",
    items: [campaignsLink],
  },
  {
    title: "Subscriptions",
    items: [pantryClubLink],
  },
  {
    title: "People",
    items: [customersLink, leadsLink],
  },
  {
    title: "System",
    items: [settingsLink, storeConfigLink],
  },
];

/** Only rendered for superadmin sessions (tid === "*"); see NavPanel. */
export const superadminNavSection: { title: string; items: NavItem[] } = {
  title: "Platform",
  items: [
    {
      url: "/super-admin",
      icon: <ShieldCheck size={20} />,
      label: "Super Admin",
    },
  ],
};
