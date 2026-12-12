#!/usr/bin/env node
/**
 * Tải & tối ưu bộ minh hoạ màu Microsoft Fluent Emoji Color (MIT License) thành 8 gói JSON nạp lười theo nhóm
 * (`public/illustrations/fluent/pack-<group>.json`, tổng đúng 8 tệp trong dist/ — giữ an toàn dưới trần 20.000 tệp Cloudflare Pages).
 * Giấy phép MIT lưu tại `THIRD_PARTY_LICENSES.md` ở gốc kho mã, không ghi nguồn trên giao diện người học.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(REPO_ROOT, 'public', 'illustrations', 'fluent');
const INDEX_TS = path.join(REPO_ROOT, 'src', 'data', 'fluentEmojiIndex.ts');
const LICENSE_MD = path.join(REPO_ROOT, 'THIRD_PARTY_LICENSES.md');

const RAW_BASE = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/';

/** Bảng ánh xạ 1-1: concept cue ID -> thư mục Fluent Emoji Color chính xác (loại trừ hoàn toàn từ trừu tượng/thời gian như 今年/年/岁). */
const PACK_SPECS = {
  food: {
    'fruit-apple': 'Red apple',
    'fruit-banana': 'Banana',
    'fruit-watermelon': 'Watermelon',
    'fruit-orange': 'Tangerine',
    'fruit-tangerine': 'Citrus', // fallback resolved below
    'fruit-strawberry': 'Strawberry',
    'fruit-mango': 'Mango',
    'fruit-grape': 'Grapes',
    'fruit-pear': 'Pear',
    'fruit-basket': 'Basket',
    'fruit': 'Green apple',
    'food-rice': 'Cooked rice',
    'food-onigiri': 'Rice ball',
    'food-bento': 'Bento box',
    'food-curry': 'Curry rice',
    'food-noodles': 'Steaming bowl',
    'food-bread': 'Bread',
    'food-bun': 'Croissant',
    'food-dumpling': 'Dumpling',
    'food-takoyaki': 'Fish cake with swirl',
    'food-egg': 'Egg',
    'food-chicken': 'Poultry leg',
    'food-meat': 'Cut of meat',
    'food-sashimi': 'Sushi',
    'food-cheese': 'Cheese wedge',
    'food-butter': 'Butter',
    'food-tomato': 'Tomato',
    'food-potato': 'Potato',
    'food-vegetable': 'Broccoli',
    'food-salad': 'Green salad',
    'food-soup': 'Pot of food',
    'food-cake': 'Shortcake',
    'food-ice-cream': 'Soft ice cream',
    'food-candy': 'Candy',
    'food-salt': 'Salt',
    'food-breakfast': 'Pancakes',
    'food-lunch': 'Sandwich',
    'food-dinner': 'Shallow pan of food',
    'food-cooking': 'Cooking',
    'food': 'Fork and knife with plate',
    'utensil-bowl': 'Bowl with spoon',
    'utensil-plate': 'Fork and knife with plate',
    'utensil-spoon': 'Spoon',
    'utensil-fork': 'Fork and knife',
    'utensil-chopsticks': 'Chopsticks',
    'utensil-bottle': 'Beverage box',
    'utensil-napkin': 'Roll of paper',
    'drink-milk-tea': 'Bubble tea',
    'drink-matcha': 'Teacup without handle',
    'drink-tea': 'Teapot',
    'drink-coffee': 'Hot beverage',
    'drink-milk': 'Glass of milk',
    'drink-juice': 'Tropical drink',
    'drink-water': 'Droplet',
    'drink-ice': 'Ice',
    'drink-glass': 'Cup with straw',
    'drink-cup': 'Teacup without handle',
    'drink': 'Cup with straw',
    'drink-smoothie': 'Beverage box',
    'taste-sweet': 'Lollipop',
    'food-shrimp': 'Fried shrimp',
    'food-onion': 'Onion',
    'food-garlic': 'Garlic',
    'food-pepper': 'Hot pepper',
    'food-tofu': 'Oden',
    'food-beer': 'Beer mug',
    'food-wine': 'Wine glass',
    'food-menu': 'Scroll',
    'taste-sour': 'Lemon',
    'taste-spicy': 'Hot pepper',
    'taste-salty': 'Salt',
  },
  animals: {
    'animal-cat': 'Cat face',
    'animal-dog': 'Dog face',
    'animal-fish': 'Fish',
    'animal-bird': 'Bird',
    'animal-horse': 'Horse face',
    'animal-cow': 'Cow face',
    'animal-chicken': 'Chicken',
    'animal-panda': 'Panda',
    'animal-sheep': 'Ewe',
    'animal-pig': 'Pig face',
    'animal-bear': 'Bear',
    'animal-rabbit': 'Rabbit face',
    'animal-elephant': 'Elephant',
    'animal-tiger': 'Tiger face',
    'animal-monkey': 'Monkey face',
    'animal-duck': 'Duck',
    'animal-turtle': 'Turtle',
    'animal-butterfly': 'Butterfly',
    'animal-pet': 'Paw prints',
    'animal': 'Paw prints',
  },
  people: {
    'fam-mom': 'Woman',
    'fam-dad': 'Man',
    'fam-grandpa': 'Old man',
    'fam-grandma': 'Old woman',
    'fam-baby': 'Baby',
    'fam-older-brother': 'Boy',
    'fam-older-sister': 'Girl',
    'fam-younger-brother': 'Child',
    'fam-younger-sister': 'Person curly hair',
    'fam-aunt': 'Woman curly hair',
    'family': 'Family',
    'group': 'Busts in silhouette',
    'teacher': 'Graduation cap',
    'self': 'Smiling face with smiling eyes',
    'you': 'Index pointing at the viewer',
    'he-boy': 'Man student',
    'she-girl': 'Woman student',
    'person': 'Bust in silhouette',
    'body-eye': 'Eyes',
    'body-ear': 'Ear',
    'body-nose': 'Nose',
    'body-mouth': 'Mouth',
    'body-hand': 'Raised hand',
    'body-foot': 'Foot',
    'body-head': 'Brain',
    'body-hair': 'Hair pick',
    'body-heart': 'Red heart',
    'body-health': 'Heart on fire',
    'greet': 'Waving hand',
    'greet-morning': 'Sunrise',
    'greet-evening': 'Cityscape at dusk',
    'thanks': 'Folded hands',
    'bye': 'Hand with fingers splayed',
    'sorry': 'Pensive face',
    'happy': 'Grinning face with smiling eyes',
    'love': 'Smiling face with hearts',
    'sad-sick': 'Face with thermometer',
    'thumbs-up': 'Thumbs up',
    'yes': 'Check mark button',
    'no': 'Cross mark',
    'polite-ok': 'OK hand',
    'question': 'Red question mark',
  },
  home: {
    'cloth-shirt': 'Necktie',
    'cloth-tshirt': 'T-shirt',
    'cloth-coat': 'Coat',
    'cloth-jacket': 'Lab coat',
    'cloth-sweater': 'Yarn',
    'cloth-yukata': 'Kimono',
    'cloth-raincoat': 'Umbrella with rain drops',
    'cloth-dress': 'Dress',
    'cloth-shorts': 'Shorts',
    'cloth-pants': 'Jeans',
    'cloth-sneakers': 'Running shoe',
    'cloth-boots': 'Hiking boot',
    'cloth-shoes': 'Flat shoe',
    'cloth-helmet': 'Rescue workers helmet',
    'cloth-hat': 'Billed cap',
    'cloth-glasses': 'Glasses',
    'cloth-scarf': 'Scarf',
    'cloth-gloves': 'Gloves',
    'cloth-backpack': 'Backpack',
    'cloth-bag': 'Handbag',
    'clothes-color': 'T-shirt',
    'home': 'House',
    'home-bed': 'Bed',
    'home-pillow': 'Bed',
    'home-kitchen': 'Cooking',
    'home-bathroom': 'Bathtub',
    'home-shower': 'Shower',
    'home-toothbrush': 'Toothbrush',
    'home-wash': 'Soap',
    'home-towel': 'Sponge',
    'home-clean': 'Broom',
    'home-sofa': 'Couch and lamp',
    'home-garden': 'Potted plant',
    'home-window': 'Window',
    'home-door': 'Door',
    'home-table': 'Chair',
    'home-desk': 'Laptop',
    'home-chair': 'Chair',
    'home-lamp': 'Light bulb',
    'home-mirror': 'Mirror',
    'home-fridge': 'Ice',
    'home-ac': 'Dashing away',
    'home-elevator': 'Elevator',
    'home-laundry': 'Soap',
    'home-stairs': 'Ladder',
  },
  transport: {
    'trans-airplane': 'Airplane',
    'trans-taxi': 'Taxi',
    'trans-ambulance': 'Ambulance',
    'trans-bus': 'Bus',
    'trans-car': 'Automobile',
    'trans-subway': 'Metro',
    'trans-train': 'Locomotive',
    'trans-bicycle': 'Bicycle',
    'trans-motorbike': 'Motorcycle',
    'trans-boat': 'Sailboat',
    'trans-traffic-light': 'Vertical traffic light',
    'trans-ticket': 'Ticket',
    'trans-road': 'Motorway',
    'transport': 'Motorway',
    'travel-passport': 'Passport control',
    'travel-luggage': 'Luggage',
  },
  nature: {
    'sun-morning': 'Sun',
    'moon-night': 'Crescent moon',
    'weather': 'Sun behind small cloud',
    'nat-rain': 'Cloud with rain',
    'nat-snow': 'Snowflake',
    'nat-wind': 'Wind face',
    'nat-cloud': 'Cloud',
    'nat-thunder': 'High voltage',
    'nat-rainbow': 'Rainbow',
    'nat-hot': 'Fire',
    'nat-cold': 'Cold face',
    'nat-warm': 'Sun with face',
    'nat-volcano': 'Volcano',
    'nat-mountain': 'Mountain',
    'nat-river': 'Water wave',
    'nat-waterfall': 'Sweat droplets',
    'nat-sea': 'Water wave',
    'nat-island': 'Desert island',
    'nat-tree': 'Deciduous tree',
    'nat-flower': 'Blossom',
    'nat-leaf': 'Leaf fluttering in wind',
    'nat-fireworks': 'Fireworks',
    'nat-star': 'Star',
    'nat-forest': 'Evergreen tree',
    'nat-lake': 'Water wave',
    'nat-summer': 'Beach with umbrella',
    'nat-valley': 'Mountain',
  },
  places: {
    'edu-school': 'School',
    'edu-blackboard': 'Books',
    'edu-pencil': 'Pencil',
    'edu-pen': 'Pen',
    'edu-notebook': 'Notebook',
    'edu-exam': 'Memo',
    'edu-math': 'Abacus',
    'edu-letter': 'Envelope',
    'edu-memory': 'Light bulb',
    'book': 'Open book',
    'place-hospital': 'Hospital',
    'place-doctor': 'Stethoscope',
    'place-medicine': 'Pill',
    'place-park': 'National park',
    'place-restaurant': 'Fork and knife with plate',
    'place-hotel': 'Hotel',
    'place-shop': 'Convenience store',
    'place-library': 'Books',
    'place-bank': 'Bank',
    'place-cinema': 'Clapper board',
    'place-bridge': 'Bridge at night',
    'place-city': 'Cityscape',
    'place-gym': 'Person lifting weights',
    'place-globe': 'Globe showing Asia-Australia',
    'place-museum': 'Classical building',
    'place-post-office': 'Post office',
    'place-police': 'Police car',
    'place-stadium': 'Stadium',
    'place-temple': 'Hindu temple',
    'place-shrine': 'Shinto shrine',
    'place-castle': 'Japanese castle',
    'place-factory': 'Factory',
    'place-harbor': 'Anchor',
    'place-camping': 'Camping',
    'place-intersection': 'Vertical traffic light',
    'place-company': 'Office building',
  },
  objects: {
    'obj-watch': 'Watch',
    'obj-clock': 'Alarm clock',
    'obj-birthday': 'Birthday cake',
    'obj-card': 'Credit card',
    'obj-wallet': 'Purse',
    'obj-coin': 'Coin',
    'obj-money': 'Money bag',
    'obj-gift': 'Wrapped gift',
    'obj-laptop': 'Laptop',
    'obj-wifi': 'Antenna bars',
    'obj-camera': 'Camera',
    'obj-message': 'Speech balloon',
    'obj-piano': 'Musical keyboard',
    'obj-violin': 'Violin',
    'obj-music': 'Musical notes',
    'obj-nametag': 'Name badge',
    'obj-umbrella': 'Umbrella',
    'obj-key': 'Key',
    'obj-tv': 'Television',
    'obj-map': 'World map',
    'obj-package': 'Package',
    'obj-guitar': 'Guitar',
    'obj-microphone': 'Studio microphone',
    'obj-headphones': 'Headphone',
    'obj-battery': 'Battery',
    'obj-screen': 'Desktop computer',
    'obj-lantern': 'Red paper lantern',
    'obj-chess': 'Chess pawn',
    'obj-dictionary': 'Closed book',
    'phone': 'Mobile phone',
    'sport-football': 'Soccer ball',
    'sport-basketball': 'Basketball',
    'sport-tennis': 'Tennis',
    'sport-ball': 'Baseball',
    'sport-fishing': 'Fishing pole',
    'sport-ski': 'Skis',
    'sport-exercise': 'Person running',
    'prof-artist': 'Artist palette',
    'prof-engineer': 'Wrench',
    'prof-lawyer': 'Balance scale',
    'dir-turn-left': 'Left arrow',
    'dir-turn-right': 'Right arrow',
    'dir-up': 'Up arrow',
    'dir-down': 'Down arrow',
    'act-listen': 'Headphone',
    'act-teach': 'Books',
    'act-practice': 'Bullseye',
    'act-rest': 'Sleeping face',
    'act-travel': 'Luggage',
    'act-work': 'Briefcase',
    'act-plan': 'Clipboard',
    'act-wake': 'Sunrise over mountains',
    'act-call': 'Telephone receiver',
    'act-busy': 'Hourglass not done',
    'act-review': 'Bookmark tabs',
    'obj-receipt': 'Receipt',
    'obj-newspaper': 'Newspaper',
    'obj-bottle': 'Lotion bottle',
    'see': 'Eyes',
    'speak-name': 'Speaking head',
    'give-shop': 'Shopping bags',
    'move-go': 'Person walking',
    'sit-invite': 'Chair',
    'state-quiet': 'Shushing face',
    'state-want': 'Glowing star',
  },
};

const FOLDER_ALIASES = {
  citrus: 'Lemon',
  'rescue workers helmet': "Rescue worker's helmet",
};

function optimizeAndNamespaceSvg(rawSvg, cueId) {
  const ns = `fe_${cueId.replace(/[^a-z0-9]/gi, '_')}_`;
  let s = rawSvg
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n\s*/g, '')
    .replace(/>\s+</g, '><')
    .trim();

  // Namespace tất cả ID để nhiều Fluent Emoji SVG cùng hiện trên một màn hình không xung đột gradient/clipPath
  s = s.replace(/\bid="([^"]+)"/g, (_, id) => `id="${ns}${id}"`);
  s = s.replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${ns}${id})`);
  s = s.replace(/(?:xlink:)?href="#([^"]+)"/g, (_, id) => `href="#${ns}${id}"`);

  // Giảm chữ số thập phân dài (>2 chữ số) để tiết kiệm ~20% dung lượng SVG mà không đổi nét hiển thị
  s = s.replace(/(\d+\.\d{2})\d+/g, '$1');

  // Chuẩn hóa kích thước co giãn theo khung thẻ, ẩn khỏi screen reader vì đã có nhãn chữ cạnh bên
  s = s.replace(/<svg\b([^>]*)>/i, (_, attrs) => {
    const cleaned = attrs
      .replace(/\s+(?:width|height|class|style)="[^"]*"/gi, '')
      .trim();
    return `<svg ${cleaned} width="100%" height="100%" aria-hidden="true" focusable="false">`;
  });

  return s;
}

async function fetchJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'yubao-lang-fluent-builder' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.json();
}

async function fetchText(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'yubao-lang-fluent-builder' } });
  if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
  return r.text();
}

async function main() {
  console.log('[fluent-builder] Loading Microsoft Fluent Emoji catalog...');
  const tree = await fetchJson('https://api.github.com/repos/microsoft/fluentui-emoji/git/trees/main?recursive=1');
  const byFolder = new Map();
  for (const item of tree.tree || []) {
    if (item.type !== 'blob') continue;
    const m = item.path.match(/^assets\/([^/]+)\/(?:Default\/)?Color\/.+_color(?:_default)?\.svg$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    // Ưu tiên Default/Color hoặc Color
    if (!byFolder.has(key) || item.path.includes('/Default/Color/')) {
      byFolder.set(key, item.path);
    }
  }
  console.log(`[fluent-builder] Indexed ${byFolder.size} Color SVG assets.`);

  // Fetch official MIT license text
  const mitText = await fetchText(`${RAW_BASE}LICENSE`);

  const jobs = [];
  for (const [pack, mapping] of Object.entries(PACK_SPECS)) {
    for (const [cueId, rawFolder] of Object.entries(mapping)) {
      const lookup = (FOLDER_ALIASES[rawFolder.toLowerCase()] || rawFolder).toLowerCase();
      const assetPath = byFolder.get(lookup);
      if (!assetPath) {
        console.warn(`[fluent-builder] SKIP missing folder: ${pack}/${cueId} -> "${rawFolder}"`);
        continue;
      }
      jobs.push({ pack, cueId, assetPath });
    }
  }

  console.log(`[fluent-builder] Fetching ${jobs.length} Color SVGs across ${Object.keys(PACK_SPECS).length} packs...`);

  // Deduplicate downloads by assetPath so shared emojis only download once
  const uniquePaths = Array.from(new Set(jobs.map((j) => j.assetPath)));
  const rawByPath = new Map();
  const CONCURRENCY = 16;
  let cursor = 0;

  async function worker() {
    while (cursor < uniquePaths.length) {
      const idx = cursor++;
      const assetPath = uniquePaths[idx];
      const encoded = assetPath.split('/').map(encodeURIComponent).join('/');
      const svg = await fetchText(`${RAW_BASE}${encoded}`);
      if (!svg.includes('<svg')) throw new Error(`Invalid SVG for ${assetPath}`);
      rawByPath.set(assetPath, svg);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const packsOut = {};
  const cueToPack = {};
  let totalRawBytes = 0;
  let totalOptBytes = 0;

  for (const job of jobs) {
    const raw = rawByPath.get(job.assetPath);
    if (!raw) continue;
    const opt = optimizeAndNamespaceSvg(raw, job.cueId);
    totalRawBytes += raw.length;
    totalOptBytes += opt.length;
    if (!packsOut[job.pack]) packsOut[job.pack] = {};
    packsOut[job.pack][job.cueId] = opt;
    cueToPack[job.cueId] = job.pack;
  }

  const packStats = [];
  for (const [pack, dict] of Object.entries(packsOut)) {
    const outFile = path.join(OUT_DIR, `pack-${pack}.json`);
    const json = JSON.stringify(dict);
    fs.writeFileSync(outFile, json, 'utf8');
    packStats.push({ pack, count: Object.keys(dict).length, kb: +(json.length / 1024).toFixed(1) });
  }

  const indexSource = `/**
 * Chỉ mục các gói minh hoạ màu cục bộ nạp lười theo nhóm (\`public/illustrations/fluent/pack-<group>.json\`).
 * Tự sinh bởi \`scripts/build-fluent-emoji-packs.mjs\`. Tổng: ${Object.keys(cueToPack).length} hình màu / ${Object.keys(packsOut).length} gói.
 */
export type FluentIllustrationPack = ${Object.keys(packsOut)
    .map((p) => `'${p}'`)
    .join(' | ')};

export const FLUENT_ILLUSTRATION_COUNT = ${Object.keys(cueToPack).length};

export const FLUENT_PACK_BY_CUE_ID: Readonly<Record<string, FluentIllustrationPack>> = ${JSON.stringify(cueToPack, null, 2)};
`;
  fs.writeFileSync(INDEX_TS, indexSource, 'utf8');

  const licenseDoc = `# Third-Party Licenses

## Microsoft Fluent Emoji (Color SVG assets)

- **Upstream repository:** https://github.com/microsoft/fluentui-emoji
- **Usage:** Optimized color SVG vocabulary illustrations stored in \`public/illustrations/fluent/pack-*.json\`.
- **License:** MIT License

\`\`\`text
${mitText.trim()}
\`\`\`
`;
  fs.writeFileSync(LICENSE_MD, licenseDoc, 'utf8');

  console.log('[fluent-builder] DONE!');
  console.log('Pack stats:', packStats);
  console.log(
    `Total cues: ${Object.keys(cueToPack).length}, unique SVGs: ${uniquePaths.length}, raw: ${(totalRawBytes / 1024).toFixed(1)} KB -> optimized: ${(totalOptBytes / 1024).toFixed(1)} KB`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
