import React, { useState } from 'react';
import { Upload, Trash2, PlusCircle } from 'lucide-react';
import { createDefaultAnimation, createDefaultStyle, type MediaAsset } from '@ogs/shared';
import { api } from '../../lib/api';
import { useStudioStore } from '../../store/useStudioStore';

export const MediaLibrary: React.FC = () => {
  const media = useStudioStore((s) => s.media);
  const refreshMedia = useStudioStore((s) => s.refreshMedia);
  const deleteMedia = useStudioStore((s) => s.deleteMedia);
  const addElement = useStudioStore((s) => s.addElement);
  const setActiveSection = useStudioStore((s) => s.setActiveSection);

  const [category, setCategory] = useState<MediaAsset['category']>('Logos');
  const [tags, setTags] = useState('');
  const [search, setSearch] = useState('');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      await api.uploadMedia(file, category, tags);
      setTags('');
      await refreshMedia();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleInsert = (asset: MediaAsset) => {
    const isVideo = asset.mimeType.startsWith('video/');
    addElement({
      id: `el-media-${Date.now()}`,
      name: asset.originalName,
      type: isVideo ? 'video' : asset.category === 'Logos' ? 'logo' : 'image',
      src: asset.url,
      visible: true,
      locked: false,
      zIndex: 25,
      x: asset.category === 'Logos' ? 1680 : 660,
      y: asset.category === 'Logos' ? 68 : 340,
      width: asset.category === 'Logos' ? 140 : 600,
      height: asset.category === 'Logos' ? 140 : 340,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      anchorX: 0.5,
      anchorY: 0.5,
      style: createDefaultStyle({ fillType: 'transparent', fill: 'transparent', borderRadius: 10 }),
      animation: createDefaultAnimation(),
    });
    setActiveSection('editor');
  };

  const filtered = media.filter((m) =>
    m.originalName.toLowerCase().includes(search.toLowerCase()) ||
    m.tags.some((t) => t.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="p-6 h-full overflow-y-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-white">Media &amp; Logo Library</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Upload PNG, JPEG, WebP, SVG, GIF, MP4, or WebM assets stored on the local server.
        </p>
      </div>

      {/* Upload bar */}
      <div className="bg-[#101622] border border-[#1f2b42] rounded-xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as MediaAsset['category'])}
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-xs text-slate-200"
        >
          <option>Logos</option>
          <option>Backgrounds</option>
          <option>Images</option>
          <option>Videos</option>
          <option>Icons</option>
          <option>Uncategorized</option>
        </select>
        <input
          value={tags}
          onChange={(e) => setTags(e.target.value)}
          placeholder="Tags (comma-separated)"
          className="bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-2 text-xs text-white flex-1 min-w-[160px]"
        />
        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          {uploading ? 'Uploading...' : 'Upload File'}
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.webm"
            onChange={handleUpload}
            className="hidden"
          />
        </label>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-950/60 border border-red-700/60 text-xs text-red-200">
          {error}
        </div>
      )}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search media by filename or tag..."
        className="bg-[#161e2e] border border-[#283652] rounded-lg px-3 py-1.5 text-xs text-white w-72"
      />

      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#283652] rounded-xl p-12 text-center text-xs text-slate-500">
          No media assets uploaded yet. Upload your church logo, department logo, or background video above.
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((asset) => (
            <div
              key={asset.id}
              className="bg-[#101622] border border-[#1f2b42] rounded-xl overflow-hidden flex flex-col"
            >
              <div className="h-36 checker-bg flex items-center justify-center p-2 overflow-hidden">
                {asset.mimeType.startsWith('video/') ? (
                  <video src={asset.url} className="max-h-full max-w-full object-contain" muted />
                ) : (
                  <img
                    src={asset.url}
                    alt={asset.originalName}
                    className="max-h-full max-w-full object-contain"
                  />
                )}
              </div>
              <div className="p-3 space-y-2 flex-1 flex flex-col">
                <div className="text-xs font-semibold text-white truncate" title={asset.originalName}>
                  {asset.originalName}
                </div>
                <div className="text-[10px] text-slate-400">
                  {asset.category} • {(asset.size / 1024).toFixed(1)} KB
                </div>
                <div className="flex gap-1.5 mt-auto pt-1">
                  <button
                    onClick={() => handleInsert(asset)}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-semibold"
                  >
                    <PlusCircle className="w-3 h-3" />
                    Add to Canvas
                  </button>
                  <button
                    onClick={() => deleteMedia(asset.id)}
                    className="p-1.5 rounded bg-[#161e2e] hover:bg-red-600/30 text-slate-300 hover:text-red-300 border border-[#283652]"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
