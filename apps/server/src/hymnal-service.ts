import fs from 'node:fs';
import path from 'node:path';
import type { HymnalCaptionStyle, HymnalRepeatScope, HymnalState, HymnFileInfo } from '@ogs/shared';

const METADATA_WORDS = new Set(['chorus', 'refrain', 'tagalog', 'version']);

const DEFAULT_STYLE: HymnalCaptionStyle = {
  fontSize: 48,
  fontWeight: 800,
  textColor: '#ffffff',
  outlineColor: '#000000',
  outlineWidth: 3,
  showBackground: false,
  backgroundFillType: 'solid',
  accentColor: '#f59e0b',
  backgroundColor: '#0f172a',
  backgroundGradientEnd: '#1e3a8a',
  backgroundGradientAngle: 135,
  backgroundOpacity: 0,
  backgroundRadius: 16,
  backgroundBorderColor: '#ffffff',
  backgroundBorderWidth: 0,
  backgroundPaddingX: 40,
  backgroundPaddingY: 20,
  showAccentBar: false,
  boxWidth: 1640,
  horizontalOffset: 0,
  align: 'center',
  autoDodgeLowerThirds: true,
  dodgeOffsetY: 220,
  bottomOffset: 64,
  showTitle: false,
  fontFamily: 'Inter, system-ui, sans-serif',
};


// Verified English -> Hiligaynon hymn counterpart titles
const HILIGAYNON_TITLE_MAP: Array<[string, string]> = [
  ['a shelter in the time of storm', 'Kalasag sa Dakung Unus'],
  ['all hail the pow', "Dayawon Ta'ng Kagamhanan"],
  ['beulah land', 'Duta sang Kahimayaan'],
  ['blessed assurance', 'Bulahan nga Pagsalig'],
  ['bringing in the sheaves', "Dalha'ng Inupong"],
  ['christ returneth', 'Si Kristo Magabalik'],
  ['constantly abiding', 'Pabilin Gihapon'],
  ['count your blessings', 'Pag-isipa ang mga Bugay'],
  ['crown him with many crowns', 'Purungpurungan ta'],
  ['does jesus care', 'May Kabalaka ang Dios bala?'],
  ['down from his glory', 'Gikan sa Langit'],
  ['face to face', 'Maga Kita-ay kami Nian'],
  ['faith is the victory', 'Ang Pagtoo, Ang Pagdaug'],
  ['give of your best to the master', 'Ihatag mo sa Ginoo'],
  ['grace greater than our sin', 'Bugay labaw sa sala ta'],
  ['great is thy faithfulness', 'Dakung Katutum Mo'],
  ['hark, the herald angels sing', 'Pamati-i ang Ambahan'],
  ['have thine own way', 'O Dios Tumana ang Buut Mo'],
  ['he hideth my soul', 'Ginatago Nia ang Kalag Ko'],
  ['he lifted me', 'Ginbayaw nia ang Kalag ko'],
  ['he lives', 'Buhi, Buhi si Kristo Hesus'],
  ['heaven came down', 'Himaya Nia'],
  ['his eye is on the sparrow', 'Ang Mata Nia sa Maya'],
  ['i am thine', 'Dalha ako malapit'],
  ['i know whom i have believed', 'Akon nga nakilal-an'],
  ['i love to tell the story', 'Ginahigugma Nakon'],
  ['i surrender all', 'Ginatugyan Ko'],
  ['if i gained the world', 'Kon ma-angkon ko ang Kalibutan'],
  ['in my heart there rings a melody', 'Sa akon Tagiposoon may Ambahanon'],
  ['is your all on the altar', 'Natugyan mo?'],
  ['it is well with my soul', 'Kalinong sang Kalag'],
  ['joy to the world', 'Magkalipay! Kadutaan!'],
  ['love divine', "Gugma'ng Diosnon"],
  ['love lifted me', 'Gugma sang Dios'],
  ['make me a blessing', 'Himua ako Pagpakama-ayo'],
  ['make my life beautiful', 'Kabuhing Matahum'],
  ['no one ever cared for me like jesus', 'Way Iban Nabalaka sa akon'],
  ['nothing but the blood', 'Sa Dugo lamang ni Hesus'],
  ['o jesus i have promised', 'Hesus, Ako Nagsaad'],
  ['o that will be glory', 'Ang Kahimayaan Ko'],
  ['onward christian soldiers', 'Soldadong Kristianos'],
  ['rock of ages', 'Bato sang Panag-on'],
  ['savior, like a shepherd', 'Hesus, Bantay ka sa amon'],
  ['standing on the promises', 'Nagatindug sa Panaad'],
  ['sweeter as the years go by', 'Gatam-is sa Gihapon'],
  ['take the name of jesus', 'Dalha ang Ngalan ni Hesus'],
  ['the banner of the cross', 'Ang Hayahay sang Cruz'],
  ["the king's business", 'Ang Sugo sang Agalon Ko'],
  ['the old rugged cross', 'Ang daan nga Cruz'],
  ['there is power in the blood', 'May Gahum sa Dugo'],
  ['there shall be showers of blessing', 'Ulan sang Bugay'],
  ['to god be the glory', 'Sa Dios ang Himaya'],
  ['trust and obey', 'Pagsalig, Pagtuman'],
  ["we've a story to tell", 'May Isugid kaming Sugilanon'],
  ['what a friend we have in jesus', 'Si Hesus ang aton Abyan'],
  ['when the roll is called up yonder', 'Kon Lawagon na ang Ngalan'],
  ['when we all get to heaven', 'Kon sa Langit na Kita'],
  ['will there be any stars in my crown', 'May Bitoon bala sa Korona Nakon?'],
  ['wonderful grace of jesus', 'Katingalahang Bugay'],
  ['wonderful words of life', 'Polong sang Kabuhi'],
];

export function findHiligaynonTitle(title: string): string | undefined {
  const lower = title.toLowerCase();
  for (const [eng, hil] of HILIGAYNON_TITLE_MAP) {
    if (lower.includes(eng)) return hil;
  }
  return undefined;
}

export function parseHymnFilename(filename: string): HymnFileInfo {
  const base = filename.replace(/\.txt$/i, '').trim();
  const match = base.match(/^(\d+)\s+(.+)$/);
  if (match) {
    const title = match[2].trim();
    const hiligaynonTitle = findHiligaynonTitle(title);
    return { filename, number: match[1], title, ...(hiligaynonTitle ? { hiligaynonTitle } : {}) };
  }
  const hiligaynonTitle = findHiligaynonTitle(base);
  return { filename, title: base, ...(hiligaynonTitle ? { hiligaynonTitle } : {}) };
}

const REPEAT_MARKER_RE = /(?:^|\s)[\(\[]?\s*(?:(\d+)\s*[xX×]|[xX×]\s*(\d+))\s*[\)\]]?\s*$/;
const SLIDE_OR_VERSE_NUM_RE = /^\s*(?:\(\d+\)|\d+[.)]?|\d+\s*\/\s*\d+)\s*$/;
const SECTION_HEADER_RE = /^\s*[-–—\[(]*\s*(?:verse|stanza|chorus|refrain|bridge|tagalog|version|pre-chorus|outro|intro|ending|coda)(?:\s+\d+)?\s*[-–—\])]*\s*$/i;
const DIVIDER_RE = /^\s*[-–—_=]{2,}\s*$/;

export function parseHymnLines(
  raw: string,
  filterMetadataLines = true,
  repeatScope: HymnalRepeatScope = 'stanza'
): string[] {
  const result: string[] = [];
  let currentStanza: string[] = [];
  let stanzaRepeat = 1;
  let headerRepeat = 1;

  const flushStanza = () => {
    if (currentStanza.length > 0) {
      const count = Math.max(1, Math.min(10, Math.max(stanzaRepeat, headerRepeat)));
      for (let i = 0; i < count; i++) {
        for (const l of currentStanza) result.push(l);
      }
      currentStanza = [];
      stanzaRepeat = 1;
      headerRepeat = 1;
    }
  };

  for (const rawLine of raw.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) {
      flushStanza();
      continue;
    }
    if (line.startsWith('#')) continue;

    let lineRepeat = 1;
    let hasRepeat = false;
    const match = line.match(REPEAT_MARKER_RE);
    if (match) {
      const parsed = Number(match[1] ?? match[2] ?? 1);
      if (Number.isFinite(parsed) && parsed > 0) {
        lineRepeat = Math.max(1, Math.min(10, parsed));
        hasRepeat = true;
      }
      line = line.replace(REPEAT_MARKER_RE, '').trim();
      if (!line) {
        if (hasRepeat) stanzaRepeat = Math.max(stanzaRepeat, lineRepeat);
        flushStanza();
        continue;
      }
    }

    if (filterMetadataLines) {
      if (DIVIDER_RE.test(line)) {
        flushStanza();
        continue;
      }
      if (SLIDE_OR_VERSE_NUM_RE.test(line)) {
        flushStanza();
        continue;
      }
      if (SECTION_HEADER_RE.test(line) || METADATA_WORDS.has(line.toLowerCase())) {
        if (currentStanza.length > 0) flushStanza();
        if (hasRepeat) headerRepeat = Math.max(headerRepeat, lineRepeat);
        continue;
      }
    }

    currentStanza.push(line);

    if (hasRepeat && lineRepeat > 1) {
      if (repeatScope === 'line') {
        for (let i = 1; i < lineRepeat; i++) {
          currentStanza.push(line);
        }
      } else if (repeatScope === 'last2') {
        const tail = currentStanza.slice(-Math.min(2, currentStanza.length));
        for (let i = 1; i < lineRepeat; i++) {
          for (const t of tail) currentStanza.push(t);
        }
      } else {
        stanzaRepeat = Math.max(stanzaRepeat, lineRepeat);
      }
    }
  }

  flushStanza();
  return result;
}

export class HymnalService {
  private state: HymnalState;
  private onChange: (state: HymnalState) => void;

  constructor(onChange: (state: HymnalState) => void, initial?: Partial<HymnalState>) {
    this.onChange = onChange;
    const defaultRoot = process.env.OGS_HYMNAL_ROOT ?? 'D:\\liveStream\\OBS_Hymnal';
    const defaultFolder = process.env.OGS_HYMNAL_DIR ?? path.join(defaultRoot, 'test');

    this.state = {
      folderPath: initial?.folderPath || defaultFolder,
      rootPath: initial?.rootPath || defaultRoot,
      powerEnabled: initial?.powerEnabled ?? this.readLegacyPowerState(initial?.rootPath || defaultRoot),
      selectedFile: initial?.selectedFile ?? '',
      selectedTitle: initial?.selectedTitle ?? '',
      lines: [],
      currentLine: initial?.currentLine ?? 0,
      linesToDisplay: Math.max(1, Math.min(10, initial?.linesToDisplay ?? 2)),
      displayEnabled: initial?.displayEnabled ?? false,
      activeText: '',
      filterMetadataLines: initial?.filterMetadataLines ?? true,
      repeatScope: initial?.repeatScope ?? 'stanza',
      syncLegacyCaptionFile: initial?.syncLegacyCaptionFile ?? false,
      style: { ...DEFAULT_STYLE, ...initial?.style },
      updatedAt: Date.now(),
    };

    if (this.state.selectedFile) {
      this.loadSelectedHymn(this.state.selectedFile, false);
    }
    this.recomputeActiveText(false);
  }

  getState(): HymnalState {
    return { ...this.state };
  }

  private readLegacyPowerState(rootPath: string): boolean {
    try {
      const p = path.join(rootPath, 'power_state.json');
      if (!fs.existsSync(p)) return true;
      const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as { enabled?: boolean };
      return Boolean(parsed.enabled ?? true);
    } catch {
      return true;
    }
  }

  private writeLegacyPowerState(enabled: boolean): void {
    if (!this.state.syncLegacyCaptionFile) return;
    try {
      if (!fs.existsSync(this.state.rootPath)) return;
      const p = path.join(this.state.rootPath, 'power_state.json');
      fs.writeFileSync(p, JSON.stringify({ enabled: Boolean(enabled) }), 'utf-8');
    } catch {
      // Non-fatal if legacy folder is unavailable or read-only
    }
  }

  private writeLegacyCaption(text: string): void {
    if (!this.state.syncLegacyCaptionFile) return;
    try {
      if (!fs.existsSync(this.state.rootPath)) return;
      const p = path.join(this.state.rootPath, 'caption.txt');
      if (!text.trim()) {
        if (fs.existsSync(p)) fs.unlinkSync(p);
        return;
      }
      fs.writeFileSync(p, text, 'utf-8');
    } catch {
      // Non-fatal if legacy folder is unavailable or read-only
    }
  }

  listFiles(): HymnFileInfo[] {
    try {
      if (!this.state.folderPath || !fs.existsSync(this.state.folderPath)) return [];
      const entries = fs.readdirSync(this.state.folderPath);
      const txtFiles = entries
        .filter((name) => {
          if (name.toLowerCase() === 'caption.txt') return false;
          if (!name.toLowerCase().endsWith('.txt')) return false;
          try {
            return fs.statSync(path.join(this.state.folderPath, name)).isFile();
          } catch {
            return false;
          }
        })
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
      return txtFiles.map(parseHymnFilename);
    } catch {
      return [];
    }
  }

  private loadSelectedHymn(filename: string, emit = true): void {
    const safeName = path.basename(filename);
    const fullPath = path.join(this.state.folderPath, safeName);
    if (!fs.existsSync(fullPath)) return;
    const raw = fs.readFileSync(fullPath, 'utf-8');
    const info = parseHymnFilename(safeName);
    this.state = {
      ...this.state,
      selectedFile: safeName,
      selectedTitle: info.number ? `#${info.number} ${info.title}` : info.title,
      lines: parseHymnLines(raw, this.state.filterMetadataLines, this.state.repeatScope ?? 'stanza'),
      currentLine: 0,
      updatedAt: Date.now(),
    };
    this.recomputeActiveText(emit);
  }

  private recomputeActiveText(emit = true): void {
    if (!this.state.powerEnabled || !this.state.displayEnabled || this.state.lines.length === 0) {
      this.state = { ...this.state, activeText: '', updatedAt: Date.now() };
      this.writeLegacyCaption('');
      if (emit) this.onChange(this.getState());
      return;
    }

    const total = this.state.lines.length;
    const start = Math.max(0, Math.min(total - 1, this.state.currentLine));
    const count = Math.max(1, Math.min(10, this.state.linesToDisplay));
    const slice = this.state.lines.slice(start, start + count);
    const text = slice.join('\n');

    this.state = {
      ...this.state,
      currentLine: start,
      activeText: text,
      updatedAt: Date.now(),
    };
    this.writeLegacyCaption(text);
    if (emit) this.onChange(this.getState());
  }

  control(action: string, payload: Record<string, unknown> = {}): HymnalState {
    switch (action) {
      case 'setPower': {
        const enabled = Boolean(payload.enabled);
        this.state = {
          ...this.state,
          powerEnabled: enabled,
          displayEnabled: enabled ? this.state.displayEnabled : false,
        };
        this.writeLegacyPowerState(enabled);
        this.recomputeActiveText(true);
        break;
      }
      case 'selectHymn': {
        const filename = String(payload.filename ?? '');
        if (filename) this.loadSelectedHymn(filename, true);
        break;
      }
      case 'setLine': {
        const idx = Math.max(0, Number(payload.line ?? 0));
        this.state = { ...this.state, currentLine: idx, displayEnabled: true };
        this.recomputeActiveText(true);
        break;
      }
      case 'next': {
        if (!this.state.lines.length) break;
        const step = Math.max(1, this.state.linesToDisplay);
        const nextIdx = this.state.currentLine + step;
        if (nextIdx >= this.state.lines.length) {
          this.state = {
            ...this.state,
            currentLine: Math.max(0, this.state.lines.length - 1),
            displayEnabled: false,
          };
        } else {
          this.state = { ...this.state, currentLine: nextIdx, displayEnabled: true };
        }
        this.recomputeActiveText(true);
        break;
      }
      case 'prev': {
        const step = Math.max(1, this.state.linesToDisplay);
        this.state = {
          ...this.state,
          currentLine: Math.max(0, this.state.currentLine - step),
          displayEnabled: true,
        };
        this.recomputeActiveText(true);
        break;
      }
      case 'toggleDisplay': {
        this.state = { ...this.state, displayEnabled: !this.state.displayEnabled };
        this.recomputeActiveText(true);
        break;
      }
      case 'setDisplay': {
        this.state = { ...this.state, displayEnabled: Boolean(payload.enabled) };
        this.recomputeActiveText(true);
        break;
      }
      case 'setLinesToDisplay': {
        const count = Math.max(1, Math.min(10, Number(payload.linesToDisplay ?? 2)));
        this.state = { ...this.state, linesToDisplay: count };
        this.recomputeActiveText(true);
        break;
      }
      case 'setStyle': {
        this.state = {
          ...this.state,
          style: { ...this.state.style, ...(payload.style as Partial<HymnalCaptionStyle>) },
          updatedAt: Date.now(),
        };
        this.onChange(this.getState());
        break;
      }
      case 'setConfig': {
        if (typeof payload.folderPath === 'string' && payload.folderPath.trim()) {
          this.state.folderPath = payload.folderPath.trim();
        }
        if (typeof payload.rootPath === 'string' && payload.rootPath.trim()) {
          this.state.rootPath = payload.rootPath.trim();
        }
        if (typeof payload.filterMetadataLines === 'boolean') {
          this.state.filterMetadataLines = payload.filterMetadataLines;
        }
        if (
          payload.repeatScope === 'stanza' ||
          payload.repeatScope === 'last2' ||
          payload.repeatScope === 'line'
        ) {
          this.state.repeatScope = payload.repeatScope;
        }
        if (typeof payload.syncLegacyCaptionFile === 'boolean') {
          this.state.syncLegacyCaptionFile = payload.syncLegacyCaptionFile;
        }
        if (this.state.selectedFile) {
          this.loadSelectedHymn(this.state.selectedFile, false);
        }
        this.recomputeActiveText(true);
        break;
      }
      default:
        break;
    }
    return this.getState();
  }
}
