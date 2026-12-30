import type { PosterTemplate } from '../../types/posterStudio.ts';
import type { PosterV2CategoryId } from '../../types/creativeCatalog.ts';
import { makePosterV2Group, type RawPosterV2Spec } from './posterV2Engine.ts';

function buildV3PosterGroup(catId: PosterV2CategoryId, specs: RawPosterV2Spec[]): PosterTemplate[] {
  return makePosterV2Group(catId, specs).map((tpl, i) => {
    const spec = specs[i];
    const filtered = tpl.tags.filter((t) => t !== 'free');
    const isFlagshipPro = spec.tier === 'premium';
    return {
      ...tpl,
      tags: Array.from(
        new Set([
          ...filtered,
          'signature-v3',
          'paid',
          ...(isFlagshipPro ? ['premium', 'pro'] : []),
        ])
      ),
    };
  });
}

const V3_BUSINESS: RawPosterV2Spec[] = [
  { id: 'PSTV3-01', name: 'Sovereign Gold Equity', layout: 'luxury_gold', size: '4:5', bg: ['#090704', '#17120A'], acc: ['#D4AF37', '#FEF08A'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'PRIVATE WEALTH', title: 'Capital Built For Generations', subtitle: 'Discreet asset stewardship & cross-border growth advisory', cta: 'Request Briefing', meta: 'GULSHAN • LONDON', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-02', name: 'Obsidian Founder Summit', layout: 'swiss_grid', size: '16:9', bg: ['#05070B', '#111827'], acc: ['#FACC15', '#38BDF8'], txt: ['#FFFFFF', '#CBD5E1'], kicker: 'EXECUTIVE FORUM 2027', title: 'The AI Enterprise Shift', subtitle: 'Closed-door strategy forum for CEOs, investors & builders', cta: 'Apply For Seat', meta: 'JAN 29 • DHAKA', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-03', name: 'Emerald Boardroom Brief', layout: 'luxury_gold', size: '4:5', bg: ['#041A13', '#020B08'], acc: ['#10B981', '#EAB308'], txt: ['#ECFDF5', '#A7F3D0'], kicker: 'ANNUAL REPORT', title: 'Sustainable Scale 2027', subtitle: 'Driving profitable expansion across emerging digital economies', cta: 'Download PDF', meta: 'EDITION 09', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-04', name: 'Corporate Bangla Luxury', layout: 'personal_split', size: '4:5', bg: ['#0B0F1A', '#131C30'], acc: ['#F59E0B', '#38BDF8'], txt: ['#FFFFFF', '#CBD5E1'], kicker: 'কর্পোরেট কনসাল্টিং', title: 'ব্যবসার স্মার্ট ডিজিটাল রূপান্তর', subtitle: 'অটোমেশন, ব্র্যান্ডিং ও সেলস সিস্টেমের সম্পূর্ণ এক্সপার্ট সমাধান', cta: 'পরামর্শ নিন', meta: 'faiza.ai/pro', font: 'Hind Siliguri', tier: 'premium' },
  { id: 'PSTV3-05', name: 'Tower Penthouse Launch', layout: 'luxury_gold', size: '9:16', bg: ['#0E0B07', '#1C160E'], acc: ['#D97706', '#FDE68A'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'SIGNATURE RESIDENCE', title: 'Skyline Crown Suites', subtitle: 'Private elevators, marble lobbies & panoramic city views', cta: 'Book Private Tour', meta: 'BARIDHARA • LIMITED', font: 'Playfair Display', tier: 'premium' },
];

const V3_MARKETING: RawPosterV2Spec[] = [
  { id: 'PSTV3-06', name: 'Black Gold Mega Sale', layout: 'diagonal_slash', size: '1:1', bg: ['#090704', '#161108'], acc: ['#FACC15', '#D97706'], txt: ['#FFFBEB', '#FCD34D'], kicker: 'VIP EXCLUSIVE DROP', title: 'FLAT 60% OFF', subtitle: 'Private access flash sale for premium members & early buyers', cta: 'Unlock Offer', meta: 'ENDS IN 24 HRS', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-07', name: 'Bengali Eid Mega Drop', layout: 'luxury_gold', size: '4:5', bg: ['#12050A', '#060204'], acc: ['#F59E0B', '#F43F5E'], txt: ['#FFFBEB', '#FECDD3'], kicker: 'উৎসবের সেরা অফার', title: 'রয়েল কালেকশনে ৫০% ছাড়', subtitle: 'সীমিত সময়ের জন্য ফ্রি হোম ডেলিভারি ও স্পেশাল গিফট ভাউচার', cta: 'অর্ডার করুন', meta: 'স্টক শেষের আগেই', font: 'Anek Bangla', tier: 'premium' },
  { id: 'PSTV3-08', name: 'Creator Growth Story', layout: 'swiss_grid', size: '9:16', bg: ['#070B18', '#141A33'], acc: ['#22D3EE', '#FACC15'], txt: ['#FFFFFF', '#BAE6FD'], kicker: 'AGENCY PLAYBOOK', title: '10× Organic Reach System', subtitle: 'Hooks, retention pacing & offer psychology that actually convert', cta: 'Get Blueprint', meta: 'SAVE FOR LATER', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-09', name: 'Luxury Product Hero', layout: 'luxury_gold', size: '4:5', bg: ['#0C0C0E', '#18181B'], acc: ['#EAB308', '#FFFFFF'], txt: ['#FFFFFF', '#D4D4D8'], kicker: 'NEW ARRIVAL', title: 'Obsidian Chrono X', subtitle: 'Sapphire glass, brushed titanium & 72-hour reserve power', cta: 'Pre-Order Now', meta: 'LIMITED TO 250', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-10', name: 'YouTube Viral Case', layout: 'diagonal_slash', size: '16:9', bg: ['#090414', '#180B2E'], acc: ['#F43F5E', '#FACC15'], txt: ['#FFFFFF', '#FEF08A'], kicker: 'FULL CASE STUDY', title: '0 To 100K In 90 Days', subtitle: 'Exact content calendar, thumbnails & ad retargeting breakdown', cta: 'Watch Now', meta: '24 MIN MASTERCLASS', font: 'Inter', tier: 'premium' },
];

const V3_MUSIC: RawPosterV2Spec[] = [
  { id: 'PSTV3-11', name: 'Gold Vinyl Anthology', layout: 'vinyl_glow', size: '1:1', bg: ['#0C0904', '#1D1609'], acc: ['#D4AF37', '#FEF08A'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'COLLECTOR EDITION', title: 'Midnight Symphony', subtitle: 'ORCHESTRAL SESSIONS • VOL. I', cta: 'Pre-Save Vinyl', meta: '24-BIT MASTER', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-12', name: 'Neon Synthwave Album', layout: 'vinyl_glow', size: '1:1', bg: ['#0A0319', '#1D0936'], acc: ['#F43F5E', '#22D3EE'], txt: ['#FFFFFF', '#FBCFE8'], kicker: 'LP RELEASE', title: 'STARLIGHT 2099', subtitle: 'KAIRO & THE DRIFTERS', cta: 'Stream Everywhere', meta: 'OUT FRIDAY', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-13', name: 'Bangla Ghazal Gold', layout: 'luxury_gold', size: '4:5', bg: ['#091511', '#030806'], acc: ['#EAB308', '#10B981'], txt: ['#FEF3C7', '#A7F3D0'], kicker: 'নতুন অ্যালবাম', title: 'সোনালি সন্ধ্যার গান', subtitle: 'ক্লাসিক্যাল সুর ও আধুনিক অ্যারেঞ্জমেন্টের মেলবন্ধন', cta: 'এখনই শুনুন', meta: 'FAIZA MUSIC', font: 'Noto Serif Bengali', tier: 'premium' },
  { id: 'PSTV3-14', name: 'Club Bassline Story', layout: 'diagonal_slash', size: '9:16', bg: ['#05050A', '#120824'], acc: ['#A855F7', '#FACC15'], txt: ['#FFFFFF', '#E9D5FF'], kicker: 'OFFICIAL SINGLE', title: 'VOLTAGE DROP', subtitle: 'DJ ARYAN FT. MIRA', cta: 'Swipe To Play', meta: 'SPOTIFY EXCLUSIVE', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-15', name: 'Live Studio Session', layout: 'vinyl_glow', size: '16:9', bg: ['#120806', '#050201'], acc: ['#F97316', '#FDE047'], txt: ['#FFFFFF', '#FED7AA'], kicker: 'UNPLUGGED LIVE', title: 'Warm Tape Sessions', subtitle: 'Recorded live in one take with analog ribbon microphones', cta: 'Watch Film', meta: '4K CINEMA', font: 'Playfair Display', tier: 'premium' },
];

const V3_EVENTS: RawPosterV2Spec[] = [
  { id: 'PSTV3-16', name: 'Royal VIP Pass Gold', layout: 'event_ticket', size: '4:5', bg: ['#0A0804', '#1A1308'], acc: ['#D4AF37', '#FDE68A'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'ALL-ACCESS VIP', title: 'GOLDEN GALA NIGHT', subtitle: 'Red Carpet • Live Orchestra • Five-Course Gala Dinner', cta: 'Reserve Table', meta: 'FEB 14 • GRAND HALL', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-17', name: 'Stadium Laser Fest', layout: 'event_ticket', size: '16:9', bg: ['#070312', '#170A2E'], acc: ['#FACC15', '#EC4899'], txt: ['#FFFFFF', '#F5D0FE'], kicker: 'MEGA CONCERT 2027', title: 'ECHOES OF DHAKA', subtitle: 'Six Headliner Bands • 360° Light Show • VIP Lounge', cta: 'Buy Tickets', meta: 'MAR 05 • 5:30 PM', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-18', name: 'Bangla Boishakh Royal', layout: 'luxury_gold', size: '4:5', bg: ['#1F0608', '#0A0203'], acc: ['#F59E0B', '#EF4444'], txt: ['#FFFBEB', '#FECACA'], kicker: 'বর্ষবরণ উৎসব', title: 'বৈশাখী আনন্দ সন্ধ্যা', subtitle: 'লোকগান, নৃত্য পরিবেশনা ও ঐতিহ্যবাহী উৎসবের আয়োজন', cta: 'পাস বুক করুন', meta: '১৪ এপ্রিল • বিকাল ৪টা', font: 'Anek Bangla', tier: 'premium' },
  { id: 'PSTV3-19', name: 'Afterhours DJ Ticket', layout: 'event_ticket', size: '9:16', bg: ['#040714', '#0F172A'], acc: ['#22D3EE', '#F43F5E'], txt: ['#FFFFFF', '#BAE6FD'], kicker: 'NIGHTLIFE SERIES', title: 'NEON HORIZON', subtitle: 'Deep House • Melodic Techno • Secret Rooftop Deck', cta: 'Guestlist Only', meta: 'SAT • 10 PM LATE', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-20', name: 'Award Night Laureate', layout: 'luxury_gold', size: '1:1', bg: ['#0B0A08', '#1C1914'], acc: ['#EAB308', '#FFFFFF'], txt: ['#FEF3C7', '#D6D3D1'], kicker: 'ANNUAL HONORS', title: 'Creator Awards 2027', subtitle: 'Celebrating excellence in film, design, storytelling & AI', cta: 'View Nominees', meta: 'LIVE BROADCAST', font: 'Playfair Display', tier: 'premium' },
];

const V3_EDUCATION: RawPosterV2Spec[] = [
  { id: 'PSTV3-21', name: 'Executive MBA Gold', layout: 'academic_badge', size: '4:5', bg: ['#081122', '#020612'], acc: ['#D4AF37', '#38BDF8'], txt: ['#FFFFFF', '#BAE6FD'], kicker: 'ADMISSIONS OPEN', title: 'Executive Leadership Program', subtitle: '12-Week Global Cohort • Case Studies • Executive Mentors', cta: 'Apply Now', meta: 'SCHOLARSHIPS AVAILABLE', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-22', name: 'AI Engineering Cohort', layout: 'swiss_grid', size: '16:9', bg: ['#060F1C', '#02060D'], acc: ['#10B981', '#22D3EE'], txt: ['#FFFFFF', '#A7F3D0'], kicker: 'CAREER BOOTCAMP', title: 'Master Applied AI Systems', subtitle: 'Build agents, RAG apps & production APIs with senior mentors', cta: 'Join Waitlist', meta: 'COHORT 08 • LIVE', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-23', name: 'Medical Batch Gold', layout: 'academic_badge', size: '4:5', bg: ['#041B16', '#020B09'], acc: ['#FACC15', '#10B981'], txt: ['#FFFFFF', '#A7F3D0'], kicker: 'মেডিকেল ও ডেন্টাল', title: 'প্রিমিয়াম অ্যাডমিশন ব্যাচ', subtitle: 'লাইভ পরীক্ষা • পার্সোনাল মেন্টরশিপ • ১০০% সিলেবাস কাভারেজ', cta: 'সিট নিশ্চিত করুন', meta: 'নতুন ব্যাচ শুরু', font: 'Hind Siliguri', tier: 'premium' },
  { id: 'PSTV3-24', name: 'IELTS Band 8 Pro', layout: 'academic_badge', size: '1:1', bg: ['#111827', '#030712'], acc: ['#F59E0B', '#38BDF8'], txt: ['#FFFFFF', '#FDE68A'], kicker: 'INTENSIVE TRACK', title: 'Target Band 8.0 Strategy', subtitle: 'Daily speaking clinics, evaluated essays & real mock exams', cta: 'Book Free Trial', meta: 'SMALL GROUP COHORT', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-25', name: 'Motion Design Master', layout: 'diagonal_slash', size: '9:16', bg: ['#09061A', '#171036'], acc: ['#A855F7', '#FACC15'], txt: ['#FFFFFF', '#E9D5FF'], kicker: 'CREATIVE ACADEMY', title: 'Motion Graphics Mastery', subtitle: 'Keyframes, kinetic typography, shaders & client-ready reels', cta: 'Enroll Today', meta: '8 WEEKS • CERTIFICATE', font: 'Inter', tier: 'premium' },
];

const V3_ISLAMIC: RawPosterV2Spec[] = [
  { id: 'PSTV3-26', name: 'Kaaba Gold Arch', layout: 'islamic_arch', size: '4:5', bg: ['#051510', '#020806'], acc: ['#D4AF37', '#FEF08A'], txt: ['#FFFBEB', '#D1FAE5'], kicker: 'পবিত্র জুম্মা মুবারক', title: 'আল্লাহর রহমত ও শান্তি বর্ষিত হোক', subtitle: 'জুম্মার দিনে বেশি বেশি দুরুদ ও দোয়া পাঠ করি', cta: 'আমিন লিখুন', meta: 'জুম্মা বিশেষ', font: 'Noto Serif Bengali', tier: 'premium' },
  { id: 'PSTV3-27', name: 'Ramadan Royal Lantern', layout: 'islamic_arch', size: '4:5', bg: ['#0B0D1D', '#03040A'], acc: ['#F59E0B', '#FDE68A'], txt: ['#FFFBEB', '#CBD5E1'], kicker: 'রমাদান কারিম', title: 'রহমত, মাগফিরাত ও নাজাতের মাস', subtitle: 'কুরআন তিলাওয়াত, সালাত ও দানে ভরে উঠুক প্রতিটি দিন', cta: 'সময়সূচি দেখুন', meta: 'পবিত্র রমজান', font: 'Tiro Bangla', tier: 'premium' },
  { id: 'PSTV3-28', name: 'Eid Mubarak Obsidian', layout: 'luxury_gold', size: '1:1', bg: ['#0A0805', '#17130A'], acc: ['#D4AF37', '#FFFFFF'], txt: ['#FEF3C7', '#D6D3D1'], kicker: 'ঈদ মোবারক', title: 'আনন্দ ও ভালোবাসায় কাটুক ঈদ', subtitle: 'আপনাকে ও আপনার পরিবারকে জানাই আন্তরিক ঈদের শুভেচ্ছা', cta: 'শেয়ার করুন', meta: 'FAIZA ISLAMIC', font: 'Noto Serif Bengali', tier: 'premium' },
  { id: 'PSTV3-29', name: 'Ayat Minimalist Arch', layout: 'islamic_arch', size: '9:16', bg: ['#FBF8F1', '#EFE7D4'], acc: ['#065F46', '#B45309'], txt: ['#064E3B', '#57534E'], kicker: 'কুরআনের বাণী', title: 'নিশ্চয়ই কষ্টের সাথেই রয়েছে স্বস্তি', subtitle: 'সূরা আশ-শারহ • আয়াত ৫–৬', cta: 'সংরক্ষণ করুন', meta: 'দৈনিক স্মরণিকা', font: 'Tiro Bangla', tier: 'premium' },
  { id: 'PSTV3-30', name: 'Hajj Invitation Gold', layout: 'luxury_gold', size: '16:9', bg: ['#061914', '#020907'], acc: ['#EAB308', '#10B981'], txt: ['#FFFBEB', '#A7F3D0'], kicker: 'হজ ও ওমরাহ প্যাকেজ', title: 'পবিত্র সফরের বিশ্বস্ত সঙ্গী', subtitle: 'হারামাইনের কাছে ৫-তারকা হোটেল, গাইড ও ভিআইপি ট্রান্সপোর্ট', cta: 'বুকিং করুন', meta: 'রেজিস্ট্রেশন চলছে', font: 'Hind Siliguri', tier: 'premium' },
];

const V3_FASHION: RawPosterV2Spec[] = [
  { id: 'PSTV3-31', name: 'Vogue Noir Editorial', layout: 'fashion_masthead', size: '4:5', bg: ['#0B0A0A', '#1A1818'], acc: ['#D4AF37', '#FAF5EB'], txt: ['#FAF5EB', '#A8A29E'], kicker: 'AUTUMN COUTURE', title: 'ATELIER NOIR', subtitle: 'Sculpted silhouettes, silk tailoring & timeless midnight elegance', cta: 'View Lookbook', meta: 'COLLECTION 2027', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-32', name: 'Silk Ivory Magazine', layout: 'fashion_masthead', size: '4:5', bg: ['#FAF6F0', '#ECE3D5'], acc: ['#7C2D12', '#1C1917'], txt: ['#1C1917', '#78716C'], kicker: 'ISSUE NO. 14', title: 'SOFT LUXURY', subtitle: 'Minimalist linen, raw gold accents & effortless morning grace', cta: 'Shop Editorial', meta: 'PARIS • DHAKA', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-33', name: 'Bridal Jamdani Gold', layout: 'luxury_gold', size: '4:5', bg: ['#1A060A', '#090204'], acc: ['#D4AF37', '#FB7185'], txt: ['#FFFBEB', '#FECDD3'], kicker: 'রয়েল ব্রাইডাল', title: 'ঐতিহ্যবাহী জামদানি কালেকশন', subtitle: 'হাতে বোনা স্বর্ণালি জরির কাজ ও রাজকীয় বধূসাজের অনন্য রূপ', cta: 'অ্যাপয়েন্টমেন্ট নিন', meta: 'এক্সক্লুসিভ বুটিক', font: 'Noto Serif Bengali', tier: 'premium' },
  { id: 'PSTV3-34', name: 'Streetwear Drop 9:16', layout: 'diagonal_slash', size: '9:16', bg: ['#09090B', '#18181B'], acc: ['#FACC15', '#EF4444'], txt: ['#FFFFFF', '#D4D4D8'], kicker: 'LIMITED CAPSULE', title: 'RAW ARCHIVE 04', subtitle: 'Heavyweight cotton hoodies, boxy tees & metallic embroidery', cta: 'Cop Now', meta: 'ONLY 100 PIECES', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-35', name: 'Fine Perfume Campaign', layout: 'fashion_masthead', size: '1:1', bg: ['#110E0A', '#050403'], acc: ['#D97706', '#FEF3C7'], txt: ['#FEF3C7', '#A8A29E'], kicker: 'EAU DE PARFUM', title: 'AMBER OUD', subtitle: 'Smoked cedar, warm saffron & wild damask rose essence', cta: 'Discover Scent', meta: '100ML SIGNATURE', font: 'Playfair Display', tier: 'premium' },
];

const V3_FOOD: RawPosterV2Spec[] = [
  { id: 'PSTV3-36', name: 'Artisan Steakhouse Gold', layout: 'menu_card', size: '4:5', bg: ['#0F0906', '#050302'], acc: ['#D97706', '#FDE68A'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'CHEF SIGNATURE', title: 'Flame-Grilled Reserve', subtitle: 'Dry-aged cuts, truffle butter & wood-fired seasonal sides', cta: 'Reserve Table', meta: 'OPEN DAILY 6–11 PM', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-37', name: 'Royal Kacchi Feast', layout: 'luxury_gold', size: '4:5', bg: ['#190B04', '#080401'], acc: ['#F59E0B', '#EF4444'], txt: ['#FFFBEB', '#FED7AA'], kicker: 'পুরান ঢাকার স্বাদ', title: 'শাহী কাচ্চি ও বোরহানি', subtitle: 'খাঁটি ঘি, জাফরান ও বাছাইকৃত মসলায় রান্না করা রাজকীয় ভোজ', cta: 'অর্ডার করুন', meta: 'হট ডেলিভারি', font: 'Anek Bangla', tier: 'premium' },
  { id: 'PSTV3-38', name: 'Specialty Cafe Menu', layout: 'menu_card', size: '1:1', bg: ['#FAF5EE', '#ECE1D1'], acc: ['#78350F', '#0F172A'], txt: ['#1C1917', '#57534E'], kicker: 'MORNING ROAST', title: 'Single Origin Pour-Over', subtitle: 'Velvety flat white, toasted hazelnut croissant & cold brew', cta: 'Visit Cafe', meta: 'BANANI • 8 AM', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-39', name: 'Gold Patisserie Story', layout: 'fashion_masthead', size: '9:16', bg: ['#140B0C', '#060304'], acc: ['#EAB308', '#FDA4AF'], txt: ['#FFFBEB', '#FECDD3'], kicker: 'DESSERT ATELIER', title: 'Pistachio Saffron Tart', subtitle: 'Hand-layered French pastry crafted fresh every morning', cta: 'Pre-Order Box', meta: 'LIMITED DAILY', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-40', name: 'Omakase Dinner Banner', layout: 'menu_card', size: '16:9', bg: ['#070A0F', '#020305'], acc: ['#F59E0B', '#38BDF8'], txt: ['#FFFFFF', '#CBD5E1'], kicker: 'TASTING EXPERIENCE', title: 'Twelve-Course Chef Table', subtitle: 'Intimate evening pairing artisan sushi & rare Japanese teas', cta: 'Book Seat', meta: 'FRI & SAT NIGHT', font: 'Playfair Display', tier: 'premium' },
];

const V3_CREATIVE: RawPosterV2Spec[] = [
  { id: 'PSTV3-41', name: 'Golden Cinema Poster', layout: 'luxury_gold', size: '4:5', bg: ['#080604', '#16110C'], acc: ['#D4AF37', '#EF4444'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'OFFICIAL SELECTION', title: 'THE LAST LIGHTHOUSE', subtitle: 'A film by Faisal Studio • Original score • Dolby Atmos', cta: 'Watch Trailer', meta: 'IN CINEMAS SOON', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-42', name: 'Cyberpunk Neon Print', layout: 'diagonal_slash', size: '4:5', bg: ['#070214', '#16052E'], acc: ['#22D3EE', '#EC4899'], txt: ['#FFFFFF', '#FBCFE8'], kicker: 'DIGITAL ART 09', title: 'NEON SOLITUDE', subtitle: 'Limited collector print exploring light, rain & future cities', cta: 'Collect Print', meta: 'SIGNED EDITION', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-43', name: 'Minimal Bauhaus Museum', layout: 'swiss_grid', size: '1:1', bg: ['#FAF9F5', '#EDE9DF'], acc: ['#DC2626', '#1D4ED8'], txt: ['#0F172A', '#475569'], kicker: 'DESIGN EXHIBIT', title: 'Geometry In Motion', subtitle: 'Retrospective celebrating modernist grids & kinetic posters', cta: 'Get Exhibit Pass', meta: 'HALL 03 • OPEN', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-44', name: 'Dark Fantasy Cover', layout: 'vinyl_glow', size: '9:16', bg: ['#040712', '#10102A'], acc: ['#818CF8', '#FACC15'], txt: ['#FFFFFF', '#C7D2FE'], kicker: 'BOOK & FILM', title: 'রাতের অরণ্য ও নক্ষত্র', subtitle: 'রহস্য, কল্পনা ও অদ্ভুত আলোর এক নতুন মহাকাব্যিক যাত্রা', cta: 'পড়া শুরু করুন', meta: 'বিশেষ সংস্করণ', font: 'Tiro Bangla', tier: 'premium' },
  { id: 'PSTV3-45', name: '3D Abstract Gallery', layout: 'diagonal_slash', size: '16:9', bg: ['#070B14', '#0F172A'], acc: ['#F59E0B', '#14B8A6'], txt: ['#FFFFFF', '#99F6E4'], kicker: 'VISUAL ARCHIVE', title: 'Liquid Metal Horizons', subtitle: 'Real-time procedural shaders & sculptural chrome reflections', cta: 'Explore Gallery', meta: '4K WALLPAPERS', font: 'Inter', tier: 'premium' },
];

const V3_PERSONAL: RawPosterV2Spec[] = [
  { id: 'PSTV3-46', name: 'Founder Authority Gold', layout: 'personal_split', size: '4:5', bg: ['#0A0805', '#19140B'], acc: ['#D4AF37', '#FFFFFF'], txt: ['#FFFBEB', '#D6D3D1'], kicker: 'KEYNOTE & ADVISORY', title: 'Build Systems That Last', subtitle: 'Helping founders scale product velocity, brand clarity & revenue', cta: 'Work With Me', meta: '@FAISAL.AHMED', font: 'Playfair Display', tier: 'premium' },
  { id: 'PSTV3-47', name: 'Creative Director Card', layout: 'swiss_grid', size: '1:1', bg: ['#FFFFFF', '#F1F5F9'], acc: ['#0F172A', '#B45309'], txt: ['#0F172A', '#475569'], kicker: 'PORTFOLIO 2027', title: 'Crafted For Impact', subtitle: 'Brand identity, motion direction & digital product systems', cta: 'View Work', meta: 'AVAILABLE Q2', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-48', name: 'Bangla Author Profile', layout: 'luxury_gold', size: '4:5', bg: ['#061612', '#020907'], acc: ['#EAB308', '#10B981'], txt: ['#FEF3C7', '#A7F3D0'], kicker: 'লেখক ও বক্তা', title: 'স্বপ্ন, শৃঙ্খলা ও নেতৃত্বের গল্প', subtitle: 'তরুণদের ক্যারিয়ার, দক্ষতা ও আত্মবিশ্বাস গঠনে বিশেষ সেশন', cta: 'ইনভাইট করুন', meta: 'দেশজুড়ে সেমিনার', font: 'Noto Serif Bengali', tier: 'premium' },
  { id: 'PSTV3-49', name: 'LinkedIn Hero Banner', layout: 'personal_split', size: '16:9', bg: ['#090D16', '#020612'], acc: ['#38BDF8', '#FACC15'], txt: ['#FFFFFF', '#BAE6FD'], kicker: 'PRODUCT ARCHITECT', title: 'Turning Ideas Into Scalable Apps', subtitle: 'Full-stack AI engineering, design systems & growth strategy', cta: 'Let’s Connect', meta: 'OPEN TO COLLAB', font: 'Inter', tier: 'premium' },
  { id: 'PSTV3-50', name: 'Coach Bio Story 9:16', layout: 'personal_split', size: '9:16', bg: ['#110B07', '#050302'], acc: ['#F59E0B', '#FDE68A'], txt: ['#FFFBEB', '#FED7AA'], kicker: '1-ON-1 COACHING', title: 'Level Up Your Brand', subtitle: 'Weekly strategy audits, content positioning & monetization plan', cta: 'Book Discovery', meta: '4 SPOTS LEFT', font: 'Inter', tier: 'premium' },
];

export const POSTER_V3_TEMPLATES: PosterTemplate[] = [
  ...buildV3PosterGroup('business_corporate', V3_BUSINESS),
  ...buildV3PosterGroup('social_digital_marketing', V3_MARKETING),
  ...buildV3PosterGroup('music_album_cover', V3_MUSIC),
  ...buildV3PosterGroup('event_concert', V3_EVENTS),
  ...buildV3PosterGroup('education_coaching', V3_EDUCATION),
  ...buildV3PosterGroup('islamic_ramadan', V3_ISLAMIC),
  ...buildV3PosterGroup('fashion_lifestyle', V3_FASHION),
  ...buildV3PosterGroup('food_restaurant', V3_FOOD),
  ...buildV3PosterGroup('cinematic_creative_art', V3_CREATIVE),
  ...buildV3PosterGroup('personal_branding', V3_PERSONAL),
];
