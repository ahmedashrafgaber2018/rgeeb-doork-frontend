import {
  Building2,
  Car,
  GraduationCap,
  Headset,
  Hospital,
  Landmark,
  LayoutGrid,
  Scissors,
  Stethoscope,
  Ticket,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react";

export const TEMPLATE_ICONS: Record<string, LucideIcon> = {
  restaurant: UtensilsCrossed,
  clinic: Stethoscope,
  hospital: Hospital,
  telecom: Headset,
  customer_service: Headset,
  bank: Landmark,
  government: Building2,
  salon: Scissors,
  auto: Car,
  university: GraduationCap,
  event: Ticket,
  generic: LayoutGrid,
  other: LayoutGrid,
};

export function getTemplateIcon(key: string | null | undefined): LucideIcon {
  if (!key) return LayoutGrid;
  return TEMPLATE_ICONS[key.toLowerCase()] ?? LayoutGrid;
}
