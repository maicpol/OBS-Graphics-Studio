export type ResolutionPreset = '1280x720' | '1920x1080' | '2560x1440' | '3840x2160' | 'custom';
export interface Resolution {
    preset: ResolutionPreset;
    width: number;
    height: number;
}
export type AnimationLifecycleState = 'HIDDEN' | 'ENTERING' | 'VISIBLE' | 'EMPHASIZING' | 'EXITING';
export type EntrancePreset = 'none' | 'fadeIn' | 'slideInLeft' | 'slideInRight' | 'slideInTop' | 'slideInBottom' | 'zoomIn' | 'scaleUp' | 'scaleDown' | 'rotateIn' | 'flipIn' | 'bounceIn' | 'elasticIn' | 'blurIn' | 'wipeLeft' | 'wipeRight' | 'wipeUp' | 'wipeDown' | 'reveal' | 'maskReveal' | 'typewriter' | 'letterByLetter' | 'wordByWord' | 'custom';
export type ShowPreset = 'none' | 'pulse' | 'glow' | 'floating' | 'gentleBounce' | 'breathing' | 'shimmer' | 'colorShift' | 'scalePulse' | 'rotation' | 'shake' | 'wave' | 'textHighlight' | 'underlineReveal' | 'lightSweep' | 'custom';
export type ExitPreset = 'none' | 'fadeOut' | 'slideOutLeft' | 'slideOutRight' | 'slideOutTop' | 'slideOutBottom' | 'zoomOut' | 'scaleDown' | 'rotateOut' | 'flipOut' | 'blurOut' | 'wipeOut' | 'collapse' | 'dissolve' | 'custom';
export type EasingOption = 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out' | 'cubic-bezier(0.22, 1, 0.36, 1)' | 'cubic-bezier(0.16, 1, 0.3, 1)' | 'cubic-bezier(0.34, 1.56, 0.64, 1)' | 'cubic-bezier(0.68, -0.55, 0.27, 1.55)';
export type AnimatedProperty = 'x' | 'y' | 'scaleX' | 'scaleY' | 'rotation' | 'opacity' | 'blur' | 'fill' | 'borderWidth' | 'borderRadius' | 'shadowBlur';
export interface Keyframe {
    id: string;
    time: number;
    property: AnimatedProperty;
    value: number | string;
    easing: EasingOption;
}
export interface KeyframeTrack {
    id: string;
    property: AnimatedProperty;
    keyframes: Keyframe[];
}
export interface EntranceAnimationConfig {
    enabled: boolean;
    preset: EntrancePreset;
    duration: number;
    delay: number;
    easing: EasingOption;
    direction: 'left' | 'right' | 'top' | 'bottom' | 'center';
    distance: number;
    startOpacity: number;
    startScale: number;
    startRotation: number;
    speed: number;
    staggerInterval: number;
    keyframes: KeyframeTrack[];
}
export interface ShowAnimationConfig {
    enabled: boolean;
    preset: ShowPreset;
    duration: number;
    delay: number;
    easing: EasingOption;
    loopMode: 'continuous' | 'once' | 'count';
    repeatCount: number;
    repeatDelay: number;
    paused: boolean;
    reverse: boolean;
    intensity: number;
    keyframes: KeyframeTrack[];
}
export interface ExitAnimationConfig {
    enabled: boolean;
    preset: ExitPreset;
    duration: number;
    delay: number;
    easing: EasingOption;
    direction: 'left' | 'right' | 'top' | 'bottom' | 'center';
    distance: number;
    endOpacity: number;
    endScale: number;
    endRotation: number;
    keyframes: KeyframeTrack[];
}
export interface ElementAnimation {
    entrance: EntranceAnimationConfig;
    show: ShowAnimationConfig;
    exit: ExitAnimationConfig;
}
export type ElementType = 'text' | 'image' | 'logo' | 'rect' | 'circle' | 'line' | 'svg' | 'video' | 'lower_third' | 'presentation_frame' | 'slideshow_frame' | 'background' | 'group';
export interface ElementStyle {
    fill: string;
    fillType: 'solid' | 'gradient' | 'transparent';
    gradientEnd?: string;
    gradientAngle?: number;
    backgroundImageUrl?: string;
    backgroundImageFit?: 'cover' | 'contain' | 'fill';
    backgroundImageOpacity?: number;
    opacity: number;
    borderColor: string;
    borderWidth: number;
    borderRadius: number;
    shadowEnabled: boolean;
    shadowColor: string;
    shadowBlur: number;
    shadowOffsetX: number;
    shadowOffsetY: number;
    blur: number;
    glowEnabled: boolean;
    glowColor: string;
    glowIntensity: number;
    fontFamily: string;
    fontSize: number;
    fontWeight: number;
    fontStyle: 'normal' | 'italic';
    textAlign: 'left' | 'center' | 'right';
    letterSpacing: number;
    lineHeight: number;
    textColor: string;
    textTransform: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
}
export interface LowerThirdComponentAnim {
    bar: Partial<ElementAnimation>;
    accent: Partial<ElementAnimation>;
    title: Partial<ElementAnimation>;
    subtitle: Partial<ElementAnimation>;
    logo: Partial<ElementAnimation>;
}
export interface LowerThirdData {
    templateId: string;
    mainTitle: string;
    subtitle: string;
    speakerName: string;
    speakerDesignation: string;
    churchName: string;
    eventTitle: string;
    date: string;
    scriptureRef: string;
    accentColor: string;
    backgroundColor: string;
    backgroundImageUrl?: string;
    backgroundImageFit?: 'cover' | 'contain' | 'fill';
    backgroundImageOpacity?: number;
    secondaryColor: string;
    textColor: string;
    subtitleColor: string;
    logoUrl?: string;
    logoColorMode?: LogoColorMode;
    shapeKind?: 'rect' | 'pill' | 'parallelogram' | 'triangle' | 'diamond' | 'hexagon' | 'star' | 'cross' | 'accent_bar';
    logoGlowEnabled?: boolean;
    logoGlowColor?: string;
    logoGlowIntensity?: number;
    logoShadowEnabled?: boolean;
    logoShadowColor?: string;
    logoShadowBlur?: number;
    logoShadowOffsetX?: number;
    logoShadowOffsetY?: number;
    showLogo: boolean;
    layoutVariant: 'classic' | 'modern' | 'minimal' | 'split' | 'card' | 'ribbon' | 'tv-headline' | 'tv-live-ticker' | 'tv-channel-split';
    showLiveBadge?: boolean;
    liveBadgeText?: string;
    showClock?: boolean;
    channelLabel?: string;
    skewAngle?: number;
    componentOrder?: 'bar-title-sub' | 'logo-bar-title' | 'accent-bar-text';
    staggerDelay?: number;
    autoShowEnabled?: boolean;
    autoShowDelay?: number;
    autoHideEnabled?: boolean;
    autoHideDuration?: number;
    programPart?: string;
    cueOrder?: number;
    position?: LowerThirdPosition;
    titleFontFamily?: string;
    titleFontSize?: number;
    titleFontWeight?: number;
    titleFontStyle?: 'normal' | 'italic';
    titleTextTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
    titleLetterSpacing?: number;
    subtitleFontFamily?: string;
    subtitleFontSize?: number;
    subtitleFontWeight?: number;
    subtitleFontStyle?: 'normal' | 'italic';
    subtitleTextTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
    subtitleLetterSpacing?: number;
    textAlign?: 'left' | 'center' | 'right';
}
export type LowerThirdPosition = 'bottom-left' | 'bottom-center' | 'bottom-right';
export type LogoColorMode = 'original' | 'tint-accent' | 'tint-text' | 'tint-white' | 'tint-dark' | 'tint-primary';
export interface ObsFrameBinding {
    sceneName: string;
    sourceName: string;
    sceneItemId?: number;
    cropLeft: number;
    cropRight: number;
    cropTop: number;
    cropBottom: number;
    preserveAspectRatio: boolean;
    syncVisibility: boolean;
}
export interface GraphicElement {
    id: string;
    name: string;
    type: ElementType;
    visible: boolean;
    locked: boolean;
    groupId?: string;
    zIndex: number;
    x: number;
    y: number;
    width: number;
    height: number;
    rotation: number;
    scaleX: number;
    scaleY: number;
    anchorX: number;
    anchorY: number;
    text?: string;
    src?: string;
    svgContent?: string;
    logoRole?: 'church' | 'department' | 'event' | 'program' | 'sponsor';
    logoColorMode?: LogoColorMode;
    lowerThird?: LowerThirdData;
    obsBinding?: ObsFrameBinding;
    style: ElementStyle;
    animation: ElementAnimation;
    hotkey?: string;
    category?: string;
    notes?: string;
}
export interface ProgramTheme {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    textColor: string;
    fontHeading: string;
    fontBody: string;
}
export interface Layout {
    id: string;
    programId: string;
    name: string;
    description?: string;
    order: number;
    elements: GraphicElement[];
    createdAt: string;
    updatedAt: string;
}
export interface Program {
    id: string;
    name: string;
    category: string;
    description?: string;
    theme: ProgramTheme;
    layouts: Layout[];
    defaultResolution: Resolution;
    createdAt: string;
    updatedAt: string;
}
export interface GraphicTemplate {
    id: string;
    name: string;
    category: 'Lower Thirds' | 'Logos' | 'Titles' | 'Announcements' | 'Scripture Graphics' | 'Presentation Frames' | 'Full-Screen Graphics' | 'Special Event Graphics';
    description: string;
    tags: string[];
    element: Omit<GraphicElement, 'id'>;
    createdAt: string;
    updatedAt: string;
}
export interface MediaAsset {
    id: string;
    filename: string;
    originalName: string;
    mimeType: string;
    size: number;
    url: string;
    category: 'Logos' | 'Backgrounds' | 'Images' | 'Videos' | 'Icons' | 'Uncategorized';
    tags: string[];
    width?: number;
    height?: number;
    createdAt: string;
}
export interface ObsConnectionConfig {
    host: string;
    port: number;
    password: string;
    autoConnect: boolean;
    autoReconnect: boolean;
    hasPassword?: boolean;
}
export interface ObsSceneItemInfo {
    sceneItemId: number;
    sourceName: string;
    sourceKind: string;
    sceneItemEnabled: boolean;
    transform?: {
        positionX: number;
        positionY: number;
        width: number;
        height: number;
        scaleX: number;
        scaleY: number;
        cropLeft: number;
        cropRight: number;
        cropTop: number;
        cropBottom: number;
        rotation: number;
    };
}
export interface ObsStatus {
    connected: boolean;
    connecting: boolean;
    reconnecting: boolean;
    error?: string;
    obsVersion?: string;
    currentScene?: string;
    scenes: string[];
    sceneItems: ObsSceneItemInfo[];
    lastConnectedAt?: string;
    reconnectAttempt?: number;
}
export interface TransitionConfig {
    type: 'cut' | 'fade' | 'move' | 'custom';
    duration: number;
    moveDirection?: 'left' | 'right' | 'top' | 'bottom' | 'center';
}
export interface StudioSettings {
    resolution: Resolution;
    targetFps: 30 | 60;
    defaultAnimationDuration: number;
    defaultEasing: EasingOption;
    defaultFont: string;
    safeAreaTitleMargin: number;
    safeAreaActionMargin: number;
    showSafeAreas: boolean;
    showGrid: boolean;
    snapToGrid: boolean;
    gridSize: number;
    autosave: boolean;
    autosaveIntervalSec: number;
    theme: 'dark' | 'light';
    outputPath: string;
    remoteAuthEnabled: boolean;
    remoteAuthPin?: string;
    hotkeys: Record<string, string>;
}
export interface OutputState {
    resolution: Resolution;
    elements: GraphicElement[];
    activeStates: Record<string, {
        target: 'VISIBLE' | 'HIDDEN';
        seq: number;
        updatedAt: number;
        forceImmediate?: boolean;
        transition?: TransitionConfig;
    }>;
    activeProgramId?: string;
    activeLayoutId?: string;
    transition: TransitionConfig;
    updatedAt: number;
}
export interface AnimationPresetRecord {
    id: string;
    name: string;
    description?: string;
    animation: ElementAnimation;
    createdAt: string;
}
export interface LiveTriggerPayload {
    elementId: string;
    action: 'SHOW' | 'HIDE' | 'TAKE_LIVE' | 'FORCE_HIDE';
    element?: GraphicElement;
    transition?: TransitionConfig;
}
export interface BroadcastSyncMessage {
    type: 'FULL_STATE' | 'ELEMENT_TRIGGER' | 'ELEMENTS_UPDATE' | 'CLEAR_ALL' | 'RESOLUTION_CHANGE';
    state?: OutputState;
    trigger?: LiveTriggerPayload;
    elements?: GraphicElement[];
    resolution?: Resolution;
    timestamp: number;
}
export declare const RESOLUTION_PRESETS: Record<Exclude<ResolutionPreset, 'custom'>, {
    width: number;
    height: number;
    label: string;
}>;
export interface HymnFileInfo {
    filename: string;
    title: string;
    number?: string;
}
export interface HymnalCaptionStyle {
    fontSize: number;
    fontWeight?: number;
    fontStyle?: 'normal' | 'italic';
    textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
    letterSpacing?: number;
    lineHeight?: number;
    textColor: string;
    accentColor: string;
    outlineColor?: string;
    outlineWidth?: number;
    showBackground?: boolean;
    backgroundFillType?: 'solid' | 'gradient';
    backgroundColor: string;
    backgroundGradientEnd?: string;
    backgroundGradientAngle?: number;
    backgroundImageUrl?: string;
    backgroundImageFit?: 'cover' | 'contain' | 'fill';
    backgroundImageOpacity?: number;
    backgroundOpacity: number;
    backgroundRadius?: number;
    backgroundBorderColor?: string;
    backgroundBorderWidth?: number;
    backgroundPaddingX?: number;
    backgroundPaddingY?: number;
    showAccentBar?: boolean;
    boxWidth?: number;
    horizontalOffset?: number;
    align?: 'left' | 'center' | 'right';
    autoDodgeLowerThirds?: boolean;
    dodgeOffsetY?: number;
    bottomOffset: number;
    showTitle: boolean;
    fontFamily: string;
}
export interface HymnalState {
    folderPath: string;
    rootPath: string;
    powerEnabled: boolean;
    selectedFile: string;
    selectedTitle: string;
    lines: string[];
    currentLine: number;
    linesToDisplay: number;
    displayEnabled: boolean;
    activeText: string;
    filterMetadataLines: boolean;
    syncLegacyCaptionFile: boolean;
    style: HymnalCaptionStyle;
    updatedAt: number;
}
//# sourceMappingURL=types.d.ts.map