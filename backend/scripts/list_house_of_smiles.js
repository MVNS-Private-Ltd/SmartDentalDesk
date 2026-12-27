/**
 * list_house_of_smiles.js
 * Idempotently registers/updates "House of Smiles - Multispeciality Dental Clinic" in Supabase
 * as a free, listing-only & SEO directory clinic (no booking system, no paid subscription or billing).
 */
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: false }
});

const BOOKING_SLUG = 'house-of-smiles-mohali';
const LISTING_EMAIL = 'listing+house-of-smiles-mohali@dentalsmart.tech';

const SEO_KEYWORDS = [
  'House of Smiles Mohali',
  'House of Smiles Multispeciality Dental Clinic',
  'House of Smiles Sector 118',
  'Dr Atul Koundel Mohali',
  'Dr Atul Koundel Orthodontist',
  'Dental Clinic in Sector 118 Mohali',
  'Dentist in Sector 118 Mohali',
  'Dental Clinic in TDI Golf Link Market',
  'Dentist in Sahibzada Ajit Singh Nagar',
  'Dental Clinic in Mohali',
  'Multispeciality Dental Clinic Mohali',
  'Orthodontist in Mohali',
  'Braces Treatment in Mohali',
  'Clear Aligners in Mohali',
  'Ceramic and Self Ligating Braces Mohali',
  'Dental Implants in Mohali',
  'Root Canal Treatment in Mohali',
  'Painless Root Canal Sector 118 Mohali',
  'Teeth Cleaning and Scaling Mohali',
  'Teeth Whitening in Mohali',
  'Smile Makeover in Mohali',
  'Dental Veneers in Mohali',
  'Tooth Colored Cavity Fillings Mohali',
  'Dental Crowns and Bridges Mohali',
  'Wisdom Tooth Removal in Mohali',
  'Pediatric Dentist in Mohali',
  'Family Dental Clinic Mohali',
  'Gum Disease Treatment Mohali',
  'Emergency Dental Care Mohali',
  'Dentist near Kharar and Landran'
];

const CLINIC_DATA = {
  name: 'House of Smiles - Multispeciality Dental Clinic',
  owner_name: 'Dr. Atul Koundel (BDS, MDS - Orthodontics)',
  email: LISTING_EMAIL,
  phone: '+91 82649 51569',
  address: '3rd Floor, TDI Golf Link Market, SCO 1211',
  area: 'Sector 118, Sahibzada Ajit Singh Nagar',
  city: 'Mohali',
  pincode: '160055',
  booking_slug: BOOKING_SLUG,
  subscription_plan: 'free',
  is_active: true,
  is_marketplace_listed: true,
  is_featured: false,
  is_verified: false,
  rating: null,
  review_count: 0,
  experience_years: 9,
  price_range: '₹',
  timings: 'Mon - Sat: 10:00 AM - 07:00 PM | Sun: By Appointment',
  cover_image: 'https://houseofsmilesmohali.com/main.jpeg',
  images: [
    'https://houseofsmilesmohali.com/main.jpeg',
    'https://houseofsmilesmohali.com/completecare.jpg',
    'https://houseofsmilesmohali.com/braces.jpg',
    'https://houseofsmilesmohali.com/dentalimplant.jpg',
    'https://houseofsmilesmohali.com/atul.jpg'
  ],
  about:
    'House of Smiles - Multispeciality Dental Clinic in Sector 118, TDI Golf Link Market, Mohali is a patient-focused dental clinic dedicated to honest dentistry, transparent treatment planning, and comfort-first care for individuals and families across Mohali, Kharar, Landran, and Chandigarh. Led by Dr. Atul Koundel (MDS Orthodontist) with 9+ years of healthcare experience, 5,000+ patients treated, and 500+ orthodontic cases completed. Official website: www.houseofsmilesmohali.com.',
  specialties: [
    'Orthodontics & Braces',
    'Clear Aligners',
    'Dental Implants',
    'Root Canal Treatment',
    'Cosmetic Dentistry',
    'Smile Makeover',
    'Dental Veneers',
    'Dental Crowns & Bridges',
    'Pediatric Dentistry',
    'Gum Disease Treatment',
    'Preventive Dentistry',
    'Emergency Dental Care'
  ],
  services_offered: [
    {
      name: 'Braces & Orthodontic Care',
      price: null,
      category: 'Orthodontics',
      description: 'Metal braces, ceramic braces, self-ligating braces, clear aligners, space maintainers, retainers, and bite correction for children, teens, and adults.'
    },
    {
      name: 'Dental Implants',
      price: null,
      category: 'Implants',
      description: 'Permanent, natural-looking tooth replacement solutions that restore chewing strength, speech, and confidence.'
    },
    {
      name: 'Root Canal Treatment',
      price: null,
      category: 'Endodontics',
      description: 'Painless root canal procedures designed to remove infection and preserve natural teeth.'
    },
    {
      name: 'Teeth Cleaning & Scaling',
      price: null,
      category: 'Preventive',
      description: 'Professional ultrasonic scaling and polishing to remove plaque, tartar, and stains while preventing gum disease.'
    },
    {
      name: 'Cavity Treatment & Tooth-Colored Fillings',
      price: null,
      category: 'Restorative',
      description: 'Early cavity care and natural-looking tooth-colored composite fillings to restore tooth strength.'
    },
    {
      name: 'Teeth Whitening',
      price: null,
      category: 'Cosmetic',
      description: 'Safe, professional teeth whitening treatments to lift stains from coffee, tea, and ageing.'
    },
    {
      name: 'Smile Makeover',
      price: null,
      category: 'Cosmetic',
      description: 'Customized cosmetic dental planning combining alignment, whitening, veneers, and restorations.'
    },
    {
      name: 'Dental Crowns & Bridges',
      price: null,
      category: 'Prosthetics',
      description: 'Custom-made crowns and bridges designed for durability, function, and a natural blend.'
    },
    {
      name: 'Dental Veneers',
      price: null,
      category: 'Cosmetic',
      description: 'Minimally invasive custom veneers for chipped, stained, uneven, or slightly misaligned teeth.'
    },
    {
      name: 'Tooth Extraction',
      price: null,
      category: 'Surgical',
      description: 'Gentle and safe tooth extractions with guidance on suitable tooth replacement options.'
    },
    {
      name: 'Wisdom Tooth Removal',
      price: null,
      category: 'Surgical',
      description: 'Comprehensive evaluation and safe removal of impacted or painful wisdom teeth.'
    },
    {
      name: 'Pediatric Dentistry',
      price: null,
      category: 'Pediatric',
      description: 'Child-friendly check-ups, fluoride applications, dental sealants, and lifelong oral hygiene guidance.'
    },
    {
      name: 'Gum Disease Treatment',
      price: null,
      category: 'Periodontics',
      description: 'Diagnosis and treatment for gingivitis and periodontal disease through deep scaling and personalized gum care.'
    },
    {
      name: 'Dentures',
      price: null,
      category: 'Prosthetics',
      description: 'Comfortable, custom-made complete and partial dentures for improved chewing, speech, and facial support.'
    },
    {
      name: 'Preventive Dentistry',
      price: null,
      category: 'Preventive',
      description: 'Routine dental examinations, digital X-rays, oral cancer screening, and preventive care plans.'
    },
    {
      name: 'Emergency Dental Care',
      price: null,
      category: 'Urgent Care',
      description: 'Prompt care for severe tooth pain, swelling, dental trauma, or broken teeth.'
    }
  ],
  amenities: [
    'Digital X-Ray & Diagnosis',
    'Strict Sterilization Protocols',
    'Wheelchair Accessible',
    'Comfortable Patient Lounge',
    'Pediatric-Friendly Care',
    'Emergency Dental Care'
  ],
  appointment_settings: {
    listing_only: true,
    state: 'Punjab',
    website: 'https://www.houseofsmilesmohali.com/',
    whatsapp_url: 'https://wa.me/918264951569',
    google_maps_url:
      'https://www.google.com/maps/search/?api=1&query=House+of+Smiles+-+Multispeciality+Dental+Clinic&query_place_id=ChIJm0dzbuPvDzkRL-L_mHPVIJY',
    social_links: [
      'https://www.instagram.com/houseofsmiles.mohali/',
      'https://www.facebook.com/profile.php?id=61591613726902'
    ],
    areas_served: [
      'Sector 118, Mohali',
      'TDI Golf Link Market',
      'Sahibzada Ajit Singh Nagar',
      'Kharar',
      'Landran',
      'Chandigarh'
    ],
    seo_keywords: SEO_KEYWORDS,
    faqs: [
      {
        q: 'Where is House of Smiles - Multispeciality Dental Clinic located?',
        a: 'The clinic is located at 3rd Floor, TDI Golf Link Market, SCO 1211, Sector 118, Sahibzada Ajit Singh Nagar (Mohali), Punjab 160055, serving Mohali, Kharar, Landran, and Chandigarh.'
      },
      {
        q: 'What are the clinic timings for House of Smiles Mohali?',
        a: 'House of Smiles is open Monday to Saturday from 10:00 AM to 7:00 PM, and on Sundays by appointment.'
      },
      {
        q: 'Who is the lead dentist at House of Smiles - Multispeciality Dental Clinic?',
        a: 'The clinic is led by Dr. Atul Koundel (BDS, MDS - Orthodontics), bringing 9+ years of healthcare experience, 5,000+ patients treated, and 500+ completed orthodontic cases.'
      },
      {
        q: 'What dental treatments are offered at House of Smiles?',
        a: 'Services include braces and clear aligners, dental implants, painless root canal treatment, teeth cleaning and scaling, cavity fillings, teeth whitening, smile makeovers, crowns and bridges, veneers, wisdom tooth removal, pediatric dentistry, dentures, gum disease care, and emergency dental care.'
      },
      {
        q: 'How can I contact House of Smiles - Multispeciality Dental Clinic?',
        a: 'You can contact the clinic directly by calling +91 82649 51569, messaging on WhatsApp, or visiting our official website at www.houseofsmilesmohali.com.'
      }
    ]
  }
};

async function run() {
  // 1. Check if clinic already exists by booking_slug
  const { data: existingClinic, error: findErr } = await supabase
    .from('clinics')
    .select('id, owner_id, booking_slug')
    .eq('booking_slug', BOOKING_SLUG)
    .maybeSingle();

  if (findErr) throw findErr;

  if (existingClinic) {
    const { data: updated, error: updateErr } = await supabase
      .from('clinics')
      .update({
        ...CLINIC_DATA,
        updated_at: new Date().toISOString()
      })
      .eq('id', existingClinic.id)
      .select('id, name, booking_slug, city, area, is_active, is_marketplace_listed, subscription_plan')
      .single();

    if (updateErr) throw updateErr;
    console.log('Updated existing listing-only clinic:', JSON.stringify(updated, null, 2));
    return;
  }

  // 2. Create Supabase auth user for owner_id FK
  const randomPassword = crypto.randomBytes(24).toString('hex') + '!Aa1';
  let ownerId = null;

  const { data: createdAuth, error: createAuthErr } = await supabase.auth.admin.createUser({
    email: LISTING_EMAIL,
    password: randomPassword,
    email_confirm: true,
    user_metadata: {
      full_name: CLINIC_DATA.owner_name,
      listing_only: true
    }
  });

  if (createAuthErr) {
    if (process.env.DATABASE_URL) {
      const { Client } = require('pg');
      const pgClient = new Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: false } });
      await pgClient.connect();
      try {
        const res = await pgClient.query('SELECT id FROM auth.users WHERE lower(email) = lower($1) LIMIT 1', [LISTING_EMAIL]);
        if (res.rows.length > 0) {
          ownerId = res.rows[0].id;
        }
      } finally {
        await pgClient.end();
      }
    }
    if (!ownerId) throw createAuthErr;
  } else {
    ownerId = createdAuth.user.id;
  }

  // 3. Insert clinic (no subscriptions row -> zero billing/charges)
  const { data: inserted, error: insertErr } = await supabase
    .from('clinics')
    .insert({
      owner_id: ownerId,
      ...CLINIC_DATA
    })
    .select('id, name, booking_slug, city, area, is_active, is_marketplace_listed, subscription_plan')
    .single();

  if (insertErr) throw insertErr;
  console.log('Created new listing-only clinic:', JSON.stringify(inserted, null, 2));
}

run().catch(err => {
  console.error('Failed to register clinic:', err);
  process.exit(1);
});
