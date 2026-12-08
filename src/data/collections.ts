export type ProductCategory = 'Pour Elle' | 'Pour Lui';

export type SilhouetteType = 'Sac à main' | 'Sac ordinateur';

export interface ColorwayOption {
  id: string;
  name: string;
  swatch: string;
  filterCss: string;
  image?: string;
}

export interface InspectionPreset {
  id: 'overview' | 'embroidery' | 'detail';
  label: string;
  scale: number;
  origin: string;
}

export interface BagProduct {
  id: string;
  name: string;
  type: SilhouetteType;
  category: ProductCategory;
  priceFcfa: number;
  colorsLabel: string;
  subtitle: string;
  description: string;
  sku: string;
  image: string;
  imageFit: 'cover' | 'contain';
  imageAlt: string;
  colorways: ColorwayOption[];
  inspectionPresets: InspectionPreset[];
}

export interface UploadedPhotoEntry {
  dataUrl: string;
  signature: string;
  fileName: string;
}

export type PhotoSlotId =
  | 'hero'
  | 'maison'
  | 'founder'
  | 'damagaram'
  | 'goure'
  | 'tanout'
  | 'dungass'
  | 'sultanat';

export const BRAND_CONTACT = {
  email: 'Tallitdesign227@gmail.com',
  phoneDisplay: '+227 78 05 65 65',
  whatsappNumber: '22778056565',
  instagram: '@tallitforculture',
  location: 'Niamey, Niger',
};

export const HERO_PHOTO_URL = '/assets/tallit/hero.jpeg';
export const MAISON_PHOTO_URL =
  '/assets/aistudio/IMG_0248.JPG_-_Copie_-_Copie_-_Copie_167e6926.jpeg';
export const FOUNDER_PHOTO_URL =
  '/assets/aistudio/FBABC75E-CEE1-4E5E-8368-444827B017E1.JPG_2c3d926f.jpeg';
export const CATALOG_FLYER_URL =
  '/assets/aistudio/WhatsApp_Image_2026-12-03_at_10.19.48__2__940bcb90.jpeg';

export const CATEGORY_LIST: ProductCategory[] = [
  'Pour Elle',
  'Pour Lui',
];

export const FOUNDER_INFO = {
  name: 'Aichatou Mahaman',
  role: 'Fondatrice et Directrice Générale de Maison TALLIT',
  paragraphs: [
    "Derrière la maison se trouve l'histoire d'une jeune femme nigérienne animée depuis l'enfance par une ambition : faire rayonner le patrimoine culturel de son pays à travers la création.",
    "Cette passion trouve ses racines au Musée National du Niger, au contact du savoir-faire des artisans du cuir. En 2019, encore étudiante, elle fonde TALLIT Design — devenue aujourd'hui Maison TALLIT.",
    "Inspirée du mot tamasheq signifiant « lune », la maison porte une vision claire : faire de l'artisanat nigérien un symbole d'élégance, d'identité et de rayonnement international.",
    "Présidente fondatrice du Club Rotaract de Niamey-Baobab, elle place la transmission et le développement des initiatives locales au cœur de ses convictions. Son ambition : bâtir une maison patrimoniale de référence, capable de faire voyager l'identité nigérienne au-delà des frontières.",
  ],
};

export const FIVE_PILLARS = [
  { num: '01', title: 'Héritage', desc: 'Traduire le patrimoine en création contemporaine.' },
  { num: '02', title: 'Excellence', desc: 'La qualité est une signature, jamais une option.' },
  { num: '03', title: 'Authenticité', desc: 'Un langage esthétique ancré dans le territoire.' },
  { num: '04', title: 'Transmission', desc: 'Créer, c’est préserver un savoir-faire.' },
  { num: '05', title: 'Modernité', desc: 'Grandir sans diluer l’ADN culturel.' },
];

export const BAG_COLLECTION: BagProduct[] = [
  {
    id: 'damagaram',
    name: 'Damagaram',
    type: 'Sac à main',
    category: 'Pour Elle',
    priceFcfa: 50000,
    colorsLabel: 'Rouge Orangé, Bleu Marine, Marron Clair',
    subtitle: 'Sac à main inspiré des motifs des façades de Zinder',
    description:
      "Damagaram est le nom historique du royaume dont Zinder fut la capitale pendant plusieurs siècles. Carrefour des échanges entre le Sahel et le Sahara, le Damagaram est reconnu pour la richesse de sa culture, son artisanat raffiné et son architecture emblématique. Ce modèle rend hommage à cet héritage. Les broderies qui l'ornent s'inspirent des motifs traditionnels présents sur les façades des palais et des maisons anciennes de Zinder. Porter Damagaram, c'est porter l'élégance d'un royaume.",
    sku: 'TZ-H-01-2026',
    image: '/assets/tallit/damagaram.jpeg',
    imageFit: 'cover',
    imageAlt: 'Sac à main Damagaram en cuir brodé inspiré des façades de Zinder',
    colorways: [
      { id: 'rouge-orange', name: 'Rouge Orangé', swatch: '#D14824', filterCss: 'none' },
      { id: 'bleu-marine', name: 'Bleu Marine', swatch: '#182433', filterCss: 'saturate(0.95) contrast(1.04)' },
      { id: 'marron-clair', name: 'Marron Clair', swatch: '#9E6138', filterCss: 'sepia(0.18) brightness(0.96)' },
    ],
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Motifs brodés', scale: 1.9, origin: '32% 52%' },
      { id: 'detail', label: 'Cuir & croissant', scale: 2.2, origin: '68% 68%' },
    ],
  },
  {
    id: 'goure',
    name: 'Gouré',
    type: 'Sac à main',
    category: 'Pour Elle',
    priceFcfa: 55000,
    colorsLabel: 'Rouge Orangé, Édition Soleil, Bleu Marine, Marron Clair',
    subtitle: 'Sac croissant — portes du désert du Ténéré',
    description:
      "Connue comme l'une des portes du désert du Ténéré, Gouré évoque les caravanes, les échanges culturels et l'hospitalité des peuples du Damagaram. Ce modèle est un hommage aux femmes qui transmettent traditions, savoir-faire et histoire. Ses broderies rappellent les ornements qui embellissent le patrimoine architectural de Zinder. Gouré célèbre le voyage, la transmission et l'élégance africaine.",
    sku: 'TZ-H-01-2026',
    image: '/assets/tallit/goure.jpeg',
    imageFit: 'cover',
    imageAlt: 'Sac croissant Gouré en cuir brodé main aux portes du désert du Ténéré',
    colorways: [
      {
        id: 'rouge-orange',
        name: 'Rouge Orangé',
        swatch: '#DF5A1E',
        filterCss: 'none',
        image: '/assets/tallit/goure.jpeg',
      },
      {
        id: 'soleil-porte',
        name: 'Cognac Soleil (Porté)',
        swatch: '#D4622A',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0136_c671713a.JPEG',
      },
      {
        id: 'bleu-marine',
        name: 'Bleu Marine',
        swatch: '#1B2838',
        filterCss: 'hue-rotate(185deg) saturate(0.75) brightness(0.82)',
        image: '/assets/tallit/goure.jpeg',
      },
      {
        id: 'marron-clair',
        name: 'Marron Clair',
        swatch: '#A66334',
        filterCss: 'sepia(0.28) brightness(0.9)',
        image: '/assets/tallit/goure.jpeg',
      },
    ],
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Rosace brodée', scale: 2.0, origin: '35% 78%' },
      { id: 'detail', label: 'Croissant & grain', scale: 2.1, origin: '52% 62%' },
    ],
  },
  {
    id: 'tanout',
    name: 'Tanout',
    type: 'Sac à main',
    category: 'Pour Elle',
    priceFcfa: 45000,
    colorsLabel: 'Bleu Marine, Rouge Orangé, Marron Clair',
    subtitle: 'Aux portes du désert — cuir noir & terracotta brodé',
    description:
      "Aux portes du désert, Tanout est une terre de rencontres, de résilience et de traditions. Depuis toujours, elle relie les peuples du Sahel aux grandes routes caravanières. Ce modèle incarne cette force discrète et cette élégance intemporelle. Chaque broderie célèbre un patrimoine architectural qui continue d'inspirer les artisans d'aujourd'hui. Tanout symbolise la liberté de voyager tout en restant fidèle à ses racines.",
    sku: 'TZ-H-01-2026',
    image: '/assets/aistudio/IMG_0266.JPG_2d941214.jpeg',
    imageFit: 'cover',
    imageAlt: 'Sac à main Tanout en cuir brodé dans une alcôve en terre ocre',
    colorways: [
      {
        id: 'bleu-marine',
        name: 'Bleu Marine',
        swatch: '#15202B',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0266.JPG_2d941214.jpeg',
      },
      {
        id: 'rouge-orange',
        name: 'Rouge Orangé',
        swatch: '#C94820',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0268.JPG_ba8dbbb2.jpeg',
      },
      {
        id: 'marron-clair',
        name: 'Marron Clair',
        swatch: '#985B32',
        filterCss: 'sepia(0.22) brightness(0.95)',
        image: '/assets/aistudio/IMG_0268.JPG_ba8dbbb2.jpeg',
      },
    ],
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Triple broderie', scale: 1.95, origin: '52% 45%' },
      { id: 'detail', label: 'Emblème croissant', scale: 2.25, origin: '60% 66%' },
    ],
  },
  {
    id: 'dungass',
    name: 'Dungass',
    type: 'Sac ordinateur',
    category: 'Pour Lui',
    priceFcfa: 60000,
    colorsLabel: 'Marron Foncé, Bordeaux, Marron Clair, Cognac',
    subtitle: 'Mouvement, ambition et savoir-faire local',
    description:
      "Dungass est un territoire reconnu pour son dynamisme, son ouverture et sa contribution au développement de la région de Zinder. Ce modèle traduit cette énergie à travers des lignes sobres et des broderies inspirées des motifs traditionnels du Damagaram, réinterprétés dans un style contemporain. Dungass représente le mouvement, l'ambition et le savoir-faire local.",
    sku: 'TZ-H-01-2026',
    image: '/assets/tallit/dungass.jpeg',
    imageFit: 'contain',
    imageAlt: 'Sac ordinateur Dungass en cuir patiné bordeaux brodé main',
    colorways: [
      {
        id: 'marron-fonce',
        name: 'Marron Foncé',
        swatch: '#6D241C',
        filterCss: 'none',
        image: '/assets/tallit/dungass.jpeg',
      },
      {
        id: 'bordeaux-portail',
        name: 'Bordeaux (Porté)',
        swatch: '#7D2820',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0240.JPG_-_Copie_4c60a530.jpeg',
      },
      {
        id: 'marron-clair',
        name: 'Marron Clair (Arche)',
        swatch: '#9E5A36',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0243.JPG_-_Copie_5e39426b.jpeg',
      },
      {
        id: 'cognac-bureau',
        name: 'Cognac (Bureau)',
        swatch: '#5C221A',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0233.JPG_-_Copie_2ff9a944.jpeg',
      },
      {
        id: 'bordeaux-patine',
        name: 'Patine (Galerie)',
        swatch: '#833326',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0249.JPG_06bfa0d3.jpeg',
      },
    ],
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Zoom sur le sac', scale: 1.95, origin: '62% 84%' },
      { id: 'detail', label: 'Broderie & cuir', scale: 2.6, origin: '63% 80%' },
    ],
  },
  {
    id: 'sultanat',
    name: 'Sultanat',
    type: 'Sac ordinateur',
    category: 'Pour Lui',
    priceFcfa: 60000,
    colorsLabel: 'Marron Foncé, Acajou, Marron Clair',
    subtitle: 'Prestige du Sultanat du Damagaram',
    description:
      "Depuis plusieurs siècles, le Sultanat du Damagaram incarne l'autorité, la sagesse et la préservation des traditions de Zinder. Son palais demeure aujourd'hui un symbole majeur du patrimoine nigérien. Inspiré des décors architecturaux qui ornent ce patrimoine, ce modèle associe tradition et modernité. Sultanat est conçu pour les leaders qui avancent avec fierté et héritage.",
    sku: 'TZ-H-01-2026',
    image: '/assets/tallit/sultanat.jpeg',
    imageFit: 'cover',
    imageAlt: 'Sac ordinateur Sultanat inspiré des décors du palais du Damagaram',
    colorways: [
      {
        id: 'marron-fonce',
        name: 'Marron Foncé',
        swatch: '#7A231B',
        filterCss: 'none',
        image: '/assets/tallit/sultanat.jpeg',
      },
      {
        id: 'rosace-atelier',
        name: 'Acajou (Rosace)',
        swatch: '#8D3222',
        filterCss: 'none',
        image: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_10.19.47__2__948d025c.jpeg',
      },
      {
        id: 'tranche-bouclerie',
        name: 'Détail Bouclerie',
        swatch: '#6B241A',
        filterCss: 'none',
        image: '/assets/aistudio/WhatsApp_Image_2026-12-03_at_10.19.48_67449880.jpeg',
      },
      {
        id: 'edition-porte',
        name: 'Acajou (Porté)',
        swatch: '#8A3824',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0253.JPG_29ed80bb.jpeg',
      },
      {
        id: 'marron-clair',
        name: 'Marron Clair',
        swatch: '#A25B35',
        filterCss: 'none',
        image: '/assets/aistudio/IMG_0261.JPG_220452ea.jpeg',
      },
    ],
    inspectionPresets: [
      { id: 'overview', label: "Vue d'ensemble", scale: 1, origin: '50% 50%' },
      { id: 'embroidery', label: 'Zoom sur le sac', scale: 2.0, origin: '58% 72%' },
      { id: 'detail', label: 'Rosace Damagaram', scale: 2.65, origin: '56% 68%' },
    ],
  },
];

export function formatFcfa(amount: number): string {
  return `${new Intl.NumberFormat('fr-FR').format(amount)} FCFA`;
}

export function buildWhatsappOrderUrl(message: string): string {
  return `https://wa.me/${BRAND_CONTACT.whatsappNumber}?text=${encodeURIComponent(message)}`;
}
