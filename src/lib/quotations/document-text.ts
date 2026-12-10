import { DEFAULT_EXCLUDED, DEFAULT_INCLUDED } from './commercial-defaults';

const insulation = [
  'High heat insulation; 100% light blocking; dust insulation; good sound insulation.',
  'عزل حراري عالٍ، وحجب للضوء بنسبة 100%، وعزل للغبار، وعزل جيد للصوت.',
] as const;
const colours = ['Beige or white.', 'متوفرة باللونين البيج والأبيض.'] as const;
const shutters = [
  { size: 41, thickness: 4 },
  { size: 55, thickness: 5 },
].map(({ size, thickness }) => ({
  en: `Aluminium slat, ${size} mm size; stated slat thickness ${thickness} mm.`,
  ar: `شريحة ألمنيوم مقاس ${size} ملم وبسماكة مذكورة قدرها ${thickness} ملم.`,
  legacyAr: `شريحة ألمنيوم مقاس ${size} ملم وسماكة ${thickness} ملم، توفر عزلاً حرارياً بدرجة كبيرة، وعزلاً للضوء بنسبة 100%، وعزلاً للغبار، وعزلاً للصوت بدرجة جيدة. ${colours[1]}`,
}));

const pairs = new Map<string, string>([
  ...shutters.map(({ en, ar }): [string, string] => [en, ar]),
  insulation,
  colours,
  ['Supply and installation included.', 'التوريد والتركيب مشمولان.'],
  ['Electrical connection is an extra.', 'التوصيل الكهربائي بتكلفة إضافية.'],
  ['Supply and installation', 'التوريد والتركيب'],
  ['Testing and commissioning', 'الاختبار والتشغيل'],
  ['Civil works', 'الأعمال المدنية'],
  ['Electrical supply', 'التغذية الكهربائية'],
]);

for (const preset of [DEFAULT_INCLUDED, DEFAULT_EXCLUDED]) {
  const [english, arabic] = preset.split('\n');
  pairs.set(english, arabic);
}

export function quotationTextRows(
  entries: string[],
  selectedFinish?: string
): { text: string; arabic?: string }[] {
  const recorded = new Set(entries);
  const translations = new Set(
    entries.flatMap((entry) => {
      const translation = pairs.get(entry);
      return translation ? [translation] : [];
    })
  );
  // A legacy shutter paragraph repeats two separate specifications and the standard colours.
  for (const { en, legacyAr } of shutters) {
    if (
      recorded.has(en) &&
      recorded.has(insulation[0]) &&
      (selectedFinish || recorded.has(colours[0]))
    )
      translations.add(legacyAr);
  }
  return entries
    .filter((entry) => !translations.has(entry))
    .map((text) => ({ text, arabic: pairs.get(text) }));
}
