# Product display models

These are original, photo-referenced display meshes made for this website from the supplied products.zip. The generated registry contains 28 catalogue identities using 24 distinct meshes:

| Group | Models |
| --- | --- |
| Tanks | Green and black Jagadamba tanks |
| Pipes | Blue borewell casing, orange drainage, pale PVC, ivory CPVC and black HDPE bundles |
| CPVC fittings | Compact 90° elbow, 45° elbow, socket coupler, reducer bush, brass and plastic male adapters, female adapter, cross tee |
| PVC fittings | Coupler, end cap, 45° bend, single and double tee, P-trap, square and round grilles, steel pipe clip |

Each GLB is self-contained and includes its display materials. The brand mark is extracted from the supplied photograph. The original three models also include editable OBJ geometry; use the GLB for materials and the embedded label. Aliases share a mesh only where the catalogue uses the same product photograph.

Shapes use relative units. Hidden surfaces, wall thicknesses, and proportions are estimated from a single view. These are illustrative catalogue models, not dimensioned CAD or representations of a specific purchasable size. Product specifications remain authoritative.

Regenerate with npm run models:generate. The source is in scripts/generate-product-models.mjs; src/data/productModelCatalog.ts records each exact name, category, source image, initial camera and content-versioned URL. A changed product photo disables the old mesh. Ambiguous or mislabeled reference photos are excluded from the model registry.

The original catalogue photographs remain the default product view. Models load only after a visitor chooses a 3D view; a reference-photo inset stays visible while rotating. The homepage portrait has no 3D button.
