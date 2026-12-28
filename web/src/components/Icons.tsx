import type { CSSProperties, ReactNode } from 'react';

export interface IconProps {
  size?: number;
  className?: string;
  style?: CSSProperties;
  strokeWidth?: number;
}

function Svg({ size = 20, className, style, strokeWidth = 1.7, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={style}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const IconSearch = (p: IconProps) => (
  <Svg {...p}><circle cx="11" cy="11" r="7" /><path d="M20.5 20.5l-4.2-4.2" /></Svg>
);
export const IconHeart = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}><path d="M20.4 5.9a5.2 5.2 0 0 0-7.4 0L12 6.9l-1-1a5.2 5.2 0 0 0-7.4 7.4l1 1L12 21.7l7.4-7.4 1-1a5.2 5.2 0 0 0 0-7.4z" fill={filled ? 'currentColor' : 'none'} /></Svg>
);
export const IconBag = (p: IconProps) => (
  <Svg {...p}><path d="M6 8h12l1.2 12.2a1 1 0 0 1-1 1.1H5.8a1 1 0 0 1-1-1.1L6 8z" /><path d="M9 10V6.5a3 3 0 0 1 6 0V10" /></Svg>
);
export const IconUser = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6" /></Svg>
);
export const IconHome = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 10.5L12 3.5l8.5 7" /><path d="M5.5 9.2V20h13V9.2" /><path d="M9.8 20v-5.6h4.4V20" /></Svg>
);
export const IconGrid = (p: IconProps) => (
  <Svg {...p}><rect x="3.5" y="3.5" width="7" height="7" rx="1.4" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.4" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.4" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.4" /></Svg>
);
export const IconClock = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="8.6" /><path d="M12 7.4V12l3 1.9" /></Svg>
);
export const IconCheck = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 12.5l5 5 10-11" /></Svg>
);
export const IconCheckCircle = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M8 12.4l2.8 2.8L16.2 9.5" /></Svg>
);
export const IconBox = (p: IconProps) => (
  <Svg {...p}><path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2L12 3z" /><path d="M4.3 7.4L12 11.6l7.7-4.2" /><path d="M12 11.6V21" /></Svg>
);
export const IconLayers = (p: IconProps) => (
  <Svg {...p}><path d="M12 3.5l9 4.6-9 4.6-9-4.6 9-4.6z" /><path d="M3.5 12.2l8.5 4.3 8.5-4.3" /><path d="M3.5 16.4l8.5 4.3 8.5-4.3" /></Svg>
);
export const IconTruck = (p: IconProps) => (
  <Svg {...p}><path d="M2.8 6h11v10.5H2.8z" /><path d="M13.8 9.5h4l3 3.2v3.8h-7" /><circle cx="7" cy="17.8" r="1.9" /><circle cx="17.3" cy="17.8" r="1.9" /></Svg>
);
export const IconX = (p: IconProps) => (
  <Svg {...p}><path d="M6 6l12 12M18 6L6 18" /></Svg>
);
export const IconXCircle = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></Svg>
);
export const IconChevronDown = (p: IconProps) => (
  <Svg {...p}><path d="M5.5 9l6.5 6.5L18.5 9" /></Svg>
);
export const IconChevronLeft = (p: IconProps) => (
  <Svg {...p}><path d="M14.5 5.5L8 12l6.5 6.5" /></Svg>
);
export const IconChevronRight = (p: IconProps) => (
  <Svg {...p}><path d="M9.5 5.5L16 12l-6.5 6.5" /></Svg>
);
export const IconArrowLeft = (p: IconProps) => (
  <Svg {...p}><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></Svg>
);
export const IconArrowRight = (p: IconProps) => (
  <Svg {...p}><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></Svg>
);
export const IconPlus = (p: IconProps) => (
  <Svg {...p}><path d="M12 5v14M5 12h14" /></Svg>
);
export const IconMinus = (p: IconProps) => (
  <Svg {...p}><path d="M5 12h14" /></Svg>
);
export const IconTrash = (p: IconProps) => (
  <Svg {...p}><path d="M4.5 6.5h15" /><path d="M9.2 6.5V4.8a1 1 0 0 1 1-1h3.6a1 1 0 0 1 1 1v1.7" /><path d="M6.5 6.5l.8 13a1 1 0 0 0 1 .9h7.4a1 1 0 0 0 1-.9l.8-13" /><path d="M10 10.7v6M14 10.7v6" /></Svg>
);
export const IconEdit = (p: IconProps) => (
  <Svg {...p}><path d="M4 20h4.2L19 9.2l-4.2-4.2L4 15.8V20z" /><path d="M13.6 6.2l4.2 4.2" /></Svg>
);
export const IconEye = (p: IconProps) => (
  <Svg {...p}><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></Svg>
);
export const IconEyeOff = (p: IconProps) => (
  <Svg {...p}><path d="M4 4l16 16" /><path d="M9.8 5.9A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.7 3.5M6.2 7.7A16.4 16.4 0 0 0 2.5 12S6 18.5 12 18.5c1.2 0 2.3-.2 3.3-.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></Svg>
);
export const IconLogout = (p: IconProps) => (
  <Svg {...p}><path d="M9.5 4H5.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4" /><path d="M15.5 16.5L20 12l-4.5-4.5" /><path d="M20 12H9.5" /></Svg>
);
export const IconBell = (p: IconProps) => (
  <Svg {...p}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2z" /><path d="M10 20.5a2.2 2.2 0 0 0 4 0" /></Svg>
);
export const IconShield = (p: IconProps) => (
  <Svg {...p}><path d="M12 3l7.5 3v5.4c0 4.6-3 8.1-7.5 9.6-4.5-1.5-7.5-5-7.5-9.6V6L12 3z" /><path d="M8.8 12l2.3 2.3 4.3-4.6" /></Svg>
);
export const IconSparkles = (p: IconProps) => (
  <Svg {...p}><path d="M12 3.5l1.8 5.2 5.2 1.8-5.2 1.8L12 17.5l-1.8-5.2L5 10.5l5.2-1.8L12 3.5z" /><path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" /></Svg>
);
export const IconStar = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p}><path d="M12 3.6l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9L12 3.6z" fill={filled ? 'currentColor' : 'none'} /></Svg>
);
export const IconFilter = (p: IconProps) => (
  <Svg {...p}><path d="M4 6h16M7 12h10M10 18h4" /></Svg>
);
export const IconMapPin = (p: IconProps) => (
  <Svg {...p}><path d="M12 21s7-5.6 7-11.4A7 7 0 0 0 5 9.6C5 15.4 12 21 12 21z" /><circle cx="12" cy="9.6" r="2.6" /></Svg>
);
export const IconPhone = (p: IconProps) => (
  <Svg {...p}><path d="M5.5 3.8h3.2l1.5 4-2 1.3a11.5 11.5 0 0 0 6.7 6.7l1.3-2 4 1.5v3.2a1.6 1.6 0 0 1-1.7 1.6C10.6 19.6 4.4 13.4 3.9 5.5a1.6 1.6 0 0 1 1.6-1.7z" /></Svg>
);
export const IconMail = (p: IconProps) => (
  <Svg {...p}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3.8 7.5L12 13.2l8.2-5.7" /></Svg>
);
export const IconAlert = (p: IconProps) => (
  <Svg {...p}><path d="M12 3.8L22 20.2H2L12 3.8z" /><path d="M12 10v4.5" /><path d="M12 17.2v.2" /></Svg>
);
export const IconInfo = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5.5" /><path d="M12 7.6v.2" /></Svg>
);
export const IconLock = (p: IconProps) => (
  <Svg {...p}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></Svg>
);
export const IconStore = (p: IconProps) => (
  <Svg {...p}><path d="M4 9.5L5.3 4h13.4L20 9.5" /><path d="M4 9.5a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0" /><path d="M5.5 12.5V20h13v-7.5" /><path d="M10 20v-4.5h4V20" /></Svg>
);
export const IconChart = (p: IconProps) => (
  <Svg {...p}><path d="M4 20V4" /><path d="M4 20h16" /><path d="M8 16v-5M12.5 16V7M17 16v-7.5" /></Svg>
);
export const IconCoins = (p: IconProps) => (
  <Svg {...p}><ellipse cx="12" cy="6.2" rx="7.5" ry="3" /><path d="M4.5 6.2v5.6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6.2" /><path d="M4.5 11.8v5.6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-5.6" /></Svg>
);
export const IconSettings = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 13.5a7.7 7.7 0 0 0 0-3l1.8-1.4-2-3.4-2.2.8a7.6 7.6 0 0 0-2.6-1.5L14 2.6h-4L9.6 5a7.6 7.6 0 0 0-2.6 1.5l-2.2-.8-2 3.4 1.8 1.4a7.7 7.7 0 0 0 0 3l-1.8 1.4 2 3.4 2.2-.8a7.6 7.6 0 0 0 2.6 1.5l.4 2.4h4l.4-2.4a7.6 7.6 0 0 0 2.6-1.5l2.2.8 2-3.4-1.8-1.4z" /></Svg>
);
export const IconList = (p: IconProps) => (
  <Svg {...p}><path d="M8 6.5h12M8 12h12M8 17.5h12" /><path d="M4 6.5h.2M4 12h.2M4 17.5h.2" /></Svg>
);
export const IconReturn = (p: IconProps) => (
  <Svg {...p}><path d="M4 8.5h11a5 5 0 0 1 0 10H9" /><path d="M8 4.5l-4 4 4 4" /></Svg>
);
export const IconCreditCard = (p: IconProps) => (
  <Svg {...p}><rect x="2.8" y="5.5" width="18.4" height="13" rx="2.2" /><path d="M2.8 9.8h18.4" /><path d="M6.5 14.5h4" /></Svg>
);
export const IconCash = (p: IconProps) => (
  <Svg {...p}><rect x="2.8" y="6" width="18.4" height="12" rx="2" /><circle cx="12" cy="12" r="2.6" /><path d="M6 9.5v.2M18 14.5v.2" /></Svg>
);
export const IconTag = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 12.2V4.5a1 1 0 0 1 1-1h7.7l8.3 8.3a1.4 1.4 0 0 1 0 2l-6.7 6.7a1.4 1.4 0 0 1-2 0l-8.3-8.3z" /><circle cx="8" cy="8" r="1.3" /></Svg>
);
export const IconUpload = (p: IconProps) => (
  <Svg {...p}><path d="M12 16V4.5" /><path d="M7.5 9L12 4.5 16.5 9" /><path d="M4.5 15.5v3a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-3" /></Svg>
);
export const IconRefresh = (p: IconProps) => (
  <Svg {...p}><path d="M20 12a8 8 0 1 1-2.3-5.6" /><path d="M20 4.5V10h-5.5" /></Svg>
);
export const IconDress = (p: IconProps) => (
  <Svg {...p}><path d="M9 3.5l3 3 3-3" /><path d="M9.2 6.5L7 11.5l2 1.2-3 7.8h12l-3-7.8 2-1.2-2.2-5" /><path d="M9 12.7h6" /></Svg>
);
export const IconShoe = (p: IconProps) => (
  <Svg {...p}><path d="M3.5 16.5v-6.2l4.2 1.4 2.8 2.8c3.7-.4 6.4.4 8.5 2.6l1.5 1.6v.8H3.5v-3z" /><path d="M10.5 11.7l1.3 2.1M13.2 12.8l1.2 1.8" /></Svg>
);
export const IconBagLux = (p: IconProps) => (
  <Svg {...p}><path d="M5 9h14l1 11.5H4L5 9z" /><path d="M8.5 9V7.5a3.5 3.5 0 0 1 7 0V9" /><path d="M9.5 13.5h5" /></Svg>
);
export const IconAbaya = (p: IconProps) => (
  <Svg {...p}><path d="M8.5 3.5h7l5 17h-17l5-17z" /><path d="M12 3.5v7" /><path d="M9.8 10.5h4.4" /></Svg>
);
export const IconHanger = (p: IconProps) => (
  <Svg {...p}><path d="M12 8.5V7.2a2 2 0 1 1 2-2" /><path d="M12 8.5L3.5 15.3a1 1 0 0 0 .6 1.8h15.8a1 1 0 0 0 .6-1.8L12 8.5z" /></Svg>
);
export const IconGem = (p: IconProps) => (
  <Svg {...p}><path d="M7 4h10l4 5-9 11L3 9l4-5z" /><path d="M3 9h18M9.5 4L8 9l4 11 4-11-1.5-5" /></Svg>
);
export const IconWatch = (p: IconProps) => (
  <Svg {...p}><circle cx="12" cy="12" r="5" /><path d="M12 9.6V12l1.7 1.1" /><path d="M9.2 7.3L9.7 3h4.6l.5 4.3M9.2 16.7l.5 4.3h4.6l.5-4.3" /></Svg>
);
export const IconChat = (p: IconProps) => (
  <Svg {...p}><path d="M4 5.5h16v11H9l-5 4v-15z" /><path d="M8 10.5h8M8 13.5h5" /></Svg>
);
export const IconGift = (p: IconProps) => (
  <Svg {...p}><rect x="3.5" y="8" width="17" height="4" /><path d="M5 12v8.5h14V12" /><path d="M12 8v12.5" /><path d="M12 8C10.8 5 9.4 4 8 4a2 2 0 0 0 0 4h4zM12 8c1.2-3 2.6-4 4-4a2 2 0 0 1 0 4h-4z" /></Svg>
);
export const IconMenu = (p: IconProps) => (
  <Svg {...p}><path d="M4 7h16M4 12h16M4 17h16" /></Svg>
);

/** أيقونة تصنيف حسب الـ slug */
export function categoryIcon(slug?: string): (p: IconProps) => JSX.Element {
  switch (slug) {
    case 'dresses': return IconDress;
    case 'shoes': return IconShoe;
    case 'bags': return IconBagLux;
    case 'abayas': return IconAbaya;
    case 'sets': return IconHanger;
    case 'accessories': return IconGem;
    default: return IconSparkles;
  }
}

/** أيقونة حالة الطلب */
export function orderStatusIcon(status: string): (p: IconProps) => JSX.Element {
  switch (status) {
    case 'pending_confirmation': return IconClock;
    case 'confirmed': return IconCheckCircle;
    case 'preparing': return IconBox;
    case 'at_sorting': return IconLayers;
    case 'shipped': return IconTruck;
    case 'delivered': return IconHome;
    case 'cancelled': return IconXCircle;
    default: return IconClock;
  }
}
