# Product display models

These are original, photo-referenced display meshes made for this website from the supplied products.zip. The generated registry contains 46 catalogue identities using 41 primary meshes and three optional single-pipe meshes:

| Group | Models |
| --- | --- |
| Tanks | Green and black Jagadamba tanks with seven broad body bands, smooth shoulder/skirt, radial lifting supports, recessed lid, and photo-extracted JP/Jagadamba wordmark |
| Pipes | Blue borewell casing and orange drainage with continuous flared sockets; four-pipe PVC, CPVC and HDPE arrangements, plus separately activated single-pipe details; original vertical printing and longitudinal stripes |
| CPVC fittings | Compact 90° elbow, 45° elbow, socket coupler, reducer bush, brass and plastic male adapters, female adapter, cross tee, reducing tee, blue-handle ball valve, end plug, ivory pipe clip, concealed valve, triple brass outlet |
| PVC fittings | Double-socket coupler with recessed sealing ring, end cap, 45° bend, single and double tee, P-trap, 44-hole square and round grilles, steel clip, single and double inspection tees, cleaning pipe, reducer tee, Y and inspection Y fittings, multi-floor and nahani traps, plain and inspection 87.5° bends, concentric reducer |

Each GLB is self-contained and includes its display materials. Tanks and pipes retain printing extracted from the supplied photographs. All 34 fitting assets carry shallow, surface-conforming embossed branding traced from the existing JP logo and Jagadamba wordmark; small clips and grille borders use the wordmark where space is limited. Marks are attached to their moulding, avoiding sockets and threads. The original three models also include editable OBJ geometry, including the fitting brand geometry; use the GLB for materials and printed labels. Aliases share a mesh only where the catalogue uses the same product photograph.

Satin plastic finishes use restrained clearcoat, with distinct cream fittings, tan CPVC pipe, neutral grey PVC, and reflective brass/steel. Crease-aware normals keep socket lips and reducer shoulders sharp while radial walls remain smooth. The reducer bush has a photo-matched thin flange, wider bore and shallow wordmark around the visible top annulus; the PVC reducer carries its wordmark on its conical shoulder. The viewer adds a small local moulded-surface texture and a baked softbox environment, with no external lighting download.

Cut pipe and socket ends have flat annular faces with small edge breaks proportional to the wall thickness. The reducer bush has a flat flange face and straight outer band, and PVC socket collars have distinct planar steps. Crease normals separate these faces from their cylindrical walls while preserving the photographed curves of bends and tank shoulders.

The viewer renders above screen resolution within a fixed pixel budget, with multisample antialiasing and a restrained detail pass. Detail enhancement is limited to opaque interiors and existing local colours to avoid bright outlines or colour shifts. Tone mapping runs once at final output. Devices without float colour targets retain the native renderer. All rendering, including the detail pass, stops while the view is idle.

Shapes use relative units. Hidden surfaces, wall thicknesses, and proportions are estimated from a single view. These are illustrative catalogue models, not dimensioned CAD or representations of a specific purchasable size. Product specifications remain authoritative.

Regenerate with `npm run models:generate`, or update selected existing assets with `npm run models:generate -- pvc-end-cap pvc-reducer`. The source is in scripts/generate-product-models.mjs; src/data/productModelCatalog.ts records each exact name, category, source image, initial camera and content-versioned URL. A changed product photo disables the old mesh. Ambiguous or mislabeled reference photos are excluded from the model registry.

Brand placement and relief are defined in scripts/product-branding.mjs. To retrace changed company artwork, run `py scripts/generate-brand-outline.py` with Pillow installed, then regenerate the models. The checked-in brand-outline.json keeps normal model generation independent of Python. No runtime fonts, texture hosts or decoder services are required.

The PVC reducer and plain/inspection bend photo mappings correct known catalogue swaps, including legacy hosted references. Custom uploaded images remain untouched. Pipe marks are extracted from the supplied pipe photographs, separately from the tank label.

The multi-floor trap uses curved chamber panels with four socket cutouts, thin rolled lips, a closed base, and the raised half-deck and dogleg baffle visible in its source photo. The initial view exposes the interior and all four branches. Hidden construction and dimensions remain illustrative.

The original catalogue photographs remain the default product view. Models load only after a visitor chooses a 3D view; a reference-photo inset stays visible while rotating. The homepage portrait has no 3D button.

The pale image-background watermark uses the existing public/images/logo.png through CSS. It is decorative, receives no pointer events, and does not modify the product photographs or the meshes' colours.
