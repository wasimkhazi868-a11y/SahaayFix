export type VerticalId = 'home' | 'agriculture' | 'construction' | 'vehicles';

export type PageId =
  | 'home'
  | 'home-services'
  | 'agriculture'
  | 'construction'
  | 'vehicles'
  | 'category'
  | 'search'
  | 'orders'
  | 'profile'
  | 'provider'
  | 'partner'
  | 'admin'
  | 'reviews'
  | 'call-logs'
  | 'support'
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'login';

export interface CategoryMeta {
  slug: string;
  vertical: VerticalId;
  verticalPage: 'home-services' | 'agriculture' | 'construction' | 'vehicles';
  verticalLabel: string;
  title: string;
  shortTitle: string;
  icon: string;
  subtitle: string;
  photo: string;
  priceUnit: string;
  basePrice: number;
  priceStep: number;
  keywords: string[];
  serviceTemplates: Array<[string, number]>;
}

export interface VerticalMeta {
  id: VerticalId;
  pageId: 'home-services' | 'agriculture' | 'construction' | 'vehicles';
  label: string;
  eyebrow: string;
  heading: string;
  description: string;
  searchPlaceholder: string;
  priceOptions: Array<{ value: string; label: string; max: number }>;
  avatarBg: string;
  avatarFg: string;
}

export const VERTICAL_META: Record<VerticalId, VerticalMeta> = {
  home: {
    id: 'home',
    pageId: 'home-services',
    label: 'Home Services',
    eyebrow: 'Home services · Local professionals',
    heading: 'Get your home tasks done.',
    description: 'Find local professionals for repairs, maintenance and cleaning.',
    searchPlaceholder: 'Search home services or providers...',
    priceOptions: [
      { value: 'all', label: 'Any price', max: Infinity },
      { value: '300', label: 'Up to ₹300', max: 300 },
      { value: '500', label: 'Up to ₹500', max: 500 },
      { value: '1000', label: 'Up to ₹1,000', max: 1000 },
      { value: '2000', label: 'Up to ₹2,000', max: 2000 },
    ],
    avatarBg: '#eaf2ff',
    avatarFg: '#2864e8',
  },
  agriculture: {
    id: 'agriculture',
    pageId: 'agriculture',
    label: 'Agriculture',
    eyebrow: 'Agriculture equipment rentals',
    heading: 'Power your farm.',
    description: 'Rent the machinery you need, when you need it.',
    searchPlaceholder: 'Search farm equipment or providers...',
    priceOptions: [
      { value: 'all', label: 'Any price', max: Infinity },
      { value: '500', label: 'Up to ₹500', max: 500 },
      { value: '1000', label: 'Up to ₹1,000', max: 1000 },
      { value: '1800', label: 'Up to ₹1,800', max: 1800 },
      { value: '3000', label: 'Up to ₹3,000', max: 3000 },
    ],
    avatarBg: '#eaf5e9',
    avatarFg: '#056608',
  },
  construction: {
    id: 'construction',
    pageId: 'construction',
    label: 'Construction',
    eyebrow: 'Construction equipment rentals',
    heading: 'Build bigger. Build better.',
    description: 'Find heavy machinery and construction tools for your project.',
    searchPlaceholder: 'Search construction equipment or providers...',
    priceOptions: [
      { value: 'all', label: 'Any price', max: Infinity },
      { value: '1000', label: 'Up to ₹1,000', max: 1000 },
      { value: '2000', label: 'Up to ₹2,000', max: 2000 },
      { value: '3500', label: 'Up to ₹3,500', max: 3500 },
      { value: '6000', label: 'Up to ₹6,000', max: 6000 },
    ],
    avatarBg: '#fffde6',
    avatarFg: '#5a5a00',
  },
  vehicles: {
    id: 'vehicles',
    pageId: 'vehicles',
    label: 'Vehicles & Drivers',
    eyebrow: 'Vehicles & driver services',
    heading: 'Go places, your way.',
    description: 'Browse local vehicle rentals and driver services.',
    searchPlaceholder: 'Search vehicles, drivers or providers...',
    priceOptions: [
      { value: 'all', label: 'Any price', max: Infinity },
      { value: '500', label: 'Up to ₹500', max: 500 },
      { value: '1200', label: 'Up to ₹1,200', max: 1200 },
      { value: '2500', label: 'Up to ₹2,500', max: 2500 },
      { value: '5000', label: 'Up to ₹5,000', max: 5000 },
    ],
    avatarBg: '#eeeaff',
    avatarFg: '#5b43bd',
  },
};

export const GLOBAL_PRICE_OPTIONS = [
  { value: 'all', label: 'Any price', max: Infinity },
  { value: '300', label: 'Up to ₹300', max: 300 },
  { value: '500', label: 'Up to ₹500', max: 500 },
  { value: '1000', label: 'Up to ₹1,000', max: 1000 },
  { value: '2000', label: 'Up to ₹2,000', max: 2000 },
  { value: '3500', label: 'Up to ₹3,500', max: 3500 },
  { value: '6000', label: 'Up to ₹6,000', max: 6000 },
];

export const ALL_CATEGORIES: CategoryMeta[] = [
  // Home Services (8)
  {
    slug: 'electrician',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Electrician',
    shortTitle: 'Electrician',
    icon: '⚡',
    subtitle: 'Electrical repairs & wiring',
    photo: 'https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/visit',
    basePrice: 150,
    priceStep: 75,
    keywords: ['electrician', 'wiring', 'switch', 'socket', 'fan', 'inverter', 'mcb', 'light', 'electrical'],
    serviceTemplates: [
      ['Switch / Socket Repair', 150],
      ['Fan Installation', 250],
      ['MCB & Fuse Troubleshooting', 300],
      ['Inverter Wiring Check', 450],
      ['House Wiring (Inspection)', 200],
    ],
  },
  {
    slug: 'plumber',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Plumber',
    shortTitle: 'Plumber',
    icon: '🔧',
    subtitle: 'Pipe, tap & bathroom work',
    photo: 'https://images.unsplash.com/photo-1607472586893-edb57bdc0e39?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/visit',
    basePrice: 180,
    priceStep: 80,
    keywords: ['plumber', 'plumbing', 'leak', 'pipe', 'tap', 'bathroom', 'sink', 'drain', 'motor', 'tank'],
    serviceTemplates: [
      ['Tap / Mixer Repair', 180],
      ['Pipe Leakage Fix', 300],
      ['Blocked Drain Clearing', 350],
      ['Water Tank Cleaning & Check', 500],
      ['Bathroom Fitting Install', 450],
    ],
  },
  {
    slug: 'carpenter',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Carpenter',
    shortTitle: 'Carpenter',
    icon: '🪚',
    subtitle: 'Furniture & woodwork',
    photo: 'https://images.unsplash.com/photo-1620626011761-996317b8d101?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/visit',
    basePrice: 250,
    priceStep: 100,
    keywords: ['carpenter', 'wood', 'furniture', 'door', 'lock', 'cabinet', 'bed', 'cupboard', 'hinge'],
    serviceTemplates: [
      ['Door Lock & Hinge Fix', 250],
      ['Furniture Assembly', 450],
      ['Cupboard Repair', 400],
      ['Window Frame Repair', 500],
      ['Custom Shelf Installation', 600],
    ],
  },
  {
    slug: 'painter',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Painter',
    shortTitle: 'Painter',
    icon: '🎨',
    subtitle: 'Wall painting & polishing',
    photo: 'https://images.unsplash.com/photo-1562259949-e8e7689d7828?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/visit',
    basePrice: 400,
    priceStep: 150,
    keywords: ['painter', 'painting', 'wall', 'putty', 'primer', 'interior', 'exterior', 'polish', 'waterproofing'],
    serviceTemplates: [
      ['Wall Patch & Touch-up', 400],
      ['Room Repaint Estimate', 450],
      ['Wood & Door Polishing', 650],
      ['Exterior Waterproof Coat', 900],
      ['Texture Accent Wall', 1200],
    ],
  },
  {
    slug: 'ac-repair',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'AC Repair',
    shortTitle: 'AC Repair',
    icon: '❄️',
    subtitle: 'AC service & installation',
    photo: '/assets/sahaayfix/photo_10_b8d241105d.jpg',
    priceUnit: '/service',
    basePrice: 399,
    priceStep: 150,
    keywords: ['ac', 'air conditioner', 'cooling', 'gas refill', 'split ac', 'window ac', 'hvac', 'installation'],
    serviceTemplates: [
      ['AC Foam-Jet Service', 499],
      ['AC Inspection & Diagnosis', 299],
      ['Gas Refill (Checking + Top-up)', 1499],
      ['Split AC Installation', 1299],
      ['AC Uninstallation', 599],
    ],
  },
  {
    slug: 'appliance-repair',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Appliance Repair',
    shortTitle: 'Appliance Repair',
    icon: '🧺',
    subtitle: 'Washing machine & more',
    photo: 'https://images.unsplash.com/photo-1581092921461-eab62e97a780?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/visit',
    basePrice: 249,
    priceStep: 90,
    keywords: ['appliance', 'washing machine', 'fridge', 'refrigerator', 'microwave', 'geyser', 'ro', 'water purifier', 'tv'],
    serviceTemplates: [
      ['Washing Machine Check & Repair', 299],
      ['Refrigerator Cooling Fix', 349],
      ['Microwave Repair', 299],
      ['Geyser Service', 249],
      ['RO Purifier Filter Service', 399],
    ],
  },
  {
    slug: 'cleaning',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Cleaning',
    shortTitle: 'Cleaning',
    icon: '🧹',
    subtitle: 'Deep cleaning & housekeeping',
    photo: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/session',
    basePrice: 499,
    priceStep: 250,
    keywords: ['cleaning', 'deep clean', 'housekeeping', 'sofa', 'bathroom cleaning', 'kitchen', 'floor', 'sanitizing'],
    serviceTemplates: [
      ['Bathroom Deep Cleaning', 499],
      ['Kitchen Degreasing Clean', 799],
      ['Sofa Shampoo Cleaning', 699],
      ['1 BHK Full Home Cleaning', 1499],
      ['Office Cleaning', 1200],
    ],
  },
  {
    slug: 'pest-control',
    vertical: 'home',
    verticalPage: 'home-services',
    verticalLabel: 'Home Services',
    title: 'Pest Control',
    shortTitle: 'Pest Control',
    icon: '🛡️',
    subtitle: 'Home pest management',
    photo: 'https://images.unsplash.com/photo-1589923188900-85dae523342b?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/session',
    basePrice: 599,
    priceStep: 220,
    keywords: ['pest', 'cockroach', 'termite', 'ant', 'mosquito', 'bed bug', 'rodent', 'fumigation'],
    serviceTemplates: [
      ['General Pest Control (1 BHK)', 599],
      ['Cockroach & Ant Gel Treatment', 699],
      ['Termite Inspection & Barrier', 1499],
      ['Bed Bug Treatment', 1199],
      ['Mosquito Fogging', 899],
    ],
  },

  // Agriculture Equipment Rentals (8)
  {
    slug: 'tractor',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Tractors',
    shortTitle: 'Tractor',
    icon: '🚜',
    subtitle: 'Farm tractors with/without driver',
    photo: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
    priceUnit: '/hr',
    basePrice: 700,
    priceStep: 150,
    keywords: ['tractor', 'farm', 'ploughing', 'trolley', '4wd', 'agriculture', 'mahindra', 'john deere'],
    serviceTemplates: [
      ['45 HP Tractor (with driver)', 700],
      ['55 HP Tractor (with driver)', 900],
      ['Tractor + Trolley Hauling', 850],
      ['Full-Day Farm Charter', 4200],
    ],
  },
  {
    slug: 'rotavator',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Rotavators',
    shortTitle: 'Rotavator',
    icon: '⚙️',
    subtitle: 'Soil preparation equipment',
    photo: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 800,
    priceStep: 180,
    keywords: ['rotavator', 'tillage', 'soil', 'rotary tiller', 'bed preparation', 'farm'],
    serviceTemplates: [
      ['6 ft Rotavator + Tractor', 800],
      ['7 ft Heavy Rotavator', 1000],
      ['Per-Acre Tillage Package', 1400],
      ['Wet-Field Puddling', 1100],
    ],
  },
  {
    slug: 'harvester',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Harvesters',
    shortTitle: 'Harvester',
    icon: '🌾',
    subtitle: 'Crop harvesting machinery',
    photo: 'https://images.unsplash.com/photo-1530267981375-f0de937f5f13?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/acre',
    basePrice: 1800,
    priceStep: 350,
    keywords: ['harvester', 'combine', 'crop', 'paddy', 'wheat', 'sugarcane', 'harvesting', 'jowar'],
    serviceTemplates: [
      ['Combine Harvester (Paddy / Wheat)', 1900],
      ['Mini Harvester (Small Plot)', 1600],
      ['Maize / Jowar Harvesting', 2100],
      ['Multi-Crop Harvest Support', 2400],
    ],
  },
  {
    slug: 'seed-drill',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Seed Drills',
    shortTitle: 'Seed Drill',
    icon: '🌱',
    subtitle: 'Seed planting equipment',
    photo: '/assets/sahaayfix/photo_11_ae265e2879.jpg',
    priceUnit: '/acre',
    basePrice: 600,
    priceStep: 150,
    keywords: ['seed drill', 'seeding', 'planting', 'sowing', 'fertilizer drill', 'planter'],
    serviceTemplates: [
      ['9-Tyne Seed Drill', 600],
      ['11-Tyne Seed-cum-Fertilizer Drill', 750],
      ['Multi-Crop Precision Planter', 950],
      ['Tractor + Seed Drill Combo', 1100],
    ],
  },
  {
    slug: 'sprayer',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Sprayers',
    shortTitle: 'Sprayer',
    icon: '💦',
    subtitle: 'Crop spraying equipment',
    photo: 'https://images.unsplash.com/photo-1499529112087-3cb3b73cec95?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/day',
    basePrice: 350,
    priceStep: 150,
    keywords: ['sprayer', 'pesticide', 'boom sprayer', 'knapsack', 'drone sprayer', 'crop spray'],
    serviceTemplates: [
      ['Battery Knapsack Sprayer (Day)', 350],
      ['Power Sprayer + Tank', 650],
      ['Tractor Boom Sprayer', 1200],
      ['Orchard Mist Sprayer', 1400],
    ],
  },
  {
    slug: 'cultivator',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Cultivators',
    shortTitle: 'Cultivator',
    icon: '🚜',
    subtitle: 'Field cultivation tools',
    photo: '/assets/sahaayfix/photo_3_37807875d8.jpg',
    priceUnit: '/hr',
    basePrice: 650,
    priceStep: 140,
    keywords: ['cultivator', 'tine', 'weeding', 'furrow', 'field prep', 'inter-row'],
    serviceTemplates: [
      ['9-Tyne Cultivator + Tractor', 650],
      ['11-Tyne Heavy Cultivator', 800],
      ['Inter-row Weeding Pass', 700],
      ['Per-Acre Cultivation', 1100],
    ],
  },
  {
    slug: 'thresher',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Threshers',
    shortTitle: 'Thresher',
    icon: '🌽',
    subtitle: 'Grain separation machines',
    photo: 'https://images.unsplash.com/photo-1500382017468-9049fed747ef?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 750,
    priceStep: 180,
    keywords: ['thresher', 'grain', 'wheat', 'maize', 'soybean', 'groundnut', 'separation'],
    serviceTemplates: [
      ['Multi-Crop Thresher', 800],
      ['Maize Sheller / Thresher', 750],
      ['Wheat & Pulse Thresher', 900],
      ['High-Capacity Thresher (with helper)', 1200],
    ],
  },
  {
    slug: 'water-pump',
    vertical: 'agriculture',
    verticalPage: 'agriculture',
    verticalLabel: 'Agriculture',
    title: 'Water Pumps',
    shortTitle: 'Water Pump',
    icon: '🚰',
    subtitle: 'Irrigation equipment',
    photo: '/assets/sahaayfix/photo_7_3f855bb48b.jpg',
    priceUnit: '/day',
    basePrice: 300,
    priceStep: 120,
    keywords: ['water pump', 'irrigation', 'diesel pump', 'submersible', 'dewatering', 'hose', 'motor'],
    serviceTemplates: [
      ['Diesel Water Pump (5 HP)', 350],
      ['Electric Irrigation Pump', 300],
      ['High-Head Pump + Pipe Set', 550],
      ['Emergency Field Dewatering', 650],
    ],
  },

  // Construction Equipment Rentals (8)
  {
    slug: 'jcb',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'JCB Machines',
    shortTitle: 'JCB',
    icon: '🚜',
    subtitle: 'Backhoe loader rentals',
    photo: 'https://images.unsplash.com/photo-1580901368919-7738efb0f87e?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 950,
    priceStep: 200,
    keywords: ['jcb', 'backhoe', 'digging', 'trench', 'loading', 'earthwork', '3dx'],
    serviceTemplates: [
      ['JCB 3DX (with operator)', 1000],
      ['Trench Digging', 1100],
      ['Site Leveling & Loading', 1050],
      ['Full-Day JCB Shift (8 hrs)', 7200],
    ],
  },
  {
    slug: 'excavator',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Excavators',
    shortTitle: 'Excavator',
    icon: '🏗️',
    subtitle: 'Earthmoving machinery',
    photo: '/assets/sahaayfix/photo_12_2b4d7c5f2f.jpg',
    priceUnit: '/hr',
    basePrice: 1600,
    priceStep: 400,
    keywords: ['excavator', 'hitachi', 'poclain', 'earthmoving', 'foundation', 'rock breaker', 'demolition'],
    serviceTemplates: [
      ['Mini Excavator (with operator)', 1600],
      ['20-Ton Excavator (Standard)', 2200],
      ['Rock Breaker Attachment', 2800],
      ['Foundation Excavation', 2400],
    ],
  },
  {
    slug: 'crane',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Cranes',
    shortTitle: 'Crane',
    icon: '🏗️',
    subtitle: 'Lifting & material handling',
    photo: 'https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 1400,
    priceStep: 450,
    keywords: ['crane', 'hydra', 'lifting', 'hoist', 'mobile crane', 'material handling', 'steel'],
    serviceTemplates: [
      ['12-Ton Hydra Crane', 1400],
      ['15-Ton Mobile Crane', 1900],
      ['Heavy Machinery Unloading', 2500],
      ['Half-Day Lifting Contract', 5500],
    ],
  },
  {
    slug: 'bulldozer',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Bulldozers',
    shortTitle: 'Bulldozer',
    icon: '🚧',
    subtitle: 'Land clearing & levelling',
    photo: 'https://images.unsplash.com/photo-1504307651254-35680f356dfd?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 2000,
    priceStep: 500,
    keywords: ['bulldozer', 'dozer', 'land clearing', 'levelling', 'grading', 'earth'],
    serviceTemplates: [
      ['Site Clearing & Grubbing', 2000],
      ['Plot Grading & Levelling', 2200],
      ['Heavy Earth Pushing', 2600],
      ['Full-Day Dozer Rental', 15000],
    ],
  },
  {
    slug: 'concrete-mixer',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Concrete Mixers',
    shortTitle: 'Concrete Mixer',
    icon: '🛠️',
    subtitle: 'Concrete mixing equipment',
    photo: 'https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/day',
    basePrice: 650,
    priceStep: 200,
    keywords: ['concrete mixer', 'cement', 'mixer machine', 'slab', 'drum', 'mortar', 'hopper'],
    serviceTemplates: [
      ['1-Bag Diesel Drum Mixer', 650],
      ['Hopper Concrete Mixer', 950],
      ['Mixer + Lift Hoist', 1400],
      ['Weekly Slab Rental', 3800],
    ],
  },
  {
    slug: 'tipper',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Dumpers & Tippers',
    shortTitle: 'Tipper',
    icon: '🚚',
    subtitle: 'Material transportation',
    photo: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/trip',
    basePrice: 1200,
    priceStep: 400,
    keywords: ['tipper', 'dumper', 'sand', 'gravel', 'debris', 'soil', 'aggregate', 'hyva'],
    serviceTemplates: [
      ['6-Wheeler Tipper (Local Trip)', 1200],
      ['10-Wheeler Dumper (Bulk)', 2200],
      ['Debris & Soil Removal', 1400],
      ['Sand / Gravel Delivery', 1800],
    ],
  },
  {
    slug: 'road-roller',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Road Rollers',
    shortTitle: 'Road Roller',
    icon: '🚜',
    subtitle: 'Compaction machinery',
    photo: 'https://images.unsplash.com/photo-1504917595217-d4dc5ebe6122?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/hr',
    basePrice: 1300,
    priceStep: 350,
    keywords: ['road roller', 'compactor', 'vibratory', 'soil compaction', 'asphalt', 'paving'],
    serviceTemplates: [
      ['Tandem Vibratory Roller', 1300],
      ['10-Ton Soil Compactor', 1700],
      ['Driveway & Plot Compaction', 1500],
      ['Full-Day Roller Hire', 9500],
    ],
  },
  {
    slug: 'scaffolding',
    vertical: 'construction',
    verticalPage: 'construction',
    verticalLabel: 'Construction',
    title: 'Scaffolding',
    shortTitle: 'Scaffolding',
    icon: '🧱',
    subtitle: 'Site access & support',
    photo: '/assets/sahaayfix/photo_4_57ff8bcc2d.jpg',
    priceUnit: '/day',
    basePrice: 500,
    priceStep: 250,
    keywords: ['scaffolding', 'cuplock', 'shuttering', 'props', 'centering', 'platform', 'ladder'],
    serviceTemplates: [
      ['Standard Steel Frames (Set)', 500],
      ['Mobile Tower Scaffold', 850],
      ['Cuplock Shuttering Set', 1200],
      ['Delivery & Assembly Add-on', 700],
    ],
  },

  // Vehicles & Drivers (6)
  {
    slug: 'car',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Cars',
    shortTitle: 'Car',
    icon: '🚗',
    subtitle: 'Self-drive or with driver',
    photo: '/assets/sahaayfix/photo_1_f303e84b55.jpg',
    priceUnit: '/day',
    basePrice: 1400,
    priceStep: 450,
    keywords: ['car', 'sedan', 'hatchback', 'suv', 'cab', 'taxi', 'self drive', 'airport'],
    serviceTemplates: [
      ['Hatchback (Self-Drive)', 1400],
      ['Sedan (with driver)', 1900],
      ['7-Seater SUV', 2600],
      ['Outstation Round Trip', 2800],
    ],
  },
  {
    slug: 'bike',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Bikes',
    shortTitle: 'Bike',
    icon: '🏍️',
    subtitle: 'Two-wheeler rentals',
    photo: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/day',
    basePrice: 300,
    priceStep: 120,
    keywords: ['bike', 'scooter', 'two wheeler', 'activa', 'motorcycle', 'rental'],
    serviceTemplates: [
      ['Gearless Scooter (125cc)', 300],
      ['Commuter Bike (150cc)', 420],
      ['Cruiser / Touring Bike', 750],
      ['Weekly Commuter Plan', 1800],
    ],
  },
  {
    slug: 'driver',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Drivers',
    shortTitle: 'Driver',
    icon: '🧑‍✈️',
    subtitle: 'Hire a local driver',
    photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/day',
    basePrice: 450,
    priceStep: 180,
    keywords: ['driver', 'chauffeur', 'acting driver', 'outstation', 'valet', 'night drive'],
    serviceTemplates: [
      ['Half-Day City Driver (4 hrs)', 450],
      ['Full-Day Local Driver (8 hrs)', 800],
      ['Outstation Driver (Per Day)', 1100],
      ['Night Return Assistance', 700],
    ],
  },
  {
    slug: 'goods-vehicle',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Goods Vehicles',
    shortTitle: 'Goods Vehicle',
    icon: '🚚',
    subtitle: 'Pickup & transport',
    photo: 'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/trip',
    basePrice: 450,
    priceStep: 250,
    keywords: ['goods', 'pickup', 'cargo', 'transport', 'bolero', 'tata ace', 'shifting', 'moving', 'mini truck'],
    serviceTemplates: [
      ['Mini Pickup (Tata Ace)', 450],
      ['Bolero Pickup (Local Trip)', 750],
      ['14-ft Shifting Truck', 1800],
      ['Loading Helper Add-on', 350],
    ],
  },
  {
    slug: 'tempo-traveller',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Tempo Travellers',
    shortTitle: 'Tempo Traveller',
    icon: '🚐',
    subtitle: 'Group travel rentals',
    photo: 'https://images.unsplash.com/photo-1570125909232-eb263c188f7e?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/day',
    basePrice: 3200,
    priceStep: 700,
    keywords: ['tempo', 'traveller', 'group travel', 'van', 'wedding', 'tour', '12 seater', '17 seater'],
    serviceTemplates: [
      ['12-Seater AC Tempo Traveller', 3200],
      ['17-Seater AC Tempo Traveller', 3900],
      ['20-Seater Luxury Coach', 4800],
      ['Event / Wedding Day Charter', 4500],
    ],
  },
  {
    slug: 'auto',
    vertical: 'vehicles',
    verticalPage: 'vehicles',
    verticalLabel: 'Vehicles & Drivers',
    title: 'Auto & Local Ride',
    shortTitle: 'Auto',
    icon: '🛺',
    subtitle: 'Local travel options',
    photo: 'https://images.unsplash.com/photo-1591768793355-74d04bb6608f?auto=format&fit=crop&w=240&q=82',
    priceUnit: '/trip',
    basePrice: 80,
    priceStep: 60,
    keywords: ['auto', 'rickshaw', 'local ride', 'drop', 'share auto', 'short trip', 'station'],
    serviceTemplates: [
      ['Short Local Drop (up to 3 km)', 80],
      ['Town Ride (up to 8 km)', 160],
      ['Railway / Bus Stand Pickup', 140],
      ['Half-Day Local Auto Hire', 550],
    ],
  },
];

export const CATEGORY_BY_SLUG: Record<string, CategoryMeta> = Object.fromEntries(
  ALL_CATEGORIES.map((c) => [c.slug, c])
);

export const CATEGORIES_BY_VERTICAL: Record<VerticalId, CategoryMeta[]> = {
  home: ALL_CATEGORIES.filter((c) => c.vertical === 'home'),
  agriculture: ALL_CATEGORIES.filter((c) => c.vertical === 'agriculture'),
  construction: ALL_CATEGORIES.filter((c) => c.vertical === 'construction'),
  vehicles: ALL_CATEGORIES.filter((c) => c.vertical === 'vehicles'),
};

export interface ManagedCategoryInput {
  slug: string;
  vertical: VerticalId;
  title: string;
  shortTitle: string;
  icon: string;
  subtitle: string;
  photo: string;
  priceUnit: string;
  basePrice: number;
  active: boolean;
  isCustom: boolean;
}

export function buildMergedCategories(
  configs: ManagedCategoryInput[],
  includeInactive = false
): CategoryMeta[] {
  const bySlug = new Map(configs.map((c) => [c.slug, c]));
  const builtInSlugs = new Set(ALL_CATEGORIES.map((c) => c.slug));
  const result: CategoryMeta[] = [];

  for (const base of ALL_CATEGORIES) {
    const override = bySlug.get(base.slug);
    if (!override) {
      result.push(base);
      continue;
    }
    if (!override.active && !includeInactive) continue;
    const vMeta = VERTICAL_META[override.vertical] || VERTICAL_META[base.vertical];
    result.push({
      ...base,
      vertical: vMeta.id,
      verticalPage: vMeta.pageId,
      verticalLabel: vMeta.label,
      title: override.title || base.title,
      shortTitle: override.shortTitle || override.title || base.shortTitle,
      icon: override.icon || base.icon,
      subtitle: override.subtitle ?? base.subtitle,
      photo: override.photo || base.photo,
      priceUnit: override.priceUnit || base.priceUnit,
      basePrice: override.basePrice || base.basePrice,
      keywords: Array.from(
        new Set([
          ...base.keywords,
          override.title.toLowerCase(),
          override.subtitle.toLowerCase(),
        ])
      ),
    });
  }

  for (const cfg of configs) {
    if (builtInSlugs.has(cfg.slug)) continue;
    if (!cfg.active && !includeInactive) continue;
    const vMeta = VERTICAL_META[cfg.vertical] || VERTICAL_META.home;
    result.push({
      slug: cfg.slug,
      vertical: vMeta.id,
      verticalPage: vMeta.pageId,
      verticalLabel: vMeta.label,
      title: cfg.title,
      shortTitle: cfg.shortTitle || cfg.title,
      icon: cfg.icon || '🛠️',
      subtitle: cfg.subtitle || vMeta.label,
      photo: cfg.photo || '/assets/sahaayfix/photo_10_b8d241105d.jpg',
      priceUnit: cfg.priceUnit || '/visit',
      basePrice: cfg.basePrice || 250,
      priceStep: Math.max(50, Math.round((cfg.basePrice || 250) * 0.25)),
      keywords: [cfg.slug, cfg.title.toLowerCase(), cfg.subtitle.toLowerCase()],
      serviceTemplates: [[cfg.title, cfg.basePrice || 250]],
    });
  }

  return result;
}
