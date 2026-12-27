/**
 * generate_public_discovery.js
 * Builds pre-rendered clinic discovery pages, static sitemap, and initial directory HTML
 * using only genuine, published clinics approved for public listing.
 */

const fs = require('fs');
const path = require('path');

let dotenv;
try {
  dotenv = require('dotenv');
} catch (e) {
  try {
    dotenv = require(path.join(__dirname, 'backend', 'node_modules', 'dotenv'));
  } catch (err) {}
}

if (dotenv) {
  const backendEnvPath = path.join(__dirname, 'backend', '.env');
  if (fs.existsSync(backendEnvPath)) {
    dotenv.config({ path: backendEnvPath });
  } else {
    dotenv.config();
  }
}

let createClient;
try {
  createClient = require('@supabase/supabase-js').createClient;
} catch (e) {
  try {
    createClient = require(path.join(__dirname, 'backend', 'node_modules', '@supabase', 'supabase-js')).createClient;
  } catch (err) {}
}

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

// Accept --fail-on-empty flag (used by Vercel build) or FAIL_ON_EMPTY env var.
// When set: missing credentials or zero results abort the build instead of silently keeping stale files.
const FAIL_ON_EMPTY = process.argv.includes('--fail-on-empty') ||
  process.env.FAIL_ON_EMPTY === 'true';

// Accept --out-dir flag (e.g. --out-dir dist) for dedicated build output directory
const outDirArg = process.argv.find(a => a.startsWith('--out-dir='));
const outDirVal = outDirArg
  ? outDirArg.split('=')[1]
  : (process.argv.indexOf('--out-dir') !== -1 ? process.argv[process.argv.indexOf('--out-dir') + 1] : null);
const OUT_DIR = outDirVal ? path.resolve(__dirname, outDirVal) : __dirname;

/**
 * Prepares the dedicated output directory by copying only deployable frontend assets:
 * - Top-level public HTML files
 * - assets/ directory (css, js, images, fonts)
 * - robots.txt and config.js
 * Explicitly excludes backend/, node_modules/, .git/, .env*, test files, etc.
 */
function prepareDistDirectory(targetDir) {
  if (targetDir === __dirname) return;
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  // 1. Copy top-level .html files
  const entries = fs.readdirSync(__dirname, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.html')) {
      fs.copyFileSync(
        path.join(__dirname, entry.name),
        path.join(targetDir, entry.name)
      );
    }
  }

  // 1b. Copy content subdirectories (features, guides)
  const contentDirs = ['features', 'guides'];
  for (const dirName of contentDirs) {
    const srcDir = path.join(__dirname, dirName);
    const dstDir = path.join(targetDir, dirName);
    if (fs.existsSync(srcDir)) {
      fs.cpSync(srcDir, dstDir, { recursive: true });
    }
  }

  // 2. Copy assets directory
  const srcAssets = path.join(__dirname, 'assets');
  const dstAssets = path.join(targetDir, 'assets');
  if (fs.existsSync(srcAssets)) {
    fs.cpSync(srcAssets, dstAssets, { recursive: true });
  }

  // 3. Copy public config and robots.txt
  const publicFiles = ['robots.txt', 'config.js'];
  for (const pf of publicFiles) {
    const srcPf = path.join(__dirname, pf);
    if (fs.existsSync(srcPf)) {
      fs.copyFileSync(srcPf, path.join(targetDir, pf));
    }
  }

  console.log(`[generate_public_discovery] Prepared clean frontend dist at: ${targetDir}`);
}

if (!createClient || !supabaseUrl || !supabaseKey) {
  if (FAIL_ON_EMPTY) {
    console.error(
      '[generate_public_discovery] FATAL: Supabase credentials not available in build environment. ' +
      'Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY as Vercel environment variables. Failing build.'
    );
    process.exit(1);
  }
  if (OUT_DIR !== __dirname) {
    prepareDistDirectory(OUT_DIR);
    // Copy existing committed sitemap and clinic directory if present
    const srcSitemap = path.join(__dirname, 'sitemap.xml');
    if (fs.existsSync(srcSitemap)) {
      fs.copyFileSync(srcSitemap, path.join(OUT_DIR, 'sitemap.xml'));
    }
    const srcClinic = path.join(__dirname, 'clinic');
    if (fs.existsSync(srcClinic)) {
      fs.cpSync(srcClinic, path.join(OUT_DIR, 'clinic'), { recursive: true });
    }
  }
  console.log('[generate_public_discovery] Supabase credentials or library not available; preserving committed static discovery pages.');
  process.exit(0);
}

const DOMAIN = 'https://www.dentalsmart.tech';

function esc(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSuspectedSeedOrDemo(clinic) {
  const name = (clinic.name || '').toLowerCase();
  const owner = (clinic.owner_name || '').toLowerCase();
  const email = (clinic.email || '').toLowerCase();
  const slug = (clinic.booking_slug || '').toLowerCase();

  if (email.includes('demo') || email.includes('admin123') || email.includes('pokemondost') || email.includes('idk557711')) return true;
  if (name.includes('pokemon') || name.includes('admin\'s') || name.includes('idk\'s') || name.includes('bright smile')) return true;
  if (owner === 'admin' || owner === 'idk' || owner.includes('pokemon')) return true;
  return false;
}

function renderClinicProfileHtml(clinic) {
  const slug = clinic.booking_slug || clinic.id;
  const canonicalUrl = `${DOMAIN}/clinic/${encodeURIComponent(slug)}`;
  const clinicLocation = [clinic.area, clinic.city].filter(Boolean).join(', ') || clinic.city || 'India';
  const apptSettings = (clinic.appointment_settings && typeof clinic.appointment_settings === 'object') ? clinic.appointment_settings : {};
  const isListingOnly = apptSettings.listing_only === true;
  const seoKeywords = Array.isArray(apptSettings.seo_keywords) ? apptSettings.seo_keywords.filter(Boolean) : [];
  const areasServed = Array.isArray(apptSettings.areas_served) ? apptSettings.areas_served.filter(Boolean) : [];
  const faqs = Array.isArray(apptSettings.faqs) ? apptSettings.faqs.filter(f => f && f.q && f.a) : [];
  const galleryImages = Array.isArray(clinic.images) ? clinic.images.filter(u => typeof u === 'string' && u.trim()) : [];

  const pageTitle = isListingOnly
    ? `${esc(clinic.name)} in ${esc(clinicLocation)} | Dentist & Dental Clinic | DentalSmart`
    : `${esc(clinic.name)} – Dental Clinic in ${esc(clinicLocation)} | DentalSmart`;

  const rawAbout = (clinic.about || '').trim();
  const rawMetaDesc = rawAbout.length > 10
    ? (rawAbout.toLowerCase().startsWith((clinic.name || '').toLowerCase())
        ? rawAbout
        : `${clinic.name} in ${clinicLocation}: ${rawAbout}`)
    : (isListingOnly
        ? `${clinic.name} in ${clinicLocation}. View clinic address, contact number, timings, dental treatments, and official website on DentalSmart.`
        : `Book an appointment at ${clinic.name} in ${clinicLocation}. View clinic profile, dental treatments, timings, and fees on DentalSmart.`);
  const trimmedMeta = rawMetaDesc.length > 158
    ? rawMetaDesc.slice(0, 155).replace(/\s+\S*$/, '') + '...'
    : rawMetaDesc;
  const metaDesc = esc(trimmedMeta);

  const coverImg = clinic.cover_image || galleryImages[0] || `${DOMAIN}/assets/clinic-fallback.png`;
  const services = Array.isArray(clinic.services_offered) ? clinic.services_offered : [];
  const specialties = Array.isArray(clinic.specialties) ? clinic.specialties : [];
  const amenities = Array.isArray(clinic.amenities) ? clinic.amenities : [];
  const fullAddress = [clinic.address, clinic.area, clinic.city, apptSettings.state].filter(Boolean).join(', ')
    + (clinic.pincode && !String(clinic.address || '').includes(clinic.pincode) ? ` - ${clinic.pincode}` : '');

  // Truthful JSON-LD Schema (Justdial-grade local SEO, no fake reviews)
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Dentist",
    "name": clinic.name,
    "description": rawAbout || trimmedMeta,
    "url": canonicalUrl,
    "image": galleryImages.length > 0 ? galleryImages : coverImg,
    "address": {
      "@type": "PostalAddress",
      "streetAddress": clinic.address || "",
      "addressLocality": clinic.city || "",
      "addressRegion": apptSettings.state || clinic.city || "",
      "postalCode": clinic.pincode || "",
      "addressCountry": "IN"
    }
  };
  if (clinic.phone) jsonLd.telephone = clinic.phone;
  if (clinic.timings) jsonLd.openingHours = clinic.timings;
  if (clinic.price_range) jsonLd.priceRange = clinic.price_range;
  if (clinic.owner_name) {
    jsonLd.founder = { "@type": "Person", "name": clinic.owner_name };
  }
  if (specialties.length > 0) jsonLd.medicalSpecialty = specialties;
  if (areasServed.length > 0) jsonLd.areaServed = areasServed;
  if (seoKeywords.length > 0) jsonLd.keywords = seoKeywords.join(', ');
  if (services.length > 0) {
    jsonLd.hasOfferCatalog = {
      "@type": "OfferCatalog",
      "name": "Dental Treatments & Services",
      "itemListElement": services.map(s => ({
        "@type": "Offer",
        "itemOffered": {
          "@type": "MedicalProcedure",
          "name": s.name,
          ...(s.description ? { "description": s.description } : {})
        }
      }))
    };
  }
  const sameAsLinks = [
    apptSettings.website,
    ...(Array.isArray(apptSettings.social_links) ? apptSettings.social_links : []),
    apptSettings.google_maps_url
  ].filter(u => typeof u === 'string' && /^https?:\/\//i.test(u));
  if (sameAsLinks.length > 0) jsonLd.sameAs = [...new Set(sameAsLinks)];
  if (clinic.rating && Number(clinic.rating) > 0 && clinic.review_count && Number(clinic.review_count) > 0) {
    jsonLd.aggregateRating = {
      "@type": "AggregateRating",
      "ratingValue": Number(clinic.rating).toFixed(1),
      "reviewCount": Number(clinic.review_count)
    };
  }

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": "Home", "item": `${DOMAIN}/` },
      { "@type": "ListItem", "position": 2, "name": "Clinics Directory", "item": `${DOMAIN}/clinics` },
      { "@type": "ListItem", "position": 3, "name": clinic.name, "item": canonicalUrl }
    ]
  };

  const faqLd = faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqs.map(f => ({
      "@type": "Question",
      "name": f.q,
      "acceptedAnswer": { "@type": "Answer", "text": f.a }
    }))
  } : null;

  const treatmentsHtml = services.length > 0
    ? services.map(s => `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; padding:0.75rem 0; border-bottom:1px solid #f1f5f9;">
          <div>
            <strong>${esc(s.name)}</strong>
            ${s.description ? `<div style="font-size:0.82rem; color:#64748b; margin-top:0.15rem;">${esc(s.description)}</div>` : ''}
          </div>
          <div style="font-weight:600; color:${s.price && Number(s.price) > 0 ? '#0f172a' : '#2563eb'}; font-size:0.85rem; white-space:nowrap;">
            ${s.price && Number(s.price) > 0 ? `₹${Number(s.price).toLocaleString('en-IN')}` : (isListingOnly ? 'Available at Clinic' : 'Consultation')}
          </div>
        </div>
      `).join('')
    : `<p style="color:#64748b; font-size:0.9rem; padding: 1rem 0;">${isListingOnly ? 'Contact the clinic directly for consultation and treatment details.' : 'Direct consultations and treatments available. Select consultation to book.'}</p>`;

  const amenitiesHtml = amenities.length > 0
    ? `
      <div class="content-card">
        <h2 class="card-heading">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          Hygiene, Safety &amp; Amenities
        </h2>
        <div class="amenities-wrap">
          ${amenities.map(a => `<span class="amenity-pill">${esc(a)}</span>`).join('')}
        </div>
      </div>
    `
    : '';

  const galleryHtml = galleryImages.length > 0
    ? `
      <section class="content-card" style="padding:1.25rem;">
        <h2 class="card-heading" style="margin-bottom:0.9rem;">Clinic Photos</h2>
        <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(180px, 1fr)); gap:0.75rem;">
          ${galleryImages.slice(0, 5).map((imgUrl, idx) => `
            <img src="${esc(imgUrl)}" alt="${esc(clinic.name)} photo ${idx + 1}" loading="lazy" style="width:100%; height:155px; object-fit:cover; border-radius:12px; border:1px solid #e2e8f0;" onerror="this.style.display='none'">
          `).join('')}
        </div>
      </section>
    `
    : '';

  const socialLinksHtml = Array.isArray(apptSettings.social_links) && apptSettings.social_links.length > 0
    ? `
      <div style="display:flex; gap:0.6rem; flex-wrap:wrap; margin-top:0.75rem;">
        ${apptSettings.social_links.map(u => {
          const label = u.includes('instagram.com') ? 'Instagram' : (u.includes('facebook.com') ? 'Facebook' : 'Social Profile');
          return `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer" style="flex:1; text-align:center; background:#f8fafc; color:#334155; border:1px solid #e2e8f0; padding:0.55rem 0.75rem; border-radius:8px; font-size:0.85rem; font-weight:600; text-decoration:none;">${label}</a>`;
        }).join('')}
      </div>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${pageTitle}</title>
  <meta name="description" content="${metaDesc}">
  ${seoKeywords.length > 0 ? `<meta name="keywords" content="${esc(seoKeywords.join(', '))}">` : ''}
  <link rel="canonical" href="${canonicalUrl}">
  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="dentalsmart">
  <meta property="og:title" content="${pageTitle}">
  <meta property="og:description" content="${metaDesc}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:image" content="${coverImg}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${pageTitle}">
  <meta name="twitter:description" content="${metaDesc}">
  <meta name="twitter:image" content="${coverImg}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500..700&family=General+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/style.css">
  <link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
  <script type="application/ld+json">
  ${JSON.stringify(jsonLd, null, 2)}
  </script>
  <script type="application/ld+json">
  ${JSON.stringify(breadcrumbLd, null, 2)}
  </script>
  ${faqLd ? `<script type="application/ld+json">\n  ${JSON.stringify(faqLd, null, 2)}\n  </script>` : ''}
  <style>
    :root {
      --font-body: 'General Sans', 'Inter', -apple-system, sans-serif;
      --font-display: 'Fraunces', Georgia, serif;
    }
    body { background-color: #f8fafc; color: #0f172a; min-height: 100vh; display: flex; flex-direction: column; }
    .detail-container { max-width: 1200px; margin: 0 auto; padding: 2rem 1.5rem 5rem; width: 100%; }
    .breadcrumb-nav { font-size: 0.85rem; color: #64748b; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.5rem; }
    .breadcrumb-nav a { color: #2563eb; text-decoration: none; font-weight: 500; }
    .clinic-showcase-header { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 2rem; margin-bottom: 2rem; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.02); }
    .showcase-title { font-family: var(--font-display); font-size: clamp(1.8rem, 3.5vw, 2.4rem); font-weight: 700; color: #0f172a; margin-bottom: 0.25rem; }
    .showcase-doctor { font-size: 1.05rem; font-weight: 600; color: #2563eb; margin-bottom: 1rem; }
    .showcase-meta-row { display: flex; flex-wrap: wrap; gap: 1.5rem; font-size: 0.9rem; color: #475569; }
    .meta-item { display: flex; align-items: center; gap: 0.4rem; }
    .detail-two-col { display: grid; grid-template-columns: 7fr 5fr; gap: 2rem; }
    @media(max-width: 900px) { .detail-two-col { grid-template-columns: 1fr; } }
    .content-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 1.75rem; margin-bottom: 1.5rem; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.02); }
    .card-heading { font-size: 1.15rem; font-weight: 700; color: #0f172a; margin-bottom: 1.25rem; display: flex; align-items: center; gap: 0.5rem; }
    .amenities-wrap { display: flex; flex-wrap: wrap; gap: 0.6rem; }
    .amenity-pill { background: #f8fafc; border: 1px solid #e2e8f0; padding: 0.45rem 0.85rem; border-radius: 8px; font-size: 0.85rem; font-weight: 500; color: #334155; }
    .sticky-booking-card { background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 1.75rem; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.04); position: sticky; top: 2rem; }
    .btn-proceed-booking { display: flex; align-items: center; justify-content: center; gap: 0.5rem; width: 100%; background: #2563eb; color: white; padding: 0.95rem; border-radius: 10px; font-weight: 600; font-size: 1rem; text-decoration: none; transition: background 0.2s; }
    .btn-proceed-booking:hover { background: #1d4ed8; }
    .instant-confirm-badge { background: #f3f4f6; color: #4b5563; font-size: 0.75rem; font-weight: 600; padding: 0.25rem 0.6rem; border-radius: 9999px; display: inline-flex; align-items: center; gap: 0.35rem; }
  </style>
</head>
<body>

  <!-- HEADER -->
  <header style="background: white; border-bottom: 1px solid #e2e8f0; padding: 1rem var(--space-6); position: sticky; top: 0; z-index: 100;">
    <div style="max-width: var(--content-wide); margin: 0 auto; display: flex; justify-content: space-between; align-items: center;">
      <a href="/" class="brand" aria-label="dentalsmart home" style="display:flex; align-items:center; gap:0.6rem; text-decoration:none; color:inherit;">
        <img src="/assets/logo-mark.svg" alt="" width="32" height="32" style="display:block;flex-shrink:0;" aria-hidden="true">
        <span class="brand-name" style="font-weight:700; font-size:1.25rem;">dentalsmart</span>
      </a>
      <div style="display:flex; align-items:center; gap:1.25rem;">
        <a href="/clinics" style="color:#475569; text-decoration:none; font-weight:600; font-size:0.9rem;">Find Clinics</a>
        <a href="/pricing" style="color:#475569; text-decoration:none; font-weight:600; font-size:0.9rem;">Pricing</a>
        <a href="/login" class="btn btn-secondary btn-sm" style="font-size:0.85rem; padding:0.4rem 0.8rem;">Clinic Login</a>
      </div>
    </div>
  </header>

  <main class="detail-container">
    <div class="breadcrumb-nav">
      <a href="/">Home</a>
      <span>&rsaquo;</span>
      <a href="/clinics">Clinics Directory</a>
      <span>&rsaquo;</span>
      <span style="color:#0f172a; font-weight:600;">${esc(clinic.name)}</span>
    </div>

    <!-- Clinic Header Card -->
    <section class="clinic-showcase-header">
      <div style="margin-bottom:0.75rem;">
        <span class="instant-confirm-badge">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><polyline points="13 2 13 9 20 9"></polyline></svg>
          Profile information supplied by the clinic
        </span>
      </div>
      <h1 class="showcase-title">${esc(clinic.name)}</h1>
      ${clinic.owner_name ? `<div class="showcase-doctor">${esc(clinic.owner_name)}${clinic.experience_years ? ' &bull; ' + clinic.experience_years + '+ Years Experience' : ''}</div>` : ''}
      <div class="showcase-meta-row">
        <div class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          <span>${esc(fullAddress || clinic.city || 'India')}</span>
        </div>
        ${clinic.timings ? `
        <div class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
          <span>${esc(clinic.timings)}</span>
        </div>` : ''}
        ${clinic.phone ? `
        <div class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
          <span>${esc(clinic.phone)}</span>
        </div>` : ''}
        ${apptSettings.website ? `
        <div class="meta-item">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
          <a href="${esc(apptSettings.website)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none; font-weight:600;">${esc(apptSettings.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a>
        </div>` : ''}
      </div>
    </section>

    <!-- Gallery -->
    ${galleryHtml}

    <!-- Two-column Content -->
    <div class="detail-two-col">
      <div class="detail-left-content">
        <!-- About -->
        <div class="content-card">
          <h2 class="card-heading">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            About the Clinic
          </h2>
          <p style="color:#475569; line-height:1.7; font-size:0.95rem;">
            ${esc(clinic.about && clinic.about.trim() ? clinic.about.trim() : 'Dental clinic registered on DentalSmart providing general and specialized oral healthcare.')}
          </p>
        </div>

        <!-- Treatments & Services -->
        <div class="content-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem; gap:0.75rem; flex-wrap:wrap;">
            <h2 class="card-heading" style="margin:0;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
              ${isListingOnly ? 'Treatments &amp; Dental Services' : 'Treatments &amp; Transparent Pricing'}
            </h2>
            <span style="font-size:0.8rem; color:#64748b;">${isListingOnly ? 'Contact Clinic for Details' : 'Pricing Set by Clinic'}</span>
          </div>
          <div>
            ${treatmentsHtml}
          </div>
        </div>

        ${specialties.length > 0 ? `
        <!-- Specialties -->
        <div class="content-card">
          <h2 class="card-heading">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>
            Dental Specialties
          </h2>
          <div class="amenities-wrap">
            ${specialties.map(sp => `<span class="amenity-pill">${esc(sp)}</span>`).join('')}
          </div>
        </div>` : ''}

        ${amenitiesHtml}

        ${areasServed.length > 0 ? `
        <!-- Areas Served -->
        <div class="content-card">
          <h2 class="card-heading">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            Areas &amp; Localities Served
          </h2>
          <div class="amenities-wrap">
            ${areasServed.map(ar => `<a href="/clinics?q=${encodeURIComponent(ar)}" class="amenity-pill" style="text-decoration:none;">${esc(ar)}</a>`).join('')}
          </div>
        </div>` : ''}

        ${faqs.length > 0 ? `
        <!-- Frequently Asked Questions -->
        <div class="content-card">
          <h2 class="card-heading">Frequently Asked Questions</h2>
          <div style="display:flex; flex-direction:column; gap:1rem;">
            ${faqs.map(f => `
              <div style="border-bottom:1px solid #f1f5f9; padding-bottom:0.85rem;">
                <h3 style="font-size:0.98rem; font-weight:700; color:#0f172a; margin-bottom:0.35rem;">${esc(f.q)}</h3>
                <p style="font-size:0.88rem; color:#475569; line-height:1.6; margin:0;">${esc(f.a)}</p>
              </div>
            `).join('')}
          </div>
        </div>` : ''}

        ${seoKeywords.length > 0 ? `
        <!-- Popular Searches & Keywords -->
        <div class="content-card">
          <h2 class="card-heading">Popular Searches &amp; Treatments</h2>
          <p style="font-size:0.82rem; color:#64748b; margin-bottom:0.9rem;">Explore related searches for ${esc(clinic.name)} in ${esc(clinic.city || 'India')}:</p>
          <div class="amenities-wrap">
            ${seoKeywords.map(kw => `<a href="/clinics?q=${encodeURIComponent(kw)}" class="amenity-pill" style="text-decoration:none; color:#1d4ed8; background:#eff6ff; border-color:#bfdbfe;">${esc(kw)}</a>`).join('')}
          </div>
        </div>` : ''}
      </div>

      <!-- Right Booking / Contact Sidebar -->
      <aside>
        ${isListingOnly ? `
        <div class="sticky-booking-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem;">
            <div>
              <span style="font-size:0.75rem; color:#64748b; font-weight:700; text-transform:uppercase;">Clinic Contact Details</span>
              <div style="font-size:1.3rem; font-weight:700; color:#0f172a;">Visit or Call Clinic</div>
            </div>
            <span class="instant-confirm-badge">Directory Listing</span>
          </div>

          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:0.95rem; font-size:0.84rem; color:#475569; margin-bottom:1.25rem; display:flex; flex-direction:column; gap:0.55rem;">
            ${clinic.phone ? `<div><strong>Phone:</strong> <a href="tel:${esc(clinic.phone.replace(/\s+/g, ''))}" style="color:#2563eb; text-decoration:none; font-weight:600;">${esc(clinic.phone)}</a></div>` : ''}
            ${clinic.timings ? `<div><strong>Timings:</strong> ${esc(clinic.timings)}</div>` : ''}
            ${fullAddress ? `<div><strong>Address:</strong> ${esc(fullAddress)}</div>` : ''}
            ${apptSettings.website ? `<div><strong>Website:</strong> <a href="${esc(apptSettings.website)}" target="_blank" rel="noopener noreferrer" style="color:#2563eb; text-decoration:none;">${esc(apptSettings.website.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</a></div>` : ''}
          </div>

          ${clinic.phone ? `
          <a href="tel:${esc(clinic.phone.replace(/\s+/g, ''))}" class="btn-proceed-booking" style="margin-bottom:0.75rem;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
            Call ${esc(clinic.phone)}
          </a>` : ''}

          ${apptSettings.whatsapp_url ? `
          <a href="${esc(apptSettings.whatsapp_url)}" target="_blank" rel="noopener noreferrer" class="btn-proceed-booking" style="background:#16a34a; margin-bottom:0.75rem;">
            WhatsApp Clinic
          </a>` : ''}

          ${apptSettings.website ? `
          <a href="${esc(apptSettings.website)}" target="_blank" rel="noopener noreferrer" style="display:flex; align-items:center; justify-content:center; width:100%; background:#f1f5f9; color:#0f172a; border:1px solid #cbd5e1; padding:0.8rem; border-radius:10px; font-weight:600; font-size:0.95rem; text-decoration:none; margin-bottom:0.65rem;">
            Visit Official Website
          </a>` : ''}

          ${apptSettings.google_maps_url ? `
          <a href="${esc(apptSettings.google_maps_url)}" target="_blank" rel="noopener noreferrer" style="display:flex; align-items:center; justify-content:center; width:100%; background:#ffffff; color:#2563eb; border:1px solid #bfdbfe; padding:0.75rem; border-radius:10px; font-weight:600; font-size:0.9rem; text-decoration:none;">
            Get Directions on Google Maps
          </a>` : ''}

          ${socialLinksHtml}

          <div style="text-align:center; font-size:0.75rem; color:#94a3b8; margin-top:0.85rem;">
            Direct clinic contact &bull; Online booking is not hosted here
          </div>
        </div>
        ` : `
        <div class="sticky-booking-card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.25rem;">
            <div>
              <span style="font-size:0.75rem; color:#64748b; font-weight:700; text-transform:uppercase;">Appointment Booking</span>
              <div style="font-size:1.3rem; font-weight:700; color:#0f172a;">Direct Booking</div>
            </div>
            <span class="instant-confirm-badge">Online Schedule</span>
          </div>

          <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:0.85rem; font-size:0.82rem; color:#475569; margin-bottom:1.25rem;">
            <div style="display:flex; justify-content:space-between;">
              <span>Booking Mode:</span>
              <strong>Direct Clinic Appointment</strong>
            </div>
          </div>

          <a href="/book?c=${encodeURIComponent(slug)}" class="btn-proceed-booking">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Book Appointment Now
          </a>

          <div style="text-align:center; font-size:0.75rem; color:#94a3b8; margin-top:0.75rem;">
            Direct appointment confirmation via email
          </div>
        </div>
        `}
      </aside>
    </div>
  </main>

  <footer style="background: white; border-top: 1px solid #e2e8f0; padding: 2rem 1.5rem; margin-top: auto; text-align: center; font-size: 0.85rem; color: #64748b;">
    <div style="display:flex; justify-content:center; gap:1.5rem; flex-wrap:wrap; margin-bottom:0.75rem;">
      <a href="/about" style="color:inherit; text-decoration:none;">About</a>
      <a href="/privacy-policy" style="color:inherit; text-decoration:none;">Privacy Policy</a>
      <a href="/terms-of-service" style="color:inherit; text-decoration:none;">Terms of Service</a>
      <a href="/refund-cancellation" style="color:inherit; text-decoration:none;">Refund Policy</a>
    </div>
    <div>&copy; 2026 dentalsmart. Profile information supplied directly by the clinic.</div>
  </footer>

</body>
</html>`;
}

async function run() {
  console.log('=== DentalSmart Public Discovery Generator ===');
  
  if (!supabaseUrl || !supabaseKey) {
    console.warn('Missing SUPABASE_URL or SUPABASE_KEY. Skipping dynamic fetch; preserving existing pre-rendered assets.');
    return;
  }

  const supabase = createClient(supabaseUrl, supabaseKey);

  console.log('Querying clinics with is_active = true AND is_marketplace_listed = true...');
  const { data: clinics, error } = await supabase
    .from('clinics')
    .select('*')
    .eq('is_active', true)
    .eq('is_marketplace_listed', true);

  if (error) {
    console.error('[generate_public_discovery] FATAL: Supabase query failed:', error.message || error);
    process.exit(1);
  }

  // clinics is null only if Supabase returns a network-level non-error null.
  // Treat that as a query failure, not a valid empty result.
  if (!Array.isArray(clinics)) {
    console.error(
      '[generate_public_discovery] FATAL: Supabase returned null instead of an array. ' +
      'This is a connectivity or RLS policy issue. Failing build to avoid wiping public pages.'
    );
    process.exit(1);
  }

  console.log(`Found ${clinics.length} clinics with marketplace listing enabled.`);

  const suspectedSeed = [];
  const genuineApproved = [];

  for (const c of clinics) {
    if (isSuspectedSeedOrDemo(c)) {
      suspectedSeed.push(c);
    } else {
      genuineApproved.push(c);
    }
  }

  console.log(`- Genuine approved clinics for public discovery: ${genuineApproved.length}`);
  console.log(`- Suspected seed/demo clinics flagged for review: ${suspectedSeed.length}`);

  if (OUT_DIR !== __dirname) {
    prepareDistDirectory(OUT_DIR);
  }

  // 1. Generate clean clinic detail pages in clinic/[slug]/index.html
  const clinicBaseDir = path.join(OUT_DIR, 'clinic');
  if (!fs.existsSync(clinicBaseDir)) {
    fs.mkdirSync(clinicBaseDir, { recursive: true });
  }

  function validateAndSanitizeSlug(rawSlug) {
    if (!rawSlug || typeof rawSlug !== 'string') return null;
    const slug = rawSlug.trim().toLowerCase();
    // Strictly forbid path traversal, slashes, null bytes
    if (slug.includes('/') || slug.includes('\\') || slug.includes('..') || slug.includes('\0')) {
      return null;
    }
    // Allow only alphanumeric, underscores, hyphens (length 2 to 100)
    if (!/^[a-z0-9][a-z0-9_-]{0,98}[a-z0-9]$/.test(slug)) {
      return null;
    }
    return slug;
  }

  const validGenuineApproved = [];
  const generatedClinicSlugs = [];

  for (const c of genuineApproved) {
    const rawSlug = c.booking_slug || c.id;
    const slug = validateAndSanitizeSlug(rawSlug);
    if (!slug) {
      console.warn(`[generate_public_discovery] WARNING: Clinic "${c.name}" has invalid or unsafe slug "${rawSlug}". Skipping static page generation.`);
      continue;
    }

    const targetDir = path.resolve(clinicBaseDir, slug);
    // Explicit directory containment verification
    if (!targetDir.startsWith(path.resolve(clinicBaseDir) + path.sep)) {
      console.warn(`[generate_public_discovery] WARNING: Path traversal detected for slug "${rawSlug}". Skipping.`);
      continue;
    }

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    const html = renderClinicProfileHtml(c);
    fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
    generatedClinicSlugs.push(slug);
    validGenuineApproved.push({ clinic: c, slug });
    console.log(`  Generated: /clinic/${slug}/index.html`);
  }

  // ── Stale file cleanup ───────────────────────────────────────────────────
  // Remove any /clinic/<slug>/ directories that are NOT in the current approved set.
  // This ensures unpublished clinics do not continue to serve static profiles.
  if (fs.existsSync(clinicBaseDir)) {
    const approvedSet = new Set(generatedClinicSlugs);
    const existingDirs = fs.readdirSync(clinicBaseDir, { withFileTypes: true })
      .filter(d => d.isDirectory())
      .map(d => d.name);

    for (const dir of existingDirs) {
      if (!approvedSet.has(dir)) {
        const stalePath = path.join(clinicBaseDir, dir);
        fs.rmSync(stalePath, { recursive: true, force: true });
        console.log(`  Removed stale profile: /clinic/${dir}/`);
      }
    }
  }

  // 2. Pre-render clinics directory grid in clinics.html
  const clinicsHtmlPath = path.join(OUT_DIR, 'clinics.html');
  if (fs.existsSync(clinicsHtmlPath)) {
    let clinicsHtml = fs.readFileSync(clinicsHtmlPath, 'utf8');
    
    let initialGridContent = '';
    if (validGenuineApproved.length > 0) {
      initialGridContent = validGenuineApproved.map(({ clinic: c, slug }) => {
        const cover = c.cover_image || '/assets/clinic-fallback.png';
        const loc = [c.area, c.city].filter(Boolean).join(', ') || 'India';
        const appt = (c.appointment_settings && typeof c.appointment_settings === 'object') ? c.appointment_settings : {};
        const isListingOnly = appt.listing_only === true;
        const services = Array.isArray(c.services_offered) ? c.services_offered.slice(0, 3) : [];
        const pricedServices = (Array.isArray(c.services_offered) ? c.services_offered : []).filter(s => s.price && Number(s.price) > 0);
        const minPrice = pricedServices.length > 0 ? Math.min(...pricedServices.map(s => Number(s.price))) : null;
        const searchIndex = [
          c.name, c.owner_name, c.address, c.area, c.city, c.pincode, c.about,
          ...(Array.isArray(c.specialties) ? c.specialties : []),
          ...(Array.isArray(c.services_offered) ? c.services_offered.map(s => s.name) : []),
          ...(Array.isArray(appt.areas_served) ? appt.areas_served : []),
          ...(Array.isArray(appt.seo_keywords) ? appt.seo_keywords : [])
        ].filter(Boolean).join(' ').toLowerCase();
        return `
        <article class="clinic-card" data-search="${esc(searchIndex)}">
          <div class="clinic-card-image-wrap">
            <img src="${esc(cover)}" alt="${esc(c.name)}" class="clinic-card-image" loading="lazy" onerror="this.src='/assets/clinic-fallback.png'">
            ${c.is_featured ? '<div class="card-badge-top-left">Featured Clinic</div>' : ''}
          </div>
          <div class="clinic-card-body">
            <div>
              <div class="clinic-top-row">
                <div>
                  <a href="/clinic/${encodeURIComponent(slug)}" class="clinic-name">${esc(c.name)}</a>
                  ${c.owner_name ? `<div class="clinic-doctor">${esc(c.owner_name)}</div>` : ''}
                </div>
              </div>
              <div class="clinic-location">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span>${esc(loc)}</span>
              </div>
              ${services.length > 0 ? `
              <div class="services-tags-row">
                ${services.map(s => `<span class="service-tag">${esc(s.name)}${s.price && Number(s.price) > 0 ? ` <strong>₹${Number(s.price).toLocaleString('en-IN')}</strong>` : ''}</span>`).join('')}
              </div>` : ''}
            </div>
            <div class="clinic-card-footer">
              <div class="price-starting">
                <span class="price-label">${minPrice ? 'Treatments from' : (isListingOnly ? 'Contact Clinic' : 'Consultation')}</span>
                ${minPrice ? `<span class="price-value">₹${minPrice.toLocaleString('en-IN')}</span>` : (isListingOnly && c.phone ? `<span class="price-value" style="font-size:0.95rem;">${esc(c.phone)}</span>` : '')}
              </div>
              <div class="card-actions">
                <a href="/clinic/${encodeURIComponent(slug)}" class="btn-view-profile">View Profile</a>
                ${isListingOnly
                  ? (c.phone
                    ? `<a href="tel:${esc(c.phone.replace(/\s+/g, ''))}" class="btn-book-instant">Call Clinic</a>`
                    : (appt.website
                      ? `<a href="${esc(appt.website)}" target="_blank" rel="noopener noreferrer" class="btn-book-instant">Visit Website</a>`
                      : `<a href="/clinic/${encodeURIComponent(slug)}" class="btn-book-instant">Contact Clinic</a>`))
                  : `<a href="/book?c=${encodeURIComponent(slug)}" class="btn-book-instant">Book Appointment</a>`}
              </div>
            </div>
          </div>
        </article>
        `;
      }).join('\n');
    } else {
      initialGridContent = `
        <div style="grid-column: 1 / -1; background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 3rem 2rem; text-align: center; max-width: 600px; margin: 2rem auto;">
          <div style="width: 56px; height: 56px; border-radius: 50%; background: #eff6ff; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 1.25rem;">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2563eb" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
          </div>
          <h3 style="font-size: 1.35rem; font-weight: 700; color: #0f172a; margin-bottom: 0.5rem;">Dental Clinics Onboarding</h3>
          <p style="color: #64748b; line-height: 1.6; margin-bottom: 1.75rem; font-size: 0.95rem;">
            Dental practices are currently onboarding on DentalSmart. Are you a clinic owner or dentist? Register your practice today to accept online patient appointments.
          </p>
          <a href="/register" class="btn btn-primary" style="padding: 0.75rem 1.75rem; font-size: 0.95rem; display: inline-block;">List Your Practice</a>
        </div>
      `;
    }

    clinicsHtml = clinicsHtml.replace(
      /<!-- CLINICS_GRID_START -->[\s\S]*?<!-- CLINICS_GRID_END -->/,
      `<!-- CLINICS_GRID_START -->\n      <div class="clinics-grid" id="clinicsGrid">\n${initialGridContent}\n      </div>\n      <!-- CLINICS_GRID_END -->`
    );

    fs.writeFileSync(clinicsHtmlPath, clinicsHtml, 'utf8');
    if (OUT_DIR !== __dirname && fs.existsSync(path.join(__dirname, 'clinics.html'))) {
      fs.writeFileSync(path.join(__dirname, 'clinics.html'), clinicsHtml, 'utf8');
    }
    console.log(`  Updated clinics.html with truthful initial HTML content in ${OUT_DIR}.`);
  }

  // 3. Generate clean canonical sitemap.xml
  const today = new Date().toISOString().split('T')[0];
  const staticPages = [
    { loc: `${DOMAIN}/`, priority: '1.0', changefreq: 'daily', lastmod: today },
    { loc: `${DOMAIN}/clinics`, priority: '0.9', changefreq: 'daily', lastmod: today },
    { loc: `${DOMAIN}/pricing`, priority: '0.8', changefreq: 'weekly', lastmod: today },
    { loc: `${DOMAIN}/about`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-appointment-scheduling`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-patient-records`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-billing-software`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-appointment-reminders`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-clinic-online-booking`, priority: '0.8', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-staff-management`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/features/dental-practice-reports`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides/reduce-dental-appointment-no-shows`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides/choose-dental-practice-management-software`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides/manage-dental-appointments-without-paper`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides/digitize-dental-patient-records`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/guides/cloud-vs-offline-dental-software`, priority: '0.7', changefreq: 'monthly', lastmod: today },
    { loc: `${DOMAIN}/privacy-policy`, priority: '0.3', changefreq: 'yearly', lastmod: today },
    { loc: `${DOMAIN}/terms-of-service`, priority: '0.3', changefreq: 'yearly', lastmod: today },
    { loc: `${DOMAIN}/refund-cancellation`, priority: '0.3', changefreq: 'yearly', lastmod: today }
  ];

  const staticXml = staticPages.map(p => `  <url>
    <loc>${p.loc}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join('\n');

  const clinicXml = validGenuineApproved.map(({ clinic: c, slug }) => {
    const mod = (c.updated_at || c.created_at || new Date().toISOString()).split('T')[0];
    return `  <!-- ${esc(c.name)} (${esc(c.city || 'India')}) -->
  <url>
    <loc>${DOMAIN}/clinic/${encodeURIComponent(slug)}</loc>
    <lastmod>${mod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
  }).join('\n');

  const fullSitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${staticXml}
${clinicXml ? '\n' + clinicXml : ''}
</urlset>
`;

  fs.writeFileSync(path.join(OUT_DIR, 'sitemap.xml'), fullSitemap, 'utf8');
  if (OUT_DIR !== __dirname) {
    fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), fullSitemap, 'utf8');
  }
  console.log(`  Generated sitemap.xml with ${staticPages.length + validGenuineApproved.length} canonical URLs in ${OUT_DIR}.`);
  console.log('=== Discovery Generation Completed Successfully ===');
}

run().catch(err => {
  console.error('Fatal error in discovery generator:', err);
  process.exit(1);
});
