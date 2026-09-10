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
} from "lucide-react";

import type { JSX } from "react";

type NavItem = {
  url: string;
  icon: JSX.Element;
  label: string;
};

export const navLinks = [
  {
    url: "/",
    icon: <LayoutDashboard size={20}/>,
    label: "Dashboard",
  },
  {
    url: "/collections",
    icon: <Shapes size={20}/>,
    label: "Collections",
  },
  {
    url: "/categories",
    icon: <Folder size={20}/>,
    label: "Categories",
  },
  {
    url: "/products",
    icon: <Tag size={20}/>,
    label: "Products",
  },
  {
    url: "/orders",
    icon: <ShoppingBag size={20}/>,
    label: "Orders",
  },
  {
    url: "/customers",
    icon: <UsersRound size={20}/>,
    label: "Customers",
  },
  {
    url: "/wholesale",
    icon: <Package size={20}/>,
    label: "Wholesale",
  },
  {
    url: "/leads",
    icon: <UserPlus size={20}/>,
    label: "Leads",
  },
  {
    url: "/pantry-club",
    icon: <Repeat size={20}/>,
    label: "Pantry Club",
  },
  {
    url: "/settings",
    icon: <Settings size={20}/>,
    label: "Settings",
  },
  {
    url: "/settings/store",
    icon: <Store size={20}/>,
    label: "Store config",
  },
];

export const navSections: { title: string; items: NavItem[] }[] = [
  {
    title: "Organization",
    items: [navLinks[0]],
  },
  {
    title: "Catalog",
    items: [navLinks[1], navLinks[2], navLinks[3]],
  },
  {
    title: "Orders",
    items: [navLinks[4], navLinks[6]],
  },
  {
    title: "Subscriptions",
    items: [navLinks[8]],
  },
  {
    title: "People",
    items: [navLinks[5], navLinks[7]],
  },
  {
    title: "System",
    items: [navLinks[9], navLinks[10]],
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
