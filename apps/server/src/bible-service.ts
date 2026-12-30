import fs from 'node:fs';
import path from 'node:path';

export type BibleVersionId = 'KJV' | 'ASV' | 'WEB' | 'NKJV' | 'NIV' | 'HLGN';

export interface BibleVersionInfo {
  id: BibleVersionId;
  label: string;
  language: 'en' | 'hil';
  license: 'public_domain' | 'open_license' | 'copyrighted';
  mode: 'offline' | 'online' | 'local_file_needed';
  localFile?: string;
  note: string;
}

export interface BibleVerse {
  reference: string;
  book: string;
  chapter: number;
  verse: number;
  text: string;
}

export interface BibleStyle {
  fontSize: number;
  fontWeight: number;
  fontStyle?: 'normal' | 'italic';
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  letterSpacing?: number;
  lineHeight?: number;
  textColor: string;
  accentColor: string;
  outlineColor: string;
  outlineWidth: number;
  showBackground?: boolean;
  backgroundFillType?: 'solid' | 'gradient';
  backgroundColor?: string;
  backgroundGradientEnd?: string;
  backgroundGradientAngle?: number;
  backgroundOpacity?: number;
  backgroundFeather?: number; // px soft edge feather / glow spread
  backgroundRadius?: number;
  backgroundPaddingX?: number;
  backgroundPaddingY?: number;
  backgroundBorderColor?: string;
  backgroundBorderWidth?: number;
  showAccentBar?: boolean;
  showQuotes?: boolean; // wrap verse text in editorial quotation marks
  referenceAlign?: 'left' | 'center' | 'right';
  autoSize?: boolean; // adapt box width & height to text content
  minHeight?: number; // optional manual minimum height when autoSize is off
  align?: 'left' | 'center' | 'right';
  horizontalOffset?: number;
  bottomOffset: number;
  boxWidth: number; // max wrap width (or fixed width when autoSize is off)
  showReference: boolean;
  showVersionBadge: boolean;
  autoDodgeLowerThirds: boolean;
  dodgeOffsetY: number;
  separateOutputOnly?: boolean;
  fontFamily: string;
}

export interface BibleState {
  folderPath: string;
  version: BibleVersionId;
  reference: string;
  verses: BibleVerse[];
  currentVerseIndex: number;
  selectedIndices: number[];
  versesToDisplay: number;
  history: Array<{ reference: string; version: BibleVersionId; timestamp: number }>;
  displayEnabled: boolean;
  activeText: string;
  activeReference: string;
  style: BibleStyle;
  availableVersions: BibleVersionInfo[];
  lastError?: string;
  updatedAt: number;
}

const DEFAULT_BIBLE_STYLE: BibleStyle = {
  fontSize: 46,
  fontWeight: 500,
  fontStyle: 'normal',
  textTransform: 'none',
  letterSpacing: 0,
  lineHeight: 1.32,
  textColor: '#ffffff',
  accentColor: '#facc15',
  outlineColor: '#000000',
  outlineWidth: 0,
  showBackground: true,
  backgroundFillType: 'solid',
  backgroundColor: '#000000',
  backgroundGradientEnd: '#0b1220',
  backgroundGradientAngle: 135,
  backgroundOpacity: 0.82,
  backgroundFeather: 56,
  backgroundRadius: 20,
  backgroundPaddingX: 44,
  backgroundPaddingY: 28,
  backgroundBorderColor: '#ffffff',
  backgroundBorderWidth: 0,
  showAccentBar: false,
  showQuotes: true,
  referenceAlign: 'center',
  autoSize: true,
  minHeight: 0,
  align: 'center',
  horizontalOffset: 0,
  bottomOffset: 160,
  boxWidth: 960,
  showReference: true,
  showVersionBadge: true,
  autoDodgeLowerThirds: true,
  dodgeOffsetY: 220,
  separateOutputOnly: false,
  fontFamily: '"Oswald", "Barlow Condensed", "Segoe UI", system-ui, sans-serif',
};

const VERSION_DEFS: Array<Omit<BibleVersionInfo, 'mode' | 'localFile'>> = [
  {
    id: 'KJV',
    label: 'KJV (King James Version)',
    language: 'en',
    license: 'public_domain',
    note: 'Public domain — built-in starter verses + free online lookup + offline JSON supported.',
  },
  {
    id: 'ASV',
    label: 'ASV (American Standard Version)',
    language: 'en',
    license: 'public_domain',
    note: 'Public domain (often written ASV/SAV) — built-in starter verses + free online lookup.',
  },
  {
    id: 'WEB',
    label: 'WEB (World English Bible)',
    language: 'en',
    license: 'public_domain',
    note: 'Public domain modern English — built-in starter verses + free online lookup.',
  },
  {
    id: 'HLGN',
    label: 'Hiligaynon (Ang Pulong Sang Dios)',
    language: 'hil',
    license: 'open_license',
    note: 'Built-in Hiligaynon starter verses + drop HLGN.json / Hiligaynon.json in OBS_Bibles for full offline text.',
  },
  {
    id: 'NKJV',
    label: 'NKJV (New King James Version)',
    language: 'en',
    license: 'copyrighted',
    note: 'Commercial copyright — drop your licensed NKJV.json file in OBS_Bibles for offline use.',
  },
  {
    id: 'NIV',
    label: 'NIV (New International Version)',
    language: 'en',
    license: 'copyrighted',
    note: 'Commercial copyright — drop your licensed NIV.json file in OBS_Bibles for offline use.',
  },
];

// Built-in offline starter verses so Bible overlay works immediately without internet
const STARTER_VERSES: Record<BibleVersionId, BibleVerse[]> = {
  KJV: [
    {
      reference: 'John 3:16',
      book: 'John',
      chapter: 3,
      verse: 16,
      text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
    },
    {
      reference: 'Psalm 23:1',
      book: 'Psalm',
      chapter: 23,
      verse: 1,
      text: 'The LORD is my shepherd; I shall not want.',
    },
    {
      reference: 'Psalm 23:2',
      book: 'Psalm',
      chapter: 23,
      verse: 2,
      text: 'He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
    },
    {
      reference: 'Psalm 23:3',
      book: 'Psalm',
      chapter: 23,
      verse: 3,
      text: 'He restoreth my soul: he leadeth me in the paths of righteousness for his name’s sake.',
    },
    {
      reference: 'Psalm 23:4',
      book: 'Psalm',
      chapter: 23,
      verse: 4,
      text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me; thy rod and thy staff they comfort me.',
    },
    {
      reference: 'Exodus 20:8',
      book: 'Exodus',
      chapter: 20,
      verse: 8,
      text: 'Remember the sabbath day, to keep it holy.',
    },
    {
      reference: 'Romans 8:28',
      book: 'Romans',
      chapter: 8,
      verse: 28,
      text: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
    },
    {
      reference: 'Philippians 4:13',
      book: 'Philippians',
      chapter: 4,
      verse: 13,
      text: 'I can do all things through Christ which strengtheneth me.',
    },
    {
      reference: 'John 14:6',
      book: 'John',
      chapter: 14,
      verse: 6,
      text: 'Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.',
    },
    {
      reference: 'Matthew 11:28',
      book: 'Matthew',
      chapter: 11,
      verse: 28,
      text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.',
    },
    {
      reference: 'Matthew 28:19',
      book: 'Matthew',
      chapter: 28,
      verse: 19,
      text: 'Go ye therefore, and teach all nations, baptizing them in the name of the Father, and of the Son, and of the Holy Ghost:',
    },
    {
      reference: 'Revelation 22:12',
      book: 'Revelation',
      chapter: 22,
      verse: 12,
      text: 'And, behold, I come quickly; and my reward is with me, to give every man according as his work shall be.',
    },
  ],
  ASV: [
    {
      reference: 'John 3:16',
      book: 'John',
      chapter: 3,
      verse: 16,
      text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth on him should not perish, but have eternal life.',
    },
    {
      reference: 'Psalm 23:1',
      book: 'Psalm',
      chapter: 23,
      verse: 1,
      text: 'Jehovah is my shepherd; I shall not want.',
    },
    {
      reference: 'Exodus 20:8',
      book: 'Exodus',
      chapter: 20,
      verse: 8,
      text: 'Remember the sabbath day, to keep it holy.',
    },
    {
      reference: 'Romans 8:28',
      book: 'Romans',
      chapter: 8,
      verse: 28,
      text: 'And we know that to them that love God all things work together for good, even to them that are called according to his purpose.',
    },
    {
      reference: 'Philippians 4:13',
      book: 'Philippians',
      chapter: 4,
      verse: 13,
      text: 'I can do all things in him that strengtheneth me.',
    },
    {
      reference: 'John 14:6',
      book: 'John',
      chapter: 14,
      verse: 6,
      text: 'Jesus saith unto him, I am the way, and the truth, and the life: no one cometh unto the Father, but by me.',
    },
  ],
  WEB: [
    {
      reference: 'John 3:16',
      book: 'John',
      chapter: 3,
      verse: 16,
      text: 'For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.',
    },
    {
      reference: 'Psalm 23:1',
      book: 'Psalm',
      chapter: 23,
      verse: 1,
      text: 'Yahweh is my shepherd: I shall lack nothing.',
    },
    {
      reference: 'Exodus 20:8',
      book: 'Exodus',
      chapter: 20,
      verse: 8,
      text: 'Remember the Sabbath day, to keep it holy.',
    },
    {
      reference: 'Romans 8:28',
      book: 'Romans',
      chapter: 8,
      verse: 28,
      text: 'We know that all things work together for good for those who love God, to those who are called according to his purpose.',
    },
    {
      reference: 'Philippians 4:13',
      book: 'Philippians',
      chapter: 4,
      verse: 13,
      text: 'I can do all things through Christ, who strengthens me.',
    },
  ],
  HLGN: [
    {
      reference: 'Juan 3:16',
      book: 'John',
      chapter: 3,
      verse: 16,
      text: 'Kay ang Dios naghigugma gid sa kalibutan sa bagay nga ginhatag niya ang iya bugtong nga Anak, agod ang tanan nga nagatuo sa iya indi mawala kundi may kabuhi nga wala sing katapusan.',
    },
    {
      reference: 'Salmo 23:1',
      book: 'Psalm',
      chapter: 23,
      verse: 1,
      text: 'Ang Ginoo amo ang akon manugbantay; wala ako sing kakulangan.',
    },
    {
      reference: 'Exodo 20:8',
      book: 'Exodus',
      chapter: 20,
      verse: 8,
      text: 'Dumduma ang adlaw nga inugpahuway, sa pagpakabalaan sini.',
    },
    {
      reference: 'Juan 14:6',
      book: 'John',
      chapter: 14,
      verse: 6,
      text: 'Si Jesus nagsiling sa iya, "Ako amo ang dalan, ang kamatuoran, kag ang kabuhi. Wala sing tawo nga makakadto sa Amay kon indi paagi sa akon."',
    },
    {
      reference: 'Mateo 11:28',
      book: 'Matthew',
      chapter: 11,
      verse: 28,
      text: 'Kari kamo sa akon, tanan kamo nga ginabudlayan kag ginabug-atan, kag hatagan ko kamo sang pahuway.',
    },
    {
      reference: 'Roma 6:23',
      book: 'Romans',
      chapter: 6,
      verse: 23,
      text: 'Kay ang bayad sang sala amo ang kamatayon, apang ang dulot sang Dios amo ang kabuhi nga wala sing katapusan paagi kay Cristo Jesus nga aton Ginoo.',
    },
  ],
  NKJV: [],
  NIV: [],
};

const LOCAL_FILE_ALIASES: Record<BibleVersionId, string[]> = {
  KJV: ['kjv.json'],
  ASV: ['asv.json', 'sav.json'],
  WEB: ['web.json'],
  NKJV: ['nkjv.json'],
  NIV: ['niv.json'],
  HLGN: ['hlgn.json', 'hiligaynon.json', 'ilonggo.json', 'apds.json'],
};

const API_TRANSLATIONS: Partial<Record<BibleVersionId, string>> = {
  KJV: 'kjv',
  ASV: 'asv',
  WEB: 'web',
};

function normalizeRef(ref: string): string {
  return ref.trim().toLowerCase().replace(/\s+/g, ' ');
}


function parseBookChapterVerse(query: string): { book: string; chapter: number; verse?: number } | null {
  const m = query.trim().match(/^((?:[1-3]\s+)?[A-Za-z]+(?:\s+[A-Za-z]+)*)\s+(\d+)(?:\s*[:.]\s*(\d+))?/);
  if (!m) return null;
  return {
    book: m[1].trim(),
    chapter: Number(m[2]),
    verse: m[3] ? Number(m[3]) : undefined,
  };
}

function matchStarterVerses(version: BibleVersionId, query: string): BibleVerse[] {
  const list = STARTER_VERSES[version] ?? [];
  const q = normalizeRef(query);
  if (!q) return list;

  // Match exact reference (e.g. "John 3:16"), chapter prefix ("Psalm 23"), or text substring
  const byRef = list.filter((v) => {
    const r = normalizeRef(v.reference);
    const eng = normalizeRef(`${v.book} ${v.chapter}:${v.verse}`);
    const ch = normalizeRef(`${v.book} ${v.chapter}`);
    return r === q || eng === q || ch === q || r.startsWith(q) || eng.startsWith(q);
  });
  if (byRef.length > 0) return byRef;

  return list.filter((v) => v.text.toLowerCase().includes(q));
}

function formatVerseRefList(slice: BibleVerse[], version: BibleVersionId): string {
  if (slice.length === 0) return '';
  if (slice.length === 1) return `${slice[0].reference} (${version})`;
  const first = slice[0];
  const allSameChapter = slice.every((v) => v.book === first.book && v.chapter === first.chapter);
  if (!allSameChapter) {
    return `${slice.map((v) => v.reference).join(', ')} (${version})`;
  }
  // Compress consecutive verse numbers into ranges (e.g. 16, 17, 18, 21 -> 16-18, 21)
  const nums = slice.map((v) => v.verse);
  const parts: string[] = [];
  let start = nums[0];
  let end = nums[0];
  for (let i = 1; i < nums.length; i++) {
    if (nums[i] === end + 1) {
      end = nums[i];
    } else {
      parts.push(start === end ? `${start}` : `${start}-${end}`);
      start = nums[i];
      end = nums[i];
    }
  }
  parts.push(start === end ? `${start}` : `${start}-${end}`);
  return `${first.book} ${first.chapter}:${parts.join(', ')} (${version})`;
}

export class BibleService {
  private state: BibleState;
  private onChange: (state: BibleState) => void;
  private localCache = new Map<string, BibleVerse[]>();

  constructor(onChange: (state: BibleState) => void, initial?: Partial<BibleState>) {
    this.onChange = onChange;
    const defaultFolder = process.env.OGS_BIBLE_DIR ?? 'D:\\liveStream\\OBS_Bibles';
    const folderPath = initial?.folderPath || defaultFolder;
    const version: BibleVersionId =
      initial?.version && VERSION_DEFS.some((d) => d.id === initial.version)
        ? initial.version
        : 'KJV';

    const availableVersions = this.scanAvailableVersions(folderPath);
    const starter = matchStarterVerses(version, '');

    this.state = {
      folderPath,
      version,
      reference: starter[0]?.reference ?? 'John 3:16',
      verses: [],
      currentVerseIndex: 0,
      selectedIndices: [],
      versesToDisplay: Math.max(1, Math.min(10, Number(initial?.versesToDisplay ?? 1))),
      history: [],
      displayEnabled: false,
      activeText: '',
      activeReference: '',
      style: { ...DEFAULT_BIBLE_STYLE, ...initial?.style },
      availableVersions,
      updatedAt: Date.now(),
    };
  }

  getState(): BibleState {
    return { ...this.state };
  }

  scanAvailableVersions(folderPath = this.state.folderPath): BibleVersionInfo[] {
    let entries: string[] = [];
    try {
      if (folderPath && fs.existsSync(folderPath)) {
        entries = fs.readdirSync(folderPath);
      }
    } catch {
      entries = [];
    }

    return VERSION_DEFS.map((def) => {
      const aliases = LOCAL_FILE_ALIASES[def.id];
      const match = entries.find((f) => aliases.includes(f.toLowerCase()));
      if (match) {
        return { ...def, mode: 'offline', localFile: path.join(folderPath, match) };
      }
      if (def.id === 'KJV' || def.id === 'ASV' || def.id === 'WEB') {
        return { ...def, mode: 'online' };
      }
      if (STARTER_VERSES[def.id].length > 0) {
        return { ...def, mode: 'offline' };
      }
      return { ...def, mode: 'local_file_needed' };
    });
  }

  private loadLocalBible(filePath: string): BibleVerse[] {
    if (this.localCache.has(filePath)) return this.localCache.get(filePath)!;
    try {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      const verses: BibleVerse[] = [];
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.book && item.chapter && item.verse && item.text) {
            verses.push({
              book: String(item.book),
              chapter: Number(item.chapter),
              verse: Number(item.verse),
              text: String(item.text).trim(),
              reference: item.reference
                ? String(item.reference)
                : `${item.book} ${item.chapter}:${item.verse}`,
            });
          }
        }
      }
      this.localCache.set(filePath, verses);
      return verses;
    } catch {
      return [];
    }
  }

  private pushHistory(reference: string, version: BibleVersionId): void {
    const clean = reference.trim();
    if (!clean) return;
    const key = `${clean.toLowerCase()}|${version}`;
    const next = [
      { reference: clean, version, timestamp: Date.now() },
      ...this.state.history.filter((h) => `${h.reference.toLowerCase()}|${h.version}` !== key),
    ].slice(0, 20);
    this.state = { ...this.state, history: next };
  }

  async lookup(reference: string, version: BibleVersionId = this.state.version): Promise<BibleState> {
    const query = reference.trim() || this.state.reference || 'John 3:16';
    const parsed = parseBookChapterVerse(query);
    const chapterQuery = parsed ? `${parsed.book} ${parsed.chapter}` : query;
    const available = this.scanAvailableVersions();
    const vInfo = available.find((v) => v.id === version);
    let found: BibleVerse[] = [];
    let lastError: string | undefined;

    // 1. Check local offline JSON file (return WHOLE chapter when book+chapter is parsed)
    if (vInfo?.localFile) {
      const all = this.loadLocalBible(vInfo.localFile);
      if (parsed) {
        found = all.filter(
          (v) =>
            v.book.toLowerCase() === parsed.book.toLowerCase() &&
            v.chapter === parsed.chapter
        );
      }
      if (found.length === 0) {
        const q = normalizeRef(chapterQuery);
        found = all.filter((v) => {
          const r = normalizeRef(v.reference);
          const eng = normalizeRef(`${v.book} ${v.chapter}:${v.verse}`);
          return r.startsWith(q) || eng.startsWith(q) || v.text.toLowerCase().includes(q);
        }).slice(0, 50);
      }
    }

    // 2. Try free online bible-api.com for the WHOLE CHAPTER (KJV / ASV / WEB)
    const apiTrans = API_TRANSLATIONS[version];
    if (found.length === 0 && apiTrans) {
      try {
        const url = `https://bible-api.com/${encodeURIComponent(chapterQuery)}?translation=${apiTrans}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = (await res.json()) as {
            reference?: string;
            verses?: Array<{ book_name: string; chapter: number; verse: number; text: string }>;
          };
          if (Array.isArray(data.verses) && data.verses.length > 0) {
            found = data.verses.map((v) => ({
              book: v.book_name,
              chapter: v.chapter,
              verse: v.verse,
              text: String(v.text).replace(/\s+/g, ' ').trim(),
              reference: `${v.book_name} ${v.chapter}:${v.verse}`,
            }));
          }
        } else {
          lastError = `Lookup failed (HTTP ${res.status}) for "${chapterQuery}" in ${version}.`;
        }
      } catch {
        lastError = `Offline: could not reach online Bible API for "${chapterQuery}".`;
      }
    }

    // 3. Fallback to built-in offline verses if API unavailable or HLGN
    if (found.length === 0) {
      found = matchStarterVerses(version, parsed ? chapterQuery : query);
      if (found.length === 0) {
        found = matchStarterVerses(version, query);
      }
    }

    if (found.length === 0 && !lastError) {
      lastError =
        vInfo?.mode === 'local_file_needed'
          ? `${version} requires a local ${LOCAL_FILE_ALIASES[version][0]} file in ${this.state.folderPath}.`
          : `No verses found for "${query}" in ${version}.`;
    }

    // Jump straight to the requested verse inside the loaded chapter
    let targetIdx = 0;
    if (parsed?.verse && found.length > 0) {
      const idx = found.findIndex((v) => v.verse === parsed.verse);
      if (idx >= 0) targetIdx = idx;
    }

    this.state = {
      ...this.state,
      version,
      reference: query,
      verses: found,
      currentVerseIndex: targetIdx,
      selectedIndices: [],
      availableVersions: available,
      lastError: found.length > 0 ? undefined : lastError,
      updatedAt: Date.now(),
    };
    if (found.length > 0) {
      this.pushHistory(query, version);
    }
    this.recomputeActiveText(true);
    return this.getState();
  }

  private recomputeActiveText(emit = true): void {
    const total = this.state.verses.length;
    const start = Math.max(0, Math.min(Math.max(0, total - 1), this.state.currentVerseIndex));
    const count = Math.max(1, Math.min(10, this.state.versesToDisplay ?? 1));
    const validSelected = (this.state.selectedIndices ?? [])
      .filter((i) => i >= 0 && i < total)
      .sort((a, b) => a - b);
    const slice =
      validSelected.length > 0
        ? validSelected.map((i) => this.state.verses[i])
        : this.state.verses.slice(start, start + count);

    if (!this.state.displayEnabled || slice.length === 0) {
      this.state = {
        ...this.state,
        activeText: '',
        activeReference: '',
        updatedAt: Date.now(),
      };
    } else if (slice.length === 1) {
      this.state = {
        ...this.state,
        currentVerseIndex: validSelected.length > 0 ? validSelected[0] : start,
        activeText: slice[0].text,
        activeReference: `${slice[0].reference} (${this.state.version})`,
        updatedAt: Date.now(),
      };
    } else {
      this.state = {
        ...this.state,
        currentVerseIndex: validSelected.length > 0 ? validSelected[0] : start,
        activeText: slice.map((v) => `${v.verse} ${v.text}`).join('\n'),
        activeReference: formatVerseRefList(slice, this.state.version),
        updatedAt: Date.now(),
      };
    }
    if (emit) this.onChange(this.getState());
  }

  control(action: string, payload: Record<string, unknown> = {}): BibleState {
    switch (action) {
      case 'show':
        this.state = { ...this.state, displayEnabled: true };
        this.recomputeActiveText(true);
        break;
      case 'hide':
        this.state = { ...this.state, displayEnabled: false };
        this.recomputeActiveText(true);
        break;
      case 'toggle':
        this.state = { ...this.state, displayEnabled: !this.state.displayEnabled };
        this.recomputeActiveText(true);
        break;
      case 'setVersesToDisplay': {
        const count = Math.max(1, Math.min(10, Number(payload.count ?? 1)));
        this.state = { ...this.state, versesToDisplay: count, selectedIndices: [] };
        this.recomputeActiveText(true);
        break;
      }
      case 'toggleVerseSelect': {
        const idx = Math.max(0, Math.min(Math.max(0, this.state.verses.length - 1), Number(payload.index ?? 0)));
        const current =
          this.state.selectedIndices && this.state.selectedIndices.length > 0
            ? [...this.state.selectedIndices]
            : this.state.displayEnabled
              ? Array.from(
                  { length: Math.max(1, Math.min(10, this.state.versesToDisplay ?? 1)) },
                  (_, k) => this.state.currentVerseIndex + k
                ).filter((i) => i < this.state.verses.length)
              : [];
        const exists = current.includes(idx);
        const nextSel = exists
          ? current.filter((i) => i !== idx)
          : [...current, idx].sort((a, b) => a - b);
        this.state = {
          ...this.state,
          selectedIndices: nextSel,
          currentVerseIndex: nextSel.length > 0 ? nextSel[0] : idx,
          displayEnabled: nextSel.length > 0,
        };
        const picked = this.state.verses[idx];
        if (picked && !exists) this.pushHistory(picked.reference, this.state.version);
        this.recomputeActiveText(true);
        break;
      }
      case 'clearSelection': {
        this.state = { ...this.state, selectedIndices: [] };
        this.recomputeActiveText(true);
        break;
      }
      case 'setVerse': {
        const idx = Math.max(0, Math.min(Math.max(0, this.state.verses.length - 1), Number(payload.index ?? 0)));
        this.state = { ...this.state, currentVerseIndex: idx, selectedIndices: [], displayEnabled: true };
        const picked = this.state.verses[idx];
        if (picked) this.pushHistory(picked.reference, this.state.version);
        this.recomputeActiveText(true);
        break;
      }
      case 'next': {
        if (this.state.verses.length === 0) break;
        const step = Math.max(1, Math.min(10, this.state.versesToDisplay ?? 1));
        const nextIdx = this.state.currentVerseIndex + step;
        if (nextIdx >= this.state.verses.length) {
          this.state = { ...this.state, displayEnabled: false };
        } else {
          this.state = { ...this.state, currentVerseIndex: nextIdx, selectedIndices: [], displayEnabled: true };
        }
        this.recomputeActiveText(true);
        break;
      }
      case 'prev': {
        if (this.state.verses.length === 0) break;
        this.state = {
          ...this.state,
          selectedIndices: [],
          currentVerseIndex: Math.max(0, this.state.currentVerseIndex - Math.max(1, Math.min(10, this.state.versesToDisplay ?? 1))),
          displayEnabled: true,
        };
        this.recomputeActiveText(true);
        break;
      }
      case 'setVersion': {
        const v = String(payload.version ?? 'KJV').toUpperCase() as BibleVersionId;
        if (VERSION_DEFS.some((d) => d.id === v)) {
          this.state = {
            ...this.state,
            version: v,
            verses: [],
            currentVerseIndex: 0,
            availableVersions: this.scanAvailableVersions(),
            lastError: (() => {
              const vDef = VERSION_DEFS.find((d) => d.id === v);
              const hasLocal = Boolean(this.scanAvailableVersions().find((x) => x.id === v)?.localFile);
              if (hasLocal) return undefined;
              if (v === 'HLGN') {
                return `HLGN (Biblica® Libre Ang Pulong Sang Dios, CC BY-SA 4.0) — place hlgn.json inside ${this.state.folderPath} for full offline chapters, or search a built-in verse (Juan 3:16, Salmo 23:1, Exodo 20:8, Juan 14:6, Mateo 11:28, Roma 6:23).`;
              }
              if (vDef?.license === 'copyrighted') {
                return `${v} is copyrighted — place your licensed ${LOCAL_FILE_ALIASES[v][0]} inside ${this.state.folderPath} for offline use.`;
              }
              return undefined;
            })(),
            updatedAt: Date.now(),
          };
          this.recomputeActiveText(true);
        }
        break;
      }
      case 'setFolder': {
        if (typeof payload.folderPath === 'string' && payload.folderPath.trim()) {
          this.localCache.clear();
          this.state = {
            ...this.state,
            folderPath: payload.folderPath.trim(),
            availableVersions: this.scanAvailableVersions(payload.folderPath.trim()),
            updatedAt: Date.now(),
          };
          this.onChange(this.getState());
        }
        break;
      }
      case 'setStyle': {
        this.state = {
          ...this.state,
          style: { ...this.state.style, ...(payload.style as Partial<BibleStyle>) },
          updatedAt: Date.now(),
        };
        this.onChange(this.getState());
        break;
      }
      default:
        break;
    }
    return this.getState();
  }
}
