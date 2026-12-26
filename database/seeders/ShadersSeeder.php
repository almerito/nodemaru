<?php

namespace Database\Seeders;

use App\Models\Shader;
use App\Models\ShaderAuthor;
use App\Models\ShaderCategory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\File;
use RuntimeException;

/**
 * Library of nodes: one file for each node in database/shaders.
 * Safe to run more than once: the nodes of the library are updated, the ones of the users are left alone.
 *
 *     // @label Blur
 *     // @category filters
 *     // @author Nodemaru
 *     // @description Soft blur
 *     // @help How to use it. One tip for each line, and as many lines as needed.
 */
class ShadersSeeder extends Seeder
{
    private const CATEGORIES = [
        // Sources
        'patterns' => 'Patterns',
        'textures' => 'Noise and textures',
        'shapes' => 'Shapes',
        'colors' => 'Colors',
        'curves' => 'Curves and surfaces',
        'scenes' => '3D and fractals',
        'audio' => 'Audio spectrum',
        // Effects
        'color' => 'Color',
        'geometry' => 'Geometry',
        'maps' => 'Curved maps',
        'filters' => 'Filters',
        'stylize' => 'Stylize',
        'mix' => 'Two images',
    ];

    public function run(): void
    {
        $order = 0;
        foreach (self::CATEGORIES as $name => $label) {
            $categories[$name] = ShaderCategory::updateOrCreate(['name' => $name], ['label' => $label, 'order' => $order += 10])->id;
        }

        foreach (File::glob(database_path('shaders/*.glsl')) as $file) {
            $slug = basename($file, '.glsl');
            $content = str_replace("\r\n", "\n", File::get($file));
            preg_match_all('#^// @(\w+) (.+)$#m', $content, $matches);
            $tags = [];
            foreach ($matches[1] as $i => $tag) {
                $text = trim($matches[2][$i]);
                $tags[$tag] = isset($tags[$tag]) ? $tags[$tag] . "\n" . $text : $text;
            }

            if (! isset($tags['label'], $categories[$tags['category'] ?? ''])) {
                throw new RuntimeException("$slug: missing label or unknown category");
            }

            Shader::updateOrCreate(['slug' => $slug, 'user_id' => null], [
                'label' => $tags['label'],
                'description' => $tags['description'] ?? null,
                'help' => $tags['help'] ?? null,
                'shader_category_id' => $categories[$tags['category']],
                'shader_author_id' => isset($tags['author']) ? $this->getAuthor($tags['author'], $tags['url'] ?? null) : null,
                'status' => 'published',
                'code' => trim(preg_replace('#^// @\w+ .+\n#m', '', $content)) . "\n",
            ]);
        }
    }

    private function getAuthor(string $name, ?string $url): int
    {
        $author = ShaderAuthor::firstOrCreate(['name' => $name], ['url' => $url]);
        if ($url && ! $author->url) {
            $author->update(['url' => $url]);
        }

        return $author->id;
    }
}
