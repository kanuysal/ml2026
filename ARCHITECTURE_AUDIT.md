# Mina Lidya Haute Couture — Phase 1 Architecture & Reference Audit

**Workspace:** `D:\2026 siteler\ML2026`  
**Target Platform:** `https://minalidya.com`  
**Stack Goal:** Pure Astro 5 (Static Output + Cloudflare Pages Functions) · Tailwind CSS v4 · Strict TypeScript · Vanilla TS WebGL2/Three.js Modules (`three ^0.186.1`, `gsap`, `lenis`) · Zero Framework Bloat.

---

## 1. Real Brand Metadata & Taxonomy (`./REFERANSLAR/Elite Couture`)

Audited from `src/i18n/tr.json`, `src/i18n/en.json`, `src/i18n/es.json`, `src/components/Header.astro`, `src/components/Footer.astro`, `src/pages/contact.astro`, and `src/data/products.json` (289 legacy records):

### Brand Identity & Ecosystem
- **Brand Name:** Mina Lidya Haute Couture / Mina Lidya Elite Couture
- **Primary Domain:** `https://minalidya.com` (legacy subdomain referenced: `https://atelier.minalidya.com`)
- **Ecosystem Domains:** `minalidya.com` (flagship), `minalidya.es` (Spain / EU operations), `minalidya.wedding` (global bridal editorial)
- **Brand Heritage:** Bridges Valencia's avant-garde bridal design codes with Bursa / Anatolian handcraft — French laces, Italian silks, bespoke virtual fitting (*Sanal Prova*), remote rental (*Uzaktan Kiralama*), and B2B wholesale.
- **Socials:**
  - Instagram: `https://instagram.com/minalidyagelinlik`
  - Facebook: `https://facebook.com/minalidyagelinleri`

### Showrooms & Contact
| Location | Address | WhatsApp / Phone | Email |
| :--- | :--- | :--- | :--- |
| **İnegöl / Bursa (TR Flagship)** | Kasım Efendi Cd. No.25, İnegöl, Bursa | `+90 542 113 1641` (`905421131641`) | `store@minalidya.com` |
| **Alcoy / Valencia (ES / EU)** | Alcoy, C. Valenciana, Spain | `+34 632 623 300` (`34632623300`) | `dilara@minalidya.wedding` |

### Category & Line Taxonomy
In `products.json` (`289` items), Mina Lidya organizes bridalwear across **21 raw WordPress slugs** cleanly split into two primary couture lines (`classic` vs. `modest` [Tesettür]):

- **Core Normalized Categories (11):**
  1. `gelinlik` *(Wedding / Bridal)* — Modest counterpart: `tesettur-gelinlik`
  2. `nikah` *(Civil Ceremony)* — Modest counterpart: `tesettur-nikah`
  3. `nisan-elbisesi` *(Engagement)* — Modest counterpart: `tesettur-nisanlik`
  4. `soz-elbisesi` *(Promise)* — Modest counterpart: `tesettur-soz-elbisesi`
  5. `kina-elbisesi` *(Henna)* — Modest counterpart: `tesettur-kinalik`
  6. `kaftan` *(Kaftan)* — Modest counterpart: `tesettur-kaftan`
  7. `salvar` *(Shalwar)* — Ceremonial classic/traditional
  8. `after-party` *(After Party)* — Modest counterpart: `tesettur-after-party`
  9. `abiye` *(Evening Couture)* — Modest counterpart: `tesettur-abiye`
  10. `buyukbeden` *(Curvy / Plus Size)* — Modest counterpart: `tesettur-curvy`
  11. `outlet` *(Atelier Archive / Outlet)* — Modest counterpart: `tesettur-outlet`

- **Structured Technical Attributes (`mappedAttributes`):**
  - `Etek Kesimi` (Silhouette): `A Kesim`, `Prenses`, `Balık`, `Helen`, `Midi`, `Maxi`, `Mini`, `Yırtmaçlı`, `Çift Etek`, `Şalvar`
  - `Kumaş` (Fabric): `Fransız Dantel`, `İşlemeli Dantel`, `Saten`, `Tül`, `Kadife`, `Şifon`, `Kasnak El İşlemesi`, `El İşlemesi`, `Taş Püsküllü`, `Üç Boyutlu Çiçek`, `Tüy Detaylı`
  - `Yaka` (Neckline): `Hakim Yaka`, `Kalp Yaka`, `Kayık Yaka`, `V Yaka`, `Derin V Yaka`, `Straplez`, `Kare Yaka`, `Yuvarlak Yaka`, `Halter Yaka`, `M Yaka`, `Taç Yaka`
  - `Kol` (Sleeve): `Uzun Kol`, `Kolsuz`, `İspanyol Kol`, `Düşük Kol`, `Karpuz Kol`, `Balon Kol`, `Madonna Kol`, `Tek Kollu`, `Tek Omuz`, `İp Askılı`, `Spagetti Askı`, `Kalın Askılı`, `Asimetrik Kol`, `Kısa Kol`
  - `Tesettür Uyumu` (Modest Fit): `Evet` (`modest`), `Hayır` (`classic`), `Evet, Hayır` (`both`)
  - `Satılık / Kiralama`, `Çoklu Kullanım`, `Renk`, `Beden`, `Marka`

---

## 2. Codrops Reference Audits & Unified Vanilla TS Architecture

### A. `./REFERANSLAR/mainpage` (`codrops-paper-main`) → `src/lib/webgl/homePaper.ts`
- **Original Stack:** Nuxt 4 (`^4.5.2`), Vue 3 (`^3.5.41`), Tailwind CSS v4 (`@tailwindcss/vite`), `lenis ^1.3.26`, `@lama/domgl` (custom WebGPU compositor), `@domgl/motion`, WGSL shaders (`app/shaders/paper.ts`, `app/gl/paperPost.ts`, `app/materials/lens.ts`, `seam.ts`, `slide.ts`).
- **Rendering Mechanics:**
  - **Paper Warp & Relief (`paperWarp`, `paperSheet`, `PaperPost`):** Value-noise + iterative swirl warp (`WARP_EPOCH = 118`, `SWIRL_ITERATIONS = 10`) combined with procedural Voronoi-like fold creases (`sheetFolds`) and dual-octave crumpled paper normals (`crumplesShape`), lit by a directional vector (`normalize(vec3(1, 2, 1))`) and driven by scroll position + pointer inertia (`paperHandNear`).
  - **Seam Divider (`seam.ts`):** Scroll-velocity-reactive ragged paper edge separating light (`#FAF8F5`) and dark (`#0D0D0D`) editorial bands with a crisp anti-aliased hairline rule.
  - **Lens Hover (`lens.ts`):** Pointer-centered 17-sample chromatic dispersion fan & optical bulge (`tan` radial distortion) on editorial imagery.
  - **Micro-interaction (`SiteButton.vue`):** CSS custom-property `--open` (`@property --open` numeric interpolation, `700ms cubic-bezier(0.16, 1, 0.3, 1)`) driving an `inset` `clip-path` wipe with counter-rotating `180deg` inner label rider.
- **Unified Astro Target (`src/lib/webgl/homePaper.ts`):**
  - Ported from WGSL/`@lama/domgl` to **pure Three.js WebGL2 / GLSL** fullscreen shader + DOM-tracked plane meshes synced to **Lenis** scroll velocity and pointer inertia.
  - **Fallback Strategy:** Detects WebGL2 context + `navigator.userAgent` (Instagram/TikTok/Facebook in-app WebViews or reduced motion). On fallback, renders static CSS hairline seams (`rgba(13,13,13,0.12)`) and pure CSS hover/clip-path transitions at zero GPU cost.

### B. `./REFERANSLAR/galeri` (`atelier-ui-codrops-main`) → `src/lib/webgl/coutureSphere.ts`
- **Original Stack:** Next.js `16.3.8`, React `19.2.8`, `@react-three/fiber ^9.8.1`, `@react-three/drei`, `@react-three/postprocessing`, `three ^0.186.1`, `lenis ^1.3.26`, `motion ^14.0.0`, Tailwind v4.
- **Rendering Mechanics:**
  - **Spherical Spatial Grid (`sphere-gallery.tsx`):** Distributes subdivided `PlaneGeometry(tile.width, tile.height, 24, 24)` tiles along latitude/longitude rings (`rows: 7`, `columns: 12`, `latitudeRange: 85°`).
  - **Vertex Morph (`TileMaterial`):** Morphs tile vertices smoothly between curved spherical surface coordinates and a flat plane via `uFocus` (`mix(spherePosition, position, uFocus)`), while the fragment shader handles aspect-fit framing, SDF rounded bounds (`uRadius = 0` for Vogue Brutalism), and 3-octave fBm noise dissolve (`uDissolve`) with luminous rim highlight.
  - **Lens Blur Post-Pass (`LensBlurMaterial`):** Offscreen `WebGLRenderTarget` (FBO) sampled 24 times radially with edge dispersion driven by camera Z velocity (`uMotion`).
  - **Peek Navigation:** Renders adjacent prev/next preview tiles beside the focused garment (`PEEK_DEPTH = 1.5`).
- **Unified Astro Target (`src/lib/webgl/coutureSphere.ts`):**
  - Re-implemented as a zero-React Vanilla TypeScript class (`CoutureSphere`) using raw `THREE.WebGLRenderer`, `THREE.ShaderMaterial`, `THREE.Raycaster`, `THREE.WebGLRenderTarget`, and **GSAP** for `uFocus`, `uDissolve`, and camera focus easing (`power3.inOut` / custom cubic bezier).
  - **Fallback Strategy:** If WebGL2 is unavailable, constrained (e.g., Instagram in-app browser low-memory heuristic), or user toggles `3D / GRID` mode, cleanly renders an editorial `3:4` CSS Grid archive.

### C. `./REFERANSLAR/singleproduct` (`leafthrough-main`) → `src/lib/webgl/editorialMagazine.ts`
- **Original Stack:** Pure TypeScript library built directly on `three ^0.186.1` (`src/LeafThrough.ts`, `src/spread/SpreadEngine.ts`, `src/single/SingleEngine.ts`, `src/plain/PlainEngine.ts`, `src/paper/paperMaterial.ts`).
- **Rendering Mechanics:**
  - **Dual Engine (`SpreadEngine` vs `SingleEngine`):** Responsive `matchMedia` switches between an open two-page couture spread (desktop) and a single-page vertical roll-around-cone layout (mobile).
  - **Realistic Paper Physics (`spreadSheet.ts` & `paperMaterial.ts`):** `64 × round(64 * aspect)` subdivided mesh with precomputed 3-octave `aNoise` vertex attribute, resting spine bulge (`sheetRestingLift`), constant-curvature fold/curl (`uFold`, `uCurl`, `uBendAngle`), procedural paper grain + ink gloss (`onBeforeCompile` on `MeshStandardMaterial`), and analytical spine contact shadow (`sheetContactShadow`).
  - **iOS Safari Shadow Fix (`softensBasicShadows`):** Explicitly switches from `PCFShadowMap` to `BasicShadowMap` + custom shader softening on Three.js `>=0.182` to avoid iOS Safari hardware depth comparison artifacts.
  - **Built-in Graceful Fallback (`PlainEngine`):** Automatically renders accessible, swipeable/clickable DOM pages if `WebGLRenderer` fails to initialize or `prefers-reduced-motion` / `plain: true` is requested.
- **Unified Astro Target (`src/lib/webgl/editorialMagazine.ts`):**
  - Encapsulates the pure TS `SpreadEngine` / `SingleEngine` / `PlainEngine` pipeline tailored to `3:4` (`pageAspect = 4/3`) vertical couture lookbook spreads, integrating `IntersectionObserver` pausing, progressive WebP page preloading, and instant fallback to `PlainEngine` in iOS/Instagram in-app browsers.

---

## 3. Unified Dependency Specification (Root `package.json`)

| Package | Version | Role |
| :--- | :--- | :--- |
| `astro` | `^5.x` | Core static site generator & Islands architecture |
| `@astrojs/cloudflare` / Functions | Static + `/functions/api/` | Cloudflare Pages deployment & Phase 3 Studio APIs |
| `@astrojs/sitemap` | `^3.x` | Automated multilingual sitemap (excluding `hidden` drafts) |
| `tailwindcss` + `@tailwindcss/vite` | `^4.x` | Vogue Brutalism design tokens (`0px` radius, `3:4` vertical ratios) |
| `three` + `@types/three` | `^0.186.1` / `^0.186.0` | Single shared WebGL2 engine across Home, Sphere & Magazine |
| `gsap` | `^3.15.0` | Timeline choreography, shader uniform tweens, ScrollTrigger |
| `lenis` | `^1.3.26` | Smooth inertial scroll & velocity signal for WebGL shaders |
| `typescript` | `^5.9.3` | Strict TypeScript (`strict: true`, `0 errors`) |
| `sharp` | `^0.34.5` *(devDependency)* | WooCommerce image harvesting & vertical WebP optimization |

**Strict Exclusion Rule:** No React, Vue, Svelte, or Nuxt runtime dependencies. All 3D/motion modules live in `src/lib/webgl/` as framework-agnostic Vanilla TypeScript.
