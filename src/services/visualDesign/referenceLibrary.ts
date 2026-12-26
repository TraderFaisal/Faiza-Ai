import {
  DEFAULT_GLOW,
  DEFAULT_SHADOW,
  type ImageLayer,
  type PosterBackground,
  type PosterDocument,
  type PosterLayer,
  type ShapeLayer,
  type TextLayer,
} from '../../types/posterStudio.ts';
import type {
  DesignPlan,
  DesignReferenceItem,
  DesignStyleFamilyId,
  DesignStyleFamilyMeta,
  DesignStyleProfile,
  NewsCardCategory,
  NewsCardCategoryMeta,
  NewsCardDraft,
} from '../../types/visualDesign.ts';
import {
  generatePosterId,
  highlightPhraseInSegments,
  isHexDark,
  tokenizeTextIntoSegments,
} from '../posterStudio/documentUtils.ts';

export const DESIGN_STYLE_FAMILIES: DesignStyleFamilyMeta[] = [
  {
    id: 'ban-marketing',
    code: 'STYLE 01',
    label: 'Bangla Marketing Creative',
    shortLabel: 'Marketing',
    description: 'Clean advertising composition with bold Bengali headlines, crisp subject cutouts, geometric backdrops, and blue/orange/green/white palettes.',
    referenceIds: [2, 3, 5, 6, 9, 10],
    characteristics: [
      'Clean advertising composition',
      'Large Bengali headline',
      'Professional subject cutout',
      'Blue, orange, green & white palettes',
      'Geometric background shapes',
      'Controlled shadows & highlights',
    ],
    accentHex: '#2563EB',
    defaultPosterCategory: 'Business',
  },
  {
    id: 'editorial-news',
    code: 'STYLE 02',
    label: 'Editorial News Card',
    shortLabel: 'Editorial',
    description: 'News-focused portrait layout with prominent Bengali headlines, source/logo placement, high contrast, and crisp attribution structure.',
    referenceIds: [1, 16, 17],
    characteristics: [
      'News-focused editorial hierarchy',
      'Prominent Bengali headline',
      'Portrait-based composition',
      'Source & brand logo placement',
      'Clear contrast between headline & support',
      'Social media news-card ratio',
    ],
    accentHex: '#22FF88',
    defaultPosterCategory: 'News & Awareness',
  },
  {
    id: 'dark-cinematic',
    code: 'STYLE 03',
    label: 'Dark Cinematic Typography',
    shortLabel: 'Cinematic',
    description: 'Deep dark backgrounds, dramatic lighting, low-saturation or monochrome imagery, and high-contrast Bengali headlines with red/green/blue accents.',
    referenceIds: [12, 13, 18, 19],
    characteristics: [
      'Deep dark atmosphere',
      'Dramatic rim & portrait lighting',
      'Monochrome or desaturated imagery',
      'Strong Bengali display typography',
      'Red, green, or blue accents',
      'Emotional storytelling contrast',
    ],
    accentHex: '#EF4444',
    defaultPosterCategory: 'Cinematic',
  },
  {
    id: 'illustrated-3d',
    code: 'STYLE 04',
    label: 'Illustrated / 3D Creative',
    shortLabel: 'Illustrated 3D',
    description: 'Vivid illustrated environments, surreal 3D props, layered visual depth, and commercial campaign storytelling compositions.',
    referenceIds: [8, 14, 15],
    characteristics: [
      'Illustrated environments',
      '3D objects & concept props',
      'Vivid blue, green & red palettes',
      'Storytelling compositions',
      'Layered visual depth',
      'Commercial campaign finish',
    ],
    accentHex: '#38BDF8',
    defaultPosterCategory: 'Social Media',
  },
  {
    id: 'minimal-typography',
    code: 'STYLE 05',
    label: 'Minimal Typography / Quote',
    shortLabel: 'Typography',
    description: 'Typography-first designs with generous negative space, split-color geometry, minimal visual metaphors, and crisp quote hierarchy.',
    referenceIds: [11, 18, 19, 20],
    characteristics: [
      'Typography-first visual hierarchy',
      'Controlled negative space',
      'Minimal geometric metaphors',
      'Split-color compositions',
      'Strong quote attribution rhythm',
      'Balanced clean alignment',
    ],
    accentHex: '#A855F7',
    defaultPosterCategory: 'Typography',
  },
];

/**
 * Built-in 20 supplied reference images indexed strictly to their local workspace paths
 * with structured 17-field craft profiles (no copied political text, real names, or brand claims).
 */
export const BUILT_IN_REFERENCES: DesignReferenceItem[] = [
  {
    id: 'ref-01',
    refNumber: 1,
    title: 'Emerald Doorway Launch',
    familyId: 'dark-cinematic',
    imageUrl: '/assets/aistudio/a0d8521be9293ba52659b0bfbe2a969d_832ff160.jpg',
    tags: ['launch', 'career', 'dark-green', 'glow', 'event', 'cta'],
    summary: 'Deep emerald atmospheric stage with centered Bengali headline, white box highlight, glowing doorway focal anchor, and dual side meta badges.',
    isBuiltIn: true,
    profile: {
      composition: 'Centered vertical pyramid leading into glowing doorway vanishing point',
      canvasRatio: '1:1',
      backgroundType: 'Atmospheric dark emerald spotlight gradient with floor light shaft',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'medium',
      typographyHierarchy: '3-line italic bold display headline with inverted white highlight block on final line',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#021B12', '#0E5F42', '#34D399', '#FFFFFF'],
      bgPrimary: '#031912',
      bgSecondary: '#0A4D35',
      accentColor: '#34D399',
      accentSecondary: '#FFFFFF',
      textColor: '#F8FAFC',
      contrast: 'very-high',
      lighting: 'Strong backlight emerging from central doorway casting long diagonal shadows',
      imageTreatment: 'Moody dark vignette with soft emerald haze and crisp white highlights',
      shapesAndElements: ['Inverted rectangular text highlight', 'Rounded schedule pills', 'Top social icons', 'Bottom-right CTA button'],
      logoPlacement: 'top-left',
      footerStructure: 'Bottom-right action button aligned across from subtle left support notes',
      textAlignment: 'center',
      negativeSpace: 'generous',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-02',
    refNumber: 2,
    title: 'Dual-Tone Split Contrast',
    familyId: 'minimal-typography',
    imageUrl: '/assets/aistudio/35d45b5864ba6bf68c433616dcef5f27_516213ff.jpg',
    tags: ['split', 'quote', 'comparison', 'blue-red', 'arch', 'islamic'],
    summary: 'Exact 50/50 split composition pairing deep midnight blue vs crimson red around a central twin-arch metaphor and mirrored Bengali quotes.',
    isBuiltIn: true,
    profile: {
      composition: 'Symmetrical 50/50 vertical split joined by centered twin-arch staircase',
      canvasRatio: '1:1',
      backgroundType: 'Hard vertical split solid-gradient from midnight blue to deep crimson',
      mainSubjectPosition: 'center',
      subjectScale: 'large',
      typographyHierarchy: 'Mirrored oversized quote blocks with single highlighted focal keyword per side',
      bengaliFontStyle: 'Baloo Da 2',
      colorPalette: ['#061321', '#6B0A08', '#38BDF8', '#EF4444'],
      bgPrimary: '#061321',
      bgSecondary: '#6B0A08',
      accentColor: '#38BDF8',
      accentSecondary: '#EF4444',
      textColor: '#F8FAFC',
      contrast: 'very-high',
      lighting: 'Cool moonlight rim on left contrasting with warm sunrise glow on right',
      imageTreatment: 'Clean surreal flat-matte shading with crisp central horizon seam',
      shapesAndElements: ['Central twin arch', 'Leading staircase perspective', 'Paired quotation marks', 'Thin horizontal attribution rules'],
      logoPlacement: 'none',
      footerStructure: 'Balanced horizontal thin rule + concise source line beneath each side',
      textAlignment: 'split',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-03',
    refNumber: 3,
    title: 'Midnight Chrono Quote',
    familyId: 'dark-cinematic',
    imageUrl: '/assets/aistudio/76ee334e60af538442efc42767522056_0d4a88fd.jpg',
    tags: ['time', 'black', 'blue', 'watch', 'quote', 'dark'],
    summary: 'Pure obsidian quote poster featuring a vertical electric-blue bar, two-tone stacked display keyword, inline body prose, and rim-lit background object.',
    isBuiltIn: true,
    profile: {
      composition: 'Asymmetric left typography column balanced by right-side darkened focal object',
      canvasRatio: '1:1',
      backgroundType: 'Deep obsidian black fade with subtle cobalt-lit photographic object on right',
      mainSubjectPosition: 'right',
      subjectScale: 'large',
      typographyHierarchy: 'Giant bold left-aligned display words alternating blue/white beside compact body paragraph',
      bengaliFontStyle: 'Anek Bangla',
      colorPalette: ['#020308', '#0D1B36', '#2563EB', '#FFFFFF'],
      bgPrimary: '#020308',
      bgSecondary: '#0D1B36',
      accentColor: '#2563EB',
      accentSecondary: '#FFFFFF',
      textColor: '#FFFFFF',
      contrast: 'very-high',
      lighting: 'Selective cobalt edge glow on right subject dissolving smoothly into pure black',
      imageTreatment: 'Low-key monochrome blue-tinted photography',
      shapesAndElements: ['Vertical blue accent pillar', 'Small white 5-point star', 'Dark bottom social strip'],
      logoPlacement: 'bottom-center',
      footerStructure: 'Full-width slim dark navy bar with centered social icon cluster and micro credit',
      textAlignment: 'left',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-04',
    refNumber: 4,
    title: 'Royal Blue Broadcast Card',
    familyId: 'editorial-news',
    imageUrl: '/assets/aistudio/8298d4683637646d7bb09dfdceff0e91_ba44771f.jpg',
    tags: ['news', 'breaking', 'royal-blue', 'editorial', 'broadcast', 'portrait'],
    summary: 'High-authority social news card using a royal navy backdrop, top-left brand + top-right date, dark rounded headline plate with yellow accent word, and centered foreground speaker.',
    isBuiltIn: true,
    profile: {
      composition: 'Vertical editorial stack: header bar -> dark headline plate -> foreground portrait over faded context',
      canvasRatio: '4:5',
      backgroundType: 'Deep navy-to-royal-blue radial gradient with blended secondary montage at low opacity',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Bold centered white headline inside dark rounded box with single yellow focal word',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#041338', '#0F44A9', '#1A1A1A', '#FACC15'],
      bgPrimary: '#041338',
      bgSecondary: '#0F44A9',
      accentColor: '#FACC15',
      accentSecondary: '#FFFFFF',
      textColor: '#FFFFFF',
      contrast: 'very-high',
      lighting: 'Crisp studio front lighting on subject separating cleanly from blue atmospheric backdrop',
      imageTreatment: 'Sharp color foreground cutout with duotone faded contextual graphics behind',
      shapesAndElements: ['Rounded dark headline card with hairline white border', 'Subtle top date stamp', 'Corner watermark mark'],
      logoPlacement: 'top-left',
      footerStructure: 'Clean small brand mark pinned to bottom-right corner over lower portrait edge',
      textAlignment: 'center',
      negativeSpace: 'compact',
      visualDensity: 'rich',
    },
  },
  {
    id: 'ref-05',
    refNumber: 5,
    title: 'Green Pillar Statement',
    familyId: 'editorial-news',
    imageUrl: '/assets/aistudio/6fb320b68bb2a508d9fe145198c63456_0c274c00.jpg',
    tags: ['news', 'quote', 'white', 'green', 'editorial', 'statement'],
    summary: 'Clean editorial quote card pairing crisp white background with a rich emerald right vertical panel, left bold quote with red emphasis phrase, and lower-right cutout portrait.',
    isBuiltIn: true,
    profile: {
      composition: 'Asymmetric 62/38 vertical split: clean white quote zone left, emerald band + portrait cutout right',
      canvasRatio: '4:5',
      backgroundType: 'Bright soft gray-white geometric backdrop with solid deep green right vertical band',
      mainSubjectPosition: 'bottom-right',
      subjectScale: 'large',
      typographyHierarchy: 'Left-aligned bold editorial statement with inline crimson emphasis phrase and compact name/role attribution',
      bengaliFontStyle: 'Noto Sans Bengali',
      colorPalette: ['#F6F8F7', '#046A2B', '#DC2626', '#111827'],
      bgPrimary: '#F6F8F7',
      bgSecondary: '#046A2B',
      accentColor: '#046A2B',
      accentSecondary: '#DC2626',
      textColor: '#111827',
      contrast: 'very-high',
      lighting: 'Bright even studio portrait light matching clean light background',
      imageTreatment: 'High-clarity realistic cutout with soft architectural watermark texture behind',
      shapesAndElements: ['Vertical right color pillar', 'Oversized faint quote glyph', 'Short horizontal attribution accent bar', 'Bottom-left round brand seal'],
      logoPlacement: 'top-left',
      footerStructure: 'Small brand seal bottom-left balanced opposite foreground cutout portrait',
      textAlignment: 'left',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-06',
    refNumber: 6,
    title: 'Solar Circle Editorial',
    familyId: 'editorial-news',
    imageUrl: '/assets/aistudio/822ba1942ac7526cb9d0e9097afaf867_4bd4767b.jpg',
    tags: ['news', 'quote', 'amber', 'circle', 'editorial', 'portrait'],
    summary: 'Light airy quote layout built over a faint sketched skyline, large bold black opening quote mark, crisp escalating headline weight, and giant amber halo circle behind portrait.',
    isBuiltIn: true,
    profile: {
      composition: 'Upper-left quote block descending toward lower-center portrait framed by giant warm circle',
      canvasRatio: '4:5',
      backgroundType: 'Clean white sky fading into subtle monochrome line-art city skyline',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Medium body opening shifting into heavy bold final punchline for clear reading arc',
      bengaliFontStyle: 'Noto Sans Bengali',
      colorPalette: ['#F8FAFC', '#F59E0B', '#111827', '#64748B'],
      bgPrimary: '#F8FAFC',
      bgSecondary: '#E2E8F0',
      accentColor: '#F59E0B',
      accentSecondary: '#111827',
      textColor: '#0F172A',
      contrast: 'high',
      lighting: 'Natural raw documentary portrait contrast set cleanly against flat vivid amber circle',
      imageTreatment: 'Natural unretouched portrait cutout against faint monochrome architectural drawing',
      shapesAndElements: ['Oversized solid black quote glyph', 'Giant flat amber circle behind subject', 'Small square corner mark'],
      logoPlacement: 'top-right',
      footerStructure: 'Clean borderless bottom crop with zero clutter',
      textAlignment: 'left',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-07',
    refNumber: 7,
    title: 'Surreal Spring Cityscape',
    familyId: 'illustrated-3d',
    imageUrl: '/assets/aistudio/81f7d69d767847588a3a3cca9bfbd282_d9dac746.jpg',
    tags: ['3d', 'creative', 'spring', 'surreal', 'sky', 'campaign'],
    summary: 'Vibrant daylight surreal collage with foreground botanical depth, vivid sky blue canvas, iconic crimson transit centerpiece, and angled extruded 3D headline.',
    isBuiltIn: true,
    profile: {
      composition: 'Open scenic horizon with diagonal foreground framing leaves and upper-left floating headline',
      canvasRatio: '1:1',
      backgroundType: 'Photoreal vivid daylight sky over urban horizon with foreground depth bokeh',
      mainSubjectPosition: 'right',
      subjectScale: 'large',
      typographyHierarchy: 'Dynamic angled 3D display lettering with bold outline & drop-shadow separation',
      bengaliFontStyle: 'Baloo Da 2',
      colorPalette: ['#60A5FA', '#DC2626', '#EC4899', '#FFFFFF'],
      bgPrimary: '#60A5FA',
      bgSecondary: '#1E3A8A',
      accentColor: '#DC2626',
      accentSecondary: '#EC4899',
      textColor: '#FFFFFF',
      contrast: 'high',
      lighting: 'Bright natural golden-daylight directional sun casting crisp soft contact shadows',
      imageTreatment: 'Cinematic composited realism with vibrant blossom color pop',
      shapesAndElements: ['Floating foreground petals', 'Extruded title drop shadow', 'Corner creator signature'],
      logoPlacement: 'top-right',
      footerStructure: 'Unboxed clean street horizon edge without footer bar',
      textAlignment: 'left',
      negativeSpace: 'balanced',
      visualDensity: 'rich',
    },
  },
  {
    id: 'ref-08',
    refNumber: 8,
    title: 'Skyline Billboard Illustration',
    familyId: 'illustrated-3d',
    imageUrl: '/assets/aistudio/f0357223209a766a2f78a9bbc412afd4_862b3cfd.jpg',
    tags: ['illustrated', 'telecom', 'billboard', 'blue-green', 'city', 'clean'],
    summary: 'Anime-inspired sunlit blue sky and tree framing a crisp white wall billboard displaying centered bold navy Bengali copy, crimson hero word, and flat skyline silhouettes.',
    isBuiltIn: true,
    profile: {
      composition: 'Layered outdoor wall-poster composition: sky upper 40%, clean billboard middle 45%, flat landmarks lower 15%',
      canvasRatio: '4:5',
      backgroundType: 'Bright illustrated daylight sky with painted foliage and dappled shadows over clean white wall',
      mainSubjectPosition: 'right',
      subjectScale: 'medium',
      typographyHierarchy: 'Centered stacked navy advertising lines climaxing in oversized vivid crimson focal word',
      bengaliFontStyle: 'Anek Bangla',
      colorPalette: ['#38BDF8', '#FFFFFF', '#1E3A8A', '#DC2626'],
      bgPrimary: '#E0F2FE',
      bgSecondary: '#0EA5E9',
      accentColor: '#1E3A8A',
      accentSecondary: '#DC2626',
      textColor: '#0F172A',
      contrast: 'very-high',
      lighting: 'Crisp sunlit afternoon key casting soft painted leaf shadows across billboard',
      imageTreatment: 'Warm stylized 2D anime/vector illustration blend',
      shapesAndElements: ['Flat colorful city landmark icons', 'Curved ocean ribbon wave', 'Clean concrete sidewalk ground plane'],
      logoPlacement: 'bottom-left',
      footerStructure: 'Grounded dark asphalt strip holding crisp white brand mark on left',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-09',
    refNumber: 9,
    title: 'Studio Blue Question Hook',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/bfc8b580ab4b8fd92ffd0a86bd4772d4_e0062eca.jpg',
    tags: ['marketing', 'blue', 'hook', 'cutout', 'white-gray', 'agency'],
    summary: 'Clean soft-gray studio creative featuring top bold blue/black hook headline, centered expressive subject cutout, blurred floating 3D question props, and overlapping white pill punchline.',
    isBuiltIn: true,
    profile: {
      composition: 'Centered vertical hook stack: headline -> expressive bust cutout flanked by 3D props -> foreground pill caption',
      canvasRatio: '1:1',
      backgroundType: 'Soft neutral light-gray seamless studio backdrop with corner depth-of-field elements',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Bold blue upper line + crisp dark secondary line, capped with pill-backed lower punchline',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#EEF0F4', '#1D4ED8', '#111827', '#FFFFFF'],
      bgPrimary: '#EEF0F4',
      bgSecondary: '#D1D5DB',
      accentColor: '#1D4ED8',
      accentSecondary: '#111827',
      textColor: '#111827',
      contrast: 'very-high',
      lighting: 'Clean softbox studio light with crisp rim highlight separating portrait from gray wall',
      imageTreatment: 'Crisp photographic cutout paired with soft depth-blurred 3D accents',
      shapesAndElements: ['White rounded pill caption plate', 'Small tilted accent tag', '3D floating question marks'],
      logoPlacement: 'none',
      footerStructure: 'Zero footer bar; bottom portrait bleeds directly to edge',
      textAlignment: 'center',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-10',
    refNumber: 10,
    title: 'Grid Typography Portrait',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/735a29bf1eb51a26b57e4f1048c03ba8_d833963d.jpg',
    tags: ['marketing', 'grid', 'amber', 'orange', 'creator', 'clean'],
    summary: 'Warm off-white designer grid backdrop with a right-side saturated portrait cutout, left stacked orange/dark mixed-language headline, and inverted charcoal badge word.',
    isBuiltIn: true,
    profile: {
      composition: 'Balanced asymmetric grid split: left mid-canvas headline lockup, right foreground portrait',
      canvasRatio: '4:5',
      backgroundType: 'Off-white subtle square graph grid layered with faint faded reference cards',
      mainSubjectPosition: 'bottom-right',
      subjectScale: 'large',
      typographyHierarchy: 'Compact dark lead-in -> oversized warm orange headline with dark-box italic English contrast word',
      bengaliFontStyle: 'Noto Sans Bengali',
      colorPalette: ['#FAF9F5', '#D97706', '#1F2937', '#EA580C'],
      bgPrimary: '#FAF9F5',
      bgSecondary: '#F3EFE6',
      accentColor: '#D97706',
      accentSecondary: '#1F2937',
      textColor: '#1F2937',
      contrast: 'high',
      lighting: 'Warm crisp key light highlighting portrait against bright clean grid canvas',
      imageTreatment: 'Clean razor cutout with vibrant warm clothing tone matching headline accent',
      shapesAndElements: ['Subtle graph paper grid', 'Hand-drawn underline flourish', 'Top category micro-strip', 'Inverted rectangular word box'],
      logoPlacement: 'top-left',
      footerStructure: 'Open clean canvas bottom with faint diagonal background labels',
      textAlignment: 'left',
      negativeSpace: 'generous',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-11',
    refNumber: 11,
    title: 'Agency Monochrome Green Cutout',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/c42e96c220d3b300099460201bb6ec52__1__6632a1c1.jpg',
    tags: ['marketing', 'agency', 'green', 'red', 'monochrome', 'skew-box'],
    summary: 'High-impact agency creative on pure white with top-left brand wordmark, skewed green and crimson highlight strips, crisp B&W portrait, and bold neon-green contour outline.',
    isBuiltIn: true,
    profile: {
      composition: 'Top headline stack descending into centered-bottom monochrome portrait ringed by faint outline icons',
      canvasRatio: '4:5',
      backgroundType: 'Pure crisp white canvas with subtle low-opacity gray marketing icon collage behind subject',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Slanted green strip -> oversized charcoal mid-line -> skewed crimson strip accent',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#FFFFFF', '#16A34A', '#DC2626', '#262626'],
      bgPrimary: '#FFFFFF',
      bgSecondary: '#F3F4F6',
      accentColor: '#16A34A',
      accentSecondary: '#DC2626',
      textColor: '#1F2937',
      contrast: 'very-high',
      lighting: 'High-contrast grayscale editorial conversion with electric green edge stroke',
      imageTreatment: 'Desaturated monochrome cutout with thick partial neon-green outer stroke',
      shapesAndElements: ['Skewed solid green highlight bar', 'Skewed solid crimson highlight bar', 'Partial neon cutout stroke', 'Subtle icon line-art watermark'],
      logoPlacement: 'top-left',
      footerStructure: 'Clean white edge bleed below bust cutout',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-12',
    refNumber: 12,
    title: '3D Promo Cart Blast',
    familyId: 'illustrated-3d',
    imageUrl: '/assets/aistudio/4e5fd9ef78811b88c7cba09136f4f309_98c4d851.jpg',
    tags: ['ecommerce', 'promo', '3d', 'blue', 'offer', 'vibrant'],
    summary: 'High-energy commercial offer creative combining vivid royal blue radiating shapes, airy sky backdrop, 3D product showcase centerpiece, and starburst callout badge.',
    isBuiltIn: true,
    profile: {
      composition: 'Symmetrical commercial stack: display offer headline -> short subcopy -> centered 3D hero visual',
      canvasRatio: '4:5',
      backgroundType: 'Bright sky-cloud horizon framed symmetrically by bold wavy cobalt-blue graphic ribbons',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Extra-bold 3D outlined royal-blue display title with compact supporting promo line',
      bengaliFontStyle: 'Baloo Da 2',
      colorPalette: ['#001AFF', '#7DD3FC', '#FDE047', '#FFFFFF'],
      bgPrimary: '#BAE6FD',
      bgSecondary: '#001AFF',
      accentColor: '#001AFF',
      accentSecondary: '#FDE047',
      textColor: '#0F172A',
      contrast: 'high',
      lighting: 'Bright cheerful commercial key lighting with clean white rim accents',
      imageTreatment: 'Vibrant 3D product collage with crisp cutout shadows and comic action lines',
      shapesAndElements: ['Starburst promo badge', 'Comic emphasis rays', 'Symmetrical wavy side ribbons', 'Road perspective ground'],
      logoPlacement: 'none',
      footerStructure: 'Minimal micro disclaimer along lower side margin',
      textAlignment: 'center',
      negativeSpace: 'compact',
      visualDensity: 'rich',
    },
  },
  {
    id: 'ref-13',
    refNumber: 13,
    title: 'Giant Numeral Power Cutout',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/a483f43486073b4226547cea2202ffe0_8dc90681.jpg',
    tags: ['marketing', 'blue', 'numeral', 'corporate', 'tips', 'cutout'],
    summary: 'Sharp corporate tip poster with crisp blue-white canvas, giant textured electric-blue numeral graphic behind a dynamic cutout subject, twin angled callout ribbons, and minimal dual-corner footer.',
    isBuiltIn: true,
    profile: {
      composition: 'Hero headline top -> giant central blue numeral framing full-height cutout subject -> flanked info ribbons',
      canvasRatio: '4:5',
      backgroundType: 'Bright ice-white gradient with subtle blue corner aura',
      mainSubjectPosition: 'center',
      subjectScale: 'large',
      typographyHierarchy: 'Bold oversized blue numeral paired with tight dark secondary title and crisp white-on-blue point tags',
      bengaliFontStyle: 'Anek Bangla',
      colorPalette: ['#F4F8FF', '#0284C7', '#1E3A8A', '#0F172A'],
      bgPrimary: '#F4F8FF',
      bgSecondary: '#DCEBFF',
      accentColor: '#0284C7',
      accentSecondary: '#1E3A8A',
      textColor: '#0F172A',
      contrast: 'very-high',
      lighting: 'Dynamic bright corporate studio light with clean ground contact shadow',
      imageTreatment: 'Full-body cutout intersecting oversized textured gradient graphic shape',
      shapesAndElements: ['Oversized decorative numeral shape', 'Numbered tilted pill callout strips', 'Minimal geometric top-right mark'],
      logoPlacement: 'top-right',
      footerStructure: 'Clean dual-corner contact layout: phone icon left, website icon right',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-14',
    refNumber: 14,
    title: 'Cobalt Puzzle Metaphor',
    familyId: 'minimal-typography',
    imageUrl: '/assets/aistudio/77b172129fac1519d6285405b5244912_63db5aa6.jpg',
    tags: ['strategy', 'cobalt', 'blue', 'minimal', 'metaphor', 'puzzle'],
    summary: 'Bold electric cobalt-blue gradient poster with centered brand wordmark, layered white/black/blue stacked Bengali headline with tiny orange pill accent, and monochrome hands holding vivid blue puzzle pieces.',
    isBuiltIn: true,
    profile: {
      composition: 'Centered vertical editorial metaphor: brand -> stacked headline -> lower twin monochrome hands + color focal props',
      canvasRatio: '4:5',
      backgroundType: 'Vibrant electric-blue radial glow gradient lighter at center',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: '3-tier stacked typography alternating white, deep charcoal, and saturated blue with tiny orange tilted badge',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#0047FF', '#3B82F6', '#F97316', '#FFFFFF'],
      bgPrimary: '#0047FF',
      bgSecondary: '#2563EB',
      accentColor: '#F97316',
      accentSecondary: '#FFFFFF',
      textColor: '#FFFFFF',
      contrast: 'very-high',
      lighting: 'Crisp luminous studio center glow reinforcing focal objects',
      imageTreatment: 'Selective-color composite: monochrome hands gripping vibrant cobalt props',
      shapesAndElements: ['Small tilted orange pill label', 'Selective color pop objects', 'Clean soft drop shadow'],
      logoPlacement: 'top-center',
      footerStructure: 'Clean borderless bottom frame anchored by symmetrical hands',
      textAlignment: 'center',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-15',
    refNumber: 15,
    title: 'Torn Banner Street Story',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/5ded05af7c83efd6cc09e63ae1c78396_5ed902e5.jpg',
    tags: ['marketing', 'storytelling', 'urban', 'torn-paper', 'blue-red', 'creative'],
    summary: 'Storytelling commercial ad pairing an urban street backdrop with a serrated torn cream paper headline header, blue-and-red bold Bengali copy, vivid foreground subject, and slim dark contact footer.',
    isBuiltIn: true,
    profile: {
      composition: 'Upper torn-paper banner holding crisp copy above full-bleed street storytelling portrait',
      canvasRatio: '4:5',
      backgroundType: 'Bright daylight street perspective topped by jagged warm cream paper tear mask',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Mixed-color expressive Bengali display headline with bold blue opening and crimson punchline',
      bengaliFontStyle: 'Baloo Da 2',
      colorPalette: ['#FEF7EA', '#0066FF', '#DC2626', '#111827'],
      bgPrimary: '#FEF7EA',
      bgSecondary: '#D6D3D1',
      accentColor: '#0066FF',
      accentSecondary: '#DC2626',
      textColor: '#111827',
      contrast: 'very-high',
      lighting: 'Natural daylight exterior photography balanced against clean matte upper paper strip',
      imageTreatment: 'Saturated royal-blue subject outfit popping sharply off warm neutral street scene',
      shapesAndElements: ['Torn zig-zag paper edge divider', 'Mini thematic icons around words', 'Top-right blue geometric corner mark'],
      logoPlacement: 'top-right',
      footerStructure: 'Slim dark translucent street-edge bar with phone left and URL right',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'rich',
    },
  },
  {
    id: 'ref-16',
    refNumber: 16,
    title: 'Monochrome Crowd Green Accent',
    familyId: 'dark-cinematic',
    imageUrl: '/assets/aistudio/fc173230598b5243b973f6e1ebd0116f_3248871e.jpg',
    tags: ['cinematic', 'monochrome', 'green', 'dark', 'campaign', 'emotional'],
    summary: 'Deep desaturated atmospheric campaign poster with dark charcoal crowd texture, monochrome side-lit portrait, distressed white headline with a single acid-green highlight word, and subtle side echo lines.',
    isBuiltIn: true,
    profile: {
      composition: 'Centered monumental poster: bold upper headline -> commanding monochrome bust rising from bottom',
      canvasRatio: '4:5',
      backgroundType: 'Desaturated dark charcoal atmospheric texture with subtle corner emerald glow haze',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: '3-line italic distressed heavy display font with middle focal word rendered in vibrant green gradient',
      bengaliFontStyle: 'Anek Bangla',
      colorPalette: ['#0A0D0B', '#1F2933', '#4ADE80', '#FFFFFF'],
      bgPrimary: '#0A0D0B',
      bgSecondary: '#16251C',
      accentColor: '#4ADE80',
      accentSecondary: '#FFFFFF',
      textColor: '#F8FAFC',
      contrast: 'very-high',
      lighting: 'Dramatic moody side lighting blending lower torso softly into dark fog',
      imageTreatment: 'Matte monochrome film grain with subtle green ambient atmospheric haze',
      shapesAndElements: ['Soft green corner radial glows', 'Distressed grunge headline edge', 'Subtle secondary side hashtag captions'],
      logoPlacement: 'none',
      footerStructure: 'Soft bottom vignette fade with no hard border bar',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-17',
    refNumber: 17,
    title: 'White Void Crimson Bar',
    familyId: 'minimal-typography',
    imageUrl: '/assets/aistudio/16fc5d848ce8f191bbfe3db41c76467c_d31786e6.jpg',
    tags: ['minimal', 'editorial', 'white', 'crimson', 'monochrome', 'poster'],
    summary: 'Stark gallery-grade white poster pairing subtle centered gray/red editorial lead-in lines, slanted heavy crimson title, high-contrast monochrome portrait with diagonal accent bar, and solid crimson footer strip.',
    isBuiltIn: true,
    profile: {
      composition: 'Centered vertical editorial void: crisp top whitespace -> layered headline -> portrait anchored on crimson footer',
      canvasRatio: '1:1',
      backgroundType: 'Stark pure solid white void with dramatic contrast',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Small red kicker -> italic muted lead-in -> giant slanted heavy crimson display headline',
      bengaliFontStyle: 'Tiro Bangla',
      colorPalette: ['#FFFFFF', '#B91C1C', '#18181B', '#71717A'],
      bgPrimary: '#FFFFFF',
      bgSecondary: '#B91C1C',
      accentColor: '#B91C1C',
      accentSecondary: '#18181B',
      textColor: '#18181B',
      contrast: 'very-high',
      lighting: 'High-contrast silver-gelatin monochrome portrait lighting',
      imageTreatment: 'Sharp black-and-white cutout with bold editorial crimson accent bar',
      shapesAndElements: ['Solid full-width crimson bottom bar', 'Tilted accent highlight strip', 'Centered footer wordmark'],
      logoPlacement: 'bottom-center',
      footerStructure: 'Bold full-width textured crimson band carrying crisp centered white brand title',
      textAlignment: 'center',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-18',
    refNumber: 18,
    title: 'Warm Peach Concentric Rings',
    familyId: 'ban-marketing',
    imageUrl: '/assets/aistudio/567c2bd4fea7f5c7d96faa8ab5ab2807_a1961bae.jpg',
    tags: ['marketing', 'orange', 'peach', 'concentric', 'illustrated', 'clean'],
    summary: 'Warm inviting peach-cream backdrop with expanding concentric circular waves, top-left orange brand lockup, crisp black + orange highlight strip headline, and stylized illustrated cutout portrait.',
    isBuiltIn: true,
    profile: {
      composition: 'Open centered marketing layout with radiating lower rings lifting the smiling portrait cutout',
      canvasRatio: '4:5',
      backgroundType: 'Soft cream-to-peach gradient with subtle layered concentric circular rings',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Crisp italic dark supporting lines anchored by tilted solid orange bar with bold dark contrast keyword',
      bengaliFontStyle: 'Hind Siliguri',
      colorPalette: ['#FFF8F2', '#F97316', '#FED7AA', '#111827'],
      bgPrimary: '#FFF8F2',
      bgSecondary: '#FDE4CF',
      accentColor: '#F97316',
      accentSecondary: '#111827',
      textColor: '#111827',
      contrast: 'high',
      lighting: 'Warm soft commercial illumination matching illustrated skin highlights',
      imageTreatment: 'Stylized crisp cel/airbrushed portrait cutout with subtle outer ink contour',
      shapesAndElements: ['Expanding concentric arc waves', 'Skewed solid orange highlight strip', 'Vertical side website credit', 'Corner social icon row'],
      logoPlacement: 'top-left',
      footerStructure: 'Vertical rotated URL along lower-left edge balanced by Follow Us icon cluster lower-right',
      textAlignment: 'center',
      negativeSpace: 'generous',
      visualDensity: 'minimal',
    },
  },
  {
    id: 'ref-19',
    refNumber: 19,
    title: 'Cobalt Megaphone Concept',
    familyId: 'illustrated-3d',
    imageUrl: '/assets/aistudio/0762d3c3be630d878268a20bf4437fdf_492f5f1f.jpg',
    tags: ['3d', 'marketing', 'blue', 'grid', 'concept', 'agency'],
    summary: 'Clean white-grid-to-cobalt gradient backdrop spotlighting a surreal 3D suited megaphone concept figure beneath bold stacked blue boxed display typography and a rounded white contact capsule.',
    isBuiltIn: true,
    profile: {
      composition: 'Balanced vertical poster: top corner wordmark+socials -> bold blue headline blocks -> centered concept figure -> pill contact footer',
      canvasRatio: '1:1',
      backgroundType: 'Light crisp grid upper canvas transitioning smoothly into rich cobalt blue bottom glow',
      mainSubjectPosition: 'bottom-center',
      subjectScale: 'large',
      typographyHierarchy: 'Mixed oversized blue bold letters paired with inverted white-on-blue rectangular headline banners',
      bengaliFontStyle: 'Anek Bangla',
      colorPalette: ['#F8FAFC', '#0057FF', '#0F172A', '#FFFFFF'],
      bgPrimary: '#F8FAFC',
      bgSecondary: '#0057FF',
      accentColor: '#0057FF',
      accentSecondary: '#FFFFFF',
      textColor: '#0F172A',
      contrast: 'very-high',
      lighting: 'Bright crisp top studio wash meeting rich blue ambient under-glow',
      imageTreatment: 'Glossy 3D surreal conceptual rendering with shallow motion-blurred floating icons',
      shapesAndElements: ['Stacked solid blue headline banner boxes', 'Subtle sweeping grid curves', 'Rounded white pill footer bar'],
      logoPlacement: 'top-left',
      footerStructure: 'Wide white rounded capsule holding phone left and website right separated by center hairline',
      textAlignment: 'center',
      negativeSpace: 'balanced',
      visualDensity: 'moderate',
    },
  },
  {
    id: 'ref-20',
    refNumber: 20,
    title: 'Clean White Newsroom Card',
    familyId: 'editorial-news',
    imageUrl: '/assets/aistudio/d625303316782c24f9f207afc12aa128_b25b158a.jpg',
    tags: ['news', 'editorial', 'white', 'teal', 'quote', 'clean'],
    summary: 'Modern minimalist newsroom card built on crisp white with faded grayscale crowd horizon, top-left brand masthead, muted-to-teal bold headline, attribution, portrait cutout, and floating response box.',
    isBuiltIn: true,
    profile: {
      composition: 'Editorial newsroom grid: top masthead -> two-line contrast headline -> split lower zone (portrait left, inset card right)',
      canvasRatio: '4:5',
      backgroundType: 'Pure white upper canvas with low-opacity monochrome photo fade across bottom third',
      mainSubjectPosition: 'bottom-left',
      subjectScale: 'large',
      typographyHierarchy: 'Muted slate opening line paired with bold deep-teal continuation line and crisp compact attribution',
      bengaliFontStyle: 'Noto Sans Bengali',
      colorPalette: ['#FFFFFF', '#0B5D86', '#991B1B', '#475569'],
      bgPrimary: '#FFFFFF',
      bgSecondary: '#E2E8F0',
      accentColor: '#0B5D86',
      accentSecondary: '#991B1B',
      textColor: '#0F172A',
      contrast: 'high',
      lighting: 'Even bright press photography lighting seamlessly blended onto white editorial card',
      imageTreatment: 'Clean color subject cutout layered over misty grayscale contextual photo',
      shapesAndElements: ['Floating shadowed white inset comment/context box', 'Small crisp red/white square brand badge'],
      logoPlacement: 'top-left',
      footerStructure: 'Clean faded photo edge with small crisp brand mark resting at portrait margin',
      textAlignment: 'left',
      negativeSpace: 'generous',
      visualDensity: 'moderate',
    },
  },
];

export const NEWS_CARD_CATEGORIES: NewsCardCategoryMeta[] = [
  { id: 'breaking', label: 'Breaking News', bengaliLabel: 'ব্রেকিং নিউজ', accentHex: '#EF4444', secondaryHex: '#FACC15', defaultBg: '#0F1117' },
  { id: 'political', label: 'Political News', bengaliLabel: 'রাজনীতি', accentHex: '#16A34A', secondaryHex: '#DC2626', defaultBg: '#F8FAFC' },
  { id: 'sports', label: 'Sports News', bengaliLabel: 'খেলাধুলা', accentHex: '#2563EB', secondaryHex: '#22FF88', defaultBg: '#05152F' },
  { id: 'international', label: 'International', bengaliLabel: 'আন্তর্জাতিক', accentHex: '#0284C7', secondaryHex: '#F59E0B', defaultBg: '#061529' },
  { id: 'business', label: 'Business News', bengaliLabel: 'ব্যবসা ও অর্থনীতি', accentHex: '#0B5D86', secondaryHex: '#F59E0B', defaultBg: '#FFFFFF' },
  { id: 'technology', label: 'Technology', bengaliLabel: 'প্রযুক্তি', accentHex: '#22FF88', secondaryHex: '#38BDF8', defaultBg: '#060C16' },
  { id: 'entertainment', label: 'Entertainment', bengaliLabel: 'বিনোদন', accentHex: '#EC4899', secondaryHex: '#FACC15', defaultBg: '#120816' },
];

export function getStyleFamilyMeta(id: DesignStyleFamilyId): DesignStyleFamilyMeta {
  return DESIGN_STYLE_FAMILIES.find((f) => f.id === id) || DESIGN_STYLE_FAMILIES[0];
}

export function getNewsCardCategoryMeta(id: NewsCardCategory): NewsCardCategoryMeta {
  return NEWS_CARD_CATEGORIES.find((c) => c.id === id) || NEWS_CARD_CATEGORIES[0];
}

export function getEditorialReferences(allRefs: DesignReferenceItem[] = BUILT_IN_REFERENCES): DesignReferenceItem[] {
  const priorityIds = new Set(['ref-04', 'ref-05', 'ref-06', 'ref-20', 'ref-16', 'ref-17']);
  return allRefs.filter((r) => r.familyId === 'editorial-news' || priorityIds.has(r.id));
}

export function sanitizeHex(raw: string | undefined, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-f]{6}$/i.test(trimmed) || /^#[0-9a-f]{3}$/i.test(trimmed) ? trimmed : fallback;
}

/**
 * Combines 1 or more selected Reference Style Profiles into a unified blended profile.
 * Primary reference controls layout geometry; secondary references contribute accents,
 * shapes, and lighting/palette cues.
 */
export function combineReferenceProfiles(items: DesignReferenceItem[]): DesignStyleProfile {
  if (items.length === 0) return BUILT_IN_REFERENCES[0].profile;
  if (items.length === 1) return { ...items[0].profile };

  const primary = items[0].profile;
  const secondary = items[1].profile;
  const paletteSet = new Set<string>();
  for (const item of items) {
    for (const hex of item.profile.colorPalette || []) {
      const clean = sanitizeHex(hex, '');
      if (clean) paletteSet.add(clean);
    }
  }
  const shapeSet = new Set<string>();
  for (const item of items) {
    for (const s of item.profile.shapesAndElements || []) {
      if (s.trim()) shapeSet.add(s.trim());
    }
  }

  return {
    ...primary,
    accentColor: secondary.accentColor || primary.accentColor,
    accentSecondary: items[2]?.profile.accentColor || primary.accentSecondary,
    colorPalette: Array.from(paletteSet).slice(0, 6),
    shapesAndElements: Array.from(shapeSet).slice(0, 6),
    lighting: `${primary.lighting}; blended cue: ${secondary.lighting}`.slice(0, 220),
    composition: `${primary.composition} (mixed with ${secondary.composition})`.slice(0, 220),
  };
}

/**
 * Builds a deterministic 10-step DesignPlan from selected references and user input
 * (works offline/instantly AND serves as fallback validator for AI Design Planner responses).
 */
export function buildLocalDesignPlan(input: {
  objective: string;
  mode: 'poster' | 'news-card';
  references: DesignReferenceItem[];
  headline: string;
  supportingText?: string;
  canvasWidth: number;
  canvasHeight: number;
  highlightWords?: string[];
}): DesignPlan {
  const chosen = input.references.length > 0 ? input.references : [BUILT_IN_REFERENCES[0]];
  const blended = combineReferenceProfiles(chosen);
  const ratio: DesignPlan['canvasRatio'] =
    input.canvasHeight > input.canvasWidth * 1.45
      ? '9:16'
      : input.canvasHeight > input.canvasWidth * 1.12
        ? '4:5'
        : input.canvasWidth > input.canvasHeight * 1.3
          ? '16:9'
          : '1:1';
  const dark = isHexDark(blended.bgPrimary);
  const headlineSize = Math.round(
    Math.min(input.canvasWidth, input.canvasHeight) *
      (input.headline.length > 65 ? 0.056 : input.headline.length > 38 ? 0.068 : 0.082)
  );
  const outlineStyle: DesignPlan['subjectPlacement']['outlineStyle'] =
    chosen[0].id === 'ref-11'
      ? 'custom'
      : dark
        ? 'none'
        : 'white';

  return {
    objective: input.objective.trim() || input.headline.trim() || 'Reference-based graphic design',
    mode: input.mode,
    selectedReferenceIds: chosen.map((r) => r.id),
    familyId: chosen[0].familyId,
    canvasWidth: input.canvasWidth,
    canvasHeight: input.canvasHeight,
    canvasRatio: ratio,
    compositionPlan: blended.composition,
    textHierarchy: {
      headlineFont: blended.bengaliFontStyle,
      headlineSize,
      headlineAlign: blended.textAlignment === 'right' ? 'right' : blended.textAlignment === 'center' ? 'center' : 'left',
      highlightWords: (input.highlightWords || []).filter(Boolean).slice(0, 3),
      highlightStyle: chosen[0].familyId === 'ban-marketing' || chosen[0].id === 'ref-01' ? 'rect' : 'rounded',
      supportingSize: Math.max(22, Math.round(headlineSize * 0.42)),
    },
    palette: {
      bgPrimary: blended.bgPrimary,
      bgSecondary: blended.bgSecondary,
      accent: blended.accentColor,
      accentSecondary: blended.accentSecondary,
      textPrimary: blended.textColor,
      textSecondary: dark ? '#CBD5E1' : '#475569',
    },
    subjectPlacement: {
      position: blended.mainSubjectPosition,
      scale: blended.subjectScale,
      treatment: blended.imageTreatment,
      outlineStyle,
      outlineColor: chosen[0].id === 'ref-11' ? '#22FF88' : '#FFFFFF',
      showPlaceholder: blended.mainSubjectPosition !== 'none',
    },
    visualAssetPrompt: [
      `Create a clean, text-free background visual inspired strictly by the composition and lighting mood: ${blended.backgroundType}.`,
      `Lighting: ${blended.lighting}.`,
      `Color mood: ${blended.colorPalette.join(', ')}.`,
      `Leave clean breathing room for editable Bengali headline typography.`,
      `CRITICAL: NO text, NO words, NO Bengali/English letters, NO logos, NO watermarks.`,
    ].join(' '),
    layerBlueprint: [
      'Background Layer (color/gradient + optional AI artwork)',
      'Geometric & Accent Shape Layers',
      'Subject / Portrait Cutout Layer',
      'Exact-Spelling Bengali Headline Layer (editable)',
      'Supporting Copy & Attribution Layer',
      'Brand Logo & Footer Structure',
    ],
    steps: [
      { step: 1, label: 'Objective', detail: input.objective.trim() || 'Visual design layout' },
      { step: 2, label: 'Reference', detail: chosen.map((r) => r.title).join(' + ') },
      { step: 3, label: 'Composition', detail: blended.composition },
      { step: 4, label: 'Canvas Size', detail: `${input.canvasWidth}×${input.canvasHeight} (${ratio})` },
      { step: 5, label: 'Layout Plan', detail: `${blended.negativeSpace} whitespace, ${blended.visualDensity} density` },
      { step: 6, label: 'Text Hierarchy', detail: `${blended.bengaliFontStyle} · ${headlineSize}px · ${blended.textAlignment}` },
      { step: 7, label: 'Color Palette', detail: blended.colorPalette.slice(0, 4).join(' · ') },
      { step: 8, label: 'Subject Placement', detail: `${blended.mainSubjectPosition} (${blended.subjectScale})` },
      { step: 9, label: 'Visual Assets', detail: 'Clean text-free backdrop + cutout slot' },
      { step: 10, label: 'Editable Layers', detail: '6 independent editable layers ready' },
    ],
    brandNotes: blended.footerStructure,
    isDark: dark,
  };
}

function makeShape(
  partial: Partial<ShapeLayer> & { name: string; shapeKind: ShapeLayer['shapeKind']; x: number; y: number; width: number; height: number; zIndex: number }
): ShapeLayer {
  return {
    id: generatePosterId('shape'),
    type: 'shape',
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    fillColor: '#22FF88',
    fillGradient: null,
    strokeColor: 'transparent',
    strokeWidth: 0,
    borderRadius: 0,
    shadow: { ...DEFAULT_SHADOW },
    glow: { ...DEFAULT_GLOW },
    ...partial,
  };
}

function makeText(
  partial: Partial<TextLayer> & { name: string; role: TextLayer['role']; text: string; x: number; y: number; width: number; height: number; zIndex: number; highlightPhrases?: string[]; highlightColor?: string; highlightTextColor?: string; highlightStyle?: 'rect' | 'rounded' | 'underline' | 'marker' | 'pill' | 'none' }
): TextLayer {
  let segments = tokenizeTextIntoSegments(partial.text);
  if (partial.highlightPhrases?.length) {
    for (const phrase of partial.highlightPhrases) {
      if (phrase.trim()) {
        segments = highlightPhraseInSegments(segments, phrase.trim(), {
          color: partial.highlightTextColor || '#FFFFFF',
          highlightColor: partial.highlightColor || '#22FF88',
          highlightStyle: partial.highlightStyle || 'rect',
          highlightPaddingX: 12,
          highlightPaddingY: 4,
          highlightRadius: partial.highlightStyle === 'rounded' || partial.highlightStyle === 'pill' ? 12 : 4,
        });
      }
    }
  }
  const { text: _t, highlightPhrases: _hp, highlightColor: _hc, highlightTextColor: _htc, highlightStyle: _hs, ...rest } = partial;
  return {
    id: generatePosterId('text'),
    type: 'text',
    segments,
    fontFamily: 'Hind Siliguri',
    fontSize: 64,
    fontWeight: 700,
    fontStyle: 'normal',
    color: '#FFFFFF',
    textGradient: null,
    textAlign: 'left',
    direction: 'auto',
    lineHeight: 1.24,
    letterSpacing: 0,
    paragraphSpacing: 8,
    strokeColor: '#000000',
    strokeWidth: 0,
    backgroundColor: 'transparent',
    backgroundPaddingX: 0,
    backgroundPaddingY: 0,
    backgroundRadius: 0,
    backgroundBorderColor: 'transparent',
    backgroundBorderWidth: 0,
    shadow: { ...DEFAULT_SHADOW },
    glow: { ...DEFAULT_GLOW },
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    ...rest,
  };
}

/**
 * Compiles a structured DesignPlan + exact user text into a 100% editable PosterDocument.
 * Preserves the user's exact Bengali/English/Banglish headline verbatim.
 */
export function buildDocumentFromDesignPlan(params: {
  plan: DesignPlan;
  headline: string;
  supportingText?: string;
  brandLabel?: string;
  footerText?: string;
  backgroundImageUrl?: string | null;
  subjectImageUrl?: string | null;
  logoImageUrl?: string | null;
  title?: string;
}): PosterDocument {
  const { plan } = params;
  const w = plan.canvasWidth;
  const h = plan.canvasHeight;
  const padX = Math.round(w * 0.08);
  const dark = plan.isDark;
  const refId = plan.selectedReferenceIds[0] || '';

  const background: PosterBackground = {
    mode: params.backgroundImageUrl ? 'image' : 'gradient',
    color: plan.palette.bgPrimary,
    gradient: `linear-gradient(150deg, ${plan.palette.bgPrimary} 0%, ${plan.palette.bgSecondary} 100%)`,
    imageUrl: params.backgroundImageUrl || null,
    imageFit: 'cover',
    blur: 0,
    opacity: 1,
    overlayColor: params.backgroundImageUrl ? '#05070E' : '#000000',
    overlayOpacity: params.backgroundImageUrl ? (dark ? 0.35 : 0.08) : 0,
    pattern: refId === 'ref-10' || refId === 'ref-19' ? 'islamic-grid' : refId === 'ref-06' ? 'paper-grain' : 'none',
    patternColor: dark ? '#ffffff' : '#0f172a',
    patternOpacity: refId === 'ref-10' || refId === 'ref-19' ? 0.08 : 0.04,
    vignette: dark ? 0.36 : 0,
    noise: dark ? 0.06 : 0,
    splitRightColor: refId === 'ref-02' ? plan.palette.bgSecondary : refId === 'ref-05' ? plan.palette.accent : null,
    splitRightWidthPct: refId === 'ref-02' ? 50 : refId === 'ref-05' ? 38 : undefined,
  };

  const layers: PosterLayer[] = [];
  let z = 1;

  // Decorative Reference-Driven Geometry
  if (refId === 'ref-06' || refId === 'ref-18') {
    const circleSize = Math.round(Math.min(w, h) * 0.62);
    layers.push(
      makeShape({
        name: 'Backdrop Accent Circle',
        shapeKind: refId === 'ref-18' ? 'halo-circle' : 'circle',
        x: Math.round((w - circleSize) / 2),
        y: Math.round(h * 0.42),
        width: circleSize,
        height: circleSize,
        fillColor: plan.palette.accent,
        opacity: refId === 'ref-18' ? 0.28 : 0.92,
        zIndex: z++,
      })
    );
  } else if (refId === 'ref-03') {
    layers.push(
      makeShape({
        name: 'Vertical Accent Pillar',
        shapeKind: 'rect',
        x: Math.round(w * 0.12),
        y: 0,
        width: Math.max(18, Math.round(w * 0.036)),
        height: Math.round(h * 0.56),
        fillColor: plan.palette.accent,
        zIndex: z++,
      })
    );
  } else if (refId === 'ref-17') {
    layers.push(
      makeShape({
        name: 'Editorial Footer Band',
        shapeKind: 'rect',
        x: 0,
        y: h - Math.round(h * 0.085),
        width: w,
        height: Math.round(h * 0.085),
        fillColor: plan.palette.accent,
        zIndex: z++,
      })
    );
  } else if (refId === 'ref-04') {
    layers.push(
      makeShape({
        name: 'Headline Contrast Card',
        shapeKind: 'rounded-rect',
        x: padX,
        y: Math.round(h * 0.16),
        width: w - padX * 2,
        height: Math.round(h * 0.25),
        fillColor: '#12151E',
        strokeColor: 'rgba(255,255,255,0.6)',
        strokeWidth: 2,
        borderRadius: 28,
        zIndex: z++,
      })
    );
  } else {
    layers.push(
      makeShape({
        name: 'Accent Bar',
        shapeKind: 'rect',
        x: padX,
        y: Math.round(h * 0.12),
        width: Math.round(w * 0.1),
        height: 8,
        fillColor: plan.palette.accent,
        borderRadius: 4,
        zIndex: z++,
      })
    );
  }

  // Optional Logo Layer / Brand Label
  if (params.logoImageUrl) {
    layers.push({
      id: generatePosterId('logo'),
      name: 'Brand Logo',
      type: 'image',
      src: params.logoImageUrl,
      flipX: false,
      flipY: false,
      objectFit: 'contain',
      clipMask: 'none',
      borderRadius: 0,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      outlineStyle: 'none',
      outlineColor: '#ffffff',
      outlineOuterColor: '#000000',
      outlineWidth: 0,
      shadow: { ...DEFAULT_SHADOW },
      glow: { ...DEFAULT_GLOW },
      x: padX,
      y: Math.round(h * 0.045),
      width: Math.round(w * 0.14),
      height: Math.round(h * 0.07),
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      zIndex: z++,
    });
  } else if (params.brandLabel?.trim()) {
    layers.push(
      makeText({
        name: 'Brand Name',
        role: 'custom',
        text: params.brandLabel.trim(),
        x: padX,
        y: Math.round(h * 0.05),
        width: Math.round(w * 0.48),
        height: 52,
        fontSize: Math.max(22, Math.round(w * 0.028)),
        fontWeight: 700,
        color: dark ? plan.palette.accent : plan.palette.textPrimary,
        textAlign: 'left',
        zIndex: z++,
      })
    );
  }

  // Subject / Character Portrait Layer
  if (plan.subjectPlacement.showPlaceholder || params.subjectImageUrl) {
    const pos = plan.subjectPlacement.position;
    const subjW = Math.round(w * (pos === 'center' || pos === 'bottom-center' ? 0.62 : 0.48));
    const subjH = Math.round(h * 0.54);
    const subjX =
      pos === 'bottom-right' || pos === 'right'
        ? w - subjW - Math.round(w * 0.02)
        : pos === 'bottom-left' || pos === 'left'
          ? Math.round(w * 0.02)
          : Math.round((w - subjW) / 2);
    const subjY = h - subjH - (refId === 'ref-17' ? Math.round(h * 0.085) : 0);

    const imgLayer: ImageLayer = {
      id: generatePosterId('img'),
      name: 'Subject Portrait Cutout',
      type: 'image',
      src: params.subjectImageUrl || '',
      isCharacterPlaceholder: !params.subjectImageUrl,
      placeholderLabel: 'Tap to upload portrait / cutout',
      flipX: false,
      flipY: false,
      objectFit: 'contain',
      clipMask: 'none',
      borderRadius: 0,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
      brightness: refId === 'ref-16' || refId === 'ref-17' || refId === 'ref-11' ? 105 : 100,
      contrast: refId === 'ref-16' || refId === 'ref-17' ? 118 : 104,
      saturation: refId === 'ref-16' || refId === 'ref-17' || refId === 'ref-11' ? 0 : 106,
      outlineStyle: plan.subjectPlacement.outlineStyle,
      outlineColor: plan.subjectPlacement.outlineColor,
      outlineOuterColor: plan.palette.bgPrimary,
      outlineWidth: plan.subjectPlacement.outlineStyle === 'none' ? 0 : 8,
      shadow: { ...DEFAULT_SHADOW, enabled: true, blur: 24, offsetY: 12 },
      glow: { ...DEFAULT_GLOW },
      x: subjX,
      y: subjY,
      width: subjW,
      height: subjH,
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      zIndex: z++,
    };
    layers.push(imgLayer);
  }

  // Exact-Spelling Bengali Headline Layer
  const headlineAlign = refId === 'ref-04' ? 'center' : plan.textHierarchy.headlineAlign;
  const headlineW = refId === 'ref-04' ? w - padX * 2 - 48 : refId === 'ref-05' ? Math.round(w * 0.54) : w - padX * 2;
  const headlineX = refId === 'ref-04' ? padX + 24 : padX;
  const headlineY = refId === 'ref-04' ? Math.round(h * 0.19) : refId === 'ref-05' ? Math.round(h * 0.22) : Math.round(h * 0.16);

  const exactHeadline = params.headline.trim() || 'আপনার মূল শিরোনাম এখানে লিখুন';
  layers.push(
    makeText({
      name: 'Main Headline',
      role: 'heading',
      text: exactHeadline,
      x: headlineX,
      y: headlineY,
      width: headlineW,
      height: Math.round(h * 0.24),
      fontFamily: plan.textHierarchy.headlineFont,
      fontSize: plan.textHierarchy.headlineSize,
      fontWeight: 800,
      color: refId === 'ref-04' ? '#FFFFFF' : plan.palette.textPrimary,
      textAlign: headlineAlign,
      lineHeight: 1.24,
      highlightPhrases: plan.textHierarchy.highlightWords,
      highlightColor: plan.palette.accent,
      highlightTextColor: isHexDark(plan.palette.accent) ? '#FFFFFF' : '#090D16',
      highlightStyle: plan.textHierarchy.highlightStyle,
      shadow: dark
        ? { enabled: true, color: 'rgba(0,0,0,0.65)', offsetX: 0, offsetY: 6, blur: 18 }
        : { ...DEFAULT_SHADOW },
      zIndex: z++,
    })
  );

  // Supporting Copy
  if (params.supportingText?.trim()) {
    layers.push(
      makeText({
        name: 'Supporting Copy',
        role: 'subheading',
        text: params.supportingText.trim(),
        x: headlineX,
        y: headlineY + Math.round(h * 0.21),
        width: Math.round(headlineW * 0.92),
        height: 110,
        fontFamily: 'Noto Sans Bengali',
        fontSize: plan.textHierarchy.supportingSize,
        fontWeight: 500,
        color: refId === 'ref-04' ? '#E2E8F0' : plan.palette.textSecondary,
        textAlign: headlineAlign,
        zIndex: z++,
      })
    );
  }

  // Footer Structure
  if (params.footerText?.trim()) {
    const onCrimson = refId === 'ref-17';
    layers.push(
      makeText({
        name: 'Footer Line',
        role: 'author',
        text: params.footerText.trim(),
        x: padX,
        y: onCrimson ? h - Math.round(h * 0.068) : h - Math.round(h * 0.075),
        width: w - padX * 2,
        height: 48,
        fontSize: Math.max(20, Math.round(w * 0.024)),
        fontWeight: 600,
        color: onCrimson ? '#FFFFFF' : dark ? '#CBD5E1' : '#334155',
        textAlign: onCrimson ? 'center' : 'left',
        zIndex: z++,
      })
    );
  }

  return {
    id: generatePosterId('doc'),
    title: params.title?.trim() || `${exactHeadline.slice(0, 32)}`,
    category: getStyleFamilyMeta(plan.familyId).defaultPosterCategory,
    width: w,
    height: h,
    background,
    layers,
    updatedAt: new Date().toISOString(),
    sourceTemplateId: refId || undefined,
  };
}

/**
 * Builds an editable News Card Studio Pro document directly from a NewsCardDraft
 * and selected editorial reference — never fabricates real news, dates, or quotes.
 */
export function buildNewsCardDocument(
  draft: NewsCardDraft,
  reference?: DesignReferenceItem | null
): PosterDocument {
  const ref = reference || BUILT_IN_REFERENCES.find((r) => r.id === draft.referenceId) || BUILT_IN_REFERENCES[3];
  const catMeta = getNewsCardCategoryMeta(draft.category);
  const w = draft.width;
  const h = draft.height;
  const padX = Math.round(w * 0.07);
  const isLight = ref.id === 'ref-05' || ref.id === 'ref-06' || ref.id === 'ref-20' || ref.id === 'ref-17';
  const accent = draft.useCustomAccent ? sanitizeHex(draft.accentHex, catMeta.accentHex) : ref.profile.accentColor || catMeta.accentHex;
  const bgPrimary = ref.profile.bgPrimary;
  const bgSecondary = ref.profile.bgSecondary;
  const mainText = isLight ? '#0F172A' : '#FFFFFF';
  const subText = isLight ? '#334155' : '#CBD5E1';

  const layers: PosterLayer[] = [];
  let z = 1;

  // Editorial reference background panels / circles
  if (ref.id === 'ref-04') {
    layers.push(
      makeShape({
        name: 'Headline Frame Box',
        shapeKind: 'rounded-rect',
        x: padX,
        y: Math.round(h * 0.145),
        width: w - padX * 2,
        height: Math.round(h * 0.25),
        fillColor: '#131620',
        strokeColor: 'rgba(255,255,255,0.65)',
        strokeWidth: 2,
        borderRadius: 28,
        zIndex: z++,
      })
    );
  } else if (ref.id === 'ref-06') {
    const cSize = Math.round(w * 0.68);
    layers.push(
      makeShape({
        name: 'Editorial Circle Halo',
        shapeKind: 'circle',
        x: Math.round((w - cSize) / 2),
        y: Math.round(h * 0.44),
        width: cSize,
        height: cSize,
        fillColor: accent,
        zIndex: z++,
      })
    );
  } else if (ref.id === 'ref-17') {
    layers.push(
      makeShape({
        name: 'Footer Brand Band',
        shapeKind: 'rect',
        x: 0,
        y: h - Math.round(h * 0.085),
        width: w,
        height: Math.round(h * 0.085),
        fillColor: accent,
        zIndex: z++,
      })
    );
  } else {
    layers.push(
      makeShape({
        name: 'Category Accent Bar',
        shapeKind: 'rect',
        x: padX,
        y: Math.round(h * 0.125),
        width: 96,
        height: 8,
        fillColor: accent,
        borderRadius: 4,
        zIndex: z++,
      })
    );
  }

  // Category Kicker Label
  layers.push(
    makeText({
      name: 'News Category',
      role: 'custom',
      text: catMeta.bengaliLabel,
      x: padX,
      y: Math.round(h * 0.095),
      width: 320,
      height: 44,
      fontFamily: 'Hind Siliguri',
      fontSize: Math.max(22, Math.round(w * 0.025)),
      fontWeight: 700,
      color: ref.id === 'ref-04' ? '#FACC15' : accent,
      textAlign: 'left',
      zIndex: z++,
    })
  );

  // Top-left brand logo or wordmark
  if (draft.logoDataUrl) {
    layers.push({
      id: generatePosterId('logo'),
      name: 'News Brand Logo',
      type: 'image',
      src: draft.logoDataUrl,
      flipX: false,
      flipY: false,
      objectFit: 'contain',
      clipMask: 'none',
      borderRadius: 0,
      cropTop: 0,
      cropRight: 0,
      cropBottom: 0,
      cropLeft: 0,
      brightness: 100,
      contrast: 100,
      saturation: 100,
      outlineStyle: 'none',
      outlineColor: '#fff',
      outlineOuterColor: '#000',
      outlineWidth: 0,
      shadow: { ...DEFAULT_SHADOW },
      glow: { ...DEFAULT_GLOW },
      x: padX,
      y: Math.round(h * 0.032),
      width: Math.round(w * 0.17),
      height: Math.round(h * 0.058),
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      zIndex: z++,
    });
  } else if (draft.brandName.trim()) {
    layers.push(
      makeText({
        name: 'News Brand Masthead',
        role: 'custom',
        text: draft.brandName.trim(),
        x: padX,
        y: Math.round(h * 0.036),
        width: Math.round(w * 0.5),
        height: 48,
        fontFamily: 'Hind Siliguri',
        fontSize: Math.max(26, Math.round(w * 0.032)),
        fontWeight: 800,
        color: mainText,
        textAlign: 'left',
        zIndex: z++,
      })
    );
  }

  // Date & Time (only rendered when user enters or chooses current UTC+6 time!)
  if (draft.dateTimeText.trim()) {
    layers.push(
      makeText({
        name: 'Date & Time',
        role: 'custom',
        text: draft.dateTimeText.trim(),
        x: w - padX - Math.round(w * 0.38),
        y: Math.round(h * 0.04),
        width: Math.round(w * 0.38),
        height: 40,
        fontFamily: 'Noto Sans Bengali',
        fontSize: Math.max(18, Math.round(w * 0.02)),
        fontWeight: 600,
        color: subText,
        textAlign: 'right',
        zIndex: z++,
      })
    );
  }

  // Headline
  const headlineText = draft.headline.trim() || 'আপনার সংবাদ শিরোনাম এখানে লিখুন';
  const headlineAlign = ref.id === 'ref-04' || ref.id === 'ref-16' || ref.id === 'ref-17' ? 'center' : 'left';
  const headlineWidth =
    ref.id === 'ref-04' ? w - padX * 2 - 44 : ref.id === 'ref-05' ? Math.round(w * 0.56) : w - padX * 2;
  const headlineX = ref.id === 'ref-04' ? padX + 22 : padX;
  const headlineY = ref.id === 'ref-04' ? Math.round(h * 0.168) : Math.round(h * 0.155);

  layers.push(
    makeText({
      name: 'News Headline',
      role: 'heading',
      text: headlineText,
      x: headlineX,
      y: headlineY,
      width: headlineWidth,
      height: Math.round(h * 0.22),
      fontFamily: draft.fontFamily,
      fontSize: Math.round(Math.min(w, h) * (headlineText.length > 72 ? 0.048 : 0.058)),
      fontWeight: 800,
      color: ref.id === 'ref-04' ? '#FFFFFF' : mainText,
      textAlign: headlineAlign,
      lineHeight: 1.26,
      highlightPhrases: draft.highlightPhrase.trim() ? [draft.highlightPhrase.trim()] : [],
      highlightColor: ref.id === 'ref-04' ? '#FACC15' : accent,
      highlightTextColor: ref.id === 'ref-04' || !isHexDark(accent) ? '#0B0F17' : '#FFFFFF',
      highlightStyle: 'rounded',
      zIndex: z++,
    })
  );

  // Supporting Text
  if (draft.supportingText.trim()) {
    layers.push(
      makeText({
        name: 'Supporting Lead',
        role: 'subheading',
        text: draft.supportingText.trim(),
        x: headlineX,
        y: headlineY + Math.round(h * 0.195),
        width: headlineWidth,
        height: 92,
        fontFamily: 'Noto Sans Bengali',
        fontSize: Math.max(22, Math.round(w * 0.026)),
        fontWeight: 500,
        color: ref.id === 'ref-04' ? '#E2E8F0' : subText,
        textAlign: headlineAlign,
        zIndex: z++,
      })
    );
  }

  // Source Attribution
  if (draft.sourceAttribution.trim()) {
    layers.push(
      makeText({
        name: 'Source Attribution',
        role: 'author',
        text: draft.sourceAttribution.trim(),
        x: headlineX,
        y: Math.round(h * 0.415),
        width: Math.round(w * 0.52),
        height: 44,
        fontFamily: 'Noto Sans Bengali',
        fontSize: Math.max(20, Math.round(w * 0.022)),
        fontWeight: 700,
        color: ref.id === 'ref-04' ? '#FDE047' : accent,
        textAlign: headlineAlign === 'center' ? 'center' : 'left',
        zIndex: z++,
      })
    );
  }

  // Main News Image / Portrait
  const imgW = ref.id === 'ref-05' ? Math.round(w * 0.48) : ref.id === 'ref-20' ? Math.round(w * 0.54) : Math.round(w * 0.68);
  const imgH = Math.round(h * 0.5);
  const imgX =
    ref.id === 'ref-05'
      ? w - imgW - 12
      : ref.id === 'ref-20'
        ? 16
        : Math.round((w - imgW) / 2);
  const imgY = h - imgH - (ref.id === 'ref-17' ? Math.round(h * 0.085) : 0);

  layers.push({
    id: generatePosterId('img'),
    name: 'Main News Photo / Portrait',
    type: 'image',
    src: draft.mainImageDataUrl || '',
    isCharacterPlaceholder: !draft.mainImageDataUrl,
    placeholderLabel: 'Upload photo or portrait',
    flipX: false,
    flipY: false,
    objectFit: 'contain',
    clipMask: 'none',
    borderRadius: 0,
    cropTop: 0,
    cropRight: 0,
    cropBottom: 0,
    cropLeft: 0,
    brightness: 100,
    contrast: ref.id === 'ref-16' || ref.id === 'ref-17' ? 116 : 102,
    saturation: ref.id === 'ref-16' || ref.id === 'ref-17' ? 0 : 102,
    outlineStyle: draft.imageOutlineEnabled ? 'white' : 'none',
    outlineColor: '#ffffff',
    outlineOuterColor: accent,
    outlineWidth: draft.imageOutlineEnabled ? 8 : 0,
    shadow: { ...DEFAULT_SHADOW, enabled: true, blur: 20, offsetY: 8 },
    glow: { ...DEFAULT_GLOW },
    x: imgX,
    y: imgY,
    width: imgW,
    height: imgH,
    rotation: 0,
    opacity: 1,
    locked: false,
    hidden: false,
    zIndex: z++,
  });

  // Footer
  if (draft.footerText.trim()) {
    const onBand = ref.id === 'ref-17';
    layers.push(
      makeText({
        name: 'News Footer',
        role: 'author',
        text: draft.footerText.trim(),
        x: padX,
        y: onBand ? h - Math.round(h * 0.068) : h - Math.round(h * 0.06),
        width: w - padX * 2,
        height: 44,
        fontFamily: 'Noto Sans Bengali',
        fontSize: Math.max(18, Math.round(w * 0.02)),
        fontWeight: 600,
        color: onBand ? '#FFFFFF' : isLight ? '#334155' : '#E2E8F0',
        textAlign: onBand ? 'center' : 'left',
        zIndex: z++,
      })
    );
  }

  // Optional Subtle Watermark
  if (draft.watermarkText.trim()) {
    layers.push(
      makeText({
        name: 'Watermark',
        role: 'custom',
        text: draft.watermarkText.trim(),
        x: w - padX - 280,
        y: h - Math.round(h * 0.115),
        width: 280,
        height: 36,
        fontFamily: 'Noto Sans Bengali',
        fontSize: 20,
        fontWeight: 600,
        color: isLight ? '#0F172A' : '#FFFFFF',
        opacity: Math.max(0.1, Math.min(0.85, draft.watermarkOpacity || 0.32)),
        textAlign: 'right',
        zIndex: z++,
      })
    );
  }

  return {
    id: generatePosterId('news'),
    title: headlineText.slice(0, 48),
    category: 'News & Awareness',
    width: w,
    height: h,
    background: {
      mode: 'gradient',
      color: bgPrimary,
      gradient: `linear-gradient(160deg, ${bgPrimary} 0%, ${bgSecondary} 100%)`,
      imageUrl: null,
      imageFit: 'cover',
      blur: 0,
      opacity: 1,
      overlayColor: '#000000',
      overlayOpacity: 0,
      pattern: ref.id === 'ref-06' ? 'paper-grain' : 'none',
      patternColor: isLight ? '#0f172a' : '#ffffff',
      patternOpacity: 0.05,
      vignette: isLight ? 0 : 0.25,
      noise: isLight ? 0 : 0.05,
      splitRightColor: ref.id === 'ref-05' ? '#046A2B' : null,
      splitRightWidthPct: ref.id === 'ref-05' ? 38 : undefined,
    },
    layers,
    updatedAt: new Date().toISOString(),
    sourceTemplateId: ref.id,
  };
}
