<?php

namespace App\Models;

use Backpack\CRUD\app\Models\Traits\CrudTrait;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

/**
 * Node made of GLSL code. Its inputs and controls are not stored: they are read from the code.
 */
class Shader extends Model
{
    use CrudTrait;

    public const STATUSES = ['private', 'pending', 'published'];

    protected $fillable = [
        'slug',
        'label',
        'description',
        'help',
        'shader_category_id',
        'shader_author_id',
        'user_id',
        'status',
        'code',
        'order',
    ];

    protected $casts = [
        'order' => 'integer',
    ];

    public function category()
    {
        return $this->belongsTo(ShaderCategory::class, 'shader_category_id');
    }

    public function author()
    {
        return $this->belongsTo(ShaderAuthor::class, 'shader_author_id');
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    /** Published nodes, and the own ones */
    public function scopeVisibleTo(Builder $query, ?User $user): void
    {
        $query->where(function (Builder $q) use ($user) {
            $q->where('status', 'published');
            if ($user) {
                $q->orWhere('user_id', $user->id);
            }
        });
    }
}
