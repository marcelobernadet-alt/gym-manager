import React, { useRef, useState } from 'react';
import { Image as ImageIcon, Send, Trash2, Megaphone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCommunityPosts } from '../../hooks/useCommunity';
import { Spinner } from '../ui/Spinner';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import type { CommunityPost } from '../../types';

export const Comunidad: React.FC = () => {
  const { profile } = useAuth();
  const { posts, loading, uploadMedia, createPost, deletePost } = useCommunityPosts();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [body, setBody] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CommunityPost | null>(null);

  const handlePickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setPreview(f ? URL.createObjectURL(f) : null);
  };

  const clearFile = () => {
    setFile(null);
    setPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handlePublish = async () => {
    if (!profile || (!body.trim() && !file)) return;
    setPosting(true);
    setError(null);
    try {
      let media: { media_url: string; media_type: 'image' | 'video' } | null = null;
      if (file) media = await uploadMedia(file);
      await createPost({ body: body.trim(), media_url: media?.media_url, media_type: media?.media_type, createdBy: profile.id });
      setBody('');
      clearFile();
    } catch {
      setError('No se pudo publicar el comunicado.');
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg max-w-2xl">
      <div>
        <h1 className="font-headline text-headline-lg text-on-surface">Comunidad</h1>
        <p className="font-body text-body-md text-on-surface-variant">Enviá comunicados, fotos o videos que van a ver todos tus socios.</p>
      </div>

      <div className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Escribí un comunicado para tus socios..."
          rows={4}
          className="w-full rounded bg-surface border border-outline-variant px-3 py-2 font-body text-body-md text-on-surface focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none resize-none"
        />

        {preview &&
          (file?.type.startsWith('video/') ? (
            <video src={preview} controls className="w-full max-h-72 rounded-md bg-black" />
          ) : (
            <img src={preview} alt="" className="w-full max-h-72 object-cover rounded-md" />
          ))}

        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <input ref={fileInputRef} type="file" accept="image/*,video/*" onChange={handlePickFile} className="hidden" id="community-file" />
            <label
              htmlFor="community-file"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface border border-outline-variant font-label text-label-sm text-on-surface hover:bg-surface-container-low cursor-pointer"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              Foto o video
            </label>
            {file && (
              <button onClick={clearFile} className="font-label text-label-sm text-on-surface-variant hover:text-error">
                Quitar
              </button>
            )}
          </div>
          <button
            onClick={handlePublish}
            disabled={posting || (!body.trim() && !file)}
            className="inline-flex items-center gap-gutter-sm px-gutter-md py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container disabled:opacity-60"
          >
            <Send className="w-[18px] h-[18px]" />
            {posting ? 'Publicando...' : 'Publicar'}
          </button>
        </div>
        {error && <div className="rounded-md bg-error-container text-on-error-container px-gutter-md py-3 font-body text-body-md">{error}</div>}
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {posts.map((post) => (
            <article key={post.id} className="bg-surface border border-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-sm">
              <div className="flex items-start justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center shrink-0">
                    <Megaphone className="w-4 h-4 text-on-primary-container" />
                  </div>
                  <div>
                    <p className="font-title text-title-md text-on-surface">{post.profiles?.full_name || 'Vidafit'}</p>
                    <p className="font-body text-body-sm text-on-surface-variant">
                      {new Date(post.created_at).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setDeleteTarget(post)}
                  aria-label="Eliminar comunicado"
                  className="p-2 rounded text-on-surface-variant hover:bg-error-container hover:text-on-error-container shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {post.body && <p className="font-body text-body-md text-on-surface whitespace-pre-wrap">{post.body}</p>}
              {post.media_url &&
                (post.media_type === 'video' ? (
                  <video src={post.media_url} controls className="w-full max-h-96 rounded-md bg-black" />
                ) : (
                  <img src={post.media_url} alt="" className="w-full max-h-96 object-cover rounded-md" />
                ))}
            </article>
          ))}
          {posts.length === 0 && <p className="font-body text-body-md text-on-surface-variant py-6 text-center">Todavía no publicaste ningún comunicado.</p>}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Eliminar comunicado"
        message="Se va a eliminar para todos los socios. Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        danger
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deletePost(deleteTarget);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};
