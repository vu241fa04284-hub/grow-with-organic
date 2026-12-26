/**
 * =====================================================================
 *  GROW WITH ORGANIC — REAL PHOTO VEGETABLES CATALOG (GUNTUR EDITION)
 * =====================================================================
 *  All photos below use real camera photographs from Wikimedia Commons
 *  (free / public-domain / CC-licensed — NOT AI-generated).
 *  You can also upload your OWN real Guntur farm/shop photos anytime
 *  using the "📷 Photo" button inside Admin → Vegetables Catalog!
 */

const W = (filename) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${filename}?width=600`;

window.INITIAL_CATEGORIES = [
  { id: "all",     name: "All",            icon: "🥬", color: "#E8F5E9" },
  { id: "daily",   name: "Daily Veggies",  icon: "🍅", color: "#FFF3E0" },
  { id: "leafy",   name: "Leafy Greens",   icon: "🌿", color: "#E8F5E9" },
  { id: "roots",   name: "Roots & Bulbs",  icon: "🥕", color: "#FCE4EC" },
  { id: "exotic",  name: "Exotic & Salad", icon: "🥦", color: "#E3F2FD" },
  { id: "combos",  name: "Value Combos",   icon: "🧺", color: "#F3E5F5" }
];

window.INITIAL_VEGETABLES = [
  // ---------- VALUE COMBOS ----------
  {
    id: "family-basket",
    name: "Daily Family Veggie Basket",
    localName: "7 Essentials",
    category: "combos",
    emoji: "🧺",
    image: W("Vegetables.jpg"),
    accent: "#E7F6EA",
    badge: "Best Value",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "4–5 days",
    description: "Handpicked organic tomato, onion, potato, palak, coriander, green chilli, and carrot for your daily kitchen.",
    highlights: ["Zero Pesticides", "Morning Picked", "Saves ₹65"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "3.5 kg Pack", price: 249, mrp: 315 },
      { label: "5 kg Family", price: 349, mrp: 440 }
    ]
  },
  {
    id: "leafy-pack",
    name: "Fresh Leafy Greens Trio",
    localName: "Palak + Coriander + Mint",
    category: "combos",
    emoji: "🌿",
    image: W("Jeunes_pousses_d%27%C3%A9pinards.jpg"),
    accent: "#E4F4E7",
    badge: "Picked Today",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Triple-washed chemical-free spinach, fragrant coriander, and cooling pudina bunches tied with natural jute.",
    highlights: ["Iron Rich", "Fresh Cut", "No Spray"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "3 Bunches", price: 59, mrp: 75 },
      { label: "6 Bunches", price: 109, mrp: 145 }
    ]
  },
  {
    id: "student-pack",
    name: "Student Quick-Cook Pack",
    localName: "Budget Organic Box",
    category: "combos",
    emoji: "🥗",
    image: W("Vegetables.jpg"),
    accent: "#EDF7ED",
    badge: "Student Hit",
    farmOrigin: "Local Partner Farm",
    shelfLife: "4–5 days",
    description: "Easy-to-cook organic tomatoes, onions, cucumber, carrots, and green chillies sized perfectly for hostel & PG kitchens.",
    highlights: ["Quick Prep", "Prepaid Saver", "Fresh Pack"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1.5 kg Box", price: 129, mrp: 165 },
      { label: "2.5 kg Box", price: 199, mrp: 255 }
    ]
  },

  // ---------- DAILY VEGGIES ----------
  {
    id: "organic-tomato",
    name: "Country Tomato (Desi)",
    localName: "Naatu Tamatar",
    category: "daily",
    emoji: "🍅",
    image: W("Bright_red_tomato_and_cross_section02.jpg"),
    accent: "#FFEBEE",
    badge: "Best Seller",
    farmOrigin: "Prathipadu Organic Cluster",
    shelfLife: "4–5 days",
    description: "Juicy, naturally tangy desi tomatoes grown without synthetic ripening chemicals. Ideal for curries, rasam, and salads.",
    highlights: ["Rich in Lycopene", "Vine Ripened", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 32, mrp: 42 },
      { label: "1 kg", price: 60, mrp: 80 }
    ]
  },
  {
    id: "red-onion",
    name: "Organic Red Onion",
    localName: "Ullipayalu / Pyaaz",
    category: "daily",
    emoji: "🧅",
    image: W("ARS_red_onion.jpg"),
    accent: "#F3E5F5",
    badge: "Farm Fresh",
    farmOrigin: "Kurnool Natural Farms",
    shelfLife: "15–20 days",
    description: "Crisp, pungent red onions cured naturally in the sun for longer shelf life and rich aroma in everyday cooking.",
    highlights: ["Sun Cured", "Naturally Sweet", "No Wax"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 28, mrp: 36 },
      { label: "1 kg", price: 52, mrp: 68 },
      { label: "2 kg", price: 99, mrp: 132 }
    ]
  },
  {
    id: "farm-potato",
    name: "Organic Baby & Table Potato",
    localName: "Bangala Dumpa / Aloo",
    category: "daily",
    emoji: "🥔",
    image: W("Patates.jpg"),
    accent: "#FFF8E1",
    badge: "Organic",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "12–15 days",
    description: "Earthy, firm organic potatoes washed gently without bleach. Great for curries, fries, and roasted bowls.",
    highlights: ["Unbleached", "Firm Texture", "Soil Grown"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 26, mrp: 35 },
      { label: "1 kg", price: 48, mrp: 65 }
    ]
  },
  {
    id: "green-chilli",
    name: "Organic Green Chilli",
    localName: "Pachi Mirchi",
    category: "daily",
    emoji: "🌶️",
    image: W("Green_chilli.jpg"),
    accent: "#E8F5E9",
    badge: "Picked Today",
    farmOrigin: "Guntur Organic Co-op",
    shelfLife: "5–6 days",
    description: "Bright green, aromatic chillies with a crisp snap and balanced heat. Harvested early every morning.",
    highlights: ["Vitamin C", "Spicy & Fresh", "Pesticide Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "100 g", price: 14, mrp: 20 },
      { label: "250 g", price: 30, mrp: 42 }
    ]
  },
  {
    id: "ladies-finger",
    name: "Tender Ladies Finger",
    localName: "Bendakaya / Bhindi",
    category: "daily",
    emoji: "🫛",
    image: W("Okra_-_Abelmoschus_esculentus_(Vendakka-ml).jpg"),
    accent: "#E8F5E9",
    badge: "Tender Pick",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "3–4 days",
    description: "Small, tender, snap-fresh organic bhindi with zero woody pods. Perfect for stir-fries and sambar.",
    highlights: ["High Fiber", "No Spray", "Hand Sorted"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 24, mrp: 32 },
      { label: "500 g", price: 45, mrp: 60 }
    ]
  },
  {
    id: "purple-brinjal",
    name: "Round Purple Brinjal",
    localName: "Gundu Vankaya / Bharta Baingan",
    category: "daily",
    emoji: "🍆",
    image: W("An_Indian_Purple_Eggplant_(Brinjal).jpg"),
    accent: "#EDE7F6",
    badge: "Organic",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "4–5 days",
    description: "Glossy, meaty round purple brinjals with few seeds and creamy flesh — ideal for bharta, roasting, and curries.",
    highlights: ["Low Calorie", "Rich Flavor", "Naturally Grown"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 34, mrp: 45 },
      { label: "1 kg", price: 64, mrp: 85 }
    ]
  },
  {
    id: "long-purple-brinjal",
    name: "Long Purple Brinjal",
    localName: "Podugu Vankaya",
    category: "daily",
    emoji: "🍆",
    image: W("Eleven_long_purple_eggplants.jpg"),
    accent: "#F3E5F5",
    badge: "Guntur Favorite",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "4–5 days",
    description: "Slender, tender long purple brinjals popular across Guntur & Vijayawada kitchens for fry, sambar, and vankaya curry.",
    highlights: ["Tender Skin", "Few Seeds", "Zero Pesticides"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 36, mrp: 48 },
      { label: "1 kg", price: 68, mrp: 90 }
    ]
  },
  {
    id: "blue-round-brinjal",
    name: "Round Blue-Purple Brinjal",
    localName: "Nalla Gundu Vankaya",
    category: "daily",
    emoji: "🍆",
    image: W("Purple_Round_Eggplant.jpg"),
    accent: "#E8EAF6",
    badge: "Gutti Special",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "4–5 days",
    description: "Plump, glossy dark blue-purple round brinjal — tender flesh, rich flavor, ideal for authentic Andhra Gutti Vankaya and curries.",
    highlights: ["Dark Violet", "Few Seeds", "Farm Direct"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 38, mrp: 50 },
      { label: "1 kg", price: 72, mrp: 96 }
    ]
  },
  {
    id: "bottle-gourd",
    name: "Fresh Bottle Gourd",
    localName: "Sorakaya / Lauki",
    category: "daily",
    emoji: "🥒",
    image: W("Bottle_Gourd_(5194455192).jpg"),
    accent: "#E8F5E9",
    badge: "Hydrating",
    farmOrigin: "Ponnur Natural Farms",
    shelfLife: "5–6 days",
    description: "Young, light-green tender bottle gourd with soft seeds — cooling, hydrating, and super easy to digest.",
    highlights: ["92% Water", "Tender Flesh", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pc (600–800 g)", price: 38, mrp: 50 }
    ]
  },
  {
    id: "desi-pumpkin",
    name: "Sweet Country Pumpkin",
    localName: "Gummadikaya / Kaddu",
    category: "daily",
    emoji: "🎃",
    image: W("Gummadi_(Telugu-_%E0%B0%97%E0%B1%81%E0%B0%AE%E0%B1%8D%E0%B0%AE%E0%B0%A1%E0%B0%BF)_(5132812146).jpg"),
    accent: "#FFF3E0",
    badge: "Natural Farm",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "15–20 days",
    description: "Naturally sweet, dense country pumpkin (Telugu Gummadikaya) harvested ripe from Guntur-area creepers. Ideal for sambar, pulusu, and halwa.",
    highlights: ["Vitamin A", "Long Freshness", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g Cut", price: 28, mrp: 38 },
      { label: "1 kg Cut", price: 52, mrp: 70 }
    ]
  },
  {
    id: "ridge-gourd",
    name: "Organic Ridge Gourd",
    localName: "Beerakaya / Turai",
    category: "daily",
    emoji: "🥬",
    image: W("Luffa_acutangula_vegetable_019.jpg"),
    accent: "#E8F5E9",
    badge: "Farm Fresh",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "3–4 days",
    description: "Tender ridge gourd harvested at peak softness so even the peels are delicious for chutneys.",
    highlights: ["Gut Friendly", "Soft Seeds", "Fresh Harvest"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 42, mrp: 56 }
    ]
  },
  {
    id: "cluster-beans",
    name: "Organic Cluster Beans",
    localName: "Goruchikkudu / Gawar",
    category: "daily",
    emoji: "🫘",
    image: W("Cluster_bean_cluster.jpg"),
    accent: "#E8F5E9",
    badge: "Organic",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "3–4 days",
    description: "Crisp, slender organic cluster beans rich in natural fiber and plant protein.",
    highlights: ["Diabetic Friendly", "Protein Rich", "Farm Direct"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 28, mrp: 38 },
      { label: "500 g", price: 52, mrp: 70 }
    ]
  },

  // ---------- LEAFY GREENS ----------
  {
    id: "spinach-palak",
    name: "Organic Spinach",
    localName: "Palakura / Palak",
    category: "leafy",
    emoji: "🥬",
    image: W("Jeunes_pousses_d%27%C3%A9pinards.jpg"),
    accent: "#E8F5E9",
    badge: "Best Seller",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Dark emerald organic spinach leaves bursting with iron and freshness. Harvested right before dispatch.",
    highlights: ["Iron & Folate", "Zero Pesticides", "Triple Washed"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~250 g)", price: 22, mrp: 30 },
      { label: "2 bunches", price: 40, mrp: 55 }
    ]
  },
  {
    id: "coriander",
    name: "Fragrant Coriander",
    localName: "Kothimeera / Dhaniya",
    category: "leafy",
    emoji: "🌿",
    image: W("Bunch_of_cilantro.jpg"),
    accent: "#E8F5E9",
    badge: "Picked Today",
    farmOrigin: "Local Partner Farm",
    shelfLife: "3–4 days",
    description: "Desi aromatic coriander bunches with roots intact so they stay crisp longer in your fridge.",
    highlights: ["Strong Aroma", "Root Intact", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~100 g)", price: 15, mrp: 22 },
      { label: "2 bunches", price: 28, mrp: 42 }
    ]
  },
  {
    id: "mint-pudina",
    name: "Cooling Mint Leaves",
    localName: "Pudina",
    category: "leafy",
    emoji: "🍃",
    image: W("Fresh_Mint_leaves.jpg"),
    accent: "#E0F2F1",
    badge: "Fresh Cut",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Garden-fresh peppermint leaves for chutneys, lemon water, biryani, and refreshing detox drinks.",
    highlights: ["Cooling Herb", "Bright Aroma", "Pesticide Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~100 g)", price: 14, mrp: 20 }
    ]
  },
  {
    id: "fenugreek-methi",
    name: "Organic Fenugreek Leaves",
    localName: "Menthikura / Methi",
    category: "leafy",
    emoji: "🌱",
    image: W("Methi_Fenugreek_Indian_Food.jpg"),
    accent: "#E8F5E9",
    badge: "Organic",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "2–3 days",
    description: "Small-leaf desi methi packed with authentic aroma and wholesome micronutrients.",
    highlights: ["Fiber Rich", "Heart Healthy", "No Spray"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~200 g)", price: 24, mrp: 32 }
    ]
  },
  {
    id: "curry-leaves",
    name: "Organic Curry Leaves",
    localName: "Karivepaku / Kadi Patta",
    category: "leafy",
    emoji: "🌿",
    image: W("Curry_leaves.jpg"),
    accent: "#E8F5E9",
    badge: "Farm Fresh",
    farmOrigin: "Prathipadu Organic Cluster",
    shelfLife: "6–7 days",
    description: "Deep-green aromatic curry leaf sprigs harvested naturally from mature village trees.",
    highlights: ["Antioxidants", "Strong Flavor", "Naturally Grown"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pack (50 g)", price: 12, mrp: 18 }
    ]
  },

  // ---------- ROOTS & BULBS ----------
  {
    id: "ooty-carrot",
    name: "Sweet Ooty Carrot",
    localName: "Gajar",
    category: "roots",
    emoji: "🥕",
    image: W("Carrots.JPG"),
    accent: "#FFF3E0",
    badge: "Best Seller",
    farmOrigin: "Nilgiri Organic Farms",
    shelfLife: "7–10 days",
    description: "Crunchy, naturally sweet orange carrots packed with beta-carotene. Great for juicing, snacking, and curries.",
    highlights: ["Vitamin A", "Crunchy Sweet", "No Wax Coat"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 28, mrp: 36 },
      { label: "500 g", price: 52, mrp: 68 }
    ]
  },
  {
    id: "red-beetroot",
    name: "Organic Beetroot",
    localName: "Chukandar",
    category: "roots",
    emoji: "🫜",
    image: W("Beets_produce-1.jpg"),
    accent: "#FCE4EC",
    badge: "Organic",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "8–10 days",
    description: "Deep ruby organic beetroots rich in natural nitrates — loved for morning juices, salads, and stir-fries.",
    highlights: ["Blood Health", "Zero Chemicals", "Earthy Sweet"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 34, mrp: 45 },
      { label: "1 kg", price: 62, mrp: 85 }
    ]
  },
  {
    id: "fresh-ginger",
    name: "Desi Organic Ginger",
    localName: "Allam / Adrak",
    category: "roots",
    emoji: "🫚",
    image: W("Fresh_Ginger.JPG"),
    accent: "#FFF8E1",
    badge: "Aromatic",
    farmOrigin: "Araku Valley Organic",
    shelfLife: "10–14 days",
    description: "Potent, fibrous hill-grown desi ginger with rich essential oils for masala chai, tadka, and immunity.",
    highlights: ["Hill Grown", "Immunity Boost", "Unbleached"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "150 g", price: 32, mrp: 44 },
      { label: "250 g", price: 49, mrp: 66 }
    ]
  },
  {
    id: "desi-garlic",
    name: "Natural Desi Garlic",
    localName: "Vellulli / Lahsun",
    category: "roots",
    emoji: "🧄",
    image: W("Garlic_whole.jpg"),
    accent: "#F5F5F5",
    badge: "Farm Direct",
    farmOrigin: "Kurnool Natural Farms",
    shelfLife: "20–30 days",
    description: "Small-clove desi garlic with bold natural aroma, cured gently without artificial whitening.",
    highlights: ["Bold Aroma", "Naturally Cured", "No Bleach"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "200 g", price: 48, mrp: 62 },
      { label: "500 g", price: 112, mrp: 145 }
    ]
  },

  // ---------- EXOTIC & SALAD ----------
  {
    id: "organic-broccoli",
    name: "Fresh Organic Broccoli",
    localName: "Green Florets",
    category: "exotic",
    emoji: "🥦",
    image: W("Broccoli.jpg"),
    accent: "#E8F5E9",
    badge: "Superfood",
    farmOrigin: "Ooty Hydro & Soil Farm",
    shelfLife: "4–5 days",
    description: "Tight, crisp emerald florets rich in vitamin C and plant fiber. Ideal for salads, pasta, and steaming.",
    highlights: ["High Protein", "Rich Greens", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pc (~300 g)", price: 69, mrp: 95 }
    ]
  },
  {
    id: "english-cucumber",
    name: "Seedless Salad Cucumber",
    localName: "Keera Dosakaya",
    category: "exotic",
    emoji: "🥒",
    image: W("Cucumber_and_cross_section.jpg"),
    accent: "#E8F5E9",
    badge: "Crisp Pick",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "5–6 days",
    description: "Cool, crunchy, non-bitter cucumbers grown in organic polyhouses without chemical sprays.",
    highlights: ["Hydrating", "Low Calorie", "No Bitterness"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 36, mrp: 48 },
      { label: "1 kg", price: 68, mrp: 90 }
    ]
  },
  {
    id: "colored-capsicum",
    name: "Green & Red Bell Peppers",
    localName: "Capsicum",
    category: "exotic",
    emoji: "🫑",
    image: W("Bell_pepper.jpg"),
    accent: "#FFF3E0",
    badge: "Limited",
    farmOrigin: "Ooty Organic Farms",
    shelfLife: "5–6 days",
    description: "Thick-walled, crisp organic capsicum ideal for noodles, paneer tikka, pizzas, and crunchy salads.",
    highlights: ["Vitamin C", "Sweet Crunch", "Pesticide Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g (Mix)", price: 46, mrp: 62 },
      { label: "500 g (Mix)", price: 86, mrp: 118 }
    ]
  },
  {
    id: "organic-mushroom",
    name: "Fresh Button Mushrooms",
    localName: "Putta Godugulu",
    category: "exotic",
    emoji: "🍄",
    image: W("Agaricus_bisporus_Zuchtchampignon.JPG"),
    accent: "#F5F3EE",
    badge: "Fresh Pick",
    farmOrigin: "Guntur Organic Co-op",
    shelfLife: "2–3 days",
    description: "Plump, spotless organic button mushrooms grown cleanly without chemical compost sprays. Great for curries, pulao, and stir-fries.",
    highlights: ["Vitamin D", "Plant Protein", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "200 g Pack", price: 55, mrp: 72 },
      { label: "400 g Pack", price: 105, mrp: 138 }
    ]
  },

  // ---------- GUNTUR REGIONAL SPECIALS ----------
  {
    id: "gongura-leaves",
    name: "Fresh Andhra Gongura",
    localName: "Red Sorrel / Pundi Kura",
    category: "leafy",
    emoji: "🌿",
    image: W("Guntur_Gongura.jpg"),
    accent: "#E8F5E9",
    badge: "Guntur Special",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Authentic tangy Guntur-style red sorrel leaves picked young from chemical-free farms. Essential for gongura pachadi and pappu.",
    highlights: ["Guntur Favorite", "Iron Rich", "Zero Pesticides"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~250 g)", price: 25, mrp: 34 },
      { label: "2 bunches", price: 46, mrp: 64 }
    ]
  },
  {
    id: "organic-drumstick",
    name: "Fresh Organic Drumstick",
    localName: "Munagakaya / Moringa",
    category: "daily",
    emoji: "🫛",
    image: W("Drumsticks_or_Moringa.jpg"),
    accent: "#E8F5E9",
    badge: "Farm Direct",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "5–6 days",
    description: "Tender, fleshy green drumsticks harvested from mature moringa trees around Guntur. Loaded with natural calcium and flavor.",
    highlights: ["Calcium Rich", "Tender Pods", "Pesticide Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "3 sticks (~250 g)", price: 32, mrp: 42 },
      { label: "6 sticks (~500 g)", price: 59, mrp: 78 }
    ]
  },
  {
    id: "ivy-gourd",
    name: "Tender Ivy Gourd",
    localName: "Dondakaya / Tindora",
    category: "daily",
    emoji: "🥒",
    image: W("Ivy_gourd_of_Kerala.jpg"),
    accent: "#E8F5E9",
    badge: "Guntur Special",
    farmOrigin: "Prathipadu Organic Cluster",
    shelfLife: "4–5 days",
    description: "Crisp, slim, seed-soft organic dondakaya grown in local pandals near Guntur. Perfect for fry, pachadi, and curries.",
    highlights: ["Local Favorite", "High Fiber", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 24, mrp: 32 },
      { label: "500 g", price: 44, mrp: 60 }
    ]
  },
  {
    id: "yellow-dosakaya",
    name: "Andhra Yellow Cucumber",
    localName: "Dosakaya",
    category: "daily",
    emoji: "🍈",
    image: W("Dosekai_(5193855973).jpg"),
    accent: "#FFF8E1",
    badge: "Picked Today",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "7–10 days",
    description: "Firm, mildly tangy country dosakaya ideal for authentic Andhra dosakaya pappu, pachadi, and avakaya.",
    highlights: ["Cooling Veggie", "Long Freshness", "No Wax"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pc (~400–500 g)", price: 28, mrp: 38 },
      { label: "1 kg", price: 52, mrp: 70 }
    ]
  },
  {
    id: "raw-banana",
    name: "Green Raw Banana",
    localName: "Aratikaya / Kacha Kela",
    category: "daily",
    emoji: "🍌",
    image: W("Raw_Banana_of_Sindh.jpg"),
    accent: "#F1F8E9",
    badge: "Farm Fresh",
    farmOrigin: "Ponnur Natural Farms",
    shelfLife: "5–6 days",
    description: "Starch-rich, firm green plantains harvested from riverside banana groves near Guntur — great for crisp fry and curries.",
    highlights: ["Gut Friendly", "Natural Potassium", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "2 pcs", price: 24, mrp: 32 },
      { label: "4 pcs", price: 45, mrp: 60 }
    ]
  },
  {
    id: "taro-root",
    name: "Organic Taro Root",
    localName: "Chamadumpa / Arbi",
    category: "roots",
    emoji: "🥔",
    image: W("Taro_root_(taro_corm).jpg"),
    accent: "#FFF3E0",
    badge: "Regional Hit",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "7–10 days",
    description: "Nutty, creamy organic chamadumpa prized for classic Andhra pulusu and crispy roasted fry.",
    highlights: ["Rich Fiber", "Soil Grown", "Unbleached"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 38, mrp: 50 },
      { label: "1 kg", price: 72, mrp: 95 }
    ]
  },
  {
    id: "broad-beans",
    name: "Desi Broad Beans",
    localName: "Chikkudukaya / Sem",
    category: "daily",
    emoji: "🫘",
    image: W("Indian_Broad_Beans_(5194455274).jpg"),
    accent: "#E8F5E9",
    badge: "Seasonal",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "3–4 days",
    description: "Sweet, tender flat beans grown on natural trellises outside Guntur — packed with plant protein and authentic flavor.",
    highlights: ["Plant Protein", "Zero Spray", "Fresh Harvest"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 30, mrp: 40 },
      { label: "500 g", price: 56, mrp: 75 }
    ]
  },
  {
    id: "guntur-red-chilli",
    name: "Sun-Dried Guntur Red Chilli",
    localName: "Guntur Mirchi (Whole)",
    category: "daily",
    emoji: "🌶️",
    image: W("Andhra_Chillies.jpg"),
    accent: "#FFEBEE",
    badge: "Guntur Iconic",
    farmOrigin: "Guntur Organic Co-op",
    shelfLife: "60+ days",
    description: "World-famous vibrant red Guntur mirchi sun-dried naturally without artificial color. Bold aroma and rich authentic heat.",
    highlights: ["Iconic Guntur", "Sun Dried", "No Artificial Color"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "100 g", price: 42, mrp: 56 },
      { label: "250 g", price: 98, mrp: 130 }
    ]
  },

  // ---------- MORE DAILY GUNTUR HOUSEHOLD ESSENTIALS ----------
  {
    id: "bitter-gourd",
    name: "Fresh Bitter Gourd",
    localName: "Kakarakaya / Karela",
    category: "daily",
    emoji: "🥒",
    image: W("Bitter_gourd_(Momordica_charantia).jpg"),
    accent: "#E8F5E9",
    badge: "Health Pick",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "4–5 days",
    description: "Firm, deep-green organic kakarakaya ideal for crisp Andhra fry, pulusu, and healthy morning juice.",
    highlights: ["Diabetic Friendly", "Antioxidants", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 24, mrp: 32 },
      { label: "500 g", price: 44, mrp: 58 }
    ]
  },
  {
    id: "snake-gourd",
    name: "Tender Snake Gourd",
    localName: "Potlakaya / Chichinda",
    category: "daily",
    emoji: "🥒",
    image: W("Trichosanthes_Cucumerina_aka_Snake_Gourd.jpeg"),
    accent: "#E8F5E9",
    badge: "Farm Fresh",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "4–5 days",
    description: "Mild, cooling organic potlakaya loved in everyday Guntur homes for perugu pachadi, koora, and pappu.",
    highlights: ["Low Calorie", "Cooling Veggie", "Tender Pick"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 32, mrp: 42 },
      { label: "1 kg", price: 58, mrp: 78 }
    ]
  },
  {
    id: "ash-gourd",
    name: "Country Ash Gourd",
    localName: "Boodida Gummadikaya",
    category: "daily",
    emoji: "🍈",
    image: W("Ash_Gourd_(Benincasa_hispida).jpg"),
    accent: "#F1F8E9",
    badge: "Cooling",
    farmOrigin: "Ponnur Natural Farms",
    shelfLife: "15+ days",
    description: "Fresh white ash gourd grown naturally near Guntur — perfect for sambar, pappu, detox juice, and traditional cooking.",
    highlights: ["Hydrating", "Gut Friendly", "Natural Wax"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g Cut", price: 26, mrp: 35 },
      { label: "1 kg Cut", price: 48, mrp: 65 }
    ]
  },
  {
    id: "fresh-cabbage",
    name: "Crisp Green Cabbage",
    localName: "Cabbeji / Patta Gobi",
    category: "daily",
    emoji: "🥬",
    image: W("Fresh_Cabbage.jpg"),
    accent: "#E8F5E9",
    badge: "Daily Staple",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "7–10 days",
    description: "Tight, crisp organic cabbage heads ideal for daily fry, pachadi, noodles, and crunchy salads.",
    highlights: ["Vitamin K", "Crisp Layers", "Pesticide Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pc (~500–700 g)", price: 30, mrp: 40 }
    ]
  },
  {
    id: "organic-cauliflower",
    name: "Organic Cauliflower",
    localName: "Cauli Flower / Phool Gobi",
    category: "daily",
    emoji: "🥦",
    image: W("Cauliflower.jpg"),
    accent: "#F7FAF7",
    badge: "Fresh Pick",
    farmOrigin: "Ooty & Local Polyhouse",
    shelfLife: "4–5 days",
    description: "Spotless, tight ivory florets grown without harsh chemical sprays — great for curries, fry, and gobi rice.",
    highlights: ["Fiber Rich", "Clean Florets", "Zero Bleach"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 pc (~500–600 g)", price: 45, mrp: 60 }
    ]
  },
  {
    id: "french-beans",
    name: "Tender French Beans",
    localName: "Green Beans / Frasbin",
    category: "daily",
    emoji: "🫛",
    image: W("Green_beans.jpg"),
    accent: "#E8F5E9",
    badge: "Picked Today",
    farmOrigin: "Prathipadu Organic Cluster",
    shelfLife: "4–5 days",
    description: "Snap-fresh slender green beans ideal for Andhra beans fry, vegetable pulao, sambar, and stir-fries.",
    highlights: ["Crisp Snap", "Rich Fiber", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g", price: 28, mrp: 38 },
      { label: "500 g", price: 52, mrp: 70 }
    ]
  },
  {
    id: "white-radish",
    name: "Fresh White Radish",
    localName: "Mullangi / Mooli",
    category: "roots",
    emoji: "🥕",
    image: W("Daikon.jpg"),
    accent: "#F5F7F5",
    badge: "Farm Direct",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "6–7 days",
    description: "Juicy, crisp white radish used daily in Guntur sambar, pulusu, parathas, and cooling salads.",
    highlights: ["Digestive", "Vitamin C", "Unbleached"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 26, mrp: 35 },
      { label: "1 kg", price: 48, mrp: 65 }
    ]
  },
  {
    id: "green-peas",
    name: "Fresh Green Peas",
    localName: "Pachi Batani / Matar",
    category: "exotic",
    emoji: "🫛",
    image: W("Alternating_peas_in_peapod.jpg"),
    accent: "#E8F5E9",
    badge: "Sweet Pick",
    farmOrigin: "Ooty Organic Farms",
    shelfLife: "4–5 days",
    description: "Naturally sweet fresh green peas in crisp pods — loved for pulao, potato-peas curry, and evening snacks.",
    highlights: ["Plant Protein", "Naturally Sweet", "Fresh Pods"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "250 g Pods", price: 32, mrp: 42 },
      { label: "500 g Pods", price: 60, mrp: 80 }
    ]
  },
  {
    id: "sweet-corn",
    name: "Fresh Sweet Corn",
    localName: "Mokka Jonna",
    category: "exotic",
    emoji: "🌽",
    image: W("Corn_on_the_cob_(sweet_corn).jpg"),
    accent: "#FFF8E1",
    badge: "Kids Hit",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "4–5 days",
    description: "Juicy golden sweet corn cobs harvested fresh — great for boiling, salads, fried rice, and healthy snacks.",
    highlights: ["Whole Grain", "Natural Sweet", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "2 Cobs", price: 36, mrp: 48 },
      { label: "4 Cobs", price: 68, mrp: 90 }
    ]
  },
  {
    id: "desi-lemon",
    name: "Fresh Desi Lemon",
    localName: "Nimmakaya / Nimbu",
    category: "daily",
    emoji: "🍋",
    image: W("Lemon.jpg"),
    accent: "#FFFDE7",
    badge: "Daily Must",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "10–12 days",
    description: "Juicy thin-skin yellow lemons rich in natural vitamin C — essential for pulihora, rasam, juices, and daily cooking.",
    highlights: ["Extra Juicy", "Vitamin C", "No Wax Coat"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "4 pcs", price: 20, mrp: 28 },
      { label: "8 pcs", price: 36, mrp: 50 }
    ]
  },
  {
    id: "amaranth-greens",
    name: "Fresh Amaranth Greens",
    localName: "Thotakura / Chaulai",
    category: "leafy",
    emoji: "🌿",
    image: W("A_variety_of_Amaranthus_species_02.jpg"),
    accent: "#E8F5E9",
    badge: "Guntur Favorite",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Everyday Guntur household leafy green packed with iron and calcium — perfect for thotakura pappu and fry.",
    highlights: ["Iron & Calcium", "Morning Cut", "Zero Pesticides"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~250 g)", price: 20, mrp: 28 },
      { label: "2 bunches", price: 38, mrp: 52 }
    ]
  },
  {
    id: "malabar-spinach",
    name: "Organic Malabar Spinach",
    localName: "Bachali Kura",
    category: "leafy",
    emoji: "🍃",
    image: W("Basella_alba_(Malabar_spinach),_leaves_(SaatPilot).jpg"),
    accent: "#E8F5E9",
    badge: "Andhra Classic",
    farmOrigin: "Ponnur Natural Farms",
    shelfLife: "3–4 days",
    description: "Glossy, succulent green bachali kura leaves cherished for classic Andhra bachali pappu and cooling curries.",
    highlights: ["Cooling Leaf", "Rich Folate", "Farm Direct"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~250 g)", price: 24, mrp: 32 },
      { label: "2 bunches", price: 44, mrp: 60 }
    ]
  },
  {
    id: "moringa-leaves",
    name: "Organic Moringa Leaves",
    localName: "Munagaku / Drumstick Leaf",
    category: "leafy",
    emoji: "🌿",
    image: W("Moringa_leaves.jpg"),
    accent: "#E8F5E9",
    badge: "Superfood",
    farmOrigin: "Tadikonda Organic Farms",
    shelfLife: "2–3 days",
    description: "Nutrient-dense munagaku leaves harvested fresh from village moringa trees — great for pappu, fry, podi, and healthy soups.",
    highlights: ["Iron & Calcium", "Immunity Boost", "Zero Spray"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~150 g)", price: 22, mrp: 30 },
      { label: "2 bunches", price: 40, mrp: 56 }
    ]
  },
  {
    id: "ponnaganti-kura",
    name: "Ponnaganti Leafy Greens",
    localName: "Ponnaganti Kura",
    category: "leafy",
    emoji: "🌱",
    image: W("Alternanthera_sessilis_11.jpg"),
    accent: "#E8F5E9",
    badge: "Eye Health",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Traditional Andhra ponnaganti kura prized for natural eye health and cooling benefits — delicious in pappu and stir-fry.",
    highlights: ["Vitamin A", "Andhra Classic", "Morning Picked"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~200 g)", price: 24, mrp: 32 }
    ]
  },
  {
    id: "red-amaranth",
    name: "Red Amaranth Greens",
    localName: "Erra Thotakura / Lal Saag",
    category: "leafy",
    emoji: "🌿",
    image: W("Leaves_of_Amaranthus_tricolor.jpg"),
    accent: "#FCE4EC",
    badge: "Iron Rich",
    farmOrigin: "Tenali Green Belt",
    shelfLife: "2–3 days",
    description: "Vibrant crimson-green erra thotakura rich in natural antioxidants and iron — a Guntur favorite for dal and fry.",
    highlights: ["Antioxidants", "Blood Health", "Chemical Free"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~250 g)", price: 22, mrp: 30 },
      { label: "2 bunches", price: 40, mrp: 55 }
    ]
  },
  {
    id: "spring-onion",
    name: "Fresh Spring Onion",
    localName: "Ullikadalu / Green Onion",
    category: "leafy",
    emoji: "🧅",
    image: W("Spring_Onion.jpg"),
    accent: "#E8F5E9",
    badge: "Crisp Pick",
    farmOrigin: "Mangalagiri Natural Farms",
    shelfLife: "4–5 days",
    description: "Mild, crunchy green onion stalks ideal for fried rice, noodles, omelettes, pakodas, and salads.",
    highlights: ["Fresh Aroma", "Crisp Stalks", "Zero Pesticides"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "1 bunch (~150 g)", price: 18, mrp: 25 },
      { label: "2 bunches", price: 34, mrp: 48 }
    ]
  },
  {
    id: "sweet-potato",
    name: "Organic Sweet Potato",
    localName: "Chilakada Dumpa / Shakarkandi",
    category: "roots",
    emoji: "🍠",
    image: W("Sweet_potatoes.JPG"),
    accent: "#FCE4EC",
    badge: "Natural Sweet",
    farmOrigin: "Prathipadu Organic Cluster",
    shelfLife: "10–14 days",
    description: "Wholesome, naturally sweet country chilakada dumpa rich in fiber — perfect for boiling, roasting, and fasting snacks.",
    highlights: ["High Fiber", "Vitamin A", "Soil Grown"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g", price: 32, mrp: 44 },
      { label: "1 kg", price: 60, mrp: 82 }
    ]
  },
  {
    id: "elephant-foot-yam",
    name: "Elephant Foot Yam",
    localName: "Kandagadda / Suran",
    category: "roots",
    emoji: "🥔",
    image: "assets/yam.jpg",
    accent: "#FFF3E0",
    badge: "Andhra Classic",
    farmOrigin: "Ponnur Natural Farms",
    shelfLife: "12–15 days",
    description: "Authentic Andhra kandagadda prized for festive kandagadda bachali, crisp fry, and rich pulusu curries.",
    highlights: ["Gut Friendly", "Energy Rich", "Farm Direct"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "500 g Cut", price: 42, mrp: 56 },
      { label: "1 kg Cut", price: 78, mrp: 104 }
    ]
  },
  {
    id: "baby-corn",
    name: "Tender Baby Corn",
    localName: "Sweet Baby Corn",
    category: "exotic",
    emoji: "🌽",
    image: W("Baby_corn.jpg"),
    accent: "#FFF8E1",
    badge: "Fresh Pack",
    farmOrigin: "Amaravati Farm Collective",
    shelfLife: "4–5 days",
    description: "Crunchy, peeled organic baby corn ears — loved for Manchurian, fried rice, stir-fries, and salads.",
    highlights: ["Low Calorie", "Crunchy Sweet", "Zero Chemicals"],
    inStock: true,
    enabled: true,
    variants: [
      { label: "200 g Pack", price: 38, mrp: 50 },
      { label: "400 g Pack", price: 72, mrp: 96 }
    ]
  }
];
