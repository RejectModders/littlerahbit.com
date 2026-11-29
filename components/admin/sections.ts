import {
  BookHeart,
  Gift,
  Heart,
  House,
  Images,
  MessageCircle,
  NotebookPen,
  PawPrint,
  Settings,
  Sparkles,
} from "lucide-react";

// Every part of the admin. Ten entries, so the phone menu comes out even.
export const ADMIN_SECTIONS = {
  home: { href: "/admin", label: "home", icon: House },
  photos: { href: "/admin/photos", label: "photos", icon: Images },
  diary: { href: "/admin/diary", label: "diary", icon: NotebookPen },
  people: {
    href: "/admin/profiles/people",
    label: "friends & boyfriend",
    icon: Heart,
  },
  pets: { href: "/admin/profiles/pets", label: "pets", icon: PawPrint },
  wishlist: { href: "/admin/wishlist", label: "wishlist", icon: Gift },
  about: { href: "/admin/about", label: "about me", icon: Sparkles },
  socials: { href: "/admin/socials", label: "socials", icon: MessageCircle },
  pages: { href: "/admin/sections", label: "pages", icon: BookHeart },
  settings: { href: "/admin/settings", label: "settings", icon: Settings },
};
