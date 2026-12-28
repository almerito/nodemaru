# Nodemaru

Visual composer: images made with nodes, live in the browser. Laravel 12, Backpack 7, TypeScript and WebGL 2.

## Installation

```bash
composer install
npm install
cp .env.example .env        # then set the database
php artisan key:generate
php artisan migrate --seed  # nodes, demo patches, changelog
npm run build               # or: npm run dev
```

The page is `/`, the administration `/admin` (role `admin`).

## Where things are

| Path | Content |
| --- | --- |
| `resources/js/engine` | Engine, without dependencies: compiles a graph in as few WebGL programs as possible and plays the scenes. `types.ts` is the format of the patches. |
| `resources/js/editor` | Editor. `store.ts` has the patch, `view.ts` the canvas, `inspector.ts` the properties, `stage.ts` the preview, `sources.ts` audio, MIDI and files. |
| `database/shaders` | Nodes of the library, one GLSL file each |
| `database/patches` | Demo patches |
| `config/nodemaru.php` | Compile options |

## Add a node

From the page with a custom shader, from the administration, or with a file in `database/shaders`:

```glsl
// @label Tint
// @category color
// @description Multiplies by a color
// @help Connect a value to the tint to follow the music.

uniform sampler2D image;
uniform vec3 tint; // = #ff8844; White changes nothing

vec4 render(vec2 uv) {
    vec4 color = texture(image, uv);
    return vec4(color.rgb * tint, color.a);
}
```

`@description` says what the node does in one sentence, `@help` how to use it: one tip for each line, with as many `@help` lines as you need. The text after `;` explains a parameter. They are shown in the properties of the node and in the guide.

Then `php artisan db:seed --class=ShadersSeeder`. Running it again updates the nodes of the library and does not touch the ones of the users. Inputs and controls are read from the uniforms: see "Shaders" in the guide of the page.

`php artisan db:seed --class=ChangelogSeeder` publishes the release notes.

## Settings

`NODEMARU_FIXED_PARAMETERS` in `.env`:

- `choices` (default): options, switches and visibility are written in the compiled shaders. Sliders are immediate.
- `all`: numbers and colors too. A little faster with some patches, but each change compiles again.

The link to recover a password is sent by email: set `MAIL_MAILER=smtp` with `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM_ADDRESS`, and `APP_URL` with the real address, which is the one in the link. With `MAIL_MAILER=log` emails are only written in `storage/logs`.

## Checks

```bash
npm run typecheck
npm test
php artisan test
```

## Licence

GNU Affero General Public License v3.0. Many nodes come from the work of other authors, listed in "Credits and licence" and in the first lines of each shader.

Exception: some nodes have a licence of their own, stated in their description and in the first lines of their code. For those nodes that licence applies instead of the AGPL, and it may forbid commercial use. At the moment: `bismuth-crystal`, `copper-cruise`, `hyperbolic-jewels`, `neon-funnel` (CC BY-NC-SA 4.0).
