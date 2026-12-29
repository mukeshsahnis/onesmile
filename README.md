# One Smile Dental Care

A high-performance, SEO-first dental clinic website built with **Astro**, **Tailwind CSS v4**, and **DaisyUI v5**. Designed around topical authority, content relationships, and local SEO optimizations.

---

## 🚀 Tech Stack

- **Framework**: [Astro (v7)](https://astro.build/) - Ultra-fast static site generator.
- **Styling**: [Tailwind CSS (v4)](https://tailwindcss.com/) & [DaisyUI (v5)](https://daisyui.com/) - Responsive, CSS-first custom theme layout.
- **Transitions**: Astro's ClientRouter - Fluid client-side page routing.
- **SEO & Feeds**: `@astrojs/sitemap` (automated sitemaps) & `@astrojs/rss` (automated blog RSS feeds).
- **Content Management**: Astro Content Collections with strong **Zod** schema validations.

---

## 🛠️ Local Setup

Follow these steps to set up the project on your local machine:

### Prerequisites

Make sure you have Node.js installed:
- **Node.js**: `>=22.12.0`
- **npm**: `>=10.0.0`

### 1. Clone the Repository

```bash
git clone https://github.com/mukeshsahnis/onesmile.git
cd onesmile
```

### 2. Install Dependencies

Install the required packages:

```bash
npm install
```

### 3. Start the Development Server

Run the development server locally (usually mounts at `http://localhost:4321/`):

```bash
npm run dev
```

### 4. Build for Production

Compile a production-ready, highly optimized static build:

```bash
npm run build
```

### 5. Preview the Production Build

Serve your locally built `/dist` directory to test production behaviors (routing, transitions, sitemaps):

```bash
npm run preview
```

---

## 📂 Content Collections & Directory Structure

The website leverages Astro's **Content Layer API** to manage dynamic data models located under `src/content/`:

### 🦷 Services (`src/content/services/`)
Represents the 14 dental procedures. Each file is a Markdown (`.md`) file matching the schema defined in `src/content.config.ts`.
- **Key Fields**: `title`, `description` (SEO), `image`, `summary` (Excerpt), `order` (Sort position), `benefits` (List of strings), `faqs` (Structured questions/answers), and `relatedServices` (IDs of other services).
- **SEO Benefit**: Generates dynamic Schema.org `FAQPage` markup and `OfferCatalog` entries.

### ✍️ Blog (`src/content/blog/`)
Represents article guides written by clinical authors.
- **Key Fields**: `title`, `description`, `pubDate`, `heroImage`, `author`, `category`, `tags`, and `relatedServices` (IDs of services discussed in the post).
- **SEO Benefit**: Generates `BlogPosting` structured metadata and establishes bidirectional internal linking between guides and treatments.

---


## SEO redirects and validation

Legacy URLs and their equivalent current pages are mapped in
`src/legacy-redirects.mjs`. GitHub Pages serves static files, so Astro generates
zero-second HTML refresh redirects with destination canonical links, not HTTP
301 responses. Keep these files available for existing links and bookmarks.
Pages with no equivalent replacement (for example, removed account pages or
articles) should remain 404s rather than redirecting to unrelated content.

`npm run build` also runs `npm run check:seo`. This checks the generated
redirects, destination pages, canonical URLs, sitemap exclusions and internal
page links. Run it before deployment; `dist/` must exist when running the check
on its own.

The GitHub Pages workflow deploys pushes to `main`. After deployment:

1. Verify the old treatment URLs open their matching `/treatments/` pages.
2. Use Search Console URL Inspection on the final gum-treatment and
   crowns-and-bridges URLs, including a live test. Request indexing if appropriate.
3. Confirm important current URLs are indexed; the sitemap should contain the
   24 current pages, without legacy aliases.
4. Expect old aliases to be reported as redirects or excluded pages after
   recrawling. A zero-exclusion count is not the goal. Do not validate the entire
   404 group as fixed while intentionally removed URLs still return 404.

## 📄 License

This project is proprietary and built specifically for One Smile Dental Care. All assets, images, and content rights are reserved.

---
*Last deployed: July 2026*

## Image and structured-data checks

Website photos are imported from `src/assets/` and rendered with Astro's native
`Image` component from `astro:assets`. Astro generates responsive WebP variants,
dimensions and `srcset` during the normal build. On tall screens the homepage
also offers a centered portrait AVIF from `getImage()`. The preload and
`<source>` share the same media query, sizes and candidates so the browser
can reuse a single download. Other screens use the WebP fallback. Homepage,
treatment and article heroes use Astro's `priority` option.

Treatment and blog frontmatter uses relative paths such as
`image: "../../assets/treatments/veneers.jpg"`. The content schemas use Astro's
`image()` helper to validate and load image metadata. Fixed page images use
ordinary file imports. Remote reviewer avatars remain regular `<img>` elements
with explicit dimensions.

Existing files in `public/` are retained as compatibility copies for historical
image links, structured data and social-sharing URLs. They are not the source of
rendered photo variants. Add new website photos to `src/assets/`; add a public
copy only when a stable external URL is needed. If replacing an existing photo,
update its public compatibility copy too when appropriate.

See [Astro's image documentation](https://docs.astro.build/en/guides/images/).

SEO checks now verify one H1 per canonical page, breadcrumb destinations, image
dimensions and generated image files as well as redirects and canonicals.
The public Google Maps listing was checked on October 23, 2026: its hours,
phone, website and booking link match the site. Dentist schema coordinates
now match the listing's place coordinates (26.842879, 80.9941769).

Before expanding clinical treatment guidance, have the dentist confirm the
content and any costs, qualifications or review dates. Do not label unreviewed
content as clinically reviewed. Ahrefs custom events measure contact intent.
Keep clicks and form submissions separate from confirmed appointments and
avoid adding the automatic outbound click count to custom clicks. Run
`npm run check:enquiries` after building to check event tags and the form.

## Automatic Google reviews

The homepage supports the 10 newest reviews through the Google Business Profile
API. See [setup and operation](docs/google-reviews.md). The integration stays
disabled until Google API access, OAuth secrets and the GitHub repository variable
are configured. No credentials or review snapshots are committed.


## Font and logo performance

Outfit and Plus Jakarta Sans are self-hosted using the licensed
`@fontsource-variable` packages. Their CSS is bundled into the site stylesheet;
WOFF2 files are emitted as fingerprinted `/_astro/` assets. `font-display: swap`
keeps fallback text visible while fonts load, and unicode ranges limit downloads
to the subsets a page uses. The Latin heading font preload uses the same URL
as the stylesheet. On tall homepage screens the portrait hero gets preload
priority and the stylesheet requests the font normally. Other pages keep
the heading preload. The font licenses are in `public/fonts/`.
Do not reintroduce the external Google Fonts stylesheet.

Header and footer logos render at approximately 98 × 48 CSS pixels. Their `sizes`
and 100/200/300/400px image candidates match that display size and common device
pixel ratios. Update both if the logo's rendered size changes.
Astro generates a 96px-wide PNG for the browser tab from the same logo.
Keep the full-size public logo available for structured data.

The One Smile theme excludes unused daisyUI components in `src/styles/global.css`.
When adding a new component, check that its name is absent from `exclude`.

### Cache headers: hosting follow-up

The current GitHub Pages deployment serves `/_astro/` files with
`Cache-Control: max-age=600`. These are HTTP response headers, not HTML settings;
adding a Netlify-style `_headers` file or a meta tag will not configure them here.
No hosting or DNS changes are included in the font/logo optimization.

If a CDN or hosting provider with configurable headers is introduced, set a long
browser cache lifetime for fingerprinted `/_astro/` assets, for example:
`Cache-Control: public, max-age=31536000, immutable`. Keep HTML, robots.txt,
sitemaps, and mutable public assets out of that immutable rule. Verify the actual
response headers after deployment. Do not delay the local font/logo fixes for a
hosting migration, and do not disable Google Ads or Ahrefs merely to improve a
Lighthouse score.
