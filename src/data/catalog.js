/**
 * Single source of truth for Shree Enterprises static catalog, contact profile,
 * offerings, and all 12 partner brands shown on the business card (1.jpeg, 2.jpeg).
 */

export const BUSINESS_PROFILE = Object.freeze({
  name: "Shree Enterprises",
  businessHead: "Amit Gadgil",
  role: "Business Head",
  tagline: "Deals with all type of computers, hardwares & softwares.",
  phoneDisplay: "+91 8446081010",
  phoneHref: "tel:+918446081010",
  whatsappDisplay: "+91 7875359705",
  whatsappDigits: "917875359705",
  email: "shreeenterprise1010@gmail.com",
  websiteUrl: "https://www.shreeenterpriseskop.com",
  websiteDisplay: "www.shreeenterpriseskop.com",
  address: Object.freeze({
    line: "3rd Lane, Near VIP Bag Showroom",
    locality: "Rajarampuri",
    city: "Kolhapur",
    state: "Maharashtra",
    postalCode: "416008",
    country: "IN",
    full: "3rd Lane, Near VIP Bag Showroom, Rajarampuri, Kolhapur, Maharashtra 416008",
  }),
  mapsQueryUrl:
    "https://www.google.com/maps/search/?api=1&query=3rd+Lane+Near+VIP+Bag+Showroom+Rajarampuri+Kolhapur+416008",
  mapsEmbedUrl:
    "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d27665.804801474093!2d74.2247712!3d16.7037003!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3bc1003e49a97a2b%3A0x58c9a3294bd5fd66!2sShree%20Enterprises!5e1!3m2!1sen!2sin!4v1797595013662!5m2!1sen!2sin",
});

export const OFFERINGS = Object.freeze([
  {
    id: "computers",
    title: "Computers & Laptops",
    summary:
      "Desktops, laptops, and office workstations configured for students, home users, professionals, and growing Kolhapur businesses.",
    highlights: ["Desktop PCs", "Laptops", "Business Systems"],
  },
  {
    id: "hardware",
    title: "Hardware & Peripherals",
    summary:
      "Genuine processors, storage upgrades, memory modules, displays, keyboards, mice, webcams, and desktop audio accessories.",
    highlights: ["Processors", "Monitors", "Input & Audio"],
  },
  {
    id: "networking",
    title: "Networking & Connectivity",
    summary:
      "Reliable wired and wireless networking hardware including routers, switches, and office connectivity components.",
    highlights: ["Wi-Fi Routers", "Switches", "Office LAN"],
  },
  {
    id: "software",
    title: "Authorized Software & Security",
    summary:
      "Licensed operating systems, productivity suites, and genuine endpoint antivirus protection from authorized vendors.",
    highlights: ["Microsoft Licensing", "AVG Antivirus", "Authorized Reseller"],
  },
]);

export const BRAND_CATEGORIES = Object.freeze([
  { id: "all", label: "All 12 Brands" },
  { id: "computers", label: "Computers & Laptops" },
  { id: "hardware", label: "Hardware & Peripherals" },
  { id: "networking", label: "Networking" },
  { id: "software", label: "Software & Security" },
]);

export const PARTNER_BRANDS = Object.freeze([
  {
    id: "dell",
    name: "Dell",
    badge: null,
    categories: ["computers", "hardware"],
    keywords: ["laptop", "desktop", "monitor", "workstation", "dell"],
    tagline: "Desktops, Laptops & Monitors",
  },
  {
    id: "hp",
    name: "HP",
    badge: null,
    categories: ["computers", "hardware"],
    keywords: ["laptop", "desktop", "printer", "pc", "hp"],
    tagline: "Laptops, PCs & Accessories",
  },
  {
    id: "logitech",
    name: "Logitech",
    badge: null,
    categories: ["hardware"],
    keywords: ["mouse", "keyboard", "webcam", "headset", "peripherals", "logitech"],
    tagline: "Mice, Keyboards & Webcams",
  },
  {
    id: "lenovo",
    name: "Lenovo",
    badge: null,
    categories: ["computers"],
    keywords: ["thinkpad", "ideapad", "laptop", "desktop", "lenovo"],
    tagline: "Business & Everyday Laptops",
  },
  {
    id: "microsoft",
    name: "Microsoft",
    badge: null,
    categories: ["software", "hardware"],
    keywords: ["windows", "office", "365", "license", "software", "microsoft"],
    tagline: "Windows OS & Office Suites",
  },
  {
    id: "compaq",
    name: "Compaq",
    badge: null,
    categories: ["computers", "hardware"],
    keywords: ["desktop", "laptop", "pc", "compaq"],
    tagline: "Computers & System Hardware",
  },
  {
    id: "d-link",
    name: "D-Link",
    badge: null,
    categories: ["networking"],
    keywords: ["router", "switch", "wifi", "lan", "networking", "d-link", "dlink"],
    tagline: "Routers, Switches & Wi-Fi",
  },
  {
    id: "benq",
    name: "BenQ",
    badge: null,
    categories: ["hardware"],
    keywords: ["monitor", "display", "projector", "benq"],
    tagline: "Monitors & Visual Displays",
  },
  {
    id: "creative",
    name: "Creative",
    badge: null,
    categories: ["hardware"],
    keywords: ["speaker", "audio", "sound", "headset", "creative"],
    tagline: "PC Speakers & Audio Gear",
  },
  {
    id: "intel",
    name: "Intel",
    badge: null,
    categories: ["hardware", "computers"],
    keywords: ["cpu", "processor", "core", "chip", "hardware", "intel"],
    tagline: "Core Processors & Platforms",
  },
  {
    id: "avg",
    name: "AVG",
    badge: "Authorized Reseller",
    categories: ["software"],
    keywords: ["antivirus", "security", "virus", "license", "avg", "authorized"],
    tagline: "Authorized Antivirus & Security",
  },
  {
    id: "cisco-systems",
    name: "Cisco Systems",
    badge: null,
    categories: ["networking"],
    keywords: ["switch", "router", "network", "enterprise", "cisco"],
    tagline: "Enterprise Networking Gear",
  },
]);

export const QR_MODES = Object.freeze([
  {
    id: "vcard",
    label: "Save Contact",
    title: "Scan to Save Amit Gadgil's Contact",
    caption: "Opens phone contact card (+91 8446081010, WhatsApp, Email & Rajarampuri address).",
    imgPath: "./assets/qr/qr-vcard.svg",
    alt: "QR code encoding Shree Enterprises vCard contact information for Amit Gadgil",
  },
  {
    id: "whatsapp",
    label: "WhatsApp Chat",
    title: "Scan to Message on WhatsApp",
    caption: "Starts a direct WhatsApp conversation with +91 7875359705.",
    imgPath: "./assets/qr/qr-whatsapp.svg",
    alt: "QR code opening WhatsApp chat with Shree Enterprises on +91 7875359705",
  },
  {
    id: "website",
    label: "Website URL",
    title: "Scan to Visit Official Website",
    caption: "Opens https://www.shreeenterpriseskop.com on any mobile browser.",
    imgPath: "./assets/qr/qr-website.svg",
    alt: "QR code linking to https://www.shreeenterpriseskop.com",
  },
  {
    id: "card",
    label: "Card QR",
    title: "Physical Visiting Card QR",
    caption: "Digital match of the printed QR code on the card (encodes SHREE ENTERPRISES).",
    imgPath: "./assets/qr/qr-card.svg",
    alt: "QR code matching the printed business card encoding SHREE ENTERPRISES",
  },
]);

