// Version history shown in Settings › Developer information (also CHANGELOG.md).
export interface Release {
  version: string;
  date: string;
  title: string;
  added?: string[];
  updated?: string[];
  upgraded?: string[];
  fixed?: string[];
}

export const CHANGELOG: Release[] = [
  {
    version: '3.2.9',
    date: '2026-12-09',
    title: "Pull-down shelf on gas struts, appliances and pull-outs open with the doors, L- and U-shape BICs and wardrobes",
    added: [
      "BIC \u2013 L-shape and BIC \u2013 U-shape (BICs / dressers) and Wardrobe \u2013 L-shape and Wardrobe \u2013 U-shape: cabinets along two or three walls, in Add group \u203a Cabinet row and the room palette, with the back wall and side wall lengths",
      "In L- and U-shapes there is no corner cupboard between the rows: the back row runs into the corner and the side row stands in front of it. The cabinet behind is a blind corner \u2014 a blind panel behind the side row and a reach-in door beside it on 165\u00b0 wide-angle hinges",
      "New Open appliances switch in the 3D view, separate from Open doors: oven and dishwasher doors drop down (racks, baking tray, plates and cups inside), fridge doors swing open with shelves, food and door bins, the French-door freezer drawer pulls out, microwave and washer doors swing open, the chest freezer and top-loader lids lift, the cooker's storage drawer slides out and the warming drawer slides out with a glass dish in it",
      "Pull-outs come out with the doors: bin, bottle, pantry, vegetable and other pull-outs slide forward when doors are opened (Open doors switch); appliances only open with their own switch, so you can show open cabinets with closed appliances or the other way round",
    ],
    updated: [
      "Weight-spring pull-out is now what it really is: a pull-down shelf for wall cabinets \u2014 a two-tier frame on parallel swing arms with a gas strut on each side. Pulled down, it comes out and down in front of the cabinet; let go, the struts spring it back up into the cabinet \u2014 faster when light, slower when fully laden",
      "The pull-down shelf is weight-restricted: its load limit (12 kg) is on the catalogue item and in the quote's hardware line; it fits wall cabinets 450\u2013900 mm wide and warns if used in a base or tall cabinet or a compartment under 500 mm high",
      "Libraries saved with 3.2.8 get the new name and size for the pull-down shelf automatically (your price is kept)",
    ],
    fixed: [
      "Blind corner cupboards no longer warn about Width B when there is no worktop going round the corner",
    ],
  },
  {
    version: '3.2.8',
    date: '2026-12-09',
    title: "Two more bin pull-outs, weight-spring pull-out, hanger pull-out and the Hobbs glass warming drawer",
    added: [
      "Single bin pull-out 35 L with a lid that lifts as it opens (300 mm cabinets and up)",
      "Recycling bin pull-out with 3 colour-coded sorting bins (600 mm cabinets and up)",
      "Weight-spring pull-out: spring-balanced, soft-close, two wire baskets, for 150\u2013300 mm cabinets",
      "Hanger pull-out: a telescopic rail under a wardrobe shelf that slides out towards you, shown with clothes on it",
      "Hobbs glass warming drawer 60 cm (595 \u00d7 140 mm): black glass front, handle-less, touch controls; fits under an oven in a tall housing",
    ],
    updated: [
      "Bin pull-outs are drawn as moulded bins with rounded corners, rims, grips and lids instead of plain blocks",
    ],
  },
  {
    version: '3.2.7',
    date: '2026-12-09',
    title: "Raised cabinet over the hood 50\u201385 mm, realistic 3D decor, fridges on the floor",
    updated: [
      "Cabinet over the hood: raised 50\u201385 mm (70 mm by default, set it per position in Walls & cabinets); it is that much shorter so its top stays in line, and a slim hood visor fills the raise flush with the cabinets beside it. The kitchen drawing shows it too",
      "3D decor redrawn with real shapes: shirts, T-shirts, coats, dresses and trousers on wooden hangers with hooks; soft folded stacks and rolled towels on shelves; a stock pot with lid and handles and a frying pan on the hob; plates, a bowl and a mug in the sink with a wire dish rack and glasses on the drainer; place settings with plate, bowl, side plate, knife, fork and glass, and a fruit bowl on islands and counters",
    ],
    fixed: [
      "Fridges in an open fridge housing now stand directly on the floor: the housing's sides and back run to the floor, with no bottom board, kick board or legs under the fridge",
    ],
  },
  {
    version: '3.2.6',
    date: '2026-12-09',
    title: "Stools, marble TV walls, stone counters, raised cabinet over the hood, 3D decor and lighter 3D for 2 GB tablets",
    added: [
      "Stools: tap \u201cAdd stool\u201d on an island, counter or any group and each new stool goes in with all the stools spaced evenly along the worktop edge (equal spaces between them and at both ends); choose the edge (front, back or an end) and the stool: counter stool, bar stool or stool with a backrest. Islands and counters can also start with a number of stools. Stools are priced on the quotation",
      "Marble TV walls: \u201cTV wall unit \u2013 marble wall\u201d (a marble wall behind the TV between the two tall displays) and \u201cTV stand with marble wall\u201d (marble cladding on the TV wall from the floor up) in the room palette and Cabinet row presets",
      "Stone slab types for counters without cabinets: granite (black, white, grey, honed), quartz (Calacatta, concrete), marble (Carrara, Nero Marquina, Emperador), quartzite, sintered stone and terrazzo, grouped by stone type wherever a slab or wall panel is chosen",
      "Raised wall cabinet over the hood: the new \u201cHood with a raised cabinet above\u201d option puts a shorter cabinet above the hood, lifted with its top in line with the cabinets beside it, and the hood fills the space below. New kitchens start with it",
      "Optional 3D decor (shirt button on the 3D view): clothes on hanging rails, folded clothes on wardrobe and BIC shelves, pots on stoves and hobs, dishes in the sink and on the drainer, and place settings with a fruit bowl on islands and counters. It is only for the pictures and is not priced",
      "Low-memory 3D for 2\u20133 GB tablets and phones (e.g. Samsung Galaxy Tab A), picked automatically: no shadows, simpler materials, smaller textures, no panel outlines, one 3D view at a time (the 3D view pauses while the render studio is open), and the render studio makes HD / Full HD pictures and HD video without ambient occlusion or photoreal path tracing. Choose it any time in Settings \u203a 3D quality",
    ],
    updated: [
      "Counter without cabinets: slats are now fixed over the stone (on the cladding or waterfall ends) instead of replacing it; older counters with slat cladding become stone with slats over it",
    ],
    fixed: [
      "Corner wall cupboards can now have glass doors (also frameless or open): choose it on the corner in Walls & cabinets, and the choice is kept when the kitchen recalculates",
    ],
  },
  {
    version: '3.2.5',
    date: '2026-12-09',
    title: "Android tablet layout, one-tap cabinet delete, lighter L and U kitchens",
    added: [
      "Delete button on every cabinet in Walls & cabinets: one tap removes it (Undo at the top brings it back)",
    ],
    updated: [
      "Android tablets: the menu slides out instead of taking a third of a portrait screen, so the designers use the full width",
      "Landscape tablets and short laptop screens: the 3D view sits on the left and the settings on the right in the kitchen and cabinet designers, so you edit and see the result at the same time",
      "New L-shaped and U-shaped kitchens start with just one 1 m cabinet on each wall plus the corner cupboards, instead of a full run of cabinets and appliances; add the rest as you measure",
    ],
  },
  {
    version: '3.2.4',
    date: '2026-12-04',
    title: "Counters without cabinets, floating corner cupboards, bar fridges, appliance colours and realistic 3D appliances",
    added: [
      "Counter without cabinets: a worktop on its own, held up by the wall (concealed steel brackets), by stone waterfall ends (granite / marble left as is for its look), or cladded on the front and ends in stone, a board, or wall slats. Add it from Island, row, slats… › Counter only, from a group, or from the room palette",
      "Floating corner wall cupboards with no base cabinet underneath: on a kitchen corner choose “No base cabinet – corner wall cupboard only” (and add the base back any time), or insert “Corner wall cupboard only” as a custom position",
      "Bar fridges: 46 L solid door, 90 L and 120 L glass door, 120 L stainless door and twin glass door 220 L, with lit shelves of drinks behind the glass",
      "Appliance colours: stainless (brushed or polished), black stainless, graphite, silver, gloss or matte black, gloss or matte white, cream, champagne and copper, or any custom colour in matte, satin or gloss — for the whole kitchen (Kitchen settings › Appliance colour) or for each appliance on its own",
      "Different handles on one door or drawer: in a compartment choose handles for that compartment, or for any single door or drawer (e.g. the top drawer only, or no handle on one door of a pair); the rest of the cabinet keeps its handles and the hardware list and price follow",
      "3D model library (Price lists › Appliances): import GLB, glTF or OBJ models downloaded from Poliigon, Innerscene, BIMobject or Zeel Project (links included) and link them to appliances; they are drawn in every 3D view, render and video at the appliance's size, with a quarter-turn button for models that face the wrong way",
      "Light control on every 3D view (sun button): brightness, reflections and sun strength, remembered on this device",
    ],
    updated: [
      "Realistic appliances in 3D: rounded bodies, separate doors with shadow gaps, bar handles on stand-offs, knobs with pointers, lit displays, oven windows, cast-iron pan supports, chrome porthole doors, kick grilles, water dispensers, baffle filters and lights under hoods, and a fine brushed grain on stainless steel",
      "Matte and gloss finishes are now clearly different in 3D: matte scatters light with almost no reflection, gloss is a sharp lacquer that mirrors the room",
      "Free-standing spaces in a kitchen can hold under-counter appliances such as bar fridges",
    ],
  },
  {
    version: '3.2.3',
    date: '2026-12-03',
    title: "Fixed: freezing and crashes while entering kitchen measurements",
    fixed: [
      "Typing a measurement with extra digits (e.g. 900901902903 instead of 900, when the box already had a number in it) made the app try to cut parts billions of mm long into millions of pieces: the background calculator ran out of memory, the page repeated the work and froze or crashed. Measurement boxes now refuse impossible sizes (the box flashes red and keeps the last good value), the cut list leaves out impossible parts with a clear warning, and a failed background calculation no longer freezes the page",
      "Windows app: backups and saved files are written without blocking clicks and typing (Documents is often synced by OneDrive and scanned by antivirus)",
    ],
  },
  {
    version: '3.2.2',
    date: '2026-11-20',
    title: "New En-Quote brand: the Folio mark",
    updated: [
      "New logo: the Folio mark — a finished quote sheet with a slashed quotation mark and an orange full stop — and the En/Quote wordmark in Outfit",
      "New app icons on Windows, Android (adaptive, round and themed / monochrome icons) and iPhone, plus new splash screens and web icons",
      "Brand colours through the app: graphite side bar and start screens, Think Different blue for buttons and highlights, orange only as the full stop",
      "Signature at the bottom of the side bar: app icon, wordmark, version and “by Sir 2601”",
    ],
  },
  {
    version: '3.2.1',
    date: '2026-11-20',
    title: "Smooth measurement editing, room doors and windows, dark mode",
    added: [
      "Light and dark mode for the whole app: Settings › Appearance (Light, Dark or Same as device) and a sun / moon switch at the bottom of the side bar",
      "Room doors: wooden swing door (hinges left or right, opening into or out of the room), double wooden doors, or sliding aluminium & glass doors with 2–6 panels — on the plan and in 3D",
      "Windows with mullions: panes of 600mm, a leftover of 500mm or more becomes its own pane, otherwise the panes are shared equally; or choose the number of panes",
    ],
    fixed: [
      "Measurement boxes no longer freeze while the 3D view updates: a typed size applies on Enter, when you leave the box or after a short pause, and the 3D rebuild waits until the edit is done",
      "The + − × ÷ keys only appear on phones and tablets (they could cover boxes on touch-screen laptops)",
    ],
  },
  {
    version: '3.2.0',
    date: '2026-11-20',
    title: "Realistic 3D sinks, pull-outs and rails",
    added: [
      "Hollow sinks in 3D: real bowl openings in the deck, bowls that drop below the worktop through a cut-out, drains, overflows, ribbed drainers and a swan-neck mixer tap — for any custom layout (two drainers and a bowl, double bowls, 1½ bowls…), inset or undermount, stainless, granite composite or ceramic",
      "Worktops get the sink cut-out in single cabinets, kitchen worktops and island tops",
      "Realistic pull-outs and organisers: chrome wire baskets (pantry and vegetable racks), twin-bin pull-out with bins, spice racks, carousel trays, magic-corner baskets, cutlery tray dividers and a bottle rack with bottles",
      "Hanging rails as chrome tubes on end brackets",
    ],
  },
  {
    version: '3.1.5',
    date: '2026-11-20',
    title: "Simpler, cleaner screens",
    updated: [
      "Quotation design tab: Unit, Kitchen and Island / row / slats / appliance buttons on one row; room layout and “Render the whole room” in one slim card",
      "Cabinet designer: one slim toolbar with 3D / 2D / Both and a cabinet-type dropdown (replaces the row of type chips)",
      "Fewer, grouped tabs and full-width layouts carried through the kitchen, group and room designers",
    ],
  },
  {
    version: '3.1.4',
    date: '2026-11-20',
    title: "Smoother Windows app, one cabinet editor at full width, snapping and new boards",
    added: [
      "Snapping on the room plan: items snap against walls and each other while you drag, with your own snap distance and gap between them",
      "Equal widths / Equal heights buttons next to the compartment sizes",
      "5mm back cover sheet (lighter and cheaper than board) and 32mm boards (melamine, MDF, chipboard) for bases and tops",
      "Settings › Developer information shows which graphics card the 3D uses, with a warning when it is drawn in software",
    ],
    updated: [
      "Windows app: the 3D view stops drawing as soon as the view settles, shaders are no longer checked on every change, the desktop starts on Balanced quality, and computers without a usable graphics driver get a light 3D mode automatically — no more hiccups while editing",
      "After an equal split you can type a custom size for any part; the others keep sharing the rest equally (and Equal puts them back)",
      "One cabinet editor for every cabinet: kitchens, islands, TV stands and rows all open the same full designer with “Edit cabinet – all controls” first",
      "The editor uses the full screen width; related settings are grouped into 6 tabs (Layout & fronts, Size top & base, Sides & materials, Hardware & lighting, Appliances, Cut list) and sit side by side on wide screens",
      "Room plan: wall lengths on dimension lines outside the walls, labels sized to fit, window and door widths shown — no more overlapping labels",
    ],
    fixed: [
      "Walls next to a cut-away wall end square instead of mitred",
    ],
  },
  {
    version: '3.1.3',
    date: '2026-11-20',
    title: "Proper wall joints, partitions and pillars, any-shape kitchens and whole-room renders",
    added: [
      "Partition walls (with an optional door gap) and pillars inside a room — close off a pantry or scullery, add a divider — on the plan, in 3D and in renders",
      "Add a wall at the end of the room by length and turn (left / right, any angle): build open or closed shapes with 4, 5, 8 or more walls",
      "“Kitchen row” on any wall: base cupboards under one worktop with wall cupboards above, the length of the wall, standing on it; tap it to edit its cabinets",
      "Kitchen row preset for cabinet rows",
      "Render the whole room: one button on the quotation opens the render studio on the full room — every kitchen, BIC, TV unit and partition in place, with walls, windows and doors",
      "Ceiling in room renders (seen from inside; never blocks the view from above)",
      "Tiled floor by default: 1200 × 1200 tiles in a colour chosen to go with the kitchen fronts; tile size, colour, wood or plain floor in Room & walls",
    ],
    fixed: [
      "Wall ends are flat and walls meet in clean mitred corners in 3D and on the plan, instead of round posts and crossed walls",
    ],
  },
  {
    version: '3.1.2',
    date: '2026-11-20',
    title: "Corner types, inner drawers, backsplashes, ceiling panels and the PG Bison colour range",
    added: [
      "Board colours & textures database: PG Bison MelaWood solid colours and woodgrains and SupaGloss built in, with supplier, range and type; link each colour to the board types it comes on and add the supplier's swatch photos (PNG / JPG) for the exact look",
      "Four corner cupboard types: square (one solid L-shaped top and bottom), L (two-piece panels), diagonal, and blind corner (straight cabinet, blind panel, reach-in door, worktop joined round the corner); all available in kitchens too",
      "Inner drawers without fronts behind doors, opened with push-to-open runners or a notch cut in the front edge",
      "Several hanging rails in one compartment: they share the height equally, each under its own shelf, and each can be moved up or down",
      "TV base cabinet with no sides or top (for between tall cabinets), plus switches to leave out the sides, top or back of any cabinet",
      "Kitchen backsplash along every worktop in stone, Caesarstone, slate, tiles or a board, at the height you choose (auto up to the wall units)",
      "Optional panels or slats above the wall and tall units up to the ceiling (e.g. cabinets 2200, ceiling 2600 → 400mm)",
      "Wall panel / backsplash item for TV and media areas: any width and height in stone, tiles or board",
      "TV sizes 32\" to 100\" (including 41\", 42\", 46\"), shown as a slim screen in 3D",
      "New worktop / splash materials: Caesarstone quartz, natural slate, subway, mosaic and porcelain slab tiles",
    ],
    updated: [
      "Bins, racks, TVs and other non-standard appliances can be given their own width, height and depth per item; fridges, stoves, hobs, ovens and microwaves keep their standard sizes",
      "Choosing a board colour never changes the board type: the colour picker only offers colours that come on the cabinet's board",
      "Woodgrain colours show a grain in 3D even before you add the swatch photo",
    ],
  },
  {
    version: '3.1.1',
    date: '2026-11-20',
    title: "Corner doors, better defaults, sums in measurement boxes and automatic fittings",
    added: [
      "Sums in every measurement box: type 600+18, 2400-2*18 or (3000-60)/3 and press Enter; on phones + − × ÷ keys appear under the box",
      "Corner cupboard front drawing (unfolded main and side wall) next to the 3D view, using the same door layout as 3D",
      "Fittings added automatically: rail end supports, wall anchors for hanging brackets and built-in fixings, kick board clips, sliding door stoppers and bottom guides, buffers for push-to-open fronts",
      "Fridge spaces: switch to cover a fridge with a matching door (panel-ready fridges)",
    ],
    updated: [
      "Corner cupboards behave like other cupboards: a door for every 600mm (or choose the number), hinged in pairs, wood, framed glass or frameless glass doors, or an open corner",
      "Handles default to push-to-open on new cabinets; choose a handle per cabinet when you want one",
      "Plinth / kick board height defaults to 100mm on kitchens and 160mm on wardrobes and BICs (still adjustable)",
      "Exposed side and back panels run down to the floor and follow the fronts board – change the fronts and they change too; make one shorter or give it its own board only when you choose",
      "Dividing a compartment or adding a bay shares the space equally (dividing twice gives three equal parts); sizes you typed or dragged are kept",
      "Fridges stand in an open housing instead of behind a cabinet door",
      "Boards keep their manufacturer's finish: the painted (spray) finishes and the finish-over-board option are removed",
    ],
    fixed: [
      "Quotation, invoice and receipt titles sit on their own line above the details instead of running into the company and client details",
    ],
  },
  {
    version: '3.1.0',
    date: '2026-11-19',
    title: "Render studio, finish library, custom sinks and a faster, split database",
    added: [
      "Render studio (✦ button on every 3D view): lighting presets (Daylight, Studio white, Showroom, Warm evening, Night with lights on, Line drawing), sun direction, height, strength and colour, room light, exposure, soft shadows, shadow darkness, corner shading (ambient occlusion), reflections, matte or polished floor, backgrounds including transparent PNG, panel outlines",
      "Photoreal renders: a path tracer with true reflections in gloss, glass, metal and polished floors, soft shadows and light bouncing between cabinets – choose the number of samples, stop early and keep the result",
      "Image renders up to 4K, square and portrait sizes, saved to the quotation’s Renders and to the device",
      "Video export: turntable, half turn or a walk-through gliding between saved views, 4–60 seconds, 30 fps, up to 4K, as MP4 (WebM where MP4 is not available)",
      "Capture button on every 3D view: saves a high-resolution picture and the camera angle; saved views can be re-rendered or used in walk-through videos",
      "Renders library on each quotation: save to device (Documents/En-Quote/Renders on Windows and Android, Files app on iPhone), share, add to the quotation PDF or delete",
      "Finish library: colours and your own PNG / JPG textures (import single files, several or a whole folder), gloss / satin / matt / textured / metallic surfaces, real texture size in mm, grain direction and a finishing price per m²; 16 starter finishes including high gloss solid wood in red, cream and blue",
      "Front and carcass finish per cabinet (Materials tab) or for the whole job (Material hub); boards and worktops can carry a finish too",
      "Custom sinks: any width and depth, layouts such as bowl + drainer, two drainers with a bowl, double bowl, 1½ bowl, stainless / granite composite / ceramic in any colour, inset or undermount, tap position – drawn the same in 3D and in drawings",
    ],
    updated: [
      "Zoom follows the pointer or pinch point instead of always zooming into the middle; double-click / double-tap a spot to turn and zoom around it",
      "Drawings show finish colours",
      "Finishing work appears as its own “Finishes” group in costs and the material schedule",
    ],
    upgraded: [
      "Database split into separate stores: settings, price lists, invoices and one record per quotation, with finish textures and renders in their own stores – only what changed is saved, so big jobs no longer slow every edit",
      "Prices, cut lists and 3D builds are worked out in the background, so typing, dragging and the 3D view never wait for big kitchens",
      "Very big jobs (e.g. a kitchen repeated for a block of flats) work out their sheet layouts in seconds instead of minutes, and screens keep showing the last figures while new ones are worked out",
      "Edits copy quotations without duplicating photos and logos, and 3D panels of the same size share their shapes and materials – much less memory on big kitchens",
    ],
  },
  {
    version: '3.0.0',
    date: '2026-10-25',
    title: "En-Quote: Joinery, Ceilings and Tiling in one app",
    added: [
      "New name and look: En-Quote, with a new logo, app icons and launch screens",
      "Loading page that opens your data, loads every screen and works out all quotation totals before the app opens",
      "Workspace chooser when the app opens: Joinery, Ceilings or Tiling (can be skipped), and a left side bar to switch workspaces and move around (slides in on phones)",
      "Ceilings: rhinoboard and PVC ceilings per room – boards or strips, brandering at your centres with nails into the trusses, screws / clips, joint tape and filler, cornices or PVC wall trims with adhesive, paint and coats with colour, insulation, light cut-outs, designs (bulkheads, trays, shadow lines, LED coves, access hatches…), removal of old ceilings, and add-ons such as pendants, chandeliers, downlights, fans, transport, rubble removal and scaffolding",
      "Tiling: floors and walls per room – tile type, size, colour, finish and price per box, laying pattern with matching waste, tiles and boxes, adhesive and grout by weight, spacers, levelling clips, trims, tile skirting, waterproofing, primer, silicone, screed, removal of old tiles, and add-ons such as transport, steps, niches and sealing",
      "Labour rates, markup, waste and price lists for ceilings and tiling in Settings › Price lists",
      "One quotation can hold Joinery, Ceilings and Tiling; the quotation PDF shows each as its own numbered section with a subtotal, and a summary of all sections",
      "Invoices made from a quotation include every ceiling and tiling room and their add-ons",
    ],
    updated: [
      "Quotation PDF redesigned: the logo is set into the letterhead beside the company details, title in spaced capitals with a neat reference block, clean tables, numbered sections and a refined totals panel; invoices and receipts share the new look",
      "Dashboard and quotation lists show which trades each quotation includes, with filters",
    ],
    upgraded: [
      "Much faster start-up: screens, the 3D engine and the PDF engine load only when needed (the start-up download is about a fifth of its old size)",
      "Lists no longer recalculate every quotation each time they open – totals are remembered until something changes",
    ],
  },
  {
    version: '2.3.0',
    date: '2026-10-23',
    title: "Cabinet rows, wall slats, services, hobs with downdrafts",
    added: [
      "Cabinet rows: BIC walls, wardrobe walls, TV wall units and display walls built like a kitchen run – cabinets side by side in order, + to add one anywhere, move left / right, gaps, wall-hung pieces above",
      "Wall slats fixed straight onto the wall with silicone and wall anchors: slat width, gap, board and optional backing board; slats, anchors and silicone are counted and priced; on their own or behind TV stands, kitchens and BICs",
      "Services & other items on every quotation (installation, delivery, site measure, plumbing, electrical, removal…), picked from a saved price list with units (day, trip, m²…) or typed in",
      "Services price list in Settings › Material pricing hub › Services",
      "Hob or sink and its downdraft extractor can be chosen right on a kitchen cabinet and on island / group cabinets",
    ],
    updated: [
      "Islands: exposed ends (and the back of one-sided islands) are one board across the whole island instead of separate cabinet sides; panels can be switched on or off per side",
      "Island hobs and sinks sit in the shared worktop with their cut-outs charged",
      "Hobs with a downdraft move forward to leave room behind; if the worktop is too shallow the app says how deep it must be and can deepen the kitchen worktop in one tap",
      "Library: wall anchors and silicone / construction adhesive",
    ],
    fixed: [
      "Hobs were missing from the appliance choices on kitchens and islands",
      "Rebuilding an island no longer makes it grow",
    ],
  },
  {
    version: '2.2.0',
    date: '2026-10-23',
    title: "Islands, cabinet groups and room-first quoting",
    added: [
      "Islands with cupboards on four sides, two sides (back to back) or one side (with a back panel or a seating overhang)",
      "Cabinet groups: build any unit from several cabinets – each one placed anywhere and facing front, back, left, right or any angle – quoted as one item with a shared worktop",
      "Loose free-standing appliances as their own items: fridge, chest freezer, stove, microwave, dishwasher, washing machine, top-loader, tumble dryer, bins and TV",
      "Start a quotation from the room: draw the room, then add doors, windows, openings, appliances, kitchens, islands, cabinets, wardrobes, BICs, TV stands and displays straight onto the plan",
      "Corners of L and U kitchens: choose which wall runs into each corner",
      "One-tap “Switch to” buttons to change a cabinet’s type (base, wall, tall, corner, wardrobe, BIC…) keeping its width, materials and handles; kitchen slots switch between base, tall, open space and filler",
    ],
    updated: [
      "Room plan: face items front, back, left, right or any angle, open an item’s designer from the plan and remove items from the quotation there",
      "Plan reader turns islands into islands with cupboards on the right number of sides and stand-alone fridges / stoves into appliances",
      "Quotation PDF shows 3D, top and back views of islands and cabinet groups",
    ],
    fixed: [
      "Number boxes no longer change or add up figures while you type or after you clear them: what you type stays until you pause, press Enter / Tab or leave the box; the mouse wheel no longer changes them",
      "The price library is kept exactly as you leave it: deleted materials no longer come back and edited prices are no longer replaced by defaults after restarting",
      "Freezing while typing or dragging: work is now saved once you pause instead of on every key press, and dragging on room / group plans only saves when you let go",
      "Work is saved immediately when the app is sent to the background or closed; the device is asked to keep the app’s data permanently",
      "Duplicated quotations keep their room layout",
    ],
  },
  {
    version: '2.1.0',
    date: '2026-10-17',
    title: 'Corner cupboards',
    added: [
      'Corner base and corner wall cupboards with their own width on each wall (Width A and Width B), as standalone units or in kitchens',
      'Two styles: L-shaped with two doors meeting in the corner, or diagonal with one angled door; return on the left- or right-hand wall',
      'Corner cupboards build their full cut list: L-shaped or five-sided bottoms, tops and shelves, two backs, end panels, kick boards, L-shaped or diagonal worktop, corner hinges, bi-fold link and optional carousel',
    ],
    updated: [
      'L and U kitchens now start with real corner cupboards (base and wall); the next wall’s cabinets start after the corner’s Width B, with a worktop return over the corner',
      'Kitchen “Base design” list includes L and diagonal corner cupboards; the selected cabinet shows Width B and the corner style',
    ],
  },
  {
    version: '2.0.0',
    date: '2026-10-17',
    title: 'Licensing and the new four-tab layout',
    added: [
      'Licensing: the app opens with an email + 6-digit code from the developer’s authenticator app; each code unlocks 30 days, renewing early keeps the days left',
      'Developer licence manager (PIN protected) with a QR code per customer, plus a command-line licence tool',
      'Dashboard tab: open quotations, drafts (latest 5), closed / invoiced quotations, invoices and receipts, quoted-per-month chart, win rate, quick tools and a + button for a new quotation',
      'Material hub in each quotation: every material and fitting grouped by use, change any of them for the whole job, appliances in drop-downs grouped by type',
      'Reporting tab: all PDF exports, render views, invoice creation and a cost summary in one place',
      'New invoice picker: choose the quotation to invoice from a list (or a blank invoice)',
      'Invoice deviations: extras and credits for work that changed after quoting, each with its reason, shown on the invoice PDF',
      'Developer information: developer, licence status, version history, usage and privacy policies, documentation and hardware requirements for every device type',
    ],
    updated: [
      'Bottom tabs are now Dashboard, Quotation, Invoices and Settings',
      'Quotation tabs: Client details, Design, Material hub, Costing, Material schedule, Reporting',
      'Settings grouped into Customization, Material pricing hub, Diagram (AI) reader, Software backup and Developer information',
    ],
    upgraded: ['Backups, save points and Windows backup files from every earlier version restore and are upgraded automatically (settings, rooms, kitchens, numbering)'],
  },
  {
    version: '1.5.0',
    date: '2026-10-17',
    title: 'Works like desktop software',
    added: [
      'Undo / redo for every change (Ctrl+Z / Ctrl+Y) with buttons in every header',
      'Keyboard shortcuts for all main commands, re-assignable in Settings; Windows menu bar (File, Edit, View, Design, Help)',
      'Save (Ctrl+S) with restorable save points; auto-save every 1–240 minutes; Windows backup files',
      'Insert a cabinet, space, wall-only cabinet, filler or appliance space of any size anywhere in a kitchen; measured wall length with space left and auto-fill',
      'Measure a space: enter W × H × D to see what fits, units sized to fill it and a kitchen that uses the wall exactly',
      'Plan reader: PDF or drawing → room outline, measurements, BICs, kitchen, island, sink and stove positions, design checks and ideas (Anthropic, OpenAI, or paste from ChatGPT)',
      'Refresh (F5) without losing work; render quality setting (phone saver to maximum)',
    ],
    upgraded: [
      'Parts bigger than the board or plank are cut in equal pieces with a joint method, fixings and cleats instead of an error; slat width and gap are adjustable',
      'Recalculation about 30× faster; 3D only redraws while it moves',
      'Windows app uses the main graphics card, GPU drawing and more memory, and offers to reload if it ever stops responding',
    ],
    fixed: ['Android: the app closing itself on heavy 3D (thumbnail memory leak, lighter phone defaults, recovery from lost graphics, larger memory allowance)', 'Hob and sink no longer warn about the worktop edge on standard kitchens'],
  },
  {
    version: '1.4.0',
    date: '2026-10-13',
    title: 'Windows and iPhone',
    added: ['Windows 64-bit app (installer and portable .exe)', 'iPhone / iPad app (Capacitor iOS) with Files-app PDF saving'],
  },
  {
    version: '1.3.0',
    date: '2026-10-13',
    title: 'Independent compartments and editable rooms',
    added: ['Room walls with any length, direction and height; L-shaped and angled rooms; close the room'],
    updated: ['Splitting a compartment only divides that compartment; splits can be nested and merged'],
  },
  {
    version: '1.2.0',
    date: '2026-10-13',
    title: 'Rooms, hobs and downloads',
    added: [
      'Room layout with wall heights, windows, doors and open-plan openings with RC beams',
      'Separate appliance categories; 2–6 plate gas and electric hobs with downdraft extractors',
      'Hob / sink distance from the worktop edges; custom light positions',
      'Quotation, invoice and receipt PDFs download to the device',
    ],
  },
  {
    version: '1.1.0',
    date: '2026-10-13',
    title: 'Kitchens and finishes',
    added: [
      'Linked kitchen runs (straight, L, U) with wall, base and tall cabinets',
      'Side and back finish panels, overhangs, kick boards, legs or no legs',
      'Lighting (types, colour temperatures, colours), gloss / matte rendering',
      'Wood and glass doors with opening directions, flaps and sliding doors',
      'Handles, push-to-open, runners, hinges and kitchen accessories; built-in or standalone units',
      'Designs attached to quotations; tap the 3D render to edit',
    ],
    updated: ['App renamed to WoodQuote by 2601'],
  },
  {
    version: '1.0.0',
    date: '2026-10-13',
    title: 'First release',
    added: [
      'Quotations for TV stands, kitchen units, islands, built-ins and wardrobes with 3D render and visual editor',
      'AI diagram reader (plan, sketch or 3D → priced units)',
      'Custom quotation header and footer; invoices and receipts with discount, deposit and balance',
      'Editable material, transport, glass and aluminium costs; cutting optimiser with used vs lost cost; bill of materials with accessories',
    ],
  },
];

export const CURRENT_VERSION = CHANGELOG[0].version;
