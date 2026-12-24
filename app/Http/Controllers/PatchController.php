<?php

namespace App\Http\Controllers;

use App\Models\Patch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class PatchController extends Controller
{
    private function isOwner(Patch $patch): bool
    {
        return Auth::check() && (int) $patch->user_id === (int) Auth::id();
    }

    /** Format described in resources/js/engine/types.ts */
    private static function dataRules(string $presence): array
    {
        return [
            'data' => "$presence|array",
            'data.format' => 'required_with:data|in:3',
            'data.scenes' => 'required_with:data|array|min:1',
            'data.scenes.*.id' => 'required|string',
            'data.scenes.*.graph.nodes' => 'present|array',
            'data.scenes.*.graph.cables' => 'present|array',
        ];
    }

    /**
     * Get list of loadable patches
     */
    public function index(Request $request)
    {
        $userId = Auth::id();
        $options = $request->validate([
            'filter' => 'nullable|in:all,mine,favorites',
            'sort' => 'nullable|in:label,updated_at',
            'direction' => 'nullable|in:asc,desc',
        ]);

        $query = Patch::where(function($q) use ($userId) {
            $q->where('is_public', true);

            // Guests have no id: "user_id is null" would list the private patches without an owner
            if ($userId) {
                $q->orWhere('user_id', $userId);
            }
        });

        if ($request->filled('search')) {
            $term = $request->search;
            $query->where(function($q) use ($term) {
                $q->where('label', 'like', "%{$term}%")
                  ->orWhere('description', 'like', "%{$term}%");
            });
        }

        // Guests have no patches and no favorites: 0 is nobody
        $isMe = fn ($q) => $q->where('users.id', $userId ?? 0);
        match ($options['filter'] ?? 'all') {
            'mine' => $query->where('user_id', $userId ?? 0),
            'favorites' => $query->whereHas('fans', $isMe),
            default => null,
        };

        $direction = $options['direction'] ?? 'desc';
        $patches = $query->with('user:id,name') // Eager load author name
            ->orderBy($options['sort'] ?? 'updated_at', $direction)
            ->orderBy('id', $direction) // Patches with the same name or date must not move between the pages
            ->select(['id', 'label', 'description', 'user_id', 'updated_at', 'is_public'])
            ->withExists(['fans as is_favorite' => $isMe])
            ->paginate(20);

        return response()->json($patches);
    }

    /**
     * Get single patch data
     */
    public function show($id)
    {
        $patch = Patch::findOrFail($id);

        // Check visibility
        if (!$patch->is_public && !$this->isOwner($patch)) {
            return response()->json(['error' => 'Unauthorized'], 403);
        }

        return response()->json([
            'id' => $patch->id,
            'label' => $patch->label,
            'description' => $patch->description,
            'is_public' => (bool) $patch->is_public,
            'data' => $patch->data,
            'is_owner' => $this->isOwner($patch)
        ]);
    }

    /** Add to the favorites (PUT) or remove from them (DELETE) */
    public function favorite(Request $request, $id)
    {
        $patch = Patch::findOrFail($id);
        $isFavorite = $request->isMethod('PUT');

        // A patch which has become private can still be removed
        abort_if($isFavorite && ! $patch->is_public && ! $this->isOwner($patch), 403);

        if ($isFavorite) {
            $patch->fans()->syncWithoutDetaching([Auth::id()]);
        } else {
            $patch->fans()->detach(Auth::id());
        }

        return response()->json(['is_favorite' => $isFavorite]);
    }

    /**
     * Create new patch (Save As / New Save)
     */
    public function store(Request $request)
    {
        $request->validate([
            'label' => 'required|string|max:150',
            'description' => 'nullable|string',
        ] + self::dataRules('required'));

        $patch = Patch::create([
            'user_id' => Auth::id(),
            'label' => $request->label,
            'description' => $request->description,
            'is_public' => $request->has('is_public') ? $request->boolean('is_public') : true,
            'data' => $request->input('data'),
        ]);

        return response()->json([
            'success' => true,
            'patch_id' => $patch->id,
            'message' => 'Patch saved successfully'
        ]);
    }

    /**
     * Update existing patch (Save)
     */
    public function update(Request $request, $id)
    {
        $patch = Patch::findOrFail($id);

        // Ownership check
        if (!$this->isOwner($patch)) {
            return response()->json(['error' => 'Unauthorized. You do not own this patch.'], 403);
        }

        $request->validate([
            'label' => 'sometimes|required|string|max:150',
            'description' => 'sometimes|nullable|string',
        ] + self::dataRules('sometimes|required'));

        $patch->label = $request->input('label', $patch->label);
        $patch->description = $request->input('description', $patch->description);
        
        if ($request->has('is_public')) {
            $patch->is_public = $request->boolean('is_public');
        }

        if ($request->has('data')) {
            $patch->data = $request->input('data');
        }

        $patch->save();

        return response()->json([
            'success' => true,
            'patch_id' => $patch->id,
            'message' => 'Patch updated successfully'
        ]);
    }

    /**
     * Delete existing patch
     */
    public function destroy($id)
    {
        $patch = Patch::findOrFail($id);

        if (!$this->isOwner($patch)) {
            return response()->json(['error' => 'Unauthorized. You do not own this patch.'], 403);
        }

        $patch->delete();

        return response()->json([
            'success' => true,
            'message' => 'Patch deleted successfully'
        ]);
    }
}
