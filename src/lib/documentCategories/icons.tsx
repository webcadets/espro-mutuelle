import {
  Folder, Book, Scale, Heart, Users, FileText, Shield, Coins, Archive, Clipboard,
  Briefcase, Building2, GraduationCap, Stethoscope, Landmark, Gavel, Megaphone,
  Calculator, Wallet, Handshake, type LucideIcon,
} from 'lucide-react';
import type { CategoryIconName } from './constants';

const ICON_MAP: Record<CategoryIconName, LucideIcon> = {
  Folder,
  Book,
  Scale,
  Heart,
  Users,
  FileText,
  Shield,
  Coins,
  Archive,
  Clipboard,
  Briefcase,
  Building2,
  GraduationCap,
  Stethoscope,
  Landmark,
  Gavel,
  Megaphone,
  Calculator,
  Wallet,
  Handshake,
};

export function getCategoryIcon(name: string): LucideIcon {
  return ICON_MAP[name as CategoryIconName] ?? Folder;
}

export { ICON_MAP };
