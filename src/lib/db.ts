import type { PostRow, PostWithTags, TagRow, SiteConfig, WishlistItemRow } from '../types.js';

// ── Posts ──────────────────────────────────────────────────────────────────

const PAGE_SIZE = 10;

/**
 * Fetch posts. Admin mode returns all (drafts + published), ordered by updated_at.
 * Public mode returns only published posts, ordered by published_at DESC, paginated.
 * @param db          D1 database binding
 * @param includeAll  When true (admin), include drafts and skip pagination
 * @param page        1-indexed page number (used only when includeAll=false)
 */
export async function dbGetAllPosts(
  db: D1Database,
  includeAll = false,
  page = 1,
): Promise<PostWithTags[]> {
  if (includeAll) {
    // Admin: all posts, no pagination, ordered by last edit
    const { results } = await db
      .prepare(
        `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
         FROM posts p
         LEFT JOIN post_tags pt ON pt.post_id = p.id
         LEFT JOIN tags t ON t.id = pt.tag_id
         GROUP BY p.id
         ORDER BY p.updated_at DESC`,
      )
      .all<PostRow & { tag_names: string | null }>();
    return results.map(normalisePost);
  }

  // Public: published only, ordered by publish date, paginated
  const offset = (Math.max(1, page) - 1) * PAGE_SIZE;
  const { results } = await db
    .prepare(
      `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
       FROM posts p
       LEFT JOIN post_tags pt ON pt.post_id = p.id
       LEFT JOIN tags t ON t.id = pt.tag_id
       WHERE p.status = 'published'
       GROUP BY p.id
       ORDER BY COALESCE(p.published_at, p.created_at) DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(PAGE_SIZE, offset)
    .all<PostRow & { tag_names: string | null }>();

  return results.map(normalisePost);
}

/**
 * Fetch ALL published posts without pagination — used by RSS and sitemap
 * where truncating to 10 would silently drop posts.
 * @param db D1 database binding
 */
export async function dbGetAllPublishedPosts(db: D1Database): Promise<PostWithTags[]> {
  const { results } = await db
    .prepare(
      `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
       FROM posts p
       LEFT JOIN post_tags pt ON pt.post_id = p.id
       LEFT JOIN tags t ON t.id = pt.tag_id
       WHERE p.status = 'published'
       GROUP BY p.id
       ORDER BY COALESCE(p.published_at, p.created_at) DESC`,
    )
    .all<PostRow & { tag_names: string | null }>();

  return results.map(normalisePost);
}

/**
 * Count published posts (for pagination).
 * @param db D1 database binding
 */
export async function dbCountPublishedPosts(db: D1Database): Promise<number> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS total FROM posts WHERE status = 'published'`)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

/**
 * Fetch published posts filtered by tag, ordered by publish date.
 * Uses WHERE EXISTS to avoid the double-join GROUP_CONCAT duplicate bug.
 */
export async function dbGetPostsByTag(db: D1Database, tagName: string): Promise<PostWithTags[]> {
  const { results } = await db
    .prepare(
      `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
       FROM posts p
       LEFT JOIN post_tags pt ON pt.post_id = p.id
       LEFT JOIN tags t ON t.id = pt.tag_id
       WHERE p.status = 'published'
         AND EXISTS (
           SELECT 1 FROM post_tags pt2
           JOIN tags tf ON tf.id = pt2.tag_id
           WHERE pt2.post_id = p.id AND LOWER(tf.name) = LOWER(?)
         )
       GROUP BY p.id
       ORDER BY COALESCE(p.published_at, p.created_at) DESC`,
    )
    .bind(tagName)
    .all<PostRow & { tag_names: string | null }>();

  return results.map(normalisePost);
}

export async function dbGetPostById(db: D1Database, id: number): Promise<PostWithTags | null> {
  const row = await db
    .prepare(
      `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
       FROM posts p
       LEFT JOIN post_tags pt ON pt.post_id = p.id
       LEFT JOIN tags t ON t.id = pt.tag_id
       WHERE p.id = ?
       GROUP BY p.id`,
    )
    .bind(id)
    .first<PostRow & { tag_names: string | null }>();

  return row ? normalisePost(row) : null;
}

export async function dbGetPostBySlug(
  db: D1Database,
  slug: string,
  publishedOnly = true,
): Promise<PostWithTags | null> {
  const statusClause = publishedOnly ? "AND p.status = 'published'" : '';
  const row = await db
    .prepare(
      `SELECT p.*, GROUP_CONCAT(t.name) AS tag_names
       FROM posts p
       LEFT JOIN post_tags pt ON pt.post_id = p.id
       LEFT JOIN tags t ON t.id = pt.tag_id
       WHERE p.slug = ? ${statusClause}
       GROUP BY p.id`,
    )
    .bind(slug)
    .first<PostRow & { tag_names: string | null }>();

  return row ? normalisePost(row) : null;
}

export async function dbCreatePost(
  db: D1Database,
  data: { title: string; slug: string; author: string; excerpt?: string; status: string },
): Promise<number> {
  const result = await db
    .prepare(
      `INSERT INTO posts (title, slug, author, excerpt, status)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .bind(data.title, data.slug, data.author, data.excerpt ?? null, data.status)
    .run();

  return result.meta.last_row_id as number;
}

/** Allowlisted column names for dbUpdatePost — prevents SQL injection via dynamic keys. */
const UPDATABLE_POST_COLUMNS = new Set(['title', 'slug', 'author', 'excerpt', 'status']);

export async function dbUpdatePost(
  db: D1Database,
  id: number,
  data: Partial<{ title: string; slug: string; author: string; excerpt: string; status: string }>,
): Promise<void> {
  const fields = (Object.keys(data) as Array<keyof typeof data>).filter((f) =>
    UPDATABLE_POST_COLUMNS.has(f),
  );
  if (fields.length === 0) return;

  const setClauses = [...fields.map((f) => `${f} = ?`), 'updated_at = CURRENT_TIMESTAMP'].join(', ');
  const values = [...fields.map((f) => data[f] ?? null), id];

  await db.prepare(`UPDATE posts SET ${setClauses} WHERE id = ?`).bind(...values).run();
}

/**
 * Publish a post: set status to 'published' and stamp published_at on first publish only.
 * @param db D1 database binding
 * @param id Post ID
 */
export async function dbPublishPost(db: D1Database, id: number): Promise<void> {
  await db
    .prepare(
      `UPDATE posts
       SET status = 'published',
           published_at = COALESCE(published_at, CURRENT_TIMESTAMP),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    )
    .bind(id)
    .run();
}

export async function dbDeletePost(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
}

// ── Tags ───────────────────────────────────────────────────────────────────

export async function dbGetAllTags(db: D1Database): Promise<TagRow[]> {
  const { results } = await db.prepare('SELECT * FROM tags ORDER BY name').all<TagRow>();
  return results;
}

/**
 * Upsert a list of tag names and associate them with a post.
 * Replaces any existing tag associations for that post.
 *
 * All statements are sent in a single db.batch() call so there is no window
 * between clearing old associations and inserting new ones. D1 executes batch
 * statements sequentially, so the tag upserts are guaranteed to complete before
 * the post_tags inserts that reference them.
 */
export async function dbSetPostTags(db: D1Database, postId: number, tagNames: string[]): Promise<void> {
  const trimmed = tagNames.map((n) => n.trim()).filter(Boolean);

  // Always start by removing existing associations for this post
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM post_tags WHERE post_id = ?').bind(postId),
  ];

  for (const name of trimmed) {
    // Upsert the tag row
    stmts.push(db.prepare('INSERT OR IGNORE INTO tags (name) VALUES (?)').bind(name));
  }

  for (const name of trimmed) {
    // Insert association using a subquery — works within the same batch because
    // D1 runs statements in order, so the tag row above already exists.
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO post_tags (post_id, tag_id)
           SELECT ?, id FROM tags WHERE LOWER(name) = LOWER(?)`,
        )
        .bind(postId, name),
    );
  }

  await db.batch(stmts);
}

/**
 * Delete tags that are no longer associated with any post.
 * Safe to call after any tag update or post deletion.
 */
export async function dbPruneOrphanedTags(db: D1Database): Promise<void> {
  await db
    .prepare('DELETE FROM tags WHERE id NOT IN (SELECT DISTINCT tag_id FROM post_tags)')
    .run();
}

// ── Site config ────────────────────────────────────────────────────────────

/**
 * Fetch all site configuration as a typed object.
 * Falls back to defaults if rows are missing.
 */
export async function dbGetSiteConfig(db: D1Database): Promise<SiteConfig> {
  const { results } = await db
    .prepare('SELECT key, value FROM site_config WHERE key IN (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind('blog_name', 'blog_tagline', 'site_url', 'social_rss', 'social_linkedin', 'social_github', 'social_bluesky', 'social_x')
    .all<{ key: string; value: string }>();

  const map = new Map(results.map((r) => [r.key, r.value]));
  return {
    blog_name:      map.get('blog_name')      ?? 'tinyblog',
    blog_tagline:   map.get('blog_tagline')   ?? 'A personal blog',
    site_url:       map.get('site_url')       ?? '',
    social_rss:     map.get('social_rss')     ?? '',
    social_linkedin: map.get('social_linkedin') ?? '',
    social_github:  map.get('social_github')  ?? '',
    social_bluesky: map.get('social_bluesky') ?? '',
    social_x:       map.get('social_x')       ?? '',
  };
}

/**
 * Upsert one or more site config keys.
 * @param db      D1 database binding
 * @param updates Partial site config (only provided keys are written)
 */
export async function dbSetSiteConfig(
  db: D1Database,
  updates: Partial<SiteConfig>,
): Promise<void> {
  const stmts: D1PreparedStatement[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      stmts.push(
        db
          .prepare('INSERT OR REPLACE INTO site_config (key, value) VALUES (?, ?)')
          .bind(key, value),
      );
    }
  }
  if (stmts.length > 0) await db.batch(stmts);
}

// ── Wishlist ───────────────────────────────────────────────────────────────

/**
 * Fetch all wishlist items, newest first.
 * @param db D1 database binding
 */
export async function dbGetWishlistItems(db: D1Database): Promise<WishlistItemRow[]> {
  const { results } = await db
    .prepare('SELECT * FROM wishlist_items ORDER BY created_at DESC, id DESC')
    .all<WishlistItemRow>();
  return results;
}

/**
 * Fetch a single wishlist item.
 * @param db D1 database binding
 * @param id Wishlist item ID
 */
export async function dbGetWishlistItemById(db: D1Database, id: number): Promise<WishlistItemRow | null> {
  const row = await db
    .prepare('SELECT * FROM wishlist_items WHERE id = ?')
    .bind(id)
    .first<WishlistItemRow>();
  return row ?? null;
}

/**
 * Insert a wishlist item and return its new ID.
 * @param db   D1 database binding
 * @param data Title, URL and optional note
 */
export async function dbCreateWishlistItem(
  db: D1Database,
  data: { title: string; url: string; note?: string },
): Promise<number> {
  const result = await db
    .prepare('INSERT INTO wishlist_items (title, url, note) VALUES (?, ?, ?)')
    .bind(data.title, data.url, data.note ?? null)
    .run();
  return result.meta.last_row_id as number;
}

/** Allowlisted column names for dbUpdateWishlistItem — prevents SQL injection via dynamic keys. */
const UPDATABLE_WISHLIST_COLUMNS = new Set(['title', 'url', 'note']);

/**
 * Update one or more fields of a wishlist item. Always bumps updated_at.
 * @param db   D1 database binding
 * @param id   Wishlist item ID
 * @param data Partial fields to update (note may be null to clear it)
 */
export async function dbUpdateWishlistItem(
  db: D1Database,
  id: number,
  data: Partial<{ title: string; url: string; note: string | null }>,
): Promise<void> {
  const fields = (Object.keys(data) as Array<keyof typeof data>).filter((f) =>
    UPDATABLE_WISHLIST_COLUMNS.has(f),
  );
  if (fields.length === 0) return;

  const setClauses = [...fields.map((f) => `${f} = ?`), 'updated_at = CURRENT_TIMESTAMP'].join(', ');
  const values = [...fields.map((f) => data[f] ?? null), id];

  await db.prepare(`UPDATE wishlist_items SET ${setClauses} WHERE id = ?`).bind(...values).run();
}

/**
 * Delete a wishlist item.
 * @param db D1 database binding
 * @param id Wishlist item ID
 */
export async function dbDeleteWishlistItem(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM wishlist_items WHERE id = ?').bind(id).run();
}

// ── Internal helpers ───────────────────────────────────────────────────────

function normalisePost(row: PostRow & { tag_names: string | null }): PostWithTags {
  const { tag_names, ...rest } = row;
  return {
    ...rest,
    tags: tag_names ? tag_names.split(',').map((t) => t.trim()).filter(Boolean) : [],
  };
}

export { PAGE_SIZE };
