// Catalogue + coupons. Mock data only — no backend, per the brief.
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=80`;

export const PRODUCTS = [
  { id: "velocity-red", brand: "Nike", name: "Air Velocity Red Rush", category: "Running", price: 7495, mrp: 11995, rating: 4.8, tag: "Bestseller", image: img("photo-1542291026-7eec264c27ff"), soldOut: [6, 11] },
  { id: "court-white", brand: "Adidas", name: "Court Classic White", category: "Court", price: 4999, mrp: 7999, rating: 4.6, tag: "New", image: img("photo-1549298916-b41d501d3772"), soldOut: [11] },
  { id: "solar-flare", brand: "Puma", name: "Solar Flare Knit", category: "Running", price: 5999, mrp: 9999, rating: 4.5, tag: "", image: img("photo-1560769629-975ec94e6a86"), soldOut: [] },
  { id: "ocean-drift", brand: "Nike", name: "Ocean Drift Runner", category: "Running", price: 8995, mrp: 12995, rating: 4.9, tag: "Limited", image: img("photo-1606107557195-0e29a4b5b4aa"), soldOut: [7] },
  { id: "street-cream", brand: "New Balance", name: "Street Cream 327", category: "Lifestyle", price: 6799, mrp: 8999, rating: 4.7, tag: "", image: img("photo-1600185365483-26d7a4cc7519"), soldOut: [6] },
  { id: "mono-black", brand: "Adidas", name: "Mono Black Street", category: "Lifestyle", price: 3999, mrp: 6999, rating: 4.4, tag: "Steal deal", image: img("photo-1608231387042-66d1773070a5"), soldOut: [] },
  { id: "trail-blaze", brand: "Salomon", name: "Trail Blaze GTX", category: "Trail", price: 10999, mrp: 14999, rating: 4.8, tag: "", image: img("photo-1605348532760-6753d2c43329"), soldOut: [10, 11] },
  { id: "retro-high", brand: "Converse", name: "Retro High Top", category: "Lifestyle", price: 3499, mrp: 4999, rating: 4.3, tag: "", image: img("photo-1607522370275-f14206abe5d3"), soldOut: [] },
  { id: "court-pro", brand: "Asics", name: "Court Pro Gel", category: "Court", price: 7999, mrp: 10999, rating: 4.7, tag: "Pro pick", image: img("photo-1595950653106-6c9ebd614d3a"), soldOut: [6, 7] },
  { id: "daily-flex", brand: "Skechers", name: "Daily Flex Walk", category: "Lifestyle", price: 2999, mrp: 5499, rating: 4.2, tag: "", image: img("photo-1562183241-b937e95585b6"), soldOut: [] },
  { id: "apex-carbon", brand: "Nike", name: "Apex Carbon Plate", category: "Running", price: 14995, mrp: 19995, rating: 5.0, tag: "Race day", image: img("photo-1539185441755-769473a23570"), soldOut: [6, 7, 11] },
  { id: "pastel-pop", brand: "Puma", name: "Pastel Pop Suede", category: "Lifestyle", price: 4499, mrp: 6499, rating: 4.5, tag: "New", image: img("photo-1552346154-21d32810aba3"), soldOut: [11] },
  { id: "ridge-hiker", brand: "Columbia", name: "Ridge Hiker Mid", category: "Trail", price: 9499, mrp: 12499, rating: 4.6, tag: "", image: img("photo-1520639888713-7851133b1ed0"), soldOut: [] },
  { id: "flex-court", brand: "Reebok", name: "Flex Court Trainer", category: "Court", price: 5499, mrp: 8499, rating: 4.4, tag: "", image: img("photo-1491553895911-0055eca6402d"), soldOut: [9] },
];

export const SIZES = [6, 7, 8, 9, 10, 11];

export const COUPONS = [
  { code: "WELCOME100", title: "₹100 off", description: "Flat ₹100 off your first order", type: "flat", value: 100, cap: 100, minOrder: 599, expiry: "2027-01-31", terms: "One use per customer. Cannot be combined with another coupon." },
  { code: "KICK15", title: "15% off up to ₹300", description: "15% off, maximum discount ₹300", type: "percent", value: 15, cap: 300, minOrder: 999, expiry: "2026-12-31", terms: "Discount applies to the selling price before delivery. One use per order." },
  { code: "FIRST200", title: "₹200 off", description: "Flat ₹200 off orders above ₹1,499", type: "flat", value: 200, cap: 200, minOrder: 1499, expiry: "2027-01-15", terms: "Valid on all categories. One use per customer." },
  { code: "STUDENT10", title: "10% off up to ₹200", description: "Student treat: 10% off, maximum ₹200", type: "percent", value: 10, cap: 200, minOrder: 799, expiry: "2027-02-28", terms: "Mock student offer — no verification in this demo." },
  { code: "RUN500", title: "₹500 off", description: "Flat ₹500 off orders above ₹3,999", type: "flat", value: 500, cap: 500, minOrder: 3999, expiry: "2026-12-27", terms: "Valid on running, court, lifestyle and trail styles." },
  { code: "BIG30", title: "30% off up to ₹1,000", description: "Big order energy: 30% off, maximum ₹1,000", type: "percent", value: 30, cap: 1000, minOrder: 4999, expiry: "2027-01-10", terms: "Maximum discount ₹1,000. One use per order." },
  { code: "OLD50", title: "₹50 off", description: "Launch-week treat", type: "flat", value: 50, cap: 50, minOrder: 499, expiry: "2026-11-30", terms: "Launch week only." },
];

export const SAVED_ADDRESSES = [
  { id: "home", label: "Home", name: "K. Sasikumar Yadav", line: "Gayathri PG, Marathahalli", city: "Bengaluru", pin: "560037", phone: "+91 89850 37606" },
  { id: "hometown", label: "Hometown", name: "K. Sasikumar Yadav", line: "5/163, Dharmapuram, Railway Kodur", city: "Cuddapah", pin: "516101", phone: "+91 89850 37606" },
];

export const BANKS = ["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra", "Punjab National Bank", "Bank of Baroda", "Canara Bank", "IDFC First Bank", "Yes Bank"];
export const UPI_APPS = ["Google Pay", "PhonePe", "Paytm"];
export const SLOTS = ["Today, 6–9 PM", "Tomorrow, 9 AM–12 PM", "Tomorrow, 12–3 PM", "Tomorrow, 6–9 PM"];
