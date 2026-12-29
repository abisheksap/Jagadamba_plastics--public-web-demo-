# Product display models

These are original, photo-referenced display meshes made for this website from the supplied products.zip. The generated registry contains 46 catalogue identities using 41 primary meshes and three optional single-pipe meshes:

| Group | Models |
| --- | --- |
| Tanks | Green and black Jagadamba tanks with seven broad body bands, smooth shoulder/skirt, radial lifting supports, recessed lid, and photo-extracted JP/Jagadamba wordmark |
| Pipes | Blue borewell casing and orange drainage with continuous flared sockets; four-pipe PVC, CPVC and HDPE arrangements, plus separately activated single-pipe details; original vertical printing and longitudinal stripes |
| CPVC fittings | Compact 90° elbow, 45° elbow, socket coupler, reducer bush, brass and plastic male adapters, female adapter, cross tee, reducing tee, blue-handle ball valve, end plug, ivory pipe clip, concealed valve, triple brass outlet |
| PVC fittings | Double-socket coupler with recessed sealing ring, end cap, 45° bend, single and double tee, P-trap, 44-hole square and round grilles, steel clip, single and double inspection tees, cleaning pipe, reducer tee, Y and inspection Y fittings, multi-floor and nahani traps, plain and inspection 87.5° bends, concentric reducer |

Each GLB is self-contained and includes its display materials. The brand mark is extracted from the supplied photograph. The original three models also include editable OBJ geometry; use the GLB for materials and the embedded label. Aliases share a mesh only where the catalogue uses the same product photograph.

Shapes use relative units. Hidden surfaces, wall thicknesses, and proportions are estimated from a single view. These are illustrative catalogue models, not dimensioned CAD or representations of a specific purchasable size. Product specifications remain authoritative.

Regenerate with npm run models:generate. The source is in scripts/generate-product-models.mjs; src/data/productModelCatalog.ts records each exact name, category, source image, initial camera and content-versioned URL. A changed product photo disables the old mesh. Ambiguous or mislabeled reference photos are excluded from the model registry.

The PVC reducer and plain/inspection bend photo mappings correct known catalogue swaps, including legacy hosted references. Custom uploaded images remain untouched. Pipe marks are extracted from the supplied pipe photographs, separately from the tank label.

The multi-floor trap uses curved chamber panels with four socket cutouts, thin rolled lips, a closed base, and the raised half-deck and dogleg baffle visible in its source photo. The initial view exposes the interior and all four branches. Hidden construction and dimensions remain illustrative.

The original catalogue photographs remain the default product view. Models load only after a visitor chooses a 3D view; a reference-photo inset stays visible while rotating. The homepage portrait has no 3D button.

The pale image-background watermark uses the existing public/images/logo.png through CSS. It is decorative, receives no pointer events, and does not modify the product photographs or the meshes' colours.
