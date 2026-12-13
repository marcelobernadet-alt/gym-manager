import React from 'react';
import { Megaphone } from 'lucide-react';
import { useCommunityPosts } from '../../hooks/useCommunity';
import { Spinner } from '../ui/Spinner';

export const Comunidad: React.FC = () => {
  const { posts, loading } = useCommunityPosts();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <h1 className="font-headline text-headline-lg text-on-surface">Comunidad</h1>

      {loading ? (
        <div className="py-12 flex justify-center">
          <Spinner />
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-md">
          {posts.map((post) => (
            <article key={post.id} className="bg-surface border border-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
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
              {post.body && <p className="font-body text-body-md text-on-surface whitespace-pre-wrap">{post.body}</p>}
              {post.media_url &&
                (post.media_type === 'video' ? (
                  <video src={post.media_url} controls className="w-full max-h-96 rounded-md bg-black" />
                ) : (
                  <img src={post.media_url} alt="" className="w-full max-h-96 object-cover rounded-md" />
                ))}
            </article>
          ))}
          {posts.length === 0 && (
            <p className="font-body text-body-md text-on-surface-variant py-10 text-center">Todavía no hay comunicados. ¡Pronto vas a ver novedades acá!</p>
          )}
        </div>
      )}
    </div>
  );
};
