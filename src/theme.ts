/** Prabhat look from the approved mockups: sunrise cream, maroon, hairline gold. */
export const colors = {
  bg: '#FFF7EA',
  bgDeep: '#F6E9D3',
  card: '#FFFFFF',
  cardWarm: '#FFF8EC',
  ink: '#2B1D14',
  inkSoft: '#4A3424',
  muted: '#6A5444',
  maroon: '#8E2A2A',
  maroonDeep: '#5E1A1A',
  gold: '#B08A45',
  goldSoft: '#D9BE98',
  line: '#E9D3B4',
  saffron: '#E8730C',
  amber: '#F2A900',
  glow: '#FFE9B8',
  error: '#C62828',
  ok: '#1E6B3A',
  /** Dawn background and warm card, from the v5 mockup style */
  dawn: '#F7EAD6',
  dawnDeep: '#EFDCC0',
  cream: '#FFF8EE',
  ramGreen: '#2F5E4E',
  krishnaBlue: '#263A7A',
  whatsapp: '#1F7A3E',
  amberSoft: '#FCE7C4',
};

/** Layered soft shadow used on cards (works on web, iOS and Android with the new architecture). */
export const shadow = {
  card: '0 1px 2px rgba(94,26,26,0.06), 0 8px 24px rgba(94,26,26,0.08)',
  raised: '0 2px 4px rgba(94,26,26,0.10), 0 12px 28px rgba(94,26,26,0.16)',
} as const;

export const fonts = {
  display: 'RozhaOne_400Regular',
  heading: 'Eczar_600SemiBold',
  body: 'Mukta_400Regular',
  bodyBold: 'Mukta_700Bold',
  sanskrit: 'TiroDevanagariSanskrit_400Regular',
};

export const MAX_CONTENT_WIDTH = 480;
export const radius = { card: 22, pill: 999, input: 14, button: 16 };
