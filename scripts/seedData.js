/**
 * Demo data for local development. All people, phone numbers and listings
 * are fictional. Email addresses use the reserved example.com domain.
 * Photos are from Unsplash (see public/images/CREDITS.md).
 */
const img = (name) => `/images/properties/${name}.jpg`;

const sellers = [
  { key: 'rohan', name: 'Rohan Mehta', email: 'rohan.mehta@example.com', phone: '9876501001' },
  { key: 'ananya', name: 'Ananya Iyer', email: 'ananya.iyer@example.com', phone: '9876501002' },
  { key: 'vikram', name: 'Vikram Rawat', email: 'vikram.rawat@example.com', phone: '9876501003' },
  { key: 'priya', name: 'Priya Kulkarni', email: 'priya.kulkarni@example.com', phone: '9876501004' },
  { key: 'karan', name: 'Karan Malhotra', email: 'karan.malhotra@example.com', phone: '9876501005' }
];

const buyers = [
  { key: 'aarav', name: 'Aarav Sharma', email: 'aarav.sharma@example.com', phone: '9812302001' },
  { key: 'neha', name: 'Neha Gupta', email: 'neha.gupta@example.com', phone: '9812302002' },
  { key: 'arjun', name: 'Arjun Nair', email: 'arjun.nair@example.com', phone: '9812302003' },
  { key: 'ishita', name: 'Ishita Bose', email: 'ishita.bose@example.com', phone: '9812302004' },
  { key: 'rahul', name: 'Rahul Verma', email: 'rahul.verma@example.com', phone: '9812302005', status: 'suspended' }
];

// daysAgo controls createdAt so that "newest first" sorting is meaningful.
const properties = [
  // ---------------- Dehradun (Vikram Rawat) ----------------
  {
    key: 'rajpur-villa', seller: 'vikram', daysAgo: 4, featured: true,
    title: '4 BHK Hill-View Villa on Rajpur Road',
    description: 'A two-storey villa on the upper stretch of Rajpur Road with uninterrupted views of the Mussoorie hills. The ground floor has a double-height living room, a modular kitchen and a guest bedroom; three bedrooms with attached baths are upstairs. A landscaped garden, covered parking for two cars and a rooftop terrace complete the property. Clock Tower is 15 minutes away.',
    propertyType: 'villa', listingType: 'sale', price: 24000000,
    address: 'Near Sai Mandir, Rajpur Road', city: 'Dehradun', state: 'Uttarakhand', latitude: 30.3612, longitude: 78.0671,
    area: 3800, bedrooms: 4, bathrooms: 4,
    amenities: ['Parking', 'Garden', 'Terrace', 'Power Backup', '24x7 Security', 'Modular Kitchen', 'Servant Room', 'Rainwater Harvesting'],
    images: [img('ext-cottage-1'), img('int-living-10'), img('int-bedroom-2'), img('int-bath-1')]
  },
  {
    key: 'sahastradhara-house', seller: 'vikram', daysAgo: 21,
    title: '3 BHK Independent House near Sahastradhara Road',
    description: 'Well-maintained independent house on a 200 sq yd plot, a short drive from the IT Park. Three bedrooms, a family lounge and a separate puja room. The house gets good natural light, has a private lawn, and comes with an overhead tank and borewell. Suitable for families looking for a quiet residential lane close to schools.',
    propertyType: 'independent-house', listingType: 'sale', price: 12500000,
    address: 'Lane 4, Sahastradhara Road, near IT Park', city: 'Dehradun', state: 'Uttarakhand', latitude: 30.3541, longitude: 78.0812,
    area: 2200, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Garden', 'Power Backup', 'Water Supply 24x7', 'Modular Kitchen', 'Balcony'],
    images: [img('ext-house-1'), img('int-living-3'), img('int-dining-1')]
  },
  {
    key: 'vasant-vihar-rent', seller: 'vikram', daysAgo: 9,
    title: '2 BHK Furnished Apartment in Vasant Vihar',
    description: 'Fully furnished two-bedroom apartment on the second floor of a small, secure society in Vasant Vihar Phase 2. Comes with beds, wardrobes, a sofa set, refrigerator and washing machine. Covered parking for one car. Family or working professionals preferred. Two months security deposit.',
    propertyType: 'apartment', listingType: 'rent', price: 18000,
    address: 'Phase 2, Vasant Vihar', city: 'Dehradun', state: 'Uttarakhand', latitude: 30.3218, longitude: 78.0049,
    area: 1050, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Power Backup', 'Wardrobes', 'Modular Kitchen', 'Balcony', '24x7 Security'],
    images: [img('ext-apt-4'), img('int-living-1'), img('int-bedroom-1')]
  },
  {
    key: 'clement-plot', seller: 'vikram', daysAgo: 35,
    title: '200 Sq Yd Residential Plot in Clement Town',
    description: 'East-facing residential plot in a developed colony off Mohbewala Road, with a 25 ft approach road and electricity and water connections available at the boundary. Registry ready, clear title. Close to the ISBT and the Delhi–Dehradun highway.',
    propertyType: 'plot', listingType: 'sale', price: 4800000,
    address: 'Near Mohbewala Road, Clement Town', city: 'Dehradun', state: 'Uttarakhand', latitude: 30.2697, longitude: 78.0094,
    area: 1800, bedrooms: 0, bathrooms: 0,
    amenities: ['Boundary Wall', 'Road Facing', 'Gated Community'],
    images: [img('plot-1')]
  },
  {
    key: 'malsi-villa', seller: 'vikram', daysAgo: 1,
    title: 'Modern 3 BHK Villa near Mussoorie Diversion',
    description: 'Newly constructed contemporary villa in a gated enclave near the Mussoorie Diversion, Malsi. Large glass openings frame the forest views, the kitchen opens onto a deck, and every bedroom has its own bath. Solar water heating, EV charging point and a private lawn.',
    propertyType: 'villa', listingType: 'sale', price: 18500000,
    address: 'Malsi, near Mussoorie Diversion', city: 'Dehradun', state: 'Uttarakhand', latitude: 30.3871, longitude: 78.0752,
    area: 2900, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Garden', 'Gated Community', '24x7 Security', 'CCTV', 'Power Backup', 'Modular Kitchen', 'Terrace'],
    images: [img('ext-house-7'), img('int-living-13'), img('int-bedroom-3')]
  },

  // ---------------- Delhi (Rohan Mehta) ----------------
  {
    key: 'vasant-kunj', seller: 'rohan', daysAgo: 6, featured: true,
    title: '3 BHK DDA Flat in Vasant Kunj Sector C',
    description: 'Spacious corner flat on the first floor of a well-kept DDA pocket in Vasant Kunj. Three bedrooms, two balconies overlooking the central park, and a recently renovated kitchen. Walking distance to DPS Vasant Kunj and Ambience Mall; 15 minutes to the airport.',
    propertyType: 'apartment', listingType: 'sale', price: 28000000,
    address: 'Pocket 6, Sector C, Vasant Kunj', city: 'Delhi', state: 'Delhi', latitude: 28.5228, longitude: 77.1556,
    area: 1650, bedrooms: 3, bathrooms: 2,
    amenities: ['Parking', 'Power Backup', 'Garden', 'Balcony', 'Piped Gas', '24x7 Security'],
    images: [img('ext-apt-3'), img('int-living-4'), img('int-kitchen-1'), img('int-bedroom-3')]
  },
  {
    key: 'dwarka-12', seller: 'rohan', daysAgo: 14,
    title: '3 BHK Society Flat in Dwarka Sector 12',
    description: 'Three-bedroom flat in a cooperative group housing society, five minutes walk from the Sector 12 metro station. Wooden flooring in bedrooms, modular kitchen, and a dedicated study corner. The society has a clubhouse, children\'s park and round-the-clock security.',
    propertyType: 'apartment', listingType: 'sale', price: 17500000,
    address: 'Sector 12, Dwarka, near metro station', city: 'Delhi', state: 'Delhi', latitude: 28.5921, longitude: 77.0408,
    area: 1800, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Lift', 'Clubhouse', 'Children\'s Play Area', 'Power Backup', '24x7 Security', 'Modular Kitchen'],
    images: [img('ext-apt-1'), img('int-living-8'), img('int-bedroom-4')]
  },
  {
    key: 'gk2-floor', seller: 'rohan', daysAgo: 27,
    title: '4 BHK Builder Floor in Greater Kailash II',
    description: 'Newly built second-floor builder floor in M Block with a private lift, Italian marble flooring and imported fittings. Four bedrooms with attached baths, a large living-dining area and a servant room. Stilt parking for two cars. Close to M Block market.',
    propertyType: 'independent-house', listingType: 'sale', price: 52000000,
    address: 'M Block, Greater Kailash II', city: 'Delhi', state: 'Delhi', latitude: 28.5364, longitude: 77.2433,
    area: 2700, bedrooms: 4, bathrooms: 4,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Servant Room', 'Modular Kitchen', 'Air Conditioning', 'CCTV'],
    images: [img('ext-house-5'), img('int-living-13'), img('int-dining-2'), img('int-bath-1')]
  },
  {
    key: 'saket-rent', seller: 'rohan', daysAgo: 3,
    title: '2 BHK Semi-Furnished Flat for Rent in Saket',
    description: 'Bright two-bedroom flat in J Block, Saket, with wardrobes, ACs in both bedrooms and a fitted kitchen. Five minutes from Select Citywalk and the Saket metro station. Available from the first of next month; preference for families.',
    propertyType: 'apartment', listingType: 'rent', price: 75000,
    address: 'J Block, Saket', city: 'Delhi', state: 'Delhi', latitude: 28.5244, longitude: 77.2066,
    area: 1200, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Power Backup', 'Air Conditioning', 'Wardrobes', 'Modular Kitchen', 'Balcony'],
    images: [img('int-living-7'), img('int-living-9'), img('int-bedroom-1')]
  },

  // ---------------- Noida (Rohan Mehta) ----------------
  {
    key: 'noida-150', seller: 'rohan', daysAgo: 11,
    title: '3 BHK Apartment with Golf Views, Sector 150',
    description: 'Three-bedroom apartment on the 14th floor of a completed tower in Sector 150, facing the golf course and sports complex. The society has a swimming pool, gym, clubhouse and over 70% open green area. Easy access to the Noida–Greater Noida Expressway.',
    propertyType: 'apartment', listingType: 'sale', price: 19000000,
    address: 'Sector 150, Noida Expressway', city: 'Noida', state: 'Uttar Pradesh', latitude: 28.4205, longitude: 77.4855,
    area: 1950, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Lift', 'Swimming Pool', 'Gym', 'Clubhouse', 'Gated Community', 'Power Backup', 'Children\'s Play Area'],
    images: [img('ext-apt-2'), img('int-living-14'), img('int-bedroom-3')]
  },
  {
    key: 'noida-62-office', seller: 'rohan', daysAgo: 18,
    title: 'Furnished Office Space for Lease in Sector 62',
    description: 'Plug-and-play office on the fourth floor of an IT building in Sector 62 with 32 workstations, two cabins, a conference room and a pantry. Full power backup, central air conditioning and reserved parking for four cars. Close to the Electronic City metro station.',
    propertyType: 'commercial', listingType: 'rent', price: 120000,
    address: 'Block C, Sector 62', city: 'Noida', state: 'Uttar Pradesh', latitude: 28.6270, longitude: 77.3650,
    area: 2400, bedrooms: 0, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Air Conditioning', 'Cafeteria', 'Conference Room', 'CCTV', '24x7 Security'],
    images: [img('com-office-3'), img('com-office-2')]
  },
  {
    key: 'noida-137', seller: 'rohan', daysAgo: 24,
    title: '2 BHK Ready-to-Move Flat in Sector 137',
    description: 'Ready-to-move two-bedroom flat in a society along the Noida Expressway, with an occupancy certificate in place. East-facing, with a balcony off the living room. Metro station, schools and offices in Sector 135 and 142 are nearby.',
    propertyType: 'apartment', listingType: 'sale', price: 7800000,
    address: 'Sector 137, Noida Expressway', city: 'Noida', state: 'Uttar Pradesh', latitude: 28.5090, longitude: 77.4090,
    area: 1100, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Gym', 'Gated Community', 'Balcony'],
    images: [img('int-living-5'), img('int-kitchen-1'), img('int-bedroom-4')]
  },
  {
    key: 'noida-18-shop', seller: 'rohan', daysAgo: 40,
    title: 'Ground Floor Retail Shop in Sector 18 Market',
    description: 'Ground floor shop with a 14 ft frontage on the main market road in Sector 18, one of Noida\'s busiest retail areas. Currently leased to an apparel brand with a rental yield of about 4.5%. Suitable for investors.',
    propertyType: 'commercial', listingType: 'sale', price: 22000000,
    address: 'Atta Market, Sector 18', city: 'Noida', state: 'Uttar Pradesh', latitude: 28.5700, longitude: 77.3210,
    area: 650, bedrooms: 0, bathrooms: 1,
    amenities: ['Power Backup', 'Road Facing', 'CCTV', 'Visitor Parking'],
    images: [img('com-retail-1')]
  },

  // ---------------- Bengaluru (Ananya Iyer) ----------------
  {
    key: 'whitefield-villa', seller: 'ananya', daysAgo: 7, featured: true,
    title: '4 BHK Villa in Gated Community, Whitefield',
    description: 'Corner villa in a premium gated community off ITPL Main Road, Whitefield. Four bedrooms, a home office, a private garden and a covered deck. Residents have access to a clubhouse with pool, gym and tennis court. Most tech parks in Whitefield are within a 10-minute drive.',
    propertyType: 'villa', listingType: 'sale', price: 34000000,
    address: 'Off ITPL Main Road, Whitefield', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9698, longitude: 77.7500,
    area: 3600, bedrooms: 4, bathrooms: 5,
    amenities: ['Parking', 'Swimming Pool', 'Gym', 'Clubhouse', 'Garden', 'Gated Community', '24x7 Security', 'Power Backup', 'Pet Friendly'],
    images: [img('ext-villa-4'), img('int-living-12'), img('int-living-11'), img('int-bedroom-2')]
  },
  {
    key: 'koramangala-rent', seller: 'ananya', daysAgo: 2,
    title: '2 BHK Apartment for Rent in Koramangala 4th Block',
    description: 'Semi-furnished two-bedroom apartment in a quiet lane of Koramangala 4th Block, close to cafes, Forum Mall and the Sony World junction. Both bedrooms have wardrobes; the kitchen has a chimney and hob. Covered parking for one car and one two-wheeler.',
    propertyType: 'apartment', listingType: 'rent', price: 55000,
    address: '4th Block, Koramangala', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9330, longitude: 77.6290,
    area: 1250, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Wardrobes', 'Modular Kitchen', 'Pet Friendly'],
    images: [img('int-living-6'), img('int-dining-1'), img('int-bedroom-1')]
  },
  {
    key: 'hsr-house', seller: 'ananya', daysAgo: 19,
    title: '3 BHK Independent House in HSR Layout Sector 2',
    description: 'G+2 independent house on a 30x40 site in HSR Layout Sector 2. Three bedrooms, a home theatre room and a terrace garden. BDA-approved plan with all documents available. Walking distance to 27th Main and the Agara lake.',
    propertyType: 'independent-house', listingType: 'sale', price: 38000000,
    address: '19th Main, Sector 2, HSR Layout', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9100, longitude: 77.6440,
    area: 2800, bedrooms: 3, bathrooms: 4,
    amenities: ['Parking', 'Terrace', 'Garden', 'Power Backup', 'Modular Kitchen', 'Rainwater Harvesting'],
    images: [img('ext-house-4'), img('int-living-11'), img('int-living-2')]
  },
  {
    key: 'sarjapur-plot', seller: 'ananya', daysAgo: 33,
    title: 'BMRDA-Approved Plot off Sarjapur Road',
    description: 'BMRDA-approved residential plot in a layout near Dommasandra Circle with tar roads, underground drainage and street lighting in place. A-khata available. Wipro and the upcoming Sarjapur metro corridor are within 6 km.',
    propertyType: 'plot', listingType: 'sale', price: 9500000,
    address: 'Near Dommasandra Circle, Sarjapur Road', city: 'Bengaluru', state: 'Karnataka', latitude: 12.8853, longitude: 77.7531,
    area: 1500, bedrooms: 0, bathrooms: 0,
    amenities: ['Gated Community', 'Road Facing', 'Boundary Wall', 'Corner Plot'],
    images: [img('plot-2')]
  },
  {
    key: 'sarjapur-villa', seller: 'ananya', daysAgo: 5, featured: true,
    title: '5 BHK Luxury Villa with Private Pool, Sarjapur Road',
    description: 'Architect-designed villa with a private pool and sun deck in a low-density community on Sarjapur Road. Five en-suite bedrooms, a family lounge, an open kitchen with island, and a landscaped courtyard. Home automation, solar power and a two-car garage.',
    propertyType: 'villa', listingType: 'sale', price: 62000000,
    address: 'Kodathi, Sarjapur Road', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9010, longitude: 77.6870,
    area: 5200, bedrooms: 5, bathrooms: 6,
    amenities: ['Parking', 'Swimming Pool', 'Garden', 'Gated Community', '24x7 Security', 'CCTV', 'Power Backup', 'Air Conditioning', 'Terrace'],
    images: [img('ext-villa-6'), img('int-living-10'), img('int-bedroom-4'), img('ext-villa-3')]
  },

  // ---------------- Mumbai (Priya Kulkarni) ----------------
  {
    key: 'bandra-sea', seller: 'priya', daysAgo: 8, featured: true,
    title: '3 BHK Sea-Facing Apartment in Bandra West',
    description: 'Three-bedroom apartment on the ninth floor of a redeveloped building on Carter Road, with sea views from the living room and master bedroom. Two covered parking spots, a society gym and 24-hour security. Bandra station is a 10-minute drive.',
    propertyType: 'apartment', listingType: 'sale', price: 65000000,
    address: 'Carter Road, Bandra West', city: 'Mumbai', state: 'Maharashtra', latitude: 19.0650, longitude: 72.8225,
    area: 1850, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Lift', 'Gym', 'Power Backup', '24x7 Security', 'Air Conditioning', 'Intercom'],
    images: [img('int-living-2'), img('int-bedroom-4'), img('int-bath-1')]
  },
  {
    key: 'powai', seller: 'priya', daysAgo: 13,
    title: '2 BHK Lake-View Flat in Hiranandani Gardens, Powai',
    description: 'Two-bedroom flat with a view of Powai Lake in one of Hiranandani Gardens\' established towers. Walking distance to Galleria, schools and the Powai business district. Society has a swimming pool, gardens and ample visitor parking.',
    propertyType: 'apartment', listingType: 'sale', price: 23500000,
    address: 'Hiranandani Gardens, Powai', city: 'Mumbai', state: 'Maharashtra', latitude: 19.1176, longitude: 72.9060,
    area: 1050, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Swimming Pool', 'Garden', 'Power Backup', 'Visitor Parking', '24x7 Security'],
    images: [img('int-living-9'), img('int-kitchen-1'), img('int-bedroom-2')]
  },
  {
    key: 'andheri-rent', seller: 'priya', daysAgo: 10,
    title: '2 BHK Furnished Flat near Lokhandwala, Andheri West',
    description: 'Fully furnished two-bedroom flat near Lokhandwala Market with ACs, a washing machine and a fitted kitchen. Five minutes from the Andheri metro. Working professionals and small families welcome. Society maintenance included in rent.',
    propertyType: 'apartment', listingType: 'rent', price: 85000,
    address: 'Lokhandwala Complex, Andheri West', city: 'Mumbai', state: 'Maharashtra', latitude: 19.1430, longitude: 72.8250,
    area: 900, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Air Conditioning', 'Wardrobes', 'Modular Kitchen', 'Power Backup'],
    images: [img('int-living-5'), img('int-bedroom-1')]
  },
  {
    key: 'thane', seller: 'priya', daysAgo: 30, status: 'inactive',
    title: '2 BHK Apartment on Ghodbunder Road, Thane West',
    description: 'Two-bedroom apartment in a large township on Ghodbunder Road with a clubhouse, pool and jogging track. Good connectivity to the Eastern Express Highway and the upcoming metro line. Currently unpublished while the owner completes paperwork.',
    propertyType: 'apartment', listingType: 'sale', price: 11500000,
    address: 'Ghodbunder Road, Thane West', city: 'Mumbai', state: 'Maharashtra', latitude: 19.2560, longitude: 72.9700,
    area: 1000, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Swimming Pool', 'Clubhouse', 'Gym', 'Gated Community'],
    images: [img('ext-apt-2'), img('int-living-7')]
  },

  // ---------------- Pune (Priya Kulkarni) ----------------
  {
    key: 'baner', seller: 'priya', daysAgo: 16,
    title: '2 BHK Apartment in Baner near Balewadi High Street',
    description: 'Two-bedroom apartment in a newer society in Baner, a short walk from Balewadi High Street. Both bedrooms have attached baths and balconies. The society has a gym, a multipurpose hall and covered parking. Good access to Hinjewadi and the Mumbai–Bengaluru highway.',
    propertyType: 'apartment', listingType: 'sale', price: 11000000,
    address: 'Baner Road, Baner', city: 'Pune', state: 'Maharashtra', latitude: 18.5640, longitude: 73.7770,
    area: 1080, bedrooms: 2, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Gym', 'Power Backup', 'Balcony', 'Piped Gas'],
    images: [img('int-living-4'), img('int-kitchen-1'), img('int-bedroom-3')]
  },
  {
    key: 'hinjewadi-studio', seller: 'priya', daysAgo: 45, status: 'inactive',
    title: 'Furnished Studio Apartment near Hinjewadi Phase 1',
    description: 'Compact furnished studio with a kitchenette and a large window, ideal for a single professional working in Hinjewadi Phase 1. Currently rented out, so the listing is unpublished until it becomes available again.',
    propertyType: 'studio', listingType: 'rent', price: 22000,
    address: 'Phase 1, Hinjewadi', city: 'Pune', state: 'Maharashtra', latitude: 18.5913, longitude: 73.7389,
    area: 450, bedrooms: 1, bathrooms: 1,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Wardrobes', 'Air Conditioning'],
    images: [img('int-living-6'), img('int-bedroom-3')]
  },
  {
    key: 'kharadi-office', seller: 'priya', daysAgo: 22,
    title: 'Commercial Office Space in Kharadi IT Hub',
    description: 'Bare-shell office space on the sixth floor of a Grade A building on EON Free Zone Road, Kharadi. Efficient floor plate with good natural light, two washrooms and four reserved parking slots. Suitable for a 40–50 seat setup.',
    propertyType: 'commercial', listingType: 'sale', price: 14000000,
    address: 'EON Free Zone Road, Kharadi', city: 'Pune', state: 'Maharashtra', latitude: 18.5515, longitude: 73.9420,
    area: 1600, bedrooms: 0, bathrooms: 2,
    amenities: ['Parking', 'Lift', 'Power Backup', 'Cafeteria', 'CCTV', '24x7 Security', 'Visitor Parking'],
    images: [img('com-office-1'), img('com-office-2')]
  },
  {
    key: 'kothrud-house', seller: 'priya', daysAgo: 12, featured: true,
    title: '3 BHK Independent House in Kothrud near Karve Road',
    description: 'Independent two-storey house in a quiet society lane in Kothrud, minutes from Karve Road and the Vanaz metro station. Three bedrooms, a study, a sit-out garden and covered parking. Recently repainted with new plumbing and wiring.',
    propertyType: 'independent-house', listingType: 'sale', price: 26500000,
    address: 'Off Karve Road, Kothrud', city: 'Pune', state: 'Maharashtra', latitude: 18.5074, longitude: 73.8077,
    area: 2400, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Garden', 'Power Backup', 'Modular Kitchen', 'Terrace', 'Water Supply 24x7'],
    images: [img('ext-house-6'), img('int-living-12'), img('int-dining-2')]
  },
  {
    key: 'bavdhan-villa', seller: 'priya', daysAgo: 15,
    title: '4 BHK Villa with Garden in Bavdhan',
    description: 'Four-bedroom villa in a gated community at the foothills of the Bavdhan hills, with a private garden and a deck. Spacious bedrooms with walk-in wardrobes, a family room upstairs and a two-car porch. Close to Chandni Chowk and the Mumbai–Pune Expressway.',
    propertyType: 'villa', listingType: 'sale', price: 42000000,
    address: 'Bavdhan Khurd, Bavdhan', city: 'Pune', state: 'Maharashtra', latitude: 18.5150, longitude: 73.7810,
    area: 3400, bedrooms: 4, bathrooms: 4,
    amenities: ['Parking', 'Garden', 'Gated Community', 'Clubhouse', 'Swimming Pool', '24x7 Security', 'Power Backup'],
    images: [img('ext-villa-1'), img('int-living-14'), img('int-bedroom-2')]
  },

  // ---------------- Suspicious listing (used for the fraud-report demo) ----------------
  {
    key: 'suspicious-bandra', seller: 'karan', daysAgo: 2,
    title: 'Luxury 3 BHK Sea-View Flat in Bandra West, Urgent Sale',
    description: 'Urgent sale by owner moving abroad. 3 BHK sea-view flat near Bandstand at a price far below market. Pay a refundable token amount to block the flat before visiting, as many buyers are interested. Contact on WhatsApp only.',
    propertyType: 'apartment', listingType: 'sale', price: 8500000,
    address: 'Bandstand, Bandra West', city: 'Mumbai', state: 'Maharashtra', latitude: 19.0460, longitude: 72.8200,
    area: 1700, bedrooms: 3, bathrooms: 3,
    amenities: ['Parking', 'Lift', 'Air Conditioning'],
    images: [img('int-living-1')]
  }
];

// visitIn = days from today (negative = past). Status reflects the demo story.
const bookings = [
  { buyer: 'aarav', property: 'whitefield-villa', visitIn: 3, time: '11:00', status: 'pending', message: 'I would like to see the villa this weekend with my parents.' },
  { buyer: 'aarav', property: 'vasant-kunj', visitIn: 5, time: '16:30', status: 'accepted', message: 'Is the society parking allotted or open?', sellerNote: 'Confirmed. Please call when you reach the pocket gate.' },
  { buyer: 'aarav', property: 'sahastradhara-house', visitIn: -10, time: '10:00', status: 'completed', message: 'Interested in the house, can we visit in the morning?' },
  { buyer: 'neha', property: 'powai', visitIn: 2, time: '10:30', status: 'pending', message: 'Looking to move in by March. Is the price negotiable?' },
  { buyer: 'neha', property: 'baner', visitIn: -6, time: '17:00', status: 'completed', message: '' },
  { buyer: 'neha', property: 'noida-137', visitIn: 6, time: '12:00', status: 'pending', message: 'Please share whether the OC copy is available.' },
  { buyer: 'arjun', property: 'koramangala-rent', visitIn: 1, time: '18:00', status: 'rejected', message: 'Can I see it after office hours?', sellerNote: 'Sorry, the tenant is available only on weekends. Please request a Saturday slot.' },
  { buyer: 'arjun', property: 'kharadi-office', visitIn: 7, time: '15:00', status: 'accepted', message: 'Visiting for our startup office requirement.', sellerNote: 'Building security will have your name.' },
  { buyer: 'ishita', property: 'rajpur-villa', visitIn: 4, time: '11:30', status: 'pending', message: 'We are relocating from Kolkata and would like to see the villa.' },
  { buyer: 'ishita', property: 'noida-150', visitIn: 8, time: '14:00', status: 'cancelled', message: 'Weekend visit please.' }
];

const favourites = [
  ['aarav', 'whitefield-villa'], ['aarav', 'vasant-kunj'], ['aarav', 'rajpur-villa'], ['aarav', 'sarjapur-villa'],
  ['neha', 'powai'], ['neha', 'baner'], ['neha', 'kothrud-house'],
  ['arjun', 'koramangala-rent'], ['arjun', 'kharadi-office'],
  ['ishita', 'rajpur-villa'], ['ishita', 'malsi-villa'], ['ishita', 'noida-150']
];

const reports = [
  { reporter: 'neha', property: 'suspicious-bandra', reason: 'suspected-scam', description: 'The price is a fraction of market rates in Bandstand and the listing asks for a token amount before any visit. This looks like an advance-fee scam.' },
  { reporter: 'arjun', property: 'suspicious-bandra', reason: 'incorrect-price', description: 'A 3 BHK sea-view flat in Bandra cannot cost 85 lakh. Possibly fake.' },
  { reporter: 'aarav', property: 'andheri-rent', reason: 'misleading-information', description: 'The photos look like a different building from the one at the address mentioned.' },
  { reporter: 'ishita', property: 'noida-18-shop', reason: 'duplicate-listing', description: 'I saw a very similar shop listed earlier.', status: 'dismissed', adminNotes: 'Verified with the seller. Only one unit is listed on UrbanNest.' }
];

module.exports = { sellers, buyers, properties, bookings, favourites, reports };
