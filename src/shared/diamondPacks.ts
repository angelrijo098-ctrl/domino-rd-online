export interface DiamondPack {
  id: string;
  name: string;
  diamonds: number;
  bonus: number;
  priceUsdCents: number;
  badge?: string;
  highlight?: boolean;
}

export const DIAMOND_PACKS: DiamondPack[] = [
  {
    id: 'pack_starter',
    name: 'Inicio',
    diamonds: 60,
    bonus: 0,
    priceUsdCents: 99,
  },
  {
    id: 'pack_popular',
    name: 'Popular',
    diamonds: 150,
    bonus: 15,
    priceUsdCents: 249,
    badge: 'Más vendido',
    highlight: true,
  },
  {
    id: 'pack_mesa',
    name: 'Mesa RD',
    diamonds: 400,
    bonus: 50,
    priceUsdCents: 599,
    badge: '+12% bonus',
  },
  {
    id: 'pack_campeon',
    name: 'Campeón',
    diamonds: 1000,
    bonus: 200,
    priceUsdCents: 1299,
    badge: 'Mejor valor',
  },
  {
    id: 'pack_leyenda',
    name: 'Leyenda',
    diamonds: 2500,
    bonus: 750,
    priceUsdCents: 2499,
    badge: '+30% bonus',
  },
];

export function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)} USD`;
}
