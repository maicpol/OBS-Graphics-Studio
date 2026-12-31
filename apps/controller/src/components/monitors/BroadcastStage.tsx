import React, { useEffect, useRef, useState } from 'react';
import {
  AnimationLifecycleController,
  compileEntranceAnimation,
  compileExitAnimation,
  compileShowAnimation,
} from '@ogs/animation-engine';
import type {
  AnimationLifecycleState,
  GraphicElement,
  LogoColorMode,
  LowerThirdData,
  Resolution,
  TransitionConfig,
} from '@ogs/shared';
import { getLocalCaptureStream, subscribeDirectCapture } from '../../lib/directCapture';
import { getStudioSocket } from '../../lib/socket';

export interface ActiveCommand {
  target: 'VISIBLE' | 'HIDDEN';
  seq: number;
  forceImmediate?: boolean;
  transition?: TransitionConfig;
}

interface BroadcastStageProps {
  elements: GraphicElement[];
  resolution: Resolution;
  activeStates?: Record<string, ActiveCommand>;
  mode: 'editor' | 'preview' | 'program' | 'output';
  forcedScale?: number;
  transparent?: boolean;
  showSafeAreas?: boolean;
  showGrid?: boolean;
  gridSize?: number;
  selectedIds?: string[];
  className?: string;
  onSelectElement?: (id: string, multi: boolean) => void;
  onPointerDownElement?: (e: React.PointerEvent, el: GraphicElement) => void;
  onResizeHandleDown?: (e: React.PointerEvent, el: GraphicElement, handle: string) => void;
}

const REF_W = 1920;
const REF_H = 1080;

interface ThemedLogoProps {
  src: string;
  alt: string;
  mode?: LogoColorMode;
  tintColor: string;
  glowEnabled?: boolean;
  glowColor?: string;
  glowIntensity?: number;
  shadowEnabled?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  className?: string;
}

/**
 * OBS-bulletproof theme-adaptive logo renderer.
 * Draws PNG/SVG/WebP logos directly onto a live DOM <canvas> using
 * globalCompositeOperation = 'source-in' — zero CSS mask-image,
 * zero toDataURL(), zero CORS/tainting errors in OBS CEF Browser Source.
 */
const ThemedLogo: React.FC<ThemedLogoProps> = ({
  src,
  alt,
  mode = 'original',
  tintColor,
  glowEnabled = false,
  glowColor = '#3b82f6',
  glowIntensity = 14,
  shadowEnabled = false,
  shadowColor = 'rgba(0,0,0,0.65)',
  shadowBlur = 10,
  shadowOffsetX = 0,
  shadowOffsetY = 4,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resolvedColor =
    mode === 'tint-white'
      ? '#ffffff'
      : mode === 'tint-dark'
        ? '#0f172a'
        : tintColor;

  const absoluteSrc =
    src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')
      ? src
      : `${window.location.origin}${src.startsWith('/') ? '' : '/'}${src}`;

  useEffect(() => {
    if (mode === 'original') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      const cw = 512;
      const ch = 512;
      canvas.width = cw;
      canvas.height = ch;
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Preserve original aspect ratio (contain)
      const iw = img.naturalWidth || 256;
      const ih = img.naturalHeight || 256;
      const scale = Math.min(cw / iw, ch / ih);
      const dw = iw * scale;
      const dh = ih * scale;
      const dx = (cw - dw) / 2;
      const dy = (ch - dh) / 2;

      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = resolvedColor;
      ctx.fillRect(0, 0, cw, ch);
      ctx.globalCompositeOperation = 'source-over';
    };
    img.src = absoluteSrc;

    return () => {
      cancelled = true;
    };
  }, [absoluteSrc, mode, resolvedColor]);

  const filterParts: string[] = [];
  if (shadowEnabled) {
    filterParts.push(
      `drop-shadow(${shadowOffsetX}px ${shadowOffsetY}px ${shadowBlur}px ${shadowColor})`
    );
  }
  if (glowEnabled) {
    const g1 = Math.max(2, Math.round(glowIntensity));
    const g2 = Math.max(4, Math.round(glowIntensity * 1.6));
    filterParts.push(`drop-shadow(0 0 ${g1}px ${glowColor})`);
    filterParts.push(`drop-shadow(0 0 ${g2}px ${glowColor})`);
  }

  const filterStyle = filterParts.length > 0 ? filterParts.join(' ') : undefined;

  if (mode === 'original') {
    return (
      <img
        src={absoluteSrc}
        alt={alt}
        className={`object-contain pointer-events-none select-none ${className}`}
        style={{ filter: filterStyle }}
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-label={alt}
      role="img"
      className={`object-contain pointer-events-none select-none ${className}`}
      style={{ filter: filterStyle }}
    />
  );
};

const ObsFramePreview: React.FC<{
  frameId: string;
  sourceName?: string;
  sceneName?: string;
  mode: BroadcastStageProps['mode'];
}> = ({ frameId, sourceName, sceneName, mode }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [hasDirectStream, setHasDirectStream] = useState(false);
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Local Direct Capture stream (editor / preview / program)
  useEffect(() => {
    if (mode === 'output') return;

    const syncLocal = () => {
      const stream = getLocalCaptureStream(frameId);
      const vid = videoRef.current;
      if (stream && vid) {
        if (vid.srcObject !== stream) vid.srcObject = stream;
        vid.play().catch(() => {});
        setHasDirectStream(true);
      } else {
        if (vid) vid.srcObject = null;
        setHasDirectStream(false);
      }
    };

    syncLocal();
    return subscribeDirectCapture(syncLocal);
  }, [frameId, mode]);

  // Remote WebRTC Direct Capture receiver (isolated OBS /output Browser Source)
  useEffect(() => {
    if (mode !== 'output') return;
    const socket = getStudioSocket();
    let pc: RTCPeerConnection | null = null;
    let ownerId: string | null = null;

    const cleanupPeer = () => {
      if (pc) {
        pc.close();
        pc = null;
      }
      ownerId = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setHasDirectStream(false);
    };

    const requestStream = () => {
      socket.emit('capture:request', { frameId });
    };

    const onAvailable = ({ frameId: fid }: { frameId: string }) => {
      if (fid === frameId) requestStream();
    };
    const onActiveList = (list: string[]) => {
      if (Array.isArray(list) && list.includes(frameId)) requestStream();
    };
    const onStopped = ({ frameId: fid }: { frameId: string }) => {
      if (fid === frameId) cleanupPeer();
    };
    const onOffer = async (payload: {
      frameId: string;
      ownerSocketId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      if (payload.frameId !== frameId) return;
      cleanupPeer();
      ownerId = payload.ownerSocketId;
      pc = new RTCPeerConnection({ iceServers: [] });

      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (stream && videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          setHasDirectStream(true);
        }
      };

      pc.onicecandidate = (ev) => {
        if (ev.candidate && ownerId) {
          socket.emit('capture:ice', {
            frameId,
            targetSocketId: ownerId,
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      socket.emit('capture:answer', {
        frameId,
        ownerSocketId: payload.ownerSocketId,
        sdp: pc.localDescription,
      });
    };
    const onIce = async (payload: {
      frameId: string;
      candidate: RTCIceCandidateInit;
    }) => {
      if (payload.frameId !== frameId || !pc) return;
      await pc.addIceCandidate(new RTCIceCandidate(payload.candidate)).catch(() => {});
    };

    const onConnect = () => requestStream();
    const retryTimer = window.setInterval(() => {
      if (!pc || pc.connectionState === 'failed' || pc.connectionState === 'closed' || pc.connectionState === 'disconnected') requestStream();
    }, 2000);

    socket.on('connect', onConnect);
    socket.on('capture:available', onAvailable);
    socket.on('capture:activeList', onActiveList);
    socket.on('capture:stopped', onStopped);
    socket.on('capture:offer', onOffer);
    socket.on('capture:ice', onIce);
    requestStream();

    return () => {
      window.clearInterval(retryTimer);
      socket.off('connect', onConnect);
      socket.off('capture:available', onAvailable);
      socket.off('capture:activeList', onActiveList);
      socket.off('capture:stopped', onStopped);
      socket.off('capture:offer', onOffer);
      socket.off('capture:ice', onIce);
      cleanupPeer();
    };
  }, [frameId, mode]);

  // Fallback OBS WebSocket screenshot preview (editor / preview only when no Direct Capture stream)
  useEffect(() => {
    if (mode === 'output' || hasDirectStream || !sourceName) {
      setImgUrl(null);
      setErrMsg(null);
      return;
    }

    let cancelled = false;
    const fetchFrame = () => {
      fetch(`/api/obs/screenshot?sourceName=${encodeURIComponent(sourceName)}&width=960&height=540`)
        .then(async (r) => {
          if (!r.ok) {
            const body = await r.json().catch(() => ({}));
            throw new Error(body.error ?? 'OBS not connected');
          }
          return r.json();
        })
        .then((data) => {
          if (!cancelled && data?.imageData) {
            setImgUrl(String(data.imageData));
            setErrMsg(null);
          }
        })
        .catch((err) => {
          if (!cancelled) setErrMsg(err instanceof Error ? err.message : 'Preview unavailable');
        });
    };

    fetchFrame();
    const timer = window.setInterval(fetchFrame, 1200);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [sourceName, mode, hasDirectStream]);

  return (
    <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        className={`w-full h-full object-contain pointer-events-none select-none ${
          hasDirectStream ? 'block' : 'hidden'
        }`}
      />

      {hasDirectStream && mode !== 'output' && (
        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded bg-emerald-950/85 border border-emerald-400/60 text-emerald-300 text-xs font-bold flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          DIRECT LIVE CAPTURE → OBS /output
        </div>
      )}

      {!hasDirectStream && mode !== 'output' && imgUrl && (
        <div className="relative w-full h-full">
          <img
            src={imgUrl}
            alt={sourceName}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
          <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/80 border border-blue-500/40 text-blue-300 text-xs font-semibold">
            OBS SOURCE PREVIEW: {sourceName}
          </div>
        </div>
      )}

      {!hasDirectStream && mode !== 'output' && !imgUrl && (
        <div className="text-center px-8 py-4 rounded-xl bg-slate-950/75 border border-white/10">
          <div className="text-blue-400 text-sm uppercase tracking-[0.2em] font-semibold">
            Live Presentation / Video Frame
          </div>
          <div className="text-white text-2xl font-bold mt-2">
            {sourceName || 'Ready for Direct Capture'}
          </div>
          <div className="text-slate-400 text-base mt-1">
            {sourceName
              ? errMsg || `Waiting for live frame from ${sceneName || 'OBS'}...`
              : 'Click "Capture Window" or "Capture Camera" in Properties'}
          </div>
        </div>
      )}
    </div>
  );
};

const LiveBroadcastClock: React.FC = () => {
  const [label, setLabel] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  useEffect(() => {
    const id = window.setInterval(() => {
      setLabel(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 10000);
    return () => window.clearInterval(id);
  }, []);
  return <>{label}</>;
};

const BgImageLayer: React.FC<{
  url?: string;
  fit?: 'cover' | 'contain' | 'fill';
  opacity?: number;
  borderRadius?: string;
}> = ({ url, fit = 'cover', opacity = 1, borderRadius }) => {
  if (!url) return null;
  return (
    <img
      src={url}
      alt=""
      aria-hidden="true"
      className="pointer-events-none select-none absolute inset-0 w-full h-full"
      style={{
        objectFit: fit,
        opacity,
        borderRadius,
        zIndex: 0,
      }}
    />
  );
};

function cineStyle(
  lifecycle: AnimationLifecycleState,
  inAnim: string,
  outAnim: string,
  inDelay: number,
  outDelay: number,
  dur = 0.52,
  outDur = 0.38
): React.CSSProperties {
  if (lifecycle === 'ENTERING') {
    return {
      animation: `${inAnim} ${dur}s cubic-bezier(0.16, 1, 0.3, 1) ${inDelay}s both`,
      willChange: 'transform, opacity, clip-path',
    };
  }
  if (lifecycle === 'EXITING') {
    return {
      animation: `${outAnim} ${outDur}s cubic-bezier(0.7, 0, 0.84, 0) ${outDelay}s both`,
      willChange: 'transform, opacity, clip-path',
    };
  }
  return {};
}

const LowerThirdContent: React.FC<{ data: LowerThirdData; lifecycle: AnimationLifecycleState }> = ({
  data,
  lifecycle,
}) => {
  const showLightSweep = lifecycle === 'EMPHASIZING';
  const accent = data.accentColor || '#3b82f6';
  const bg = data.backgroundColor || 'rgba(15, 23, 42, 0.92)';
  const textCol = data.textColor || '#ffffff';
  const subCol = data.subtitleColor || '#cbd5e1';
  const step = Math.max(0.05, data.staggerDelay ?? 0.09);

  const pos = data.position ?? 'bottom-left';
  const isRight = pos === 'bottom-right';
  const isCenter = pos === 'bottom-center';
  const effectiveAlign = data.textAlign ?? (isCenter ? 'center' : isRight ? 'right' : 'left');

  const titleFont =
    data.titleFontFamily ||
    (data.layoutVariant === 'minimal' ? 'Georgia, serif' : 'Inter, system-ui, sans-serif');
  const subtitleFont = data.subtitleFontFamily || titleFont;

  // TV Broadcast Slanted Designs with Cinematic Multi-Stage Staggered Sections
  // IMPORTANT: skewX ALWAYS lives on its own static wrapper, separate from cineStyle animations,
  // so text and logos NEVER lean backward or lose upright alignment during transitions!
  if (
    data.layoutVariant === 'tv-headline' ||
    data.layoutVariant === 'tv-live-ticker' ||
    data.layoutVariant === 'tv-channel-split'
  ) {
    const skew = data.skewAngle ?? -24;
    const metallicBg = `linear-gradient(135deg, ${accent} 0%, ${bg} 34%, ${data.secondaryColor || '#02121a'} 68%, ${accent} 100%)`;
    const glossyOverlay =
      'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.04) 48%, rgba(0,0,0,0.28) 100%)';

    if (data.layoutVariant === 'tv-channel-split') {
      return (
        <div className="relative w-full h-full flex items-center px-6 overflow-visible">
          {/* Animation wrapper (never touches skewX) */}
          <div
            className="w-full h-[78%]"
            style={cineStyle(lifecycle, 'ogsCineSlideInL', 'ogsCineSlideOutL', 0, step * 2.5, 0.56, 0.36)}
          >
            {/* Static skewed metallic chassis */}
            <div
              className="relative w-full h-full flex items-stretch overflow-hidden rounded-lg"
              style={{
                background: metallicBg,
                transform: `skewX(${skew}deg)`,
                boxShadow: '0 14px 36px rgba(0,0,0,0.5)',
              }}
            >
              <BgImageLayer url={data.backgroundImageUrl} fit={data.backgroundImageFit} opacity={data.backgroundImageOpacity ?? 0.9} />
              <div className="pointer-events-none absolute inset-0" style={{ background: glossyOverlay }} />

              {/* Left Channel badge — upright wrapper outside animation */}
              <div className="relative z-10 w-[26%] flex items-center justify-center px-4">
                <div style={{ transform: `skewX(${-skew}deg)` }}>
                  <span
                    className="inline-block font-bold uppercase tracking-wider truncate"
                    style={{
                      color: '#ffffff',
                      fontFamily: subtitleFont,
                      fontSize: `${Math.max(18, Math.round((data.subtitleFontSize ?? 28) * 1.15))}px`,
                      ...cineStyle(lifecycle, 'ogsCineTextIn', 'ogsCineTextOut', step * 1.4, step * 1.5, 0.48, 0.3),
                    }}
                  >
                    {data.channelLabel || 'CHANNEL'}
                  </span>
                </div>
              </div>

              {/* Right elevated white headline strip */}
              <div
                className="relative z-10 flex-1 mr-4 mb-2 rounded-md flex items-center justify-center px-8 shadow-md overflow-hidden"
                style={{
                  background: 'linear-gradient(180deg, #ffffff 0%, #eef2f6 100%)',
                  textAlign: effectiveAlign,
                  ...cineStyle(lifecycle, 'ogsCineSlideInL', 'ogsCineSlideOutL', step * 2.2, 0, 0.54, 0.32),
                }}
              >
                <div className="w-full" style={{ transform: `skewX(${-skew}deg)` }}>
                  <span
                    className="inline-block whitespace-nowrap overflow-hidden text-ellipsis w-full py-1"
                    style={{
                      color: textCol === '#ffffff' ? '#0f172a' : textCol,
                      fontFamily: titleFont,
                      fontSize: `${data.titleFontSize ?? 40}px`,
                      fontWeight: data.titleFontWeight ?? 800,
                      fontStyle: data.titleFontStyle ?? 'normal',
                      textTransform: data.titleTextTransform ?? 'uppercase',
                      letterSpacing: `${data.titleLetterSpacing ?? 1.2}px`,
                      ...cineStyle(lifecycle, 'ogsCineTextIn', 'ogsCineTextOut', step * 3.1, 0, 0.45, 0.25),
                    }}
                  >
                    {data.mainTitle || 'HEADLINE TEXT HERE'}
                  </span>
                </div>
              </div>

              {showLightSweep && (
                <div
                  className="pointer-events-none absolute inset-y-0 w-36"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
                    animation: 'ogsLightSweep 4.5s ease-in-out infinite',
                  }}
                />
              )}
            </div>
          </div>
        </div>
      );
    }

    const isLiveTicker = data.layoutVariant === 'tv-live-ticker';
    return (
      <div className="relative w-full h-full flex flex-col justify-center px-6 overflow-visible">
        <div className="relative w-full">
          {/* LIVE badge — animation wrapper outside static skewX */}
          {(isLiveTicker || data.showLiveBadge) && data.showLiveBadge !== false && (
            <div
              className="absolute -top-6 right-12 z-20"
              style={cineStyle(lifecycle, 'ogsCineDropIn', 'ogsCineDropOut', step * 4.2, 0, 0.42, 0.24)}
            >
              <div
                className="px-6 py-1 rounded-sm shadow-lg"
                style={{
                  background: 'linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%)',
                  transform: `skewX(${skew}deg)`,
                }}
              >
                <span
                  className="inline-block font-extrabold tracking-widest uppercase"
                  style={{
                    transform: `skewX(${-skew}deg)`,
                    color: '#0f172a',
                    fontSize: '18px',
                    fontFamily: subtitleFont,
                  }}
                >
                  {data.liveBadgeText || 'LIVE'}
                </span>
              </div>
            </div>
          )}

          {/* Main metallic bar — animation wrapper outside static skewX */}
          <div
            style={cineStyle(lifecycle, 'ogsCineSlideInL', 'ogsCineSlideOutL', 0, step * 2.6, 0.58, 0.36)}
          >
            <div
              className="relative w-full min-h-[88px] py-2 flex items-center justify-center px-12 rounded-lg overflow-hidden"
              style={{
                background: metallicBg,
                transform: `skewX(${skew}deg)`,
                boxShadow: '0 14px 36px rgba(0,0,0,0.52)',
              }}
            >
              <BgImageLayer url={data.backgroundImageUrl} fit={data.backgroundImageFit} opacity={data.backgroundImageOpacity ?? 0.9} />
              <div className="pointer-events-none absolute inset-0" style={{ background: glossyOverlay }} />
              {/* Upright container holds un-skew so logo & title are ALWAYS straight */}
              <div
                className="relative z-10 w-full flex items-center gap-5"
                style={{ transform: `skewX(${-skew}deg)` }}
              >
                {data.showLogo && data.logoUrl && (
                  <div
                    className="shrink-0"
                    style={cineStyle(lifecycle, 'ogsCineLogoIn', 'ogsCineLogoOut', step * 1.4, step * 1.8, 0.48, 0.28)}
                  >
                    <ThemedLogo
                      src={data.logoUrl}
                      alt="Logo"
                      mode={data.logoColorMode ?? 'tint-white'}
                      tintColor={
                        data.logoColorMode === 'tint-text'
                          ? textCol
                          : data.logoColorMode === 'tint-primary'
                            ? bg
                            : accent
                      }
                      glowEnabled={Boolean(data.logoGlowEnabled)}
                      glowColor={data.logoGlowColor || accent}
                      glowIntensity={data.logoGlowIntensity ?? 12}
                      shadowEnabled={Boolean(data.logoShadowEnabled)}
                      shadowColor={data.logoShadowColor || 'rgba(0,0,0,0.65)'}
                      shadowBlur={data.logoShadowBlur ?? 10}
                      shadowOffsetX={data.logoShadowOffsetX ?? 0}
                      shadowOffsetY={data.logoShadowOffsetY ?? 4}
                      className="w-14 h-14 shrink-0"
                    />
                  </div>
                )}
                <span
                  className="flex-1 whitespace-nowrap overflow-hidden text-ellipsis py-1"
                  style={{
                    textAlign: effectiveAlign,
                    color: textCol,
                    fontFamily: titleFont,
                    fontSize: `${data.titleFontSize ?? 42}px`,
                    lineHeight: 1.22,
                    fontWeight: data.titleFontWeight ?? 700,
                    fontStyle: data.titleFontStyle ?? 'normal',
                    textTransform: data.titleTextTransform ?? 'uppercase',
                    letterSpacing: `${data.titleLetterSpacing ?? 1.5}px`,
                    textShadow: '0 2px 10px rgba(0,0,0,0.45)',
                    ...cineStyle(lifecycle, 'ogsCineTextIn', 'ogsCineTextOut', step * 2.1, step * 1.2, 0.52, 0.28),
                  }}
                >
                  {data.mainTitle || 'HEADLINE TEXT HERE'}
                </span>
              </div>

              {showLightSweep && (
                <div
                  className="pointer-events-none absolute inset-y-0 w-36"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
                    animation: 'ogsLightSweep 4.5s ease-in-out infinite',
                  }}
                />
              )}
            </div>
          </div>

          {/* Clock + white ticker strip — animation wrapper outside static skewX */}
          {isLiveTicker && (data.showClock || data.subtitle) && (
            <div className="relative z-10 flex items-stretch mt-1 ml-1 max-w-[78%]">
              {data.showClock && (
                <div
                  style={cineStyle(lifecycle, 'ogsCineRiseIn', 'ogsCineRiseOut', step * 3.1, step * 0.7, 0.44, 0.26)}
                >
                  <div
                    className="px-5 py-1.5 flex items-center justify-center shrink-0 rounded-bl-sm h-full"
                    style={{
                      backgroundColor: bg,
                      transform: `skewX(${skew}deg)`,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.4)',
                    }}
                  >
                    <span
                      className="font-bold tracking-wider whitespace-nowrap"
                      style={{
                        transform: `skewX(${-skew}deg)`,
                        color: '#f8fafc',
                        fontSize: '18px',
                        fontFamily: subtitleFont,
                      }}
                    >
                      <LiveBroadcastClock />
                    </span>
                  </div>
                </div>
              )}
              {data.subtitle && (
                <div
                  className="flex-1 min-w-0"
                  style={cineStyle(lifecycle, 'ogsCineSlideInL', 'ogsCineSlideOutL', step * 3.5, step * 0.4, 0.52, 0.26)}
                >
                  <div
                    className="w-full min-h-[34px] h-full px-7 py-1.5 flex items-center rounded-br-sm overflow-hidden"
                    style={{
                      background: 'linear-gradient(180deg, #ffffff 0%, #e5e7eb 100%)',
                      transform: `skewX(${skew}deg)`,
                      boxShadow: '0 6px 16px rgba(0,0,0,0.35)',
                    }}
                  >
                    <span
                      className="w-full font-medium whitespace-nowrap overflow-hidden text-ellipsis py-0.5"
                      style={{
                        transform: `skewX(${-skew}deg)`,
                        color: '#0f172a',
                        fontSize: `${data.subtitleFontSize ?? 20}px`,
                        lineHeight: 1.3,
                        fontWeight: data.subtitleFontWeight ?? 600,
                        fontStyle: data.subtitleFontStyle ?? 'normal',
                        fontFamily: subtitleFont,
                        textTransform: data.subtitleTextTransform ?? 'none',
                        letterSpacing: `${data.subtitleLetterSpacing ?? 0}px`,
                      }}
                    >
                      {data.subtitle}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Standard lower-third variants with cinematic per-section staggered choreography
  return (
    <div
      className={`relative w-full h-full flex items-stretch overflow-hidden ${
        isRight ? 'flex-row-reverse' : 'flex-row'
      }`}
      style={{
        backgroundColor: bg,
        borderRadius:
          data.layoutVariant === 'ribbon'
            ? isRight
              ? '40px 6px 6px 40px'
              : isCenter
                ? '40px'
                : '6px 40px 40px 6px'
            : data.layoutVariant === 'card'
              ? '16px'
              : '10px',
        boxShadow: '0 14px 40px rgba(0,0,0,0.45)',
        border:
          data.layoutVariant === 'card'
            ? `2px solid ${accent}`
            : data.layoutVariant === 'minimal'
              ? '1px solid rgba(255,255,255,0.12)'
              : '1px solid rgba(255,255,255,0.08)',
        borderBottom: isCenter ? `4px solid ${accent}` : undefined,
        ...cineStyle(lifecycle, 'ogsCineSlideInL', 'ogsCineSlideOutL', 0, step * 2.4, 0.52, 0.34),
      }}
    >
      <BgImageLayer url={data.backgroundImageUrl} fit={data.backgroundImageFit} opacity={data.backgroundImageOpacity ?? 0.9} />
      {/* Accent bar enters first */}
      {!isCenter && (
        <div
          className="shrink-0"
          style={{
            width: data.layoutVariant === 'split' ? '14px' : '10px',
            background: `linear-gradient(180deg, ${accent}, ${data.secondaryColor || accent})`,
          }}
        />
      )}

      {/* Logo scales/rotates in 2nd */}
      {data.showLogo && (
        <div
          className="shrink-0 flex items-center justify-center px-4"
          style={{
            backgroundColor: 'rgba(0,0,0,0.18)',
            borderRight: !isRight ? '1px solid rgba(255,255,255,0.08)' : undefined,
            borderLeft: isRight ? '1px solid rgba(255,255,255,0.08)' : undefined,
            ...cineStyle(lifecycle, 'ogsCineLogoIn', 'ogsCineLogoOut', step * 1.1, step * 1.7, 0.48, 0.28),
          }}
        >
          {data.logoUrl ? (
            <ThemedLogo
              src={data.logoUrl}
              alt="Logo"
              mode={data.logoColorMode ?? 'tint-accent'}
              tintColor={
                data.logoColorMode === 'tint-text'
                  ? textCol
                  : data.logoColorMode === 'tint-primary'
                    ? data.backgroundColor
                    : accent
              }
              glowEnabled={Boolean(data.logoGlowEnabled)}
              glowColor={data.logoGlowColor || accent}
              glowIntensity={data.logoGlowIntensity ?? 12}
              shadowEnabled={Boolean(data.logoShadowEnabled)}
              shadowColor={data.logoShadowColor || 'rgba(0,0,0,0.65)'}
              shadowBlur={data.logoShadowBlur ?? 10}
              shadowOffsetX={data.logoShadowOffsetX ?? 0}
              shadowOffsetY={data.logoShadowOffsetY ?? 4}
              className="w-20 h-20"
            />
          ) : (
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center text-2xl font-bold"
              style={{
                backgroundColor: data.secondaryColor || 'rgba(59,130,246,0.25)',
                border: `2px solid ${accent}`,
                color: textCol,
              }}
            >
              ✝
            </div>
          )}
        </div>
      )}

      {/* Text block staggered: Event label -> Main Title -> Subtitle */}
      <div
        className="flex-1 flex flex-col justify-center px-7 py-3 min-w-0"
        style={{ textAlign: effectiveAlign }}
      >
        {data.eventTitle && data.layoutVariant !== 'minimal' && (
          <div
            className="uppercase tracking-[0.18em] font-semibold mb-1 truncate"
            style={{
              fontSize: '15px',
              color: accent,
              ...cineStyle(lifecycle, 'ogsCineTextIn', 'ogsCineTextOut', step * 1.4, step * 1.4, 0.42, 0.25),
            }}
          >
            {data.eventTitle}
          </div>
        )}
        <div
          className="leading-[1.2] whitespace-nowrap overflow-hidden text-ellipsis py-0.5"
          style={{
            fontSize: `${data.titleFontSize ?? 42}px`,
            fontWeight: data.titleFontWeight ?? 700,
            fontStyle: data.titleFontStyle ?? 'normal',
            fontFamily: titleFont,
            textTransform: data.titleTextTransform ?? 'none',
            letterSpacing: `${data.titleLetterSpacing ?? 0}px`,
            color: textCol,
            ...cineStyle(lifecycle, 'ogsCineTextIn', 'ogsCineTextOut', step * 2.1, step * 0.9, 0.5, 0.26),
          }}
        >
          {data.mainTitle || data.speakerName || 'Title'}
        </div>
        <div
          className="mt-1 leading-[1.3] whitespace-nowrap overflow-hidden text-ellipsis py-0.5"
          style={{
            fontSize: `${data.subtitleFontSize ?? 23}px`,
            fontWeight: data.subtitleFontWeight ?? 500,
            fontStyle: data.subtitleFontStyle ?? 'normal',
            fontFamily: subtitleFont,
            textTransform: data.subtitleTextTransform ?? 'none',
            letterSpacing: `${data.subtitleLetterSpacing ?? 0}px`,
            color: subCol,
            ...cineStyle(lifecycle, 'ogsCineRiseIn', 'ogsCineRiseOut', step * 3.0, step * 0.2, 0.48, 0.24),
          }}
        >
          {data.subtitle || data.speakerDesignation || ''}
        </div>
      </div>

      {showLightSweep && (
        <div
          className="pointer-events-none absolute inset-y-0 w-36"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.28) 50%, transparent 100%)',
            animation: 'ogsLightSweep 4.5s ease-in-out infinite',
          }}
        />
      )}
    </div>
  );
};

interface StageItemProps {
  element: GraphicElement;
  command?: ActiveCommand;
  mode: BroadcastStageProps['mode'];
  isSelected: boolean;
  onSelectElement?: (id: string, multi: boolean) => void;
  onPointerDownElement?: (e: React.PointerEvent, el: GraphicElement) => void;
  onResizeHandleDown?: (e: React.PointerEvent, el: GraphicElement, handle: string) => void;
}

const StageItem: React.FC<StageItemProps> = ({
  element,
  command,
  mode,
  isSelected,
  onSelectElement,
  onPointerDownElement,
  onResizeHandleDown,
}) => {
  const animRef = useRef<HTMLDivElement | null>(null);
  const activeWebAnim = useRef<Animation | null>(null);
  const fsmRef = useRef<AnimationLifecycleController>(new AnimationLifecycleController());
  const lastSeqRef = useRef<number>(-1);

  const [lifecycle, setLifecycle] = useState<AnimationLifecycleState>(
    mode === 'editor' ? (element.visible ? 'VISIBLE' : 'HIDDEN') : 'HIDDEN'
  );

  // Subscribe to lifecycle transitions
  useEffect(() => {
    const fsm = fsmRef.current;
    const unsub = fsm.subscribe((_id, transition) => {
      setLifecycle(transition.state);
    });
    return () => {
      unsub();
      fsm.dispose();
    };
  }, []);

  // React to SHOW/HIDE commands in preview, program, and output modes
  useEffect(() => {
    if (mode === 'editor') {
      setLifecycle(element.visible ? 'VISIBLE' : 'HIDDEN');
      return;
    }

    const effectiveCmd: ActiveCommand = command ?? {
      target: element.visible ? 'VISIBLE' : 'HIDDEN',
      seq: 0,
    };

    if (effectiveCmd.seq === lastSeqRef.current) return;
    lastSeqRef.current = effectiveCmd.seq;

    const fsm = fsmRef.current;
    if (effectiveCmd.target === 'VISIBLE') {
      fsm.triggerShow(element.id, element.animation, effectiveCmd.forceImmediate);
    } else {
      fsm.triggerHide(element.id, element.animation, effectiveCmd.forceImmediate);
    }
  }, [command, element.id, element.visible, element.animation, mode]);

  // Execute real Web Animations API keyframes whenever lifecycle phase changes
  useEffect(() => {
    if (mode === 'editor') return;
    const node = animRef.current;
    if (!node) return;

    // Cancel previous running Web Animation cleanly
    if (activeWebAnim.current) {
      activeWebAnim.current.cancel();
      activeWebAnim.current = null;
    }

    if (lifecycle === 'ENTERING' && command?.transition?.type === 'move') {
      const dir = command.transition.moveDirection ?? 'left';
      const durMs = Math.max(120, (command.transition.duration || 0.65) * 1000);
      const offset =
        dir === 'left'
          ? 'translate3d(-160px, 0, 0)'
          : dir === 'right'
            ? 'translate3d(160px, 0, 0)'
            : dir === 'top'
              ? 'translate3d(0, -120px, 0)'
              : dir === 'bottom'
                ? 'translate3d(0, 120px, 0)'
                : 'scale(0.88)';
      activeWebAnim.current = node.animate(
        [
          { opacity: 0, transform: offset },
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
        ],
        { duration: durMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }
      );
    } else if (lifecycle === 'ENTERING' && element.type === 'lower_third') {
      activeWebAnim.current = node.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 900, fill: 'both' });
    } else if (lifecycle === 'ENTERING' && element.animation.entrance.enabled) {
      const compiled = compileEntranceAnimation(element.animation.entrance);
      activeWebAnim.current = node.animate(compiled.keyframes, compiled.options);
    } else if (lifecycle === 'EMPHASIZING' && element.animation.show.enabled && !element.animation.show.paused) {
      const compiled = compileShowAnimation(element.animation.show);
      activeWebAnim.current = node.animate(compiled.keyframes, compiled.options);
    } else if (lifecycle === 'EXITING' && command?.transition?.type === 'move') {
      const dir = command.transition.moveDirection ?? 'left';
      const durMs = Math.max(120, (command.transition.duration || 0.55) * 1000);
      const offset =
        dir === 'left'
          ? 'translate3d(-160px, 0, 0)'
          : dir === 'right'
            ? 'translate3d(160px, 0, 0)'
            : dir === 'top'
              ? 'translate3d(0, -120px, 0)'
              : dir === 'bottom'
                ? 'translate3d(0, 120px, 0)'
                : 'scale(0.88)';
      activeWebAnim.current = node.animate(
        [
          { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' },
          { opacity: 0, transform: offset },
        ],
        { duration: durMs, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );
    } else if (lifecycle === 'EXITING' && element.type === 'lower_third') {
      activeWebAnim.current = node.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 750, fill: 'forwards' });
    } else if (lifecycle === 'EXITING' && element.animation.exit.enabled) {
      const compiled = compileExitAnimation(element.animation.exit);
      activeWebAnim.current = node.animate(compiled.keyframes, compiled.options);
    }

    return () => {
      if (activeWebAnim.current) {
        activeWebAnim.current.cancel();
        activeWebAnim.current = null;
      }
    };
  }, [lifecycle, element.animation, mode]);

  if (mode !== 'editor' && lifecycle === 'HIDDEN') {
    return null;
  }

  const st = element.style;
  const bgStyle =
    st.fillType === 'transparent'
      ? 'transparent'
      : st.fillType === 'gradient'
        ? `linear-gradient(${st.gradientAngle ?? 135}deg, ${st.fill}, ${st.gradientEnd ?? '#1e3a8a'})`
        : st.fill;

  const boxShadow = [
    st.shadowEnabled
      ? `${st.shadowOffsetX}px ${st.shadowOffsetY}px ${st.shadowBlur}px ${st.shadowColor}`
      : '',
    st.glowEnabled ? `0 0 ${st.glowIntensity}px ${st.glowColor}` : '',
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <div
      style={{
        position: 'absolute',
        left: `${element.x}px`,
        top: `${element.y}px`,
        width: `${element.width}px`,
        height: `${element.height}px`,
        zIndex: element.zIndex,
        transform: `rotate(${element.rotation}deg) scale(${element.scaleX}, ${element.scaleY})`,
        transformOrigin: `${element.anchorX * 100}% ${element.anchorY * 100}%`,
        opacity: mode === 'editor' && !element.visible ? 0.28 : st.opacity,
        cursor: mode === 'editor' ? (element.locked ? 'not-allowed' : 'move') : 'default',
      }}
      onPointerDown={(e) => {
        if (mode !== 'editor') return;
        e.stopPropagation();
        onSelectElement?.(element.id, e.shiftKey);
        if (!element.locked) onPointerDownElement?.(e, element);
      }}
    >
      {/* Inner animated wrapper so position transforms and animation transforms never conflict */}
      <div
        ref={animRef}
        className="w-full h-full will-change-transform"
        style={{
          filter: st.blur > 0 ? `blur(${st.blur}px)` : undefined,
        }}
      >
        {element.type === 'lower_third' && element.lowerThird ? (
          <LowerThirdContent data={element.lowerThird} lifecycle={lifecycle} />
        ) : element.type === 'logo' || element.type === 'svg' ? (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{
              filter:
                !element.src && (st.shadowEnabled || st.glowEnabled)
                  ? [
                      st.shadowEnabled
                        ? `drop-shadow(${st.shadowOffsetX}px ${st.shadowOffsetY}px ${st.shadowBlur}px ${st.shadowColor})`
                        : '',
                      st.glowEnabled
                        ? `drop-shadow(0 0 ${st.glowIntensity}px ${st.glowColor})`
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' ')
                  : undefined,
            }}
          >
            {element.src ? (
              <ThemedLogo
                src={element.src}
                alt={element.name}
                mode={element.logoColorMode ?? 'original'}
                tintColor={
                  element.logoColorMode === 'tint-text'
                    ? st.textColor
                    : element.logoColorMode === 'tint-primary'
                      ? st.fill
                      : st.glowColor || st.borderColor || '#3b82f6'
                }
                glowEnabled={st.glowEnabled}
                glowColor={st.glowColor}
                glowIntensity={st.glowIntensity}
                shadowEnabled={st.shadowEnabled}
                shadowColor={st.shadowColor}
                shadowBlur={st.shadowBlur}
                shadowOffsetX={st.shadowOffsetX}
                shadowOffsetY={st.shadowOffsetY}
                className="w-full h-full"
              />
            ) : element.svgContent ? (
              <div
                className="w-full h-full pointer-events-none select-none"
                dangerouslySetInnerHTML={{ __html: element.svgContent }}
              />
            ) : (
              <div className="w-full h-full rounded-full border-2 border-dashed border-blue-400/60 flex items-center justify-center text-blue-300 text-xl font-bold">
                LOGO
              </div>
            )}
          </div>
        ) : element.type === 'image' ? (
          <img
            src={element.src}
            alt={element.name}
            className="w-full h-full object-cover pointer-events-none select-none"
            style={{
              borderRadius: `${st.borderRadius}px`,
              border: st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : undefined,
              boxShadow: boxShadow || undefined,
            }}
          />
        ) : element.type === 'video' && element.src ? (
          <video
            src={element.src}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover pointer-events-none"
            style={{
              borderRadius: `${st.borderRadius}px`,
              border: st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : undefined,
            }}
          />
        ) : element.type === 'presentation_frame' || element.type === 'slideshow_frame' ? (
          <div
            className="w-full h-full flex flex-col items-center justify-center relative overflow-hidden"
            style={{
              backgroundColor: mode === 'output' ? 'transparent' : st.fill,
              borderRadius: `${st.borderRadius}px`,
              border: mode === 'output' ? (st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : 'none') : `${Math.max(2, st.borderWidth)}px solid ${st.borderColor}`,
              boxShadow: boxShadow || undefined,
            }}
          >
            <ObsFramePreview
              frameId={element.id}
              sourceName={element.obsBinding?.sourceName}
              sceneName={element.obsBinding?.sceneName}
              mode={mode}
            />
          </div>
        ) : element.type === 'circle' ? (
          <div
            className="relative w-full h-full rounded-full overflow-hidden"
            style={{
              background: bgStyle,
              border: st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : undefined,
              boxShadow: boxShadow || undefined,
            }}
          >
            <BgImageLayer url={st.backgroundImageUrl} fit={st.backgroundImageFit} opacity={st.backgroundImageOpacity ?? 1} />
          </div>
        ) : element.type === 'line' ? (
          <div
            className="w-full"
            style={{
              height: `${Math.max(2, st.borderWidth || 4)}px`,
              background: st.borderColor || st.fill,
              marginTop: `${element.height / 2}px`,
            }}
          />
        ) : element.type === 'text' ? (
          <div
            className="relative w-full h-full flex items-center px-6 py-3 whitespace-pre-line overflow-hidden"
            style={{
              background: bgStyle,
              borderRadius: `${st.borderRadius}px`,
              border: st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : undefined,
              boxShadow: boxShadow || undefined,
              color: st.textColor,
              fontFamily: st.fontFamily,
              fontSize: `${st.fontSize}px`,
              fontWeight: st.fontWeight,
              fontStyle: st.fontStyle,
              textAlign: st.textAlign,
              justifyContent:
                st.textAlign === 'center'
                  ? 'center'
                  : st.textAlign === 'right'
                    ? 'flex-end'
                    : 'flex-start',
              letterSpacing: `${st.letterSpacing}px`,
              lineHeight: st.lineHeight,
              textTransform: st.textTransform,
            }}
          >
            <BgImageLayer url={st.backgroundImageUrl} fit={st.backgroundImageFit} opacity={st.backgroundImageOpacity ?? 0.9} />
            <span className="relative z-10 w-full">{element.text || element.name}</span>
          </div>
        ) : (
          <div
            className="relative w-full h-full overflow-hidden"
            style={{
              background: bgStyle,
              borderRadius:
                element.shapeKind === 'pill'
                  ? '9999px'
                  : element.shapeKind === 'accent_bar'
                    ? '4px'
                    : `${st.borderRadius}px`,
              border: st.borderWidth ? `${st.borderWidth}px solid ${st.borderColor}` : undefined,
              boxShadow: boxShadow || undefined,
              clipPath:
                element.shapeKind === 'parallelogram'
                  ? 'polygon(14% 0%, 100% 0%, 86% 100%, 0% 100%)'
                  : element.shapeKind === 'triangle'
                    ? 'polygon(50% 0%, 0% 100%, 100% 100%)'
                    : element.shapeKind === 'diamond'
                      ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                      : element.shapeKind === 'hexagon'
                        ? 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)'
                        : element.shapeKind === 'star'
                          ? 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)'
                          : element.shapeKind === 'cross'
                            ? 'polygon(36% 0%, 64% 0%, 64% 36%, 100% 36%, 100% 64%, 64% 64%, 64% 100%, 36% 100%, 36% 64%, 0% 64%, 0% 36%, 36% 36%)'
                            : undefined,
            }}
          >
            <BgImageLayer url={st.backgroundImageUrl} fit={st.backgroundImageFit} opacity={st.backgroundImageOpacity ?? 1} />
          </div>
        )}
      </div>

      {/* Editor selection box and resize handles */}
      {mode === 'editor' && isSelected && (
        <div className="pointer-events-none absolute -inset-0.5 border-2 border-blue-400 rounded-sm">
          {!element.locked &&
            ['nw', 'ne', 'sw', 'se'].map((handle) => (
              <div
                key={handle}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onResizeHandleDown?.(e, element, handle);
                }}
                className="pointer-events-auto absolute w-4 h-4 bg-white border-2 border-blue-600 rounded-sm"
                style={{
                  top: handle.includes('n') ? '-8px' : undefined,
                  bottom: handle.includes('s') ? '-8px' : undefined,
                  left: handle.includes('w') ? '-8px' : undefined,
                  right: handle.includes('e') ? '-8px' : undefined,
                  cursor: `${handle}-resize`,
                }}
              />
            ))}
          <div className="absolute -top-7 left-0 bg-blue-600 text-white text-xs px-2 py-0.5 rounded font-medium whitespace-nowrap">
            {element.name}
          </div>
        </div>
      )}
    </div>
  );
};

export const BroadcastStage: React.FC<BroadcastStageProps> = ({
  elements,
  activeStates,
  mode,
  forcedScale,
  transparent = false,
  showSafeAreas = false,
  showGrid = false,
  gridSize = 40,
  selectedIds = [],
  className = '',
  onSelectElement,
  onPointerDownElement,
  onResizeHandleDown,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    if (typeof forcedScale === 'number') {
      setScale(forcedScale);
      return;
    }
    const el = outerRef.current;
    if (!el) return;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setScale(Math.min(rect.width / REF_W, rect.height / REF_H));
      }
    };
    updateScale();
    const ro = new ResizeObserver(updateScale);
    ro.observe(el);
    return () => ro.disconnect();
  }, [forcedScale]);

  const sorted = [...elements].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      ref={outerRef}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${
        transparent ? 'bg-transparent' : mode === 'editor' ? 'checker-bg' : 'bg-black/40'
      } ${className}`}
      onPointerDown={() => {
        if (mode === 'editor') onSelectElement?.('', false);
      }}
    >
      <div
        className="relative shrink-0 overflow-hidden"
        style={{
          width: `${REF_W}px`,
          height: `${REF_H}px`,
          transform: `scale(${typeof forcedScale === 'number' ? forcedScale : scale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Optional grid overlay in editor */}
        {mode === 'editor' && showGrid && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(59,130,246,0.14) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.14) 1px, transparent 1px)',
              backgroundSize: `${gridSize * 2}px ${gridSize * 2}px`,
            }}
          />
        )}

        {/* Broadcast elements */}
        {sorted.map((el) => (
          <StageItem
            key={el.id}
            element={el}
            command={activeStates?.[el.id]}
            mode={mode}
            isSelected={selectedIds.includes(el.id)}
            onSelectElement={onSelectElement}
            onPointerDownElement={onPointerDownElement}
            onResizeHandleDown={onResizeHandleDown}
          />
        ))}

        {/* Broadcast Title/Action Safe-Area guides */}
        {mode === 'editor' && showSafeAreas && (
          <>
            <div
              className="pointer-events-none absolute border border-dashed border-emerald-400/40"
              style={{ inset: '5%' }}
            />
            <div
              className="pointer-events-none absolute border border-dashed border-amber-400/45"
              style={{ inset: '10%' }}
            />
          </>
        )}
      </div>
    </div>
  );
};
