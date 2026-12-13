import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { CommunityPost, PostMediaType } from '../types';

const BUCKET = 'gm-community';

// Feed de "Comunidad": el dueño publica, los socios solo leen (todavía sin
// comentarios). Los archivos se suben al bucket público gm-community.
export function useCommunityPosts() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('gm_posts')
      .select('*, profiles:gm_profiles(*)')
      .order('created_at', { ascending: false });
    if (error) console.error(error);
    setPosts((data as CommunityPost[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const uploadMedia = async (file: File): Promise<{ media_url: string; media_type: PostMediaType }> => {
    const media_type: PostMediaType = file.type.startsWith('video/') ? 'video' : 'image';
    const ext = file.name.split('.').pop() || (media_type === 'video' ? 'mp4' : 'jpg');
    const path = `${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from(BUCKET).upload(path, file);
    if (error) throw error;
    const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
    return { media_url: data.publicUrl, media_type };
  };

  const createPost = async (input: { body: string; media_url?: string | null; media_type?: PostMediaType | null; createdBy: string }) => {
    const { error } = await supabase.from('gm_posts').insert({
      body: input.body,
      media_url: input.media_url ?? null,
      media_type: input.media_type ?? null,
      created_by: input.createdBy
    });
    if (error) throw error;
    await refresh();
  };

  const deletePost = async (post: CommunityPost) => {
    if (post.media_url) {
      const path = post.media_url.split(`/${BUCKET}/`).pop();
      if (path) await supabase.storage.from(BUCKET).remove([path]);
    }
    const { error } = await supabase.from('gm_posts').delete().eq('id', post.id);
    if (error) throw error;
    await refresh();
  };

  return { posts, loading, refresh, uploadMedia, createPost, deletePost };
}
