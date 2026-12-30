import fs from 'node:fs';
import path from 'node:path';
const METADATA_WORDS = new Set(['chorus', 'refrain', 'tagalog', 'version']);
const DEFAULT_STYLE = {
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
export function parseHymnFilename(filename) {
    const base = filename.replace(/\.txt$/i, '').trim();
    const match = base.match(/^(\d+)\s+(.+)$/);
    if (match) {
        return { filename, number: match[1], title: match[2].trim() };
    }
    return { filename, title: base };
}
const REPEAT_MARKER_RE = /(?:^|\s)[\(\[]?\s*(?:(\d+)\s*[xX×]|[xX×]\s*(\d+))\s*[\)\]]?\s*$/;
const SLIDE_OR_VERSE_NUM_RE = /^\s*(?:\(\d+\)|\d+[.)]?|\d+\s*\/\s*\d+)\s*$/;
const SECTION_HEADER_RE = /^\s*[-–—\[(]*\s*(?:verse|stanza|chorus|refrain|bridge|tagalog|version|pre-chorus|outro|intro|ending|coda)(?:\s+\d+)?\s*[-–—\])]*\s*$/i;
const DIVIDER_RE = /^\s*[-–—_=]{2,}\s*$/;

export function parseHymnLines(raw, filterMetadataLines = true) {
    const result = [];
    let currentStanza = [];
    let stanzaRepeat = 1;
    const flushStanza = () => {
        if (currentStanza.length > 0) {
            const count = Math.max(1, Math.min(10, stanzaRepeat));
            for (let i = 0; i < count; i++) {
                for (const l of currentStanza) result.push(l);
            }
            currentStanza = [];
            stanzaRepeat = 1;
        }
    };
    for (const rawLine of raw.split(/\r?\n/)) {
        let line = rawLine.trim();
        if (!line) { flushStanza(); continue; }
        if (line.startsWith('#')) continue;
        const match = line.match(REPEAT_MARKER_RE);
        if (match) {
            const parsed = Number(match[1] ?? match[2] ?? 1);
            if (Number.isFinite(parsed) && parsed > 0) {
                stanzaRepeat = Math.max(stanzaRepeat, Math.min(10, parsed));
            }
            line = line.replace(REPEAT_MARKER_RE, '').trim();
            if (!line) { flushStanza(); continue; }
        }
        if (filterMetadataLines) {
            if (DIVIDER_RE.test(line)) { flushStanza(); continue; }
            if (SLIDE_OR_VERSE_NUM_RE.test(line)) { flushStanza(); continue; }
            if (SECTION_HEADER_RE.test(line) || METADATA_WORDS.has(line.toLowerCase())) {
                if (currentStanza.length > 0) { flushStanza(); }
                continue;
            }
        }
        currentStanza.push(line);
    }
    flushStanza();
    return result;
}

export class HymnalService {
    state;
    onChange;
    constructor(onChange, initial) {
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
            syncLegacyCaptionFile: initial?.syncLegacyCaptionFile ?? false,
            style: { ...DEFAULT_STYLE, ...initial?.style },
            updatedAt: Date.now(),
        };
        if (this.state.selectedFile) {
            this.loadSelectedHymn(this.state.selectedFile, false);
        }
        this.recomputeActiveText(false);
    }
    getState() {
        return { ...this.state };
    }
    readLegacyPowerState(rootPath) {
        try {
            const p = path.join(rootPath, 'power_state.json');
            if (!fs.existsSync(p))
                return true;
            const parsed = JSON.parse(fs.readFileSync(p, 'utf-8'));
            return Boolean(parsed.enabled ?? true);
        }
        catch {
            return true;
        }
    }
    writeLegacyPowerState(enabled) {
        if (!this.state.syncLegacyCaptionFile)
            return;
        try {
            if (!fs.existsSync(this.state.rootPath))
                return;
            const p = path.join(this.state.rootPath, 'power_state.json');
            fs.writeFileSync(p, JSON.stringify({ enabled: Boolean(enabled) }), 'utf-8');
        }
        catch {
            // Non-fatal if legacy folder is unavailable or read-only
        }
    }
    writeLegacyCaption(text) {
        if (!this.state.syncLegacyCaptionFile)
            return;
        try {
            if (!fs.existsSync(this.state.rootPath))
                return;
            const p = path.join(this.state.rootPath, 'caption.txt');
            if (!text.trim()) {
                if (fs.existsSync(p))
                    fs.unlinkSync(p);
                return;
            }
            fs.writeFileSync(p, text, 'utf-8');
        }
        catch {
            // Non-fatal if legacy folder is unavailable or read-only
        }
    }
    listFiles() {
        try {
            if (!this.state.folderPath || !fs.existsSync(this.state.folderPath))
                return [];
            const entries = fs.readdirSync(this.state.folderPath);
            const txtFiles = entries
                .filter((name) => {
                if (name.toLowerCase() === 'caption.txt')
                    return false;
                if (!name.toLowerCase().endsWith('.txt'))
                    return false;
                try {
                    return fs.statSync(path.join(this.state.folderPath, name)).isFile();
                }
                catch {
                    return false;
                }
            })
                .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
            return txtFiles.map(parseHymnFilename);
        }
        catch {
            return [];
        }
    }
    loadSelectedHymn(filename, emit = true) {
        const safeName = path.basename(filename);
        const fullPath = path.join(this.state.folderPath, safeName);
        if (!fs.existsSync(fullPath))
            return;
        const raw = fs.readFileSync(fullPath, 'utf-8');
        const info = parseHymnFilename(safeName);
        this.state = {
            ...this.state,
            selectedFile: safeName,
            selectedTitle: info.number ? `#${info.number} ${info.title}` : info.title,
            lines: parseHymnLines(raw, this.state.filterMetadataLines),
            currentLine: 0,
            updatedAt: Date.now(),
        };
        this.recomputeActiveText(emit);
    }
    recomputeActiveText(emit = true) {
        if (!this.state.powerEnabled || !this.state.displayEnabled || this.state.lines.length === 0) {
            this.state = { ...this.state, activeText: '', updatedAt: Date.now() };
            this.writeLegacyCaption('');
            if (emit)
                this.onChange(this.getState());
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
        if (emit)
            this.onChange(this.getState());
    }
    control(action, payload = {}) {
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
                if (filename)
                    this.loadSelectedHymn(filename, true);
                break;
            }
            case 'setLine': {
                const idx = Math.max(0, Number(payload.line ?? 0));
                this.state = { ...this.state, currentLine: idx, displayEnabled: true };
                this.recomputeActiveText(true);
                break;
            }
            case 'next': {
                if (!this.state.lines.length)
                    break;
                const step = Math.max(1, this.state.linesToDisplay);
                const nextIdx = this.state.currentLine + step;
                if (nextIdx >= this.state.lines.length) {
                    this.state = {
                        ...this.state,
                        currentLine: Math.max(0, this.state.lines.length - 1),
                        displayEnabled: false,
                    };
                }
                else {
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
                    style: { ...this.state.style, ...payload.style },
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
//# sourceMappingURL=hymnal-service.js.map