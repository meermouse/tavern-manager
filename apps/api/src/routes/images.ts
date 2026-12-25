import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { badRequest, jsonBody, requireUser, uuidParam, type AppDeps, type AppEnv } from '../context.js';
import { tavernFeed } from '../feed.js';
import { IMAGE_STATUS_SQL, runImageJob } from '../images/jobs.js';
import { buildScene, PAINTABLE_KINDS, type SceneCharacter } from '../images/scene.js';
import { buildSpecialScene, SPECIAL_POSTS } from '../images/specials.js';
import { adminTavern, requireOwner, tavernMembership, type TavernAccess } from '../tavernAccess.js';

/**
 * Admin-only AI pictures of feed posts, and the owner's special posts (see docs/generated-images.md). Generating takes a minute or so,
 * so the request only saves the job and its feed post; the picture is painted in the background and the post shows
 * it once it's ready.
 */
export function imageRoutes(deps: AppDeps) {
  const { db } = deps;
  const app = new Hono<AppEnv>();

  /** Start painting a saved job: in-process by default, or a Netlify background function (see netlify/functions). */
  async function dispatch(imageId: string, origin: string) {
    try {
      if (deps.dispatchImageJob) await deps.dispatchImageJob(imageId, origin);
      else void runImageJob(db, deps.images ?? null, imageId);
    } catch (err) {
      console.error('Could not start the image job', err);
      await db.query(
        `update generated_images set status = 'failed', error = 'Could not start painting', finished_at = now()
         where id = $1 and status = 'pending'`,
        [imageId],
      );
    }
  }

  async function inFlight(tavernId: string) {
    const [row] = await db.query(
      `select 1 from generated_images gi where gi.tavern_id = $1 and ${IMAGE_STATUS_SQL} in ('pending', 'generating')`,
      [tavernId],
    );
    return !!row;
  }

  /** The longest prompt an admin may send (the image API's own limit is 32,000 characters). */
  const MAX_PROMPT = 32_000;

  /** The special post `body.special` names (owner only), with every character in the tavern in it. */
  async function specialSceneOf(tavern: TavernAccess, userId: string, key: unknown) {
    requireOwner(tavern, userId);
    const special = SPECIAL_POSTS.find((s) => s.key === key);
    if (!special) badRequest('Unknown special post');
    const cast = await db.query<SceneCharacter & { surname: string }>(
      `select c.id, c.name, c.surname, c.class, c.race, c.gender, c.faction, c.level, c.title, c.render_url,
         c.inset_url, c.avatar_url, c.equipment
       from characters c join tavern_characters tc on tc.character_id = c.id
       where tc.tavern_id = $1 order by c.level desc nulls last, c.name, c.id`,
      [tavern.id],
    );
    if (!cast.length) badRequest('There are no characters in this tavern to paint');
    return { eventId: null, special: special.key, scene: buildSpecialScene(special, cast, tavern.name), cast };
  }

  /**
   * What `body` asks to have painted: a special post, or the post `eventId` names (checked to be paintable), with the
   * scene that would be painted.
   */
  async function sceneOf(tavern: TavernAccess, userId: string, body: Record<string, unknown>) {
    if (body.special !== undefined && body.special !== null) return specialSceneOf(tavern, userId, body.special);
    const eventId = typeof body.eventId === 'string' && /^\d{1,18}$/.test(body.eventId) ? body.eventId : null;
    if (!eventId) badRequest('eventId must be a post id');

    const { events: posts } = await tavernFeed(db, tavern.id, userId, { limit: 1, eventId });
    const post = posts[0];
    if (!post) throw new HTTPException(404, { message: 'Post not found' });
    // A player title (Altaholic) isn't held by a character, so there's nobody to paint.
    if (!PAINTABLE_KINDS.has(post.kind) || (post.kind === 'title_gained' && !post.character)) {
      badRequest('That post has nothing to paint');
    }

    const ids = new Set<string>();
    for (const p of posts) {
      if (p.character) ids.add(p.character.id);
      for (const ch of (p.data.characters as { id?: string }[] | undefined) ?? []) if (ch.id) ids.add(ch.id);
    }
    const characters = await db.query<SceneCharacter & { surname: string }>(
      `select id, name, surname, class, race, gender, faction, level, title, render_url, inset_url, avatar_url, equipment
       from characters where id::text = any($1::text[])`,
      [[...ids]],
    );
    const scene = buildScene(posts, characters, tavern.name);
    const cast = scene.characterIds.map((id) => characters.find((ch) => ch.id === id)!);
    return { eventId, special: null, scene, cast };
  }

  /**
   * `{ eventId }` or `{ special }`: the prompt a painting of this post would be painted from, so an admin can read and edit it before
   * commissioning. Nothing is saved.
   */
  app.post('/taverns/:id/images/preview', async (c) => {
    const user = requireUser(c);
    const tavern = await adminTavern(db, uuidParam(c, 'id'), user.id);
    if (!deps.images) throw new HTTPException(503, { message: 'Image generation is not set up on this server' });
    const { scene } = await sceneOf(tavern, user.id, await jsonBody(c));
    return c.json({ prompt: scene.prompt });
  });

  /**
   * `{ eventId, prompt? }`: commission a painting of one feed post, e.g. a dungeon run. Only posts with characters in
   * them can be painted, and each post once (unless its painting failed or was removed). `prompt` replaces the one
   * built from the post (see the preview route); the characters' renders are still sent as references. Returns the
   * new post's id.
   *
   * `{ special, prompt? }` (owner only) paints a special post of everyone in the tavern instead, e.g. `christmas`.
   */
  app.post('/taverns/:id/images', async (c) => {
    const user = requireUser(c);
    const tavern = await adminTavern(db, uuidParam(c, 'id'), user.id);
    if (!deps.images) throw new HTTPException(503, { message: 'Image generation is not set up on this server' });
    const body = await jsonBody(c);
    let prompt: string | null = null;
    if (body.prompt !== undefined && body.prompt !== null) {
      if (typeof body.prompt !== 'string' || !body.prompt.trim()) badRequest('prompt must be some text');
      prompt = (body.prompt as string).trim();
      if (prompt.length > MAX_PROMPT) badRequest(`prompt can be at most ${MAX_PROMPT} characters`);
    }
    const { eventId, special, scene, cast } = await sceneOf(tavern, user.id, body);
    if (eventId) {
      const [existing] = await db.query(
        `select 1 from generated_images gi where gi.tavern_id = $1 and gi.source_event_id = $2::bigint
           and ${IMAGE_STATUS_SQL} <> 'failed'`,
        [tavern.id, eventId],
      );
      if (existing) throw new HTTPException(409, { message: 'That post already has a painting' });
    }
    if (await inFlight(tavern.id)) {
      throw new HTTPException(409, { message: 'A picture is already being painted — wait for it to finish' });
    }

    const [event] = await db.query<{ id: string }>(
      `insert into feed_events (kind, tavern_id, user_id, data) values ('generated_image', $1, $2, $3)
       returning id::text as id`,
      [
        tavern.id,
        user.id,
        JSON.stringify({
          caption: scene.caption,
          dungeon: scene.dungeon,
          ...(special ? { special } : { sourceEventId: eventId }),
          characters: cast.map((ch) => ({
            id: ch.id, name: ch.name, surname: ch.surname, class: ch.class, level: ch.level, avatarUrl: ch.avatar_url,
          })),
        }),
      ],
    );
    const [image] = await db.query<{ id: string }>(
      `insert into generated_images (tavern_id, event_id, source_event_id, requested_by, prompt, "references")
       values ($1, $2::bigint, $3::bigint, $4, $5, $6) returning id`,
      [tavern.id, event.id, eventId, user.id, prompt ?? scene.prompt, JSON.stringify(scene.references)],
    );
    await dispatch(image.id, new URL(c.req.url).origin);
    return c.json({ eventId: event.id, imageId: image.id }, 202);
  });

  /** The picture itself, for members of its tavern. */
  app.get('/taverns/:id/images/:imageId', async (c) => {
    const user = requireUser(c);
    const tavern = await tavernMembership(db, uuidParam(c, 'id'), user.id);
    const [row] = await db.query<{ image: Uint8Array | null; content_type: string | null }>(
      `select image, content_type from generated_images where id = $1 and tavern_id = $2 and status = 'ready'`,
      [uuidParam(c, 'imageId'), tavern.id],
    );
    if (!row?.image) throw new HTTPException(404, { message: 'Picture not found' });
    return c.body(new Uint8Array(row.image), 200, {
      'Content-Type': row.content_type ?? 'application/octet-stream',
      // The URL carries the attempt number, so a retried picture gets a new URL.
      'Cache-Control': 'private, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      // The placeholder pictures are SVG: never let one run anything if it's opened directly.
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    });
  });

  /** Admin-only (special posts: owner-only): try a failed (or lost) picture again, with the same prompt. */
  app.post('/taverns/:id/images/:imageId/retry', async (c) => {
    const user = requireUser(c);
    const tavern = await adminTavern(db, uuidParam(c, 'id'), user.id);
    if (!deps.images) throw new HTTPException(503, { message: 'Image generation is not set up on this server' });
    const imageId = uuidParam(c, 'imageId');
    const [row] = await db.query<{ status: string; special: string | null }>(
      `select ${IMAGE_STATUS_SQL} as status, e.data->>'special' as special
       from generated_images gi left join feed_events e on e.id = gi.event_id where gi.id = $1 and gi.tavern_id = $2`,
      [imageId, tavern.id],
    );
    if (!row) throw new HTTPException(404, { message: 'Picture not found' });
    if (row.special) requireOwner(tavern, user.id);
    if (row.status !== 'failed') badRequest('Only a picture that failed can be retried');
    if (await inFlight(tavern.id)) {
      throw new HTTPException(409, { message: 'A picture is already being painted — wait for it to finish' });
    }
    await db.query(
      // started_at restarts the clock for treating it as lost (see IMAGE_STATUS_SQL).
      `update generated_images set status = 'pending', error = null, started_at = now(), finished_at = null
       where id = $1`,
      [imageId],
    );
    await dispatch(imageId, new URL(c.req.url).origin);
    return c.json({ ok: true }, 202);
  });

  /** Admin-only: take a generated picture and its post down. */
  app.delete('/taverns/:id/images/:imageId', async (c) => {
    const user = requireUser(c);
    const tavern = await adminTavern(db, uuidParam(c, 'id'), user.id);
    const [row] = await db.query<{ event_id: string | null }>(
      'delete from generated_images where id = $1 and tavern_id = $2 returning event_id::text as event_id',
      [uuidParam(c, 'imageId'), tavern.id],
    );
    if (!row) throw new HTTPException(404, { message: 'Picture not found' });
    if (row.event_id) await db.query('delete from feed_events where id = $1::bigint', [row.event_id]);
    return c.json({ ok: true });
  });

  return app;
}
