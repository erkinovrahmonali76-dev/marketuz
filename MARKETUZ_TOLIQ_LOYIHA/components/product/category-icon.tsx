import { Baby, Briefcase, Car, Dumbbell, Hammer, Package, Shirt, Smartphone, Sofa, Sparkles, Wheat, type LucideIcon } from 'lucide-react'

const ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  shirt: Shirt,
  sofa: Sofa,
  car: Car,
  baby: Baby,
  sparkles: Sparkles,
  dumbbell: Dumbbell,
  wheat: Wheat,
  hammer: Hammer,
  briefcase: Briefcase,
}

export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Package
  return <Icon className={className} aria-hidden="true" />
}
