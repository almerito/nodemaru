<?php

namespace App\Http\Controllers;

use App\Models\Shader;
use App\Models\ShaderCategory;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class NodeController extends Controller
{
    /** Types of the engine: see BUILTIN_TYPES in resources/js/engine/types.ts */
    private const RESERVED = [
        'output', 'layers', 'route', 'switch', 'media', 'number', 'lfo', 'sequence', 'math', 'smooth', 'condition',
        'audio', 'midi', 'mouse', 'external', 'custom',
    ];

    /**
     * Nodes with their code, and the categories to list them
     */
    public function index(Request $request)
    {
        $shaders = Shader::visibleTo($request->user())
            ->whereHas('category', fn ($q) => $q->active())
            ->with(['category:id,name', 'author:id,name,url'])
            ->orderBy('order')
            ->orderBy('label')
            ->get();

        return response()->json([
            'categories' => ShaderCategory::active()->ordered()->get(['name', 'label']),
            'shaders' => $shaders->map(fn (Shader $shader) => $this->toArray($shader, $request)),
        ]);
    }

    /** Save a custom shader in the own library */
    public function store(Request $request)
    {
        $shader = new Shader(['user_id' => $request->user()->id, 'order' => 0]);
        $this->fill($shader, $request);
        $shader->slug = $this->getFreeSlug($shader->label);
        $shader->save();

        return response()->json(['node' => $this->toArray($shader, $request)], 201);
    }

    public function update(Request $request, string $slug)
    {
        $shader = $this->findEditable($request, $slug);
        $this->fill($shader, $request);
        $shader->save();

        return response()->json(['node' => $this->toArray($shader, $request)]);
    }

    public function destroy(Request $request, string $slug)
    {
        $this->findEditable($request, $slug)->delete();

        return response()->json(['success' => true]);
    }

    /** The patches of everyone use the published nodes: only administrators can change them */
    private function findEditable(Request $request, string $slug): Shader
    {
        $shader = Shader::where('slug', $slug)->firstOrFail();
        $isMine = (int) $shader->user_id === (int) $request->user()->id;
        abort_unless($request->user()->hasRole('admin') || ($isMine && $shader->status !== 'published'), 403, 'You cannot change this node');

        return $shader;
    }

    private function fill(Shader $shader, Request $request): void
    {
        // The others ask for the publication: an administrator approves it
        $statuses = $request->user()->hasRole('admin') ? Shader::STATUSES : ['private', 'pending'];

        $data = $request->validate([
            'label' => 'required|string|max:100',
            'description' => 'nullable|string|max:255',
            'help' => 'nullable|string|max:2000',
            'category' => ['required', Rule::exists('shader_categories', 'name')->where('is_active', true)],
            'status' => ['required', Rule::in($statuses)],
            'code' => ['required', 'string', 'max:200000', 'regex:/\bvec4\s+render\s*\(/'],
        ], ['code.regex' => 'The code needs the function: vec4 render(vec2 uv)']);

        $shader->fill(collect($data)->except('category')->all());
        $shader->shader_category_id = ShaderCategory::where('name', $data['category'])->value('id');
        $shader->unsetRelation('category');
    }

    private function getFreeSlug(string $label): string
    {
        // The first character must be a letter
        $base = ltrim(Str::limit(Str::slug($label), 80, ''), '0..9-') ?: 'node';
        for ($slug = $base, $i = 2; in_array($slug, self::RESERVED, true) || Shader::where('slug', $slug)->exists(); $i++) {
            $slug = "$base-$i";
        }

        return $slug;
    }

    private function toArray(Shader $shader, Request $request): array
    {
        return [
            'slug' => $shader->slug,
            'label' => $shader->label,
            'description' => $shader->description,
            'help' => $shader->help,
            'category' => $shader->category->name,
            'author' => $shader->author?->only('name', 'url'),
            'is_mine' => $request->user() !== null && (int) $shader->user_id === (int) $request->user()->id,
            'status' => $shader->status,
            'code' => $shader->code,
        ];
    }
}
